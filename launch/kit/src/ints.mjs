// The real integers of the bird model, in the same order as design/f/worker.js.
import { readFileSync, writeFileSync } from "node:fs";
const S = "../../../design/shared/", mark = "F=A.tensor(p,f,S);", src = readFileSync(S + "engine.js", "utf8"); if (!src.includes(mark)) throw Error("engine text changed");
const { Model } = await import("data:text/javascript;base64," + Buffer.from(src.replace(mark, mark + "(s.ints||={})[y]=F;")).toString("base64"));
const model = await Model.decode(new Uint8Array(readFileSync(S + "bird.etch"))), out = [];
for (const k of Object.keys(model.w)) { const a = model.ints?.[k]; if (a) for (let i = 0; i < a.length; i += 64) { const row = a.subarray(i, i + 64); let z = 0; for (const v of row) z += !v; if (z < row.length * .5) out.push(...row); } }
writeFileSync("ints.bin", Buffer.from(Int16Array.from(out).buffer)); console.log(out.length, out.slice(0, 40).join(" "));
