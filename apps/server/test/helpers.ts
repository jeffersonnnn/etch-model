import { ed25519 } from "@noble/curves/ed25519.js";
import { base58 } from "@scure/base";
import { afterAll } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { build, contentSplit, createRecovery, addressToScript, publicJob, type Job, type RecoveryFile } from "@etch/btc";
import { FakeChain } from "../../../packages/btc/test/fake-chain";
import { ORD, OWNER, REFUND } from "../../../packages/btc/test/fixtures";
import { createApp } from "../src/app";
import { loadConfig } from "../src/config";

export { ORD, OWNER, REFUND };
export const MINT = "So11111111111111111111111111111111111111112";
export const ENGINE = `${"ab".repeat(32)}i0`;
const roots: string[] = [];
const procs: Bun.Subprocess[] = [];
afterAll(() => {
  procs.forEach((p) => p.kill("SIGKILL"));
  roots.forEach((r) => fs.rmSync(r, { recursive: true, force: true }));
});

export type World = ReturnType<typeof world>;
/** One server with a fake chain, a fake internet and its own folder. `again()` is a restart. */
export function world(env: Record<string, string> = {}, o: { root?: string; chain?: FakeChain } = {}) {
  const root = o.root ?? fs.mkdtempSync(path.join(os.tmpdir(), "etch-srv-"));
  if (!o.root) roots.push(root);
  const web = path.join(root, "web");
  fs.mkdirSync(path.join(web, "assets"), { recursive: true });
  fs.writeFileSync(path.join(web, "index.html"), "<!doctype html><html><head><title>Etch</title></head><body></body></html>");
  fs.writeFileSync(path.join(root, "outside.txt"), "outside");
  const base = {
    NETWORK: "regtest", FEE_ADDRESS: OWNER, ENGINE_ID_REGTEST: ENGINE, ESPLORA_URLS: "http://a/mempool,http://b/blockstream", DATA_DIR: path.join(root, "data"), SHARED_DIR: path.join(root, "shared"),
    WEB_DIST: web, PUBLIC_URL: "https://etch.test", UPLOADS_PER_HOUR: "1000", SOLANA_RPC: "http://sol", ADMIN_TOKEN: "admin-token",
  };
  const chain = o.chain ?? new FakeChain();
  const t = { offset: 0 };
  const balances = new Map<string, number>();
  const net: { hf: (u: URL) => Response; calls: string[]; feesDown: boolean; /** Only blockstream answers, with these rates. */ only?: Record<string, number>; /** Both sources give these rates. */ rates?: Record<string, number> } = { hf: () => new Response("no", { status: 404 }), calls: [], feesDown: false };
  const fetcher = (async (input: string | URL, init?: RequestInit) => {
    const u = new URL(String(input));
    net.calls.push(u.href);
    if (u.host === "sol") {
      const [wallet, { mint }] = JSON.parse(String(init!.body)).params;
      const amount = String((balances.get(wallet) ?? 0) * 1e6);
      return Response.json({ result: { value: [{ account: { owner: "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb", data: { parsed: { info: { mint, owner: wallet, tokenAmount: { amount, decimals: 6 } } } } } }] } });
    }
    if (u.pathname.endsWith("/prices")) return Response.json({ USD: 50_000 });
    if (net.feesDown && u.protocol === "http:") return new Response("", { status: 500 });
    if (net.rates && u.protocol === "http:") return Response.json(u.pathname.endsWith("/fee-estimates") ? net.rates : { fastestFee: net.rates["1"], halfHourFee: net.rates["3"], hourFee: net.rates["6"], economyFee: net.rates["144"] });
    if (net.only && u.protocol === "http:") return u.pathname.endsWith("/fee-estimates") ? Response.json(net.only) : new Response("", { status: 500 });
    if (u.pathname.endsWith("/fee-estimates")) return Response.json({ "1": 2, "3": 1.5, "6": 1.2, "144": 1 });
    if (u.pathname.includes("/v1/fees/")) return Response.json({ fastestFee: 3, halfHourFee: 2, hourFee: 1, economyFee: 1 });
    return net.hf(u);
  }) as typeof fetch;
  const cfg = loadConfig({ ...base, ...env });
  const s = createApp(cfg, { chain, fetch: fetcher, now: () => Date.now() + t.offset });
  const req = (p: string, init: RequestInit & { ip?: string } = {}) => s.app.fetch(new Request(`http://localhost${p}`, init), { ip: init.ip ?? "203.0.113.9" });
  const get = async (p: string) => {
    const r = await req(p);
    return { status: r.status, j: (await r.json()) as any };
  };
  const post = async (p: string, body: unknown, headers: Record<string, string> = {}) => {
    const r = await req(p, { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json", ...headers } });
    return { status: r.status, j: (await r.json()) as any };
  };
  const upload = async (files: [string, string, Uint8Array | string][]) => {
    const f = new FormData();
    for (const [field, name, data] of files) f.append(field, new Blob([data as any]), name);
    const made = new Response(f); // a test request gets no length by itself
    const type = made.headers.get("content-type")!;
    const raw = await made.arrayBuffer();
    const r = await req("/api/models", { method: "POST", body: raw, headers: { "content-type": type, "content-length": String(raw.byteLength) } });
    return { status: r.status, j: (await r.json()) as any };
  };
  return { ...s, cfg, root, env, chain, t, net, balances, req, get, post, upload, again: () => world(env, { root, chain }) };
}

/** A small llama2.c file. The text after the header selects what the fake press does. */
export function bin(mode = "", vocab = 512, size = 40_000): Uint8Array {
  const b = new Uint8Array(size);
  const v = new DataView(b.buffer);
  [8, 16, 1, 2, 2, vocab, 64].forEach((x, i) => v.setInt32(i * 4, x, true));
  b.set(new TextEncoder().encode(mode), 28);
  return b;
}
export const tokBin = () => {
  const b = new Uint8Array(64);
  new DataView(b.buffer).setUint32(0, 7, true);
  new DataView(b.buffer).setUint32(8, 3, true);
  return b;
};
export function safetensors(): Uint8Array {
  const h = new TextEncoder().encode('{"a":{"dtype":"F32","shape":[1],"data_offsets":[0,4]}}');
  const b = new Uint8Array(8 + h.length + 4);
  new DataView(b.buffer).setBigUint64(0, BigInt(h.length), true);
  b.set(h, 8);
  return b;
}

/** Puts a finished model in the server without the worker. */
export async function readyModel(w: World, size = 900): Promise<string> {
  const r = await w.upload([["model", "m.bin", bin()]]);
  if (r.status !== 201) throw new Error(JSON.stringify(r.j));
  const id = r.j.id as string;
  const sh = w.cfg.shared;
  const raw = new Uint8Array(size).map((_, i) => (i * 31 + (i >> 8)) % 251);
  raw.set(new TextEncoder().encode("ETCH\x01"));
  fs.readdirSync(path.join(sh, "queue")).forEach((f) => f.includes(id) && fs.rmSync(path.join(sh, "queue", f)));
  fs.writeFileSync(path.join(sh, "out", `${id}.etch`), raw);
  fs.writeFileSync(path.join(sh, "done", `${id}.json`), JSON.stringify({ state: "ready", report: { params: 1000, bytes_before: 4000 } }));
  w.models.poll();
  return id;
}
export const quoteFor = (w: World, modelId: string, o: Record<string, unknown> = {}) =>
  w.post("/api/quote", { modelId, name: "Bird", about: "A small bird model", prompt: "Once", ordinalsAddress: ORD, refundAddress: REFUND, ...o });

/** What the browser does: recovery file, payment, signatures. */
export async function browser(w: World, q: any, change: (i: any) => any = (x) => x): Promise<{ f: RecoveryFile; job: Job; pieces: any[] }> {
  const raw = new Uint8Array(await (await w.req(`/api/models/${q.modelId}/file`)).arrayBuffer());
  const pieces = contentSplit(raw, q.pieceBytes, q.pieceType);
  const i = change({ ...q.input, pieces });
  const f = createRecovery(i);
  w.chain.pay(addressToScript(f.payAddress, "regtest"), f.quote.total);
  const r = build(f, i.pieces, await w.chain.utxos(f.payAddress));
  return { f: r, job: publicJob(r), pieces };
}

export function startWorker(w: { cfg: { shared: string } }, env: Record<string, string> = {}) {
  const p = Bun.spawn(["python3", path.resolve(import.meta.dir, "../../worker/worker.py")], {
    env: { PATH: process.env.PATH!, SHARED_DIR: w.cfg.shared, PRESS_CMD: `python3 ${path.join(import.meta.dir, "fake_press.py")}`, PRESS_DIR: os.tmpdir(), MY_SECRET: "x", ...env },
    stdout: "pipe", stderr: "inherit",
  });
  procs.push(p);
  return p;
}
export async function until<T>(fn: () => T | Promise<T>, ms = 15_000): Promise<NonNullable<T>> {
  for (const end = Date.now() + ms; Date.now() < end; await Bun.sleep(50)) {
    const v = await fn();
    if (v) return v as NonNullable<T>;
  }
  throw new Error("it did not happen in time");
}
export function wallet() {
  const key = ed25519.utils.randomSecretKey();
  return { address: base58.encode(ed25519.getPublicKey(key)), sign: (m: string) => base58.encode(ed25519.sign(new TextEncoder().encode(m), key)) };
}
