import { expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Broadcaster, classify, MemoryStore } from "../../src/broadcaster";
import { build, continueJob, NeedFunds, publicJob, sweep } from "../../src/job";
import { addressToScript } from "../../src/network";
import { parseInscriptions } from "../../src/envelope";
import { EsploraSource } from "../../src/esplora";
import { FileStore } from "../../src/server";
import { parseTx } from "../../src/tx";
import { FakeChain } from "../fake-chain";
import { make, OWNER, REFUND } from "../fixtures";

const policy = { network: "regtest", feeAddress: OWNER } as const;
const start = async (sizes: number[], extra = 0) => {
  const chain = new FakeChain();
  const { i, f } = make(sizes);
  chain.pay(addressToScript(f.payAddress, "regtest"), f.quote.total + extra);
  const r = build(f, i.pieces, await chain.utxos(f.payAddress));
  return { chain, f: r, i, unpaid: f };
};
const big = [395_000, 395_000, 300_000];

test("a small job goes out at once", async () => {
  const { chain, f } = await start([80_000]);
  const b = new Broadcaster(chain, new MemoryStore(), { policy });
  await b.submit(publicJob(f));
  const r = await b.tick(f.payAddress);
  expect(r.steps.every((s) => s.state === "sent")).toBe(true);
  chain.mine();
  expect(await b.tick(f.payAddress)).toMatchObject({ status: "done", pieces: [{ state: "in_block", height: 101 }] });
  for (let i = 0; i < 5; i++) chain.mine();
  expect((await b.tick(f.payAddress)).status).toBe("final");
});

test("a large job waits for blocks, survives a restart at every round, and repairs a reorg", async () => {
  const dir = mkdtempSync(join(tmpdir(), "etch-"));
  try {
    const { chain, f } = await start(big);
    const id = f.payAddress;
    const fresh = () => new Broadcaster(chain, new FileStore(dir), { policy });
    await fresh().submit(publicJob(f));
    await fresh().submit(publicJob(f)); // the same job twice
    const sentAfter = async () => ((await fresh().tick(id)), (await fresh().tick(id)), chain.sent.length);
    expect(await sentAfter()).toBe(1); // fund only
    chain.mine();
    expect(await sentAfter()).toBe(4); // + 3 pieces
    chain.mine([f.job!.steps[1]!.txid]);
    expect(await sentAfter()).toBe(4); // the commit waits for all pieces
    chain.mine();
    expect(await sentAfter()).toBe(7);
    chain.mine();
    expect((await fresh().tick(id)).status).toBe("done");
    // Two blocks go away, and the mempool of the node lost the manifest and the page.
    chain.reorg(1);
    chain.drop(f.job!.steps.at(-1)!.txid);
    const r = await fresh().tick(id);
    expect(r.status).toBe("active");
    expect(chain.sent.length).toBe(8);
    chain.mine();
    expect((await fresh().tick(id)).status).toBe("done");
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("errors: known is success, a cluster limit waits, a policy refusal stops", async () => {
  expect(["txn-already-in-mempool", "Transaction outputs already in utxo set", "bad-txns-inputs-missingorspent", "too-large-cluster", "mempool min fee not met", "network: The operation timed out", "dust"].map(classify)).toEqual([
    "known", "known", "missing_inputs", "retry", "low_fee", "retry", "rejected",
  ]);
  const { chain, f } = await start([500]);
  const b = new Broadcaster(chain, new MemoryStore(), { policy });
  await b.submit(publicJob(f));
  chain.fail = () => "too-large-cluster";
  expect((await b.tick(f.payAddress)).status).toBe("active");
  chain.fail = () => "dust";
  expect(await b.tick(f.payAddress)).toMatchObject({ status: "rejected", reason: "fund: dust" });
  chain.fail = null;
  expect((await b.tick(f.payAddress)).steps.every((s) => s.state === "sent")).toBe(true);
});

test("a replaced payment asks for the browser, and the browser signs again", async () => {
  const { chain, f } = await start([500]);
  const b = new Broadcaster(chain, new MemoryStore(), { policy });
  await b.submit(publicJob(f));
  chain.drop(f.job!.steps[0]!.inputs[0]!.txid);
  for (let i = 0; i < 5; i++) await b.tick(f.payAddress);
  expect((await b.read(f.payAddress)).status).toBe("needs_browser");
  chain.pay(addressToScript(f.payAddress, "regtest"), f.quote.total);
  const again = await continueJob(f, chain, { feeRate: 1 });
  await b.submit(publicJob(again));
  expect((await b.tick(f.payAddress)).steps.every((s) => s.state === "sent")).toBe(true);
  expect(b.submit(publicJob(f))).rejects.toThrow("not newer");
});

test("bump, top up and race: mined pieces stay, the manifest lists what is in the chain", async () => {
  const { chain, f } = await start(big);
  const b = new Broadcaster(chain, new MemoryStore(), { policy });
  const id = f.payAddress;
  await b.submit(publicJob(f));
  await b.tick(id);
  chain.mine();
  await b.tick(id);
  const [p0, p1, p2] = f.job!.steps.filter((s) => s.kind === "piece");
  chain.mine([p0!.txid]);
  // 3 sat/vB costs more than the buffer.
  let need = 0;
  await continueJob(f, chain, { feeRate: 3 }).catch((e) => (need = (e as NeedFunds).missing));
  expect(need).toBeGreaterThan(300_000);
  chain.pay(addressToScript(id, "regtest"), need);
  const r2 = await continueJob(f, chain, { feeRate: 3 });
  expect(r2.job!.pieces[0]!.id).toBe(f.job!.pieces[0]!.id);
  expect(r2.job!.pieces[1]!.id).not.toBe(f.job!.pieces[1]!.id);
  for (const s of r2.job!.steps.filter((x) => x.txid !== p0!.txid && x.kind !== "fund")) expect(s.fee / s.vsize).toBeGreaterThanOrEqual(3);
  expect(await continueJob(r2, chain, { feeRate: 3 })).toBe(r2); // nothing to do twice
  await b.submit(publicJob(r2));
  await b.tick(id); // split only: the replacements wait for it
  expect((await b.read(id)).steps.filter((s) => s.state === "waiting").map((s) => s.id)).toEqual(["piece1", "piece2", "commit-r1", "manifest-r1", "page-r1"]);
  // The old piece 1 is mined with the split: the new one is dead now.
  chain.mine();
  expect((await b.tick(id)).status).toBe("needs_browser");
  const r3 = await continueJob(r2, chain, { feeRate: 3 });
  expect(r3.job!.pieces.map((p) => p.id)).toEqual([p0, p1, p2].map((p) => `${p!.txid}i0`));
  await b.submit(publicJob(r3));
  await b.tick(id);
  chain.mine();
  expect((await b.tick(id)).status).toBe("done");
  const m = JSON.parse(new TextDecoder().decode(parseInscriptions((await chain.txHex(r3.job!.manifest.id.slice(0, 64)))!)[0]!.body));
  expect(m.pieces.map((p: { id: string }) => p.id)).toEqual(r3.job!.pieces.map((p) => p.id));
  expect(await chain.utxos(id)).toEqual([]);
});

test("refund: underpaid, late second payment, and half done with the file from before the payment", async () => {
  const { chain, f, unpaid } = await start(big);
  const script = addressToScript(f.payAddress, "regtest");
  const b = new Broadcaster(chain, new MemoryStore(), { policy });
  await b.submit(publicJob(f));
  await b.tick(f.payAddress);
  chain.mine();
  chain.fail = (t) => (t === f.job!.steps[1]!.txid ? null : "mempool full");
  await b.tick(f.payAddress);
  chain.mine();
  chain.fail = null;
  chain.pay(script, 12_345); // a late second payment
  const s = (await sweep(unpaid, chain, { feeRate: 1 }))!; // 2 commits + change + late payment
  expect(s.inputs.length).toBe(4);
  await chain.broadcast(s.hex);
  expect(parseTx(s.hex).outputs).toHaveLength(1);
  expect((await chain.utxos(REFUND))[0]!.value).toBe(s.value);
  expect(await sweep(f, chain, { feeRate: 1 })).toBeNull();
  expect(continueJob(f, chain, { feeRate: 1 })).rejects.toThrow("refunded");
});

test("cancel takes back what is not in a block", async () => {
  const { chain, f } = await start([2000, 3000], 50_000);
  for (const s of f.job!.steps) await chain.broadcast(s.hex);
  const s = (await sweep(f, chain, { feeRate: 2, cancel: true }))!;
  expect(s.inputs.map((i) => i.txid)).toEqual([f.job!.steps[0]!.inputs[0]!.txid]); // it replaces the fund tx
  expect(s.fee).toBeGreaterThan(f.job!.steps.reduce((n, x) => n + x.fee, 0));
});

test("Esplora: one API is down, the other one gives the answer", async () => {
  const { f } = await start([500]);
  const hex = f.job!.steps[0]!.hex;
  const api = (reply: () => Response) =>
    new EsploraSource(["http://dead", "http://live"], { fetch: (async (u: string) => { if (u.startsWith("http://dead")) throw new Error("The operation timed out"); return reply(); }) as unknown as typeof fetch });
  expect(await api(() => new Response("ok")).broadcast(hex)).toBe(f.job!.steps[0]!.txid);
  const refusal = await api(() => new Response("sendrawtransaction RPC error -26: dust", { status: 400 })).broadcast(hex).catch((e) => e.message);
  expect(classify(refusal)).toBe("rejected");
  expect(await api(() => new Response("Transaction not found", { status: 404 })).outspend("00".repeat(32), 0)).toEqual({ spent: false });
  expect(new EsploraSource(["http://dead"], { fetch: (async () => { throw new Error("The operation timed out"); }) as unknown as typeof fetch }).broadcast(hex).catch((e) => classify(e.message))).resolves.toBe("retry");
});
