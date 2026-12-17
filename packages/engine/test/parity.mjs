import fs from "node:fs"; import { Model } from "../src/engine.js";
const dir = new URL("../../press/work/", import.meta.url).pathname; let bad = 0;
for (const n of ["p_llama", "p_gpt0", "p_gpt1"]) {
  const j = JSON.parse(fs.readFileSync(dir + n + ".json")), t = Date.now(), m = await Model.decode(new Uint8Array(fs.readFileSync(dir + n + ".etch"))), ms = Date.now() - t;
  const ids = m.tok.encode(j.txt), okT = JSON.stringify(ids) === JSON.stringify(j.ids);
  let ws = 0; for (const k in j.sums) { let s = 0; for (const v of m.w[k]) s += v; ws = Math.max(ws, Math.abs(s - j.sums[k])); }
  let lg; ids.forEach(i => lg = m.step(i)); const d = Math.max(...j.logits.map((v, i) => Math.abs(v - lg[i])));
  console.log(n, "tokens", okT, "weights diff", ws, "logit diff", d.toExponential(2), ms + "ms"); if (!okT || ws > 1e-6 || d > 1e-2) bad++;
  if (n === "p_llama") { m.reset(); let s = ""; const t1 = Date.now(); let c = 0; for await (const x of m.generate("Once upon a time", { temp: 0, max: 60 })) { s += x; c++; } console.log(s, "|", Math.round(c / (Date.now() - t1) * 1000), "tok/s"); }
}
process.exit(bad);
