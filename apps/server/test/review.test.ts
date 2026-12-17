// Attacks on the server and on the browser logic that uses it. `test.failing` is an open bug in apps/web:
// when it is repaired, the test turns red. Then remove `.failing`.
import { expect, test } from "bun:test";
import { begin, blocks, pay, setup } from "../../web/test/kit";
import { checkQuote } from "../../web/src/lib/check";
import { LocalRecs } from "../../web/src/lib/store";
import { browser, MINT, ORD, quoteFor, readyModel, REFUND, wallet, world } from "./helpers";

const slowBody = () => {
  let end = () => undefined as void;
  const s = new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode("{")); end = () => c.close(); } });
  return { s, end: () => end() };
};

test("slow uploads from one address do not stop the paid job of another user", async () => {
  const w = world();
  const q = (await quoteFor(w, await readyModel(w))).j;
  const { job } = await browser(w, q);
  const bad = Array.from({ length: 5 }, slowBody);
  const open = bad.map((b) => w.req("/api/etch", { method: "POST", body: b.s, headers: { "content-type": "application/json", "content-length": "1000" }, ip: "198.51.100.7", duplex: "half" } as any));
  await Bun.sleep(20);
  const r = await Promise.race([w.post("/api/etch", { quoteId: q.id, job }), Bun.sleep(1500).then(() => ({ status: 0 }))]);
  bad.forEach((b) => { try { b.end(); } catch { /* refused before */ } });
  await Promise.all(open);
  expect(r.status).toBe(201);
});

test("a holder signature works one time, and one message is not good for another wallet", async () => {
  const w = world({ TOKEN_MINT: MINT });
  const [a, b] = [wallet(), wallet()];
  w.balances.set(a.address, 1e6);
  const c = (await w.post("/api/holder/challenge", { wallet: a.address })).j;
  const body = { wallet: a.address, signature: a.sign(c.message), nonce: c.nonce };
  expect((await w.post("/api/holder/verify", { ...body, wallet: b.address })).status).toBe(401);
  expect((await w.post("/api/holder/verify", body)).status).toBe(200);
  expect((await w.post("/api/holder/verify", body)).status).toBe(401);
});

test("limit: one holder session removes the fee for any person who has it", async () => {
  const w = world({ TOKEN_MINT: MINT });
  const a = wallet();
  w.balances.set(a.address, 1e6);
  const c = (await w.post("/api/holder/challenge", { wallet: a.address })).j;
  const { holderSession } = (await w.post("/api/holder/verify", { wallet: a.address, signature: a.sign(c.message) })).j;
  const modelId = await readyModel(w);
  for (let n = 1; n <= 20; n++) {
    const r = await w.req("/api/quote", { method: "POST", headers: { "content-type": "application/json" }, ip: `198.51.100.${n}`, body: JSON.stringify({ modelId, name: "x", ordinalsAddress: ORD, refundAddress: REFUND, holderSession }) });
    expect(((await r.json()) as any).quote.serviceFee).toBe(0);
  }
});

// ---------------------------------------------------------------- open bugs in apps/web

test.failing("WEB: a second payment after the job was signed is shown on the finished page", async () => {
  const k = await setup();
  const { etch, f } = await begin(k);
  await etch.refresh();
  pay(k.w, f.payAddress, f.quote.total);
  expect((await etch.refresh()).phase).toBe("writing");
  pay(k.w, f.payAddress, f.quote.total); // the user, or an exchange, pays again
  await blocks(k.w);
  const s = await etch.refresh();
  expect(["done", "final"]).toContain(s.phase);
  expect((await k.w.chain.utxos(f.payAddress)).length).toBe(1); // the sats are still there
  expect(s.payment?.received).toBe(f.quote.total);
});

test.failing("WEB: a late payment with extra sats is not burned at a rate that the user never accepted", async () => {
  const k = await setup();
  const { etch, f } = await begin(k);
  await etch.refresh();
  pay(k.w, f.payAddress, 2_000_000); // a round amount
  k.w.t.offset += 31 * 60_000;
  k.net.change = (p, j) => (p === "/api/fees" ? { ...j, rate: 500 } : j); // the highest rate that mergeFees gives
  await etch.refresh();
  const spent = (await etch.file())!.job?.steps.reduce((s, x) => s + x.fee, 0) ?? 0;
  expect(spent).toBeLessThanOrEqual(f.quote.minerFee + f.quote.buffer);
});

test.failing("WEB: a changed fee address is found", async () => {
  const k = await setup();
  const q = await k.api.quote(k.ask);
  const file = await k.api.file(k.modelId);
  const evil = { ...q, feeAddress: REFUND, input: { ...q.input, feeAddress: REFUND } };
  expect(() => checkQuote(k.ask, evil, file, "regtest")).toThrow();
});

test.failing("WEB: a changed engine id is found", async () => {
  const k = await setup();
  const q = await k.api.quote(k.ask);
  const file = await k.api.file(k.modelId);
  const id = "ab".repeat(32);
  const evil = JSON.parse(JSON.stringify(q).replaceAll(id, "cd".repeat(32)));
  expect(() => checkQuote(k.ask, evil, file, "regtest")).toThrow();
});

test.failing("WEB: localStorage (5 MB) holds the signed job of a 3 MB model after the payment", async () => {
  const k = await setup(3_000_000);
  const m = new Map<string, string>();
  const storage = { getItem: (a: string) => m.get(a) ?? null, removeItem: (a: string) => void m.delete(a), setItem: (a: string, v: string) => { if (v.length > 5_200_000) throw new Error("QuotaExceededError"); m.set(a, v); } } as unknown as Storage;
  k.deps.store = new LocalRecs(storage);
  const { etch, f } = await begin(k);
  await etch.refresh();
  pay(k.w, f.payAddress, f.quote.total);
  expect((await etch.refresh()).phase).toBe("writing");
});
