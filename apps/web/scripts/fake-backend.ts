// The real server code with a fake chain and a fake press, for design work and tests. Nothing here touches a network.
//   bun scripts/fake-backend.ts          then: API=http://127.0.0.1:8899 bun run dev
//   curl -XPOST '127.0.0.1:8899/fake/pay?address=...&sats=...'      curl -XPOST 127.0.0.1:8899/fake/mine
// Each upload becomes public/bird.etch after a few seconds.
import { addressToScript } from "@etch/btc";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createApp } from "../../server/src/app";
import { loadConfig } from "../../server/src/config";
import { FakeChain } from "../../../packages/btc/test/fake-chain";
import { OWNER } from "../../../packages/btc/test/fixtures";

export async function fakeBackend(port = 8899) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "etch-fake-"));
  const chain = new FakeChain("regtest");
  const cfg = loadConfig({ NETWORK: "regtest", FEE_ADDRESS: OWNER, ENGINE_ID_REGTEST: `${"ab".repeat(32)}i0`, ESPLORA_URLS: "http://a/mempool,http://b/blockstream", DATA_DIR: path.join(root, "data"), SHARED_DIR: path.join(root, "shared"), UPLOADS_PER_HOUR: "1000", TICK_SECONDS: "1" });
  const fees = (async (u: string | URL) => {
    const p = new URL(String(u)).pathname;
    if (p.endsWith("/prices")) return Response.json({ USD: 50_000 });
    if (p.endsWith("/fee-estimates")) return Response.json({ "1": 2, "3": 1.5, "6": 1.2, "144": 1 });
    return p.includes("/v1/fees/") ? Response.json({ fastestFee: 3, halfHourFee: 2, hourFee: 1, economyFee: 1 }) : new Response("", { status: 404 });
  }) as typeof fetch;
  const s = createApp(cfg, { chain, fetch: fees });
  await s.start();
  const bird = fs.readFileSync(path.resolve(import.meta.dir, "../public/bird.etch"));
  const lines = [{ stage: "loaded", params: 260032, bytes: 1056540, layers: 5 }, { stage: "text", chosen: "stories" }, { stage: "pruned", vocab_before: 512, vocab: 353 }, { stage: "curvature" }, { stage: "tried", ok: true, bytes: bird.length }];
  const at = new Map<string, number>();
  const press = setInterval(() => {
    const q = path.join(cfg.shared, "queue");
    for (const f of fs.existsSync(q) ? fs.readdirSync(q).filter((x) => x.endsWith(".json")) : []) {
      const id = f.replace(/^\d+-|\.json$/g, "");
      const n = (at.get(id) ?? 0) + 1;
      at.set(id, n);
      fs.writeFileSync(path.join(cfg.shared, "progress", `${id}.jsonl`), lines.slice(0, n).map((l) => JSON.stringify(l)).join("\n") + "\n");
      if (n < lines.length) continue;
      fs.rmSync(path.join(q, f));
      fs.writeFileSync(path.join(cfg.shared, "out", `${id}.etch`), bird);
      const sample = "Once upon a time, there was a small bird. It wanted to see the sea.";
      fs.writeFileSync(path.join(cfg.shared, "done", `${id}.json`), JSON.stringify({ state: "ready", report: { bytes_before: 1056540, params: 260032, bpp: 4.8, text: "stories", loss_rise: 0.031, sample_before: sample, sample_after: sample } }));
    }
  }, 700);
  const server = Bun.serve({
    port, hostname: "127.0.0.1", idleTimeout: 120,
    async fetch(req) {
      const u = new URL(req.url);
      if (req.method === "POST" && u.pathname === "/fake/pay") return Response.json(chain.pay(addressToScript(u.searchParams.get("address")!, "regtest"), Number(u.searchParams.get("sats")), false));
      if (req.method === "POST" && u.pathname === "/fake/mine") return chain.mine(), Response.json({ height: chain.height });
      return s.app.fetch(req, { ip: "127.0.0.1" });
    },
  });
  return { url: `http://127.0.0.1:${server.port}`, chain, stop() { clearInterval(press); s.stop(); server.stop(true); fs.rmSync(root, { recursive: true, force: true }); } };
}
if (import.meta.main) {
  const b = await fakeBackend(Number(process.env.PORT ?? 8899));
  console.log(`fake backend at ${b.url}`);
  process.on("SIGINT", () => (b.stop(), process.exit(0)));
}
