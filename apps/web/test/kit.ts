import { addressToScript, importRecovery, type Network } from "@etch/btc";
import { ENGINE, ORD, OWNER, readyModel, REFUND, world, type World } from "../../server/test/helpers";
import { Api } from "../src/lib/api";
import { Etch, startEtch, type Deps } from "../src/lib/etch";
import { PINS } from "../src/lib/pins";
import { MemoryRecs } from "../src/lib/store";
import type { QuoteAsk, QuoteView } from "../src/lib/types";

PINS.regtest = { feeAddress: OWNER, engine: ENGINE }; // what the build does from the environment
/** The preview is tested on its own. */
export const RAN = { previewReady: () => true };
/** The real server code in this process, a fake chain, and a spy on everything that leaves the browser. */
export async function setup(size = 900) {
  const w = world();
  const out: string[] = [];
  const net = { down: false, change: null as null | ((path: string, body: any) => any) };
  const api = new Api(async (path, init) => {
    out.push(path + String(init?.body ?? ""));
    if (net.down) throw new TypeError("offline");
    const r = await w.req(path, { ...init, signal: undefined as never });
    if (!net.change || !r.headers.get("content-type")?.includes("json") || !r.ok) return r;
    return Response.json(net.change(path, await r.json()), { status: r.status });
  });
  const modelId = await readyModel(w, size);
  const store = new MemoryRecs();
  const deps: Deps = { api, store, chain: () => w.chain, now: () => Date.now() + w.t.offset };
  const ask: QuoteAsk = { modelId, name: "Bird", about: "A small bird model", prompt: "Once", ordinalsAddress: ORD, refundAddress: REFUND };
  return { w, api, net, out, store, deps, ask, modelId };
}
export type Kit = Awaited<ReturnType<typeof setup>>;
export const N: Network = "regtest";
export async function begin(k: Kit, checked = true) {
  const q: QuoteView = await k.api.quote(k.ask);
  const rec = await startEtch(k.deps, k.ask, q, await k.api.file(k.modelId), N, RAN);
  const etch = new Etch(k.deps, q.id);
  if (checked) await etch.confirmFile(rec.file);
  return { q, rec, etch, f: importRecovery(rec.file) };
}
/** The server keeps the coins of an address for 5 seconds, so the clock moves too. */
export const pay = (w: World, address: string, value: number, confirmed = true) => ((w.t.offset += 6000), w.chain.pay(addressToScript(address, N), value, confirmed));
/** The server sends, a miner finds a block, and the server looks again. */
export async function blocks(w: World, n = 3) {
  for (let i = 0; i < n; i++) { await w.etches.tickAll(); w.chain.mine(); }
  for (let i = 0; i < 10; i++) await w.etches.tickAll();
}
