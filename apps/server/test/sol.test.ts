import { afterEach, beforeEach, expect, test } from "bun:test";
import { base58 } from "@scure/base";
import { addressToScript } from "@etch/btc";
import { payAddressOf, xonlyOf } from "../../../packages/btc/src/keys";
import { FakeChain } from "../../../packages/btc/test/fake-chain";
import { SolPay as WebSol, solText, transfer, type Keep } from "../../web/src/lib/sol";
import { createApp } from "../src/app";
import { transferBytes } from "../src/sol";
import { quoteFor, readyModel, wallet, world, type World } from "./helpers";

const addr = (n: number) => payAddressOf(xonlyOf(n.toString(16).padStart(64, "0")), "mainnet");
const ON = { NETWORK: "mainnet", MAINNET_ENABLE: "1", FEE_ADDRESS: addr(4), ENGINE_ID_MAINNET: `${"ab".repeat(32)}i0`, SOL_PAY_ENABLE: "1", SOLANA_RPC: "http://rpc" };
const user = wallet().address;

/** A fake 1Click and a fake Solana. `real` counts the quotes that are not dry. */
function provider() {
  const p = {
    down: false, rpcErr: null as unknown, real: 0, asks: [] as any[], sims: 0, change: (_: any) => {}, reply: null as null | { status: number; j: any },
    swaps: new Map<string, any>(),
    fetch: (async (input: string | URL, init?: RequestInit) => {
      const u = new URL(String(input));
      if (u.host === "rpc") {
        p.sims++;
        return Response.json({ result: { value: { err: p.rpcErr, logs: [], replacementBlockhash: { blockhash: base58.encode(new Uint8Array(32).fill(9)), lastValidBlockHeight: 1 } } } });
      }
      if (u.host !== "1click.chaindefuser.com") return w.net.hf(u);
      if (p.down) throw new TypeError("down");
      if (u.pathname === "/v0/status") {
        const s = p.swaps.get(u.searchParams.get("depositAddress")!);
        return s ? Response.json(s) : Response.json({ message: "not found" }, { status: 404 });
      }
      const a = JSON.parse(String(init!.body));
      p.asks.push(a);
      if (!a.dry) p.real++;
      if (p.reply) return Response.json(p.reply.j, { status: p.reply.status });
      const depositAddress = wallet().address;
      const min = Number(a.amount) * 8700;
      const r = {
        quoteRequest: { ...a, depositMode: "SIMPLE", appFees: [] }, signature: "ed25519:x", timestamp: "t", correlationId: "c",
        quote: { amountIn: String(Math.round(min * 1.01)), minAmountIn: String(min), amountInUsd: "11", amountOut: a.amount, minAmountOut: a.amount, amountOutUsd: "10", timeEstimate: 465, refundFee: "174840", withdrawFee: "1900", depositAddress, deadline: a.deadline, timeWhenInactive: a.deadline },
      };
      p.change(r);
      p.swaps.set(r.quote.depositAddress, { status: "PENDING_DEPOSIT", swapDetails: {} });
      return Response.json(r, { status: 201 });
    }) as typeof fetch,
  };
  return p;
}
let w: World, p: ReturnType<typeof provider>, stop: (() => void)[] = [];
async function start(env: Record<string, string> = {}) {
  w = world({ ...ON, ...env }, { chain: new FakeChain("mainnet") });
  p = provider();
  const hf = w.net.hf;
  // The fee routes of the first world keep their fake answers; the provider gets the rest.
  const old = w;
  const s = createApp(w.cfg, { chain: w.chain, now: () => Date.now() + w.t.offset, fetch: (async (i: any, o: any) => {
    const u = new URL(String(i));
    if (u.host === "rpc" || u.host === "1click.chaindefuser.com") return p.fetch(i, o);
    if (u.pathname.endsWith("/prices")) return Response.json({ USD: 50_000 });
    if (u.pathname.endsWith("/fee-estimates")) return Response.json({ "1": 2, "3": 1.5, "6": 1.2, "144": 1 });
    if (u.pathname.includes("/v1/fees/")) return Response.json({ fastestFee: 3, halfHourFee: 2, hourFee: 1, economyFee: 1 });
    return hf(u);
  }) as typeof fetch });
  const req = (path: string, init: RequestInit = {}) => s.app.fetch(new Request(`http://localhost${path}`, init), { ip: "203.0.113.9" });
  const json = async (r: Response | Promise<Response>) => ({ status: (await r).status, j: (await (await r).json()) as any });
  w = { ...old, ...s, req, get: (x: string) => json(req(x)), post: (x: string, b: unknown) => json(req(x, { method: "POST", body: JSON.stringify(b), headers: { "content-type": "application/json" } })) } as World;
  w.upload = async (files) => {
    const f = new FormData();
    for (const [field, name, data] of files) f.append(field, new Blob([data as any]), name);
    const made = new Response(f);
    const type = made.headers.get("content-type")!;
    const raw = await made.arrayBuffer();
    return json(req("/api/models", { method: "POST", body: raw, headers: { "content-type": type, "content-length": String(raw.byteLength) } }));
  };
  stop.push(() => { s.stop(); old.stop(); });
}
async function priced(pay: string | null = addr(7)) {
  const q = (await quoteFor(w, await readyModel(w), { ordinalsAddress: addr(2), refundAddress: addr(3) })).j;
  expect(q.id).toMatch(/^[0-9a-f]{32}$/);
  if (pay) expect((await w.post(`/api/quote/${q.id}/address`, { payAddress: pay })).status).toBe(200);
  return q;
}
const memory = (): Keep => { const m = new Map<string, string>(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }; };
const web = (q: any, keep = memory()) => new WebSol({ id: q.id, expect: { payAddress: addr(7), sats: q.quote.total }, keep, now: () => Date.now() + w.t.offset, fetch: async (path, init) => w.req(path, { ...init, signal: undefined as never }) });
const set = (deposit: string, status: string, swapDetails: object = {}) => { p.swaps.set(deposit, { status, swapDetails }); w.t.offset += 6000; };
const signer = (o: { fail?: unknown } = {}) => { const s = { address: user, sent: [] as Uint8Array[], send: async (tx: Uint8Array) => { if (o.fail) throw o.fail; s.sent.push(tx); return "sig"; } }; return s; };

beforeEach(() => start());
afterEach(() => { stop.splice(0).forEach((f) => f()); });

test("success: exact output to the user's address, refund to the user's wallet, then the bitcoin", async () => {
  const q = await priced();
  const s = web(q);
  expect(await s.available()).toBe(true);
  const v = await s.quote(user);
  expect(p.asks[0]).toMatchObject({ dry: false, swapType: "EXACT_OUTPUT", amount: String(q.quote.total), recipient: addr(7), recipientType: "DESTINATION_CHAIN", refundTo: user, refundType: "ORIGIN_CHAIN", depositType: "ORIGIN_CHAIN" });
  expect(Date.parse(p.asks[0].deadline)).toBeLessThanOrEqual(q.expiresAt);
  expect(v).toMatchObject({ state: "waiting", btcOut: q.quote.total, refundTo: user, payAddress: addr(7) });
  expect(solText(v)).toMatchObject({ title: `Send exactly ${v.sol} SOL`, canPay: true });
  const mine = signer();
  const r = await s.pay(mine);
  expect(r.signature).toBe("sig");
  expect(p.sims).toBe(1);
  expect(Buffer.from(mine.sent[0]!).equals(Buffer.from(transferBytes(user, v.deposit, v.lamports, new Uint8Array(32).fill(9))))).toBe(true);
  await expect(s.pay(mine)).rejects.toThrow("Do not pay again");
  set(v.deposit, "PROCESSING");
  expect((await s.status())!.state).toBe("swapping");
  set(v.deposit, "SUCCESS", { refundedAmount: "900000", destinationChainTxHashes: [{ hash: "cd".repeat(32), explorerUrl: "javascript:x" }] });
  expect(await s.status()).toMatchObject({ state: "sent", refundedLamports: 900000, btcTxid: "cd".repeat(32) });
  w.chain.pay(addressToScript(addr(7), "mainnet"), v.btcOut);
  expect((await w.get(`/api/address/${addr(7)}/utxos`)).j.payment.state).toBe("ok");
  expect((await w.post("/api/sol/quote", { id: q.id, wallet: user })).j.code).toBe("sol_running");
  expect(p.real).toBe(1);
});

test("the two builders make the same transfer, and the server tests no other one", async () => {
  const q = await priced();
  const v = (await w.post("/api/sol/quote", { id: q.id, wallet: user })).j;
  const hash = base58.encode(new Uint8Array(32).fill(5));
  for (const n of [1, v.lamports, 2 ** 40 + 3]) expect(transfer(user, v.deposit, n, hash)).toEqual(transferBytes(user, v.deposit, n, base58.decode(hash)));
  const check = (tx: Uint8Array) => w.post("/api/sol/check", { id: q.id, deposit: v.deposit, tx: Buffer.from(tx).toString("base64") });
  expect((await check(transfer(user, wallet().address, v.lamports, hash))).j.code).toBe("bad_tx");
  expect((await check(transfer(user, v.deposit, v.lamports + 1, hash))).j.code).toBe("bad_tx");
  expect(p.sims).toBe(0);
  p.rpcErr = { InstructionError: [0, { Custom: 1 }] };
  expect((await check(transfer(user, v.deposit, v.lamports, hash))).j).toMatchObject({ code: "sol_funds" });
  p.rpcErr = "BlockhashNotFound";
  expect((await check(transfer(user, v.deposit, v.lamports, hash))).j).toMatchObject({ code: "sol_test" });
});

test("a simulation that fails never opens the wallet", async () => {
  const s = web(await priced());
  await s.quote(user);
  p.rpcErr = "AccountNotFound";
  const mine = signer();
  await expect(s.pay(mine)).rejects.toThrow("enough SOL");
  expect(mine.sent.length).toBe(0);
  expect(s.rec()!.asked).toBeUndefined();
});

test("expired quote: no payment after the sign time, and a new quote only when nothing arrived", async () => {
  const q = await priced();
  const s = web(q);
  const v = await s.quote(user);
  expect((await s.quote(user)).deposit).toBe(v.deposit); // a second click gives the same one
  w.t.offset += 5 * 60_000 + 1;
  const mine = signer();
  await expect(s.pay(mine)).rejects.toThrow("too old");
  expect((await w.post("/api/sol/check", { id: q.id, deposit: v.deposit, tx: "" })).j.code).toBe("expired");
  expect(solText((await s.status())!, false, Date.now() + w.t.offset).canPay).toBe(false);
  expect((await s.quote(user)).deposit).not.toBe(v.deposit);
  w.t.offset += 10 * 60_000;
  expect((await w.post("/api/sol/quote", { id: q.id, wallet: user })).j.code).toBe("expired"); // the bitcoin price ends too soon
  w.t.offset += 20 * 60_000;
  expect((await w.get(`/api/sol/status/${q.id}`)).j.state).toBe("expired");
  expect(mine.sent.length).toBe(0);
});

test("under-deposit, then the refund", async () => {
  const s = web(await priced());
  const v = await s.quote(user);
  await s.pay(signer());
  set(v.deposit, "INCOMPLETE_DEPOSIT", { depositedAmount: "5" });
  expect(await s.status()).toMatchObject({ state: "short", refundDue: false });
  expect((await w.post("/api/sol/quote", { id: v.id, wallet: user })).j.code).toBe("sol_running");
  w.t.offset += 21 * 60_000;
  const due = (await s.status())!;
  expect(due.refundDue).toBe(true);
  expect(solText(due, true).text).toContain("Do not send the rest");
  set(v.deposit, "REFUNDED", { refundedAmount: String(v.lamports - v.refundFee), refundReason: "PARTIAL_DEPOSIT" });
  expect(await s.status()).toMatchObject({ state: "refunded", refundedLamports: v.lamports - v.refundFee, refundReason: "PARTIAL_DEPOSIT" });
});

test("refund: the visitor can ask for a new quote", async () => {
  const s = web(await priced());
  const v = await s.quote(user);
  await s.pay(signer());
  set(v.deposit, "FAILED");
  expect((await s.status())!.state).toBe("failed");
  set(v.deposit, "REFUNDED", { refundedAmount: "100" });
  const back = (await s.status())!;
  expect(solText(back, true)).toMatchObject({ title: "Your SOL came back", end: true });
  expect((await s.quote(user)).deposit).not.toBe(v.deposit);
});

test("provider down: no quote, and the last known state stays", async () => {
  const q = await priced();
  p.down = true;
  expect(await w.post("/api/sol/quote", { id: q.id, wallet: user })).toMatchObject({ status: 502, j: { code: "sol_down" } });
  p.down = false;
  const v = (await w.post("/api/sol/quote", { id: q.id, wallet: user })).j;
  set(v.deposit, "PROCESSING");
  expect((await w.get(`/api/sol/status/${q.id}`)).j).toMatchObject({ state: "swapping", stale: false });
  p.down = true;
  w.t.offset += 6000;
  expect((await w.get(`/api/sol/status/${q.id}`)).j).toMatchObject({ state: "swapping", stale: true });
  // No answer about the old swap: no second deposit address.
  expect((await w.post("/api/sol/quote", { id: q.id, wallet: wallet().address })).status).toBe(502);
  expect(p.real).toBe(1);
});

test("a quote that does not agree with what we asked is refused", async () => {
  const q = await priced();
  const bad: ((r: any) => void)[] = [
    (r) => (r.quoteRequest.recipient = addr(8)), (r) => (r.quoteRequest.refundTo = wallet().address), (r) => (r.quote.minAmountOut = String(q.quote.total - 1)), (r) => (r.quote.depositAddress = user),
    (r) => (r.quote.depositMemo = "1"), (r) => (r.quote.amountInUsd = "40"), (r) => (r.quote.amountIn = "1e9"), (r) => (r.quoteRequest.deadline = "2030-01-01T00:00:00.000Z"), (r) => delete r.quote, (r) => (r.quoteRequest.appFees = [{ recipient: "x", fee: 1 }]),
  ];
  for (const f of bad) {
    p.change = (r) => { const d = r.quote.depositAddress; f(r); r.quote ??= {}; r.quote.depositAddress ??= d; };
    expect((await w.post("/api/sol/quote", { id: q.id, wallet: user })).j.code).toBe("sol_bad_quote");
  }
  p.reply = { status: 400, j: { message: "Amount is too low for bridge, try at least 6400" } };
  expect((await w.post("/api/sol/quote", { id: q.id, wallet: user })).j.code).toBe("sol_small");
  expect((await w.get(`/api/sol/status/${q.id}`)).j.code).toBe("no_swap");
});

test("the browser refuses a quote with another address, refund wallet or amount", async () => {
  const q = await priced();
  for (const change of [{ payAddress: addr(9) }, { refundTo: addr(9) }, { btcOut: 1 }, { sol: "0.1" }, { deposit: "x" }]) {
    const s = new WebSol({ id: q.id, expect: { payAddress: addr(7), sats: q.quote.total }, keep: memory(), fetch: async (path, init) => { const r = await w.req(path, { ...init, signal: undefined as never }); return Response.json({ ...(await r.json() as object), ...change }, { status: r.status }); } });
    await expect(s.quote(user)).rejects.toThrow("The SOL quote is wrong");
    }
});

test("a wallet that says no may try again. A wallet error that is not clear may not", async () => {
  const s = web(await priced());
  await s.quote(user);
  const no = async (fail: unknown) => s.pay(signer({ fail })).catch((e) => e.code);
  expect(await no({ code: 4001, message: "User rejected the request." })).toBe("rejected");
  expect(await no(new Error("timeout"))).toBe("unknown");
  expect(await no(new Error("timeout"))).toBe("asked");
  expect(await s.quote(user).catch((e) => e.code)).toBe("asked");
});

test("only a stored quote with a pay address and a real wallet, and only the missing sats", async () => {
  const q = await priced(null);
  expect((await w.post("/api/sol/quote", { id: "0".repeat(32), wallet: user })).status).toBe(404);
  expect((await w.post("/api/sol/quote", { id: q.id, wallet: user })).j.code).toBe("no_address");
  await w.post(`/api/quote/${q.id}/address`, { payAddress: addr(7) });
  for (const bad of [null, "x", addr(2), {}]) expect((await w.post("/api/sol/quote", { id: q.id, wallet: bad })).j.code).toBe("bad_wallet");
  expect(p.real).toBe(0);
  w.chain.pay(addressToScript(addr(7), "mainnet"), 1000);
  const v = (await w.post("/api/sol/quote", { id: q.id, wallet: user })).j;
  expect(v.btcOut).toBeGreaterThanOrEqual(q.quote.total - 1000);
  // The public link does not show the wallet.
  expect((await w.get(`/api/sol/status/${q.id}`)).j.refundTo).toBe(`${user.slice(0, 4)}...${user.slice(-4)}`);
  w.chain.pay(addressToScript(addr(7), "mainnet"), v.btcOut);
  w.t.offset += 6000;
  expect((await w.post("/api/sol/check", { id: q.id, deposit: v.deposit, tx: Buffer.from(transfer(user, v.deposit, v.lamports, "1".repeat(32))).toString("base64") })).j.code).toBe("paid");
});

test("switched off: each missing setting closes all routes, and the provider gets no call", async () => {
  for (const env of <Record<string, string>[]>[{ SOL_PAY_ENABLE: "" }, { SOL_PAY_ENABLE: "true" }, { NETWORK: "testnet4" }, { MAINNET_ENABLE: "" }, { SOLANA_RPC: "" }]) {
    await start(env);
    const id = "a".repeat(32);
    for (const r of [await w.post("/api/sol/quote", { id, wallet: user }), await w.post("/api/sol/check", { id }), await w.get(`/api/sol/status/${id}`)]) expect(r).toMatchObject({ status: 404, j: { code: "sol_off" } });
    expect(p.asks.length).toBe(0);
    expect(await web({ id, quote: { total: 1 } }).available()).toBe(false);
  }
});
