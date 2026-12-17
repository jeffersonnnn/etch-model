// Attacks on the money path. Each test failed, or shows a limit, when the review was made.
import { expect, test } from "bun:test";
import { Broadcaster, MemoryStore } from "../../src/broadcaster";
import { build, continueJob, createRecovery, NeedFunds, paymentState, publicJob, startedBy, sweep } from "../../src/job";
import { addressToScript } from "../../src/network";
import { FakeChain } from "../fake-chain";
import { input, make, OWNER } from "../fixtures";

const policy = { network: "regtest", feeAddress: OWNER } as const;
const big = [395_000, 395_000];
const script = (a: string) => addressToScript(a, "regtest");

for (const same of [false, true])
  test(`a refund stops the server: it must not replace the refund with a piece that pays more (${same ? "one address for both" : "two addresses"})`, async () => {
    const chain = new FakeChain();
    const { i, f: unpaid } = make(big, { feeRate: 10, ...(same ? { refundAddress: input([1]).ordinalsAddress } : {}) });
    chain.pay(script(unpaid.payAddress), unpaid.quote.total);
    const f = build(unpaid, i.pieces, await chain.utxos(unpaid.payAddress));
    const b = new Broadcaster(chain, new MemoryStore(), { policy });
    await b.submit(publicJob(f));
    await b.tick(f.payAddress);
    chain.mine(); // fund is in a block, the pieces are not sent yet
    const s = (await sweep(f, chain, { feeRate: 1, cancel: true }))!;
    await chain.broadcast(s.hex);
    expect(f.job!.steps[1]!.fee).toBeGreaterThan(s.fee); // so a node would accept the piece as a replacement
    const r = await b.tick(f.payAddress);
    expect(chain.txs.has(s.txid)).toBe(true);
    expect(r.status).toBe("cancelled");
  });

test("a newer revision still replaces the pieces of the old one", async () => {
  const chain = new FakeChain();
  const { i, f: unpaid } = make(big, { refundAddress: input([1]).ordinalsAddress }); // the hard case: same address
  chain.pay(script(unpaid.payAddress), unpaid.quote.total + 900_000);
  const f = build(unpaid, i.pieces, await chain.utxos(unpaid.payAddress));
  const b = new Broadcaster(chain, new MemoryStore(), { policy });
  await b.submit(publicJob(f));
  await b.tick(f.payAddress);
  chain.mine();
  await b.tick(f.payAddress);
  chain.pay(script(f.payAddress), 2_000_000);
  const r2 = await continueJob(f, chain, { feeRate: 3 });
  await b.submit({ ...publicJob(r2), old: [] }); // the server drops `old`
  await b.tick(f.payAddress);
  chain.mine([r2.job!.steps.find((x) => x.kind === "split")!.txid]); // the old pieces stay in the mempool
  for (let n = 0; n < 4; n++) (await b.tick(f.payAddress), chain.mine());
  expect((await b.tick(f.payAddress)).status).toBe("done");
});

test("dust from a stranger does not make the job more expensive", async () => {
  const chain = new FakeChain();
  const { i, f } = make([900], { feeRate: 10 });
  chain.pay(script(f.payAddress), f.quote.total);
  for (let n = 0; n < 150; n++) chain.pay(script(f.payAddress), 330);
  expect(build(f, i.pieces, await chain.utxos(f.payAddress)).job!.steps[0]!.inputs).toHaveLength(1);
});

test("APIs that do not agree do not lead to a second full payment", async () => {
  const chain = new FakeChain();
  const { i, f: unpaid } = make(big);
  chain.pay(script(unpaid.payAddress), unpaid.quote.total);
  const f = build(unpaid, i.pieces, await chain.utxos(unpaid.payAddress));
  await chain.broadcast(f.job!.steps[0]!.hex);
  chain.mine();
  const late = Object.assign(Object.create(chain), { outspend: async () => ({ spent: false }) as const }); // this API does not know the fund tx
  const e = await continueJob(f, late, { feeRate: 1 }).catch((x) => x);
  expect(e).not.toBeInstanceOf(NeedFunds);
  expect(String(e)).toContain("do not agree");
});

test("the file from before the payment, used while the job runs: the rest looks like a payment that is too small", async () => {
  const chain = new FakeChain();
  const { i, f: unpaid } = make(big);
  chain.pay(script(unpaid.payAddress), unpaid.quote.total);
  expect(await startedBy(unpaid, chain, await chain.utxos(unpaid.payAddress))).toBeNull();
  const f = build(unpaid, i.pieces, await chain.utxos(unpaid.payAddress));
  await chain.broadcast(f.job!.steps[0]!.hex);
  chain.mine();
  const u = await chain.utxos(unpaid.payAddress);
  const p = paymentState(unpaid.quote, u);
  expect(p.state).toBe("under"); // /recover asks for `missing` here: nearly the full price again
  expect(p.missing).toBeGreaterThan(unpaid.quote.minimum * 0.9);
  expect(await startedBy(unpaid, chain, u)).toBe(f.job!.steps[0]!.txid); // the page must ask this first
});

test("limit: the file from before the payment can not find the manifest and page outputs", async () => {
  const chain = new FakeChain();
  const { i, f: unpaid } = make([900], { feeRate: 50 });
  chain.pay(script(unpaid.payAddress), unpaid.quote.total);
  const f = build(unpaid, i.pieces, await chain.utxos(unpaid.payAddress));
  for (const s of f.job!.steps.filter((x) => x.kind !== "manifest" && x.kind !== "page")) await chain.broadcast(s.hex);
  chain.mine();
  expect(await sweep(unpaid, chain, { feeRate: 1 })).toBeNull();
  expect((await sweep(f, chain, { feeRate: 1 }))!.value).toBeGreaterThan(10_000);
});

test("rates out of range never give a signed transaction that burns the coins", async () => {
  const chain = new FakeChain();
  const { i, f } = make([900]);
  chain.pay(script(f.payAddress), f.quote.total);
  const u = await chain.utxos(f.payAddress);
  for (const feeRate of [0, NaN, -1, Infinity, 100_000]) {
    expect(() => build(f, i.pieces, u, { feeRate })).toThrow();
    expect(() => createRecovery(input([900], { feeRate }))).toThrow();
    const s = await sweep(f, chain, { feeRate }).catch(() => null);
    expect(s).toBeNull();
  }
});

test("a rate of 100,000 sat/vB does not burn a rich job or a rich refund", async () => {
  const chain = new FakeChain();
  const { i, f: unpaid } = make([900]);
  chain.pay(script(unpaid.payAddress), 2_000_000_000);
  await expect(sweep(unpaid, chain, { feeRate: 100_000 })).rejects.toThrow("out of range");
  const f = build(unpaid, i.pieces, await chain.utxos(unpaid.payAddress));
  await chain.broadcast(f.job!.steps[0]!.hex);
  await chain.broadcast(f.job!.steps[1]!.hex);
  chain.mine([f.job!.steps[0]!.txid]);
  await expect(continueJob(f, chain, { feeRate: 100_000 })).rejects.toThrow("out of range");
});

test("an address that anyone can spend from is refused", () => {
  expect(() => addressToScript("bc1pfeessrawgf", "mainnet")).toThrow("not a valid");
});
