// Builds dist/. The worker is first, because its file name goes into the main bundle.
import fs from "node:fs";
import path from "node:path";
import { quote, payAddressOfTest } from "./bird-quote";
import { Model } from "@etch/engine";
import { readPins } from "../src/lib/pins";

const root = path.resolve(import.meta.dir, "..");
const dist = path.join(root, "dist");
export async function buildSite() {
  const raw = new Uint8Array(fs.readFileSync(path.join(root, "public/bird.etch")));
  await Model.decode(raw); // a broken file stops the build
  const bird = { bytes: raw.length, params: 260_032, bytesBefore: 1_056_540, sizes: quote(raw.length, payAddressOfTest) };
  const pins = readPins(process.env); // a wrong pin stops the build
  const tmp = `${dist}.next`;
  fs.rmSync(tmp, { recursive: true, force: true });
  const run = async (entry: string, define: Record<string, string> = {}, splitting = true) => {
    const r = await Bun.build({ entrypoints: [path.join(root, entry)], outdir: path.join(tmp, "assets"), target: "browser", format: "esm", minify: true, splitting, define, external: ["/fonts/*"], naming: { entry: "[name]-[hash].[ext]", chunk: "c-[hash].[ext]", asset: "[name]-[hash].[ext]" } });
    if (!r.success) throw new AggregateError(r.logs, "the build failed");
    const name = path.basename(r.outputs.find((o) => o.kind === "entry-point" || o.path.endsWith(".css"))!.path);
    const sizes = r.outputs.map((o) => { const b = fs.readFileSync(o.path); return { file: path.basename(o.path), bytes: b.length, gzip: Bun.gzipSync(b).length, btc: b.includes("TapSighash") }; });
    return { name: `/assets/${name}`, sizes };
  };
  const worker = await run("src/worker/model.worker.ts", {}, false);
  const main = await run("src/main.ts", { WORKER_URL: JSON.stringify(worker.name), BIRD: JSON.stringify(bird), ETCH_PINS: JSON.stringify(pins) });
  const css = await run("src/base.css");
  fs.cpSync(path.join(root, "public"), tmp, { recursive: true });
  fs.writeFileSync(path.join(tmp, "index.html"), fs.readFileSync(path.join(root, "index.html"), "utf8").replace("%CSS%", css.name).replace("%JS%", main.name));
  fs.rmSync(dist, { recursive: true, force: true });
  fs.renameSync(tmp, dist);
  return { worker, main, css, bird };
}
if (import.meta.main) {
  const b = await buildSite();
  for (const s of [...b.main.sizes, ...b.worker.sizes, ...b.css.sizes]) console.log(s.file.padEnd(34), `${s.bytes} bytes, gzip ${s.gzip}${s.btc ? "  (@etch/btc)" : ""}`);
}
