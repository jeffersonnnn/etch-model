import { describe, expect, test } from "bun:test";
import { importRecovery, paymentState } from "@etch/btc";
import { REFUND } from "../../server/test/helpers";
import { assertNoKey } from "../src/lib/api";
import { checkQuote, makeRecovery, Mismatch } from "../src/lib/check";
import { readFromChain, ReadError, type Source } from "../src/lib/chain";
import { Etch, startEtch } from "../src/lib/etch";
import { LocalJob } from "../src/lib/recover";
import { begin, blocks, N, pay, RAN, setup, type Kit } from "./kit";

const src = (name: string): Source => ({ name, url: (t) => `${name}:${t}` });
const chainFetch = (k: Kit, change: (name: string, txid: string, hex: string) => string = (_, __, h) => h) => async (u: string) => {
  const [name, txid] = u.split(":") as [string, string];
  const hex = await k.w.chain.txHex(txid);
  return hex ? new Response(change(name, txid, hex)) : new Response("", { status: 404 });
};
const refundOuts = async (k: Kit) => (await k.w.chain.utxos(REFUND)).reduce((s, u) => s + u.value, 0);

describe("the complete flow", () => {
  test("recovery file, payment, blocks, read back from the chain, and no key in any request", async () => {
    const k = await setup(5000);
    const { q, rec, etch, f } = await begin(k, false);
    expect((await etch.refresh()).phase).toBe("check_file");
    expect((await k.api.readQuote(q.id)).payAddress).toBeNull(); // no address at the server before the file check
    expect(await etch.confirmFile("{}")).toBe(false);
    expect(await etch.confirmFile(rec.file)).toBe(true);
    expect((await etch.refresh()).phase).toBe("pay");
    expect((await k.api.readQuote(q.id)).payAddress).toBe(f.payAddress);
    pay(k.w, f.payAddress, f.quote.total, false); // not in a block is enough
    expect((await etch.refresh()).phase).toBe("writing");
    await blocks(k.w);
    const s = await etch.refresh();
    expect(["done", "final"]).toContain(s.phase);
    expect(s.view!.pieces.every((p) => p.state === "in_block" && p.height)).toBe(true);
    const r = await readFromChain(s.view!.manifest.inscriptionId!, [src("a")], { fetch: chainFetch(k) });
    expect(r.bytes).toEqual(await k.api.file(k.modelId));
    expect(r.boxes.map((b) => b.state)).toEqual(["ok", "ok"]);
    expect(k.out.join("\n")).not.toContain(f.key);
    expect((await k.store.get(q.id))!.etch).toBeUndefined();
  });
  test("a reload at every step continues", async () => {
    const k = await setup();
    const { q, f } = await begin(k);
    const again = () => new Etch(k.deps, q.id);
    expect((await again().refresh()).phase).toBe("pay");
    pay(k.w, f.payAddress, f.quote.total);
    // The browser closes between "signed and saved" and "sent".
    const real = k.api.submit;
    k.api.submit = async () => { throw new Error("closed"); };
    expect((await again().refresh()).phase).toBe("sending");
    expect((await k.store.get(q.id))!.rev).toBe(0);
    k.api.submit = real;
    expect((await again().refresh()).phase).toBe("writing");
    await blocks(k.w);
    expect(["done", "final"]).toContain((await again().refresh()).phase);
  });
  test("another browser shows the progress, and needs the file only when it must sign", async () => {
    const k = await setup();
    const { q, f, rec, etch } = await begin(k);
    await etch.refresh();
    const other = await setup();
    const b = new Etch({ ...k.deps, store: other.store }, q.id);
    expect((await b.refresh()).phase).toBe("no_key");
    await expect(b.importFile("nonsense")).rejects.toThrow();
    await b.importFile(rec.file);
    expect((await b.refresh()).phase).toBe("pay");
    const wrong = await begin(other);
    await expect(b.importFile(wrong.rec.file)).rejects.toThrow("another etch");
    pay(k.w, f.payAddress, f.quote.total);
    expect((await b.refresh()).phase).toBe("writing"); // no copy of the model there: it comes from the server again
  });
});

describe("money", () => {
  test("underpayment, then the exact top-up", async () => {
    const k = await setup();
    const { etch, f } = await begin(k);
    pay(k.w, f.payAddress, 2000);
    const s = await etch.refresh();
    expect(s.phase).toBe("under");
    expect(s.funds!.missing).toBe(paymentState(f.quote, await k.w.chain.utxos(f.payAddress)).missing);
    pay(k.w, f.payAddress, s.funds!.missing);
    let t = await etch.refresh();
    if (t.phase === "need_funds") { pay(k.w, f.payAddress, t.funds!.missing); t = await etch.refresh(); }
    expect(t.phase).toBe("writing");
    await blocks(k.w);
    expect(["done", "final"]).toContain((await etch.refresh()).phase);
  });
  test("an overpayment comes back to the refund address", async () => {
    const k = await setup();
    const { etch, f } = await begin(k);
    pay(k.w, f.payAddress, f.quote.total + 50_000);
    expect((await etch.refresh()).phase).toBe("writing");
    await blocks(k.w);
    expect(await refundOuts(k)).toBeGreaterThan(50_000);
  });
  test("a price that ended: nothing paid, paid late, and paid late with a higher rate", async () => {
    const k = await setup();
    const { etch, f } = await begin(k);
    await etch.refresh();
    k.w.t.offset = 31 * 60_000;
    expect((await etch.refresh()).phase).toBe("expired");
    pay(k.w, f.payAddress, f.quote.minimum);
    k.net.change = (p, b) => (p === "/api/fees" ? { ...b, rate: f.quote.feeRate * 3 } : b);
    const s = await etch.refresh();
    expect(s.phase).toBe("price_rose");
    expect(s.funds!.missing).toBeGreaterThan(0);
    expect((await etch.signAtOldRate()).phase).toBe("writing");
  });
  test("refund before the job is signed, also with the file from before the payment", async () => {
    const k = await setup();
    const { etch, f } = await begin(k);
    expect((await etch.planRefund(1)).sweep).toBeNull();
    pay(k.w, f.payAddress, 2500);
    const plan = (await etch.planRefund(1)).sweep!;
    expect(plan.value).toBe(2500 - plan.fee);
    await etch.applyRefund(plan);
    expect(await refundOuts(k)).toBe(plan.value);
    expect((await etch.refresh()).phase).toBe("refunded");
  });
  test("take the coins back while the job runs", async () => {
    const k = await setup();
    const { etch, f } = await begin(k);
    pay(k.w, f.payAddress, f.quote.total);
    await etch.refresh();
    const plan = (await etch.planRefund(5)).sweep!;
    expect(plan.value).toBeGreaterThan(0);
    await etch.applyRefund(plan);
    // The fake chain has no fee rule for replacements. On a real node the refund wins, because it pays more than all it removes.
    k.w.chain.mine();
    await blocks(k.w);
    expect((await etch.refresh()).phase).toBe("refunded");
    expect(await refundOuts(k)).toBe(plan.value);
  });
  test("raise the fee: the cost first, then a new revision. Too high a rate asks for an exact top-up", async () => {
    const k = await setup(200_000);
    const { q, etch, f } = await begin(k);
    pay(k.w, f.payAddress, f.quote.total);
    await etch.refresh();
    expect((await etch.planRaise(f.quote.feeRate)).kind).toBe("same");
    const high = await etch.planRaise(200);
    expect(high.kind).toBe("funds");
    const p = await etch.planRaise(f.quote.feeRate * 1.05);
    if (p.kind !== "signed") throw new Error(p.kind);
    expect(p.extra).toBeGreaterThan(0);
    expect((await k.store.get(q.id))!.rev).toBe(0); // looking costs nothing
    expect((await etch.applyRaise(p)).phase).toBe("writing");
    expect((await k.store.get(q.id))!.rev).toBe(1);
    await expect(etch.applyRaise(p)).rejects.toThrow("changed");
    // The exact amount, as the page shows it, is enough. First it waits for a block.
    const more = await etch.planRaise(200);
    if (more.kind !== "funds") throw new Error(more.kind);
    const coin = pay(k.w, f.payAddress, more.missing, false);
    expect(await etch.planRaise(200)).toMatchObject({ kind: "funds", waiting: true });
    k.w.chain.mine([coin.txid]);
    expect((await etch.planRaise(200)).kind).toBe("signed");
    await blocks(k.w);
    expect(["done", "final"]).toContain((await etch.refresh()).phase);
  });
  test("needs_browser: the wallet replaced its payment, and the browser signs again by itself", async () => {
    const k = await setup();
    const { q, etch, f } = await begin(k);
    const first = pay(k.w, f.payAddress, f.quote.total, false);
    await etch.refresh();
    k.w.chain.drop(first.txid);
    for (const id of [...k.w.chain.sent]) k.w.chain.drop(id);
    pay(k.w, f.payAddress, f.quote.total);
    for (let i = 0; i < 8; i++) await k.w.etches.tickAll();
    expect((await k.api.etch(q.id)).status).toBe("needs_browser");
    const nofile = new Etch({ ...k.deps, store: (await setup()).store }, q.id);
    expect((await nofile.refresh()).phase).toBe("needs_file");
    expect((await etch.refresh()).phase).toBe("writing");
    await blocks(k.w);
    expect(["done", "final"]).toContain((await etch.refresh()).phase);
  });
  test("the server is down: finish with the file and the chain only", async () => {
    const k = await setup();
    const { q, etch, f, rec } = await begin(k);
    pay(k.w, f.payAddress, f.quote.total);
    const model = await k.api.file(k.modelId);
    k.net.down = true;
    expect((await etch.refresh()).phase).not.toBe("missing");
    const j = LocalJob.open(rec.file, () => k.w.chain);
    await expect(j.sign(model.slice(1))).rejects.toThrow("match");
    expect((await j.sign(model)).kind).toBe("signed");
    for (let i = 0; i < 8; i++) { await j.tick(); k.w.chain.mine(); }
    const r = await j.tick();
    expect(["done", "final"]).toContain(r.status);
    expect(importRecovery((await k.store.get(q.id))!.file).payAddress).toBe(j.file.payAddress);
    expect((await readFromChain(r.manifest.inscriptionId, [src("a")], { fetch: chainFetch(k) })).bytes).toEqual(model);
  });
});

describe("a server or an API that lies", () => {
  test("every change in the quote stops the job before a key exists", async () => {
    const k = await setup();
    const q = await k.api.quote(k.ask);
    const file = await k.api.file(k.modelId);
    expect(checkQuote(k.ask, q, file, N).quote.total).toBe(q.quote.total);
    const bad: [string, (x: any) => void][] = [
      ["total", (x) => (x.quote.total += 1)], ["fee line", (x) => (x.quote.lines.pieces[0].fee += 10)], ["refund address", (x) => (x.input.refundAddress = x.input.feeAddress)],
      ["ordinals address", (x) => (x.input.ordinalsAddress = x.input.feeAddress)], ["network", (x) => (x.network = "mainnet")], ["name", (x) => (x.input.meta.name = "Other")],
      ["rate", (x) => (x.input.feeRate = 50)], ["end time", (x) => (x.expiresAt += 1e9)], ["shown fee address", (x) => (x.feeAddress = k.ask.refundAddress)],
      ["other model", (x) => (x.modelId = "0".repeat(32))],
    ];
    for (const [name, change] of bad) {
      const x = structuredClone(q);
      change(x);
      expect(() => checkQuote(k.ask, x, file, N), name).toThrow(Mismatch);
    }
    expect(() => makeRecovery(k.ask, q, file.slice(1), N)).toThrow(Mismatch);
    const flipped = file.slice(); flipped[700]! ^= 1;
    expect(() => makeRecovery(k.ask, q, flipped, N)).toThrow("the model file");
  });
  test("a quote that agrees with itself but breaks our own rules is refused too", async () => {
    const k = await setup();
    const { quote: realQuote } = await import("@etch/btc");
    const q = await k.api.quote(k.ask);
    const file = await k.api.file(k.modelId);
    for (const more of [{ serviceFee: { percent: 90, min: 3000 } }, { serviceFee: { percent: 15, min: 90_000 } }, { postage: 9000 }, { bufferPercent: 400 }, { minBuffer: 500_000 }]) {
      const input = { ...q.input, ...more };
      const full = realQuote({ ...input, pieces: q.pieces.map((p) => ({ size: p.size, contentType: q.pieceType })) });
      expect(() => checkQuote(k.ask, { ...q, input, quote: full }, file, N)).toThrow(Mismatch);
    }
  });
  test("another payment address from the server stops the page", async () => {
    const k = await setup();
    const { etch, q } = await begin(k);
    await etch.refresh();
    k.net.change = (p, b) => (p === `/api/etch/${q.id}` ? { ...b, payAddress: REFUND } : b);
    expect((await etch.refresh()).phase).toBe("mismatch");
  });
  test("a changed piece: the next API helps, and without one nothing runs", async () => {
    const k = await setup();
    const { etch, f } = await begin(k);
    pay(k.w, f.payAddress, f.quote.total);
    await etch.refresh();
    await blocks(k.w);
    const v = (await etch.refresh()).view!;
    const piece = v.pieces[0]!.txid!;
    const flip = (h: string) => h.slice(0, 800) + (h[800] === "0" ? "1" : "0") + h.slice(801);
    const liar = (name: string, t: string, h: string) => (name === "bad" && t === piece ? flip(h) : h);
    const ok = await readFromChain(v.manifest.inscriptionId!, [src("bad"), src("good")], { fetch: chainFetch(k, liar) });
    expect(ok.boxes[1]).toMatchObject({ state: "ok", source: "good" });
    const states: string[] = [];
    const e = await readFromChain(v.manifest.inscriptionId!, [src("bad")], { fetch: chainFetch(k, liar), onBox: (b) => b.kind === "piece" && states.push(b.state) }).catch((x) => x);
    expect(e).toBeInstanceOf(ReadError);
    expect(e.kind).toBe("hash");
    expect(states.at(-1)).toBe("failed");
    const none = await readFromChain(v.manifest.inscriptionId!, [src("x")], { fetch: async () => new Response("", { status: 404 }) }).catch((x) => x);
    expect(none.kind).toBe("network");
  });
  test("the last wall: a body with a key is never sent", async () => {
    const k = await setup();
    const { f } = await begin(k);
    expect(() => assertNoKey({ quoteId: "x", job: f })).toThrow("private key");
    const n = k.out.length;
    await expect(k.api.submit("x", f as never)).rejects.toThrow("private key");
    expect(k.out.length).toBe(n);
    await expect(startEtch(k.deps, k.ask, { ...(await k.api.quote(k.ask)), quote: { ...f.quote, total: 1 } }, await k.api.file(k.modelId), N, RAN)).rejects.toThrow(Mismatch);
  });
});
