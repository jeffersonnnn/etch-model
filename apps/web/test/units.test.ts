import { afterEach, expect, test } from "bun:test";
import { ed25519 } from "../../server/node_modules/@noble/curves/ed25519.js";
import { payAddressOfTest, quote, realFor } from "../scripts/bird-quote";
import { copy } from "../src/content/copy";
import { hubRepo, sortFiles } from "../src/lib/files";
import { bip21, btc, fill } from "../src/lib/format";
import { priceOf } from "../src/lib/price";
import { Runner, type WorkerLike } from "../src/lib/runner";
import { samplePrompt, steps } from "../src/lib/stages";
import { guard, MemoryRecs, type Rec } from "../src/lib/store";
import { btcWallets } from "../src/lib/wallet/btc";
import { solWallets } from "../src/lib/wallet/solana";
import { webLink } from "../src/lib/network";

test("the home page price is the real quote at every rate", () => {
  for (const bytes of [75_000, 155_946, 900_000])
    for (const rate of [0.5, 1, 1.19, 7.3, 80]) {
      const q = realFor(bytes, payAddressOfTest, rate);
      const p = priceOf(quote(bytes, payAddressOfTest), rate);
      expect([p.miner, p.service, p.postage, p.buffer, p.total]).toEqual([q.minerFee, q.serviceFee, q.postage, q.buffer, q.total]);
    }
});
test("amounts for a wallet are exact", () => {
  expect(btc(1)).toBe("0.00000001");
  expect(btc(123_456_789)).toBe("1.23456789");
  expect(btc(2_100_000_000_000_000)).toBe("21000000.00000000");
  expect(() => btc(1.5)).toThrow();
  expect(bip21("tb1x", 42_000)).toBe("bitcoin:tb1x?amount=0.00042000");
  expect(fill("{A} {B}", { A: "{B}", B: "$&" })).toBe("{B} $&");
});
test("files and links", () => {
  const f = (...n: string[]) => sortFiles(n.map((x) => new File(["x"], x)));
  expect(f("stories.bin")).toMatchObject({ files: { model: [{ name: "stories.bin" }] } });
  expect(f("tok512.bin", "stories.bin")).toMatchObject({ files: { tokenizer: { name: "tok512.bin" } } });
  expect(f("model.safetensors", "config.json", "tokenizer.json")).toHaveProperty("files");
  expect(f("model.safetensors")).toEqual({ problem: "need_config" });
  expect(f("model.safetensors", "config.json")).toEqual({ problem: "need_tokenizer" });
  expect(f("model.pt")).toMatchObject({ problem: "pickle" });
  expect(f("a.bin", "b.bin")).toEqual({ problem: "mixed" });
  expect(hubRepo("https://huggingface.co/karpathy/tinyllamas/tree/main")).toBe("karpathy/tinyllamas");
  expect(hubRepo("roneneldan/TinyStories-1M")).toBe("roneneldan/TinyStories-1M");
  expect(hubRepo("https://evil.example/a/b")).toBeNull();
  expect(hubRepo("huggingface.co/datasets/a/b")).toBeNull();
  expect(webLink("javascript:alert(1)")).toBeNull();
});
test("press lines become plain words", () => {
  const m = { id: "x", repo: null, reason: null, file: null, report: null, state: "pressing" as const, stages: [{ stage: "loaded", params: 260032, layers: 5 }, { stage: "text", chosen: "stories" }, { stage: "tried", ok: true, bytes: 90000 }, { stage: "tried", ok: false, bytes: 10 }, { stage: "<b>" }] };
  const s = steps(m);
  expect(s.map((x) => x.id)).toEqual(["loaded", "text", "tried"]);
  expect(s[2]).toMatchObject({ state: "now", text: "Tried 2 ways to pack it. The smallest that still reads well is 90,000 bytes." });
  expect(samplePrompt(m)).toBe("Once upon a time");
  expect(steps({ ...m, state: "queued", position: 3, stages: [] })[0]!.text).toContain("2");
});
test("the store keeps the newest revision and one key for each job", async () => {
  const r: Rec = { id: "a", modelId: "m", network: "testnet4", name: "n", createdAt: 1, payAddress: "p", file: "new", rev: 2, checked: true, savedRev: 0 };
  expect(guard(r, { ...r, file: "old", rev: 1, savedRev: 2 })).toMatchObject({ file: "new", rev: 2, savedRev: 2 });
  expect(() => guard(r, { ...r, payAddress: "q" })).toThrow();
  const s = new MemoryRecs();
  await s.update("a", () => ({ ...r, etch: new Uint8Array([1]) }));
  expect((await s.list())[0]!.etch).toEqual(new Uint8Array([1]));
});
test("the runner shows tokens of the newest prompt only", async () => {
  const sent: any[] = [];
  const w: WorkerLike = { postMessage: (m) => void sent.push(m), terminate() {}, onmessage: null, onerror: null };
  const say = (data: unknown) => w.onmessage!({ data } as MessageEvent);
  const r = new Runner(() => w);
  const load = r.load(new Uint8Array(3));
  say({ t: "ready", params: 5, bytes: 3 });
  expect(await load).toMatchObject({ params: 5 });
  const got: string[] = [];
  const one = r.run("a", { onText: (t) => got.push(t) });
  const two = r.run("b", { onText: (t) => got.push(t) });
  say({ t: "text", run: 1, text: "old" });
  say({ t: "text", run: 2, text: "new" });
  say({ t: "end", run: 2, tokens: 1, ms: 1, stopped: false });
  expect((await one).stopped).toBe(true);
  expect((await two).text).toBe("new");
  expect(got).toEqual(["new"]);
});

const g = globalThis as any;
afterEach(() => { for (const k of ["XverseProviders", "unisat", "LeatherProvider", "solana"]) delete g[k]; });
const by = (id: string) => btcWallets.find((w) => w.id === id)!;
const T = "ab".repeat(32);
test("wallets get a normal payment on the right network, in the shape of their docs", async () => {
  const calls: [string, any][] = [];
  let net = "Mainnet";
  g.XverseProviders = { BitcoinProvider: { request: async (m: string, p: any) => {
    calls.push([m, p]);
    if (m === "wallet_changeNetwork") net = p.name;
    if (m === "wallet_getNetwork") return { result: { bitcoin: { name: net } } };
    if (m === "sendTransfer") return { result: { txid: T } };
    return { result: { addresses: [{ address: "o", purpose: "ordinals" }, { address: "p", purpose: "payment" }] } };
  } } };
  expect(await by("xverse").connect("testnet4")).toEqual({ ordinals: "o", payment: "p" });
  expect(net).toBe("Testnet4");
  expect(await by("xverse").send("addr", 1234, "testnet4")).toBe(T);
  expect(calls.at(-1)).toEqual(["sendTransfer", { recipients: [{ address: "addr", amount: 1234 }] }]);
  await expect(by("xverse").send("addr", 1, "mainnet")).rejects.toThrow("another network");

  let chain = "BITCOIN_MAINNET";
  const sent: unknown[] = [];
  g.unisat = { requestAccounts: async () => [chain === "BITCOIN_TESTNET4" ? "tb1p" : "bc1p"], getChain: async () => ({ enum: chain }), switchChain: async (c: string) => ({ enum: (chain = c) }), sendBitcoin: async (...a: unknown[]) => (sent.push(a), T) };
  expect(await by("unisat").connect("testnet4")).toEqual({ ordinals: "tb1p", payment: "tb1p" });
  expect(await by("unisat").send("addr", 99, "testnet4")).toBe(T);
  expect(sent).toEqual([["addr", 99]]);

  g.LeatherProvider = { request: async (m: string, p: any) => { calls.push([m, p]); if (m === "getAddresses") return { result: { addresses: [{ symbol: "BTC", type: "p2wpkh", address: "w" }, { symbol: "BTC", type: "p2tr", address: "t" }, { symbol: "STX", address: "s" }] } }; throw { error: { code: 4001, message: "User rejected request" } }; } };
  expect(await by("leather").connect("testnet4")).toEqual({ ordinals: "t", payment: "w" });
  await expect(by("leather").send("addr", 5, "testnet4")).rejects.toMatchObject({ code: "rejected" });
  expect(calls.at(-1)).toEqual(["sendTransfer", { recipients: [{ address: "addr", amount: "5" }], network: "testnet4" }]);
});
test("a Solana wallet signs the exact message", async () => {
  const key = ed25519.utils.randomSecretKey();
  g.solana = { signMessage: async (m: Uint8Array) => ({ signature: ed25519.sign(m, key) }), connect: async () => ({ publicKey: "So1" }) };
  const c = await solWallets()[0]!.connect();
  const sig = Uint8Array.from(atob(await c.sign("hello")), (x) => x.charCodeAt(0));
  expect(ed25519.verify(sig, new TextEncoder().encode("hello"), ed25519.getPublicKey(key))).toBe(true);
});
test("no em dash, no forbidden name or claim in the copy", () => {
  const all = JSON.stringify(copy);
  expect(all).not.toMatch(/\u2014|\u2013|first AI|pino|brok\b|tetsuo|etchy/i);
});
