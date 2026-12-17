// Makes film/data.js from the real bird file: the plate, the integers, the hashes of 20 slices and one story of the model.
// Run: node tools/build-data.mjs [seed]     Run it again when bird.etch changes.
import fs from "node:fs"; import { createHash } from "node:crypto";
const D = new URL("../../../design/", import.meta.url), raw = new Uint8Array(fs.readFileSync(new URL("shared/bird.etch", D))), N = 20;
const src = fs.readFileSync(new URL("shared/engine.js", D), "utf8"), mark = "F=A.tensor(p,f,S);"; if (!src.includes(mark)) throw Error("the engine changed");
const { Model } = await import("data:text/javascript;base64," + Buffer.from(src.replace(mark, mark + "(s.ints||={})[y]=F;")).toString("base64"));
const model = await Model.decode(raw.slice()), ints = []; for (const k of Object.keys(model.w)) if (model.ints?.[k]) ints.push(model.ints[k]);
const all = new Int16Array(ints.reduce((a, b) => a + b.length, 0)); let o = 0; for (const a of ints) for (let i = 0; i < a.length; i += 64) { const r = a.subarray(i, i + 64); let z = 0; for (const v of r) z += !v; if (z < r.length * .5) { all.set(r, o); o += r.length; } }
const hashes = Array.from({ length: N }, (_, i) => createHash("sha256").update(raw.slice(Math.floor(raw.length * i / N), Math.floor(raw.length * (i + 1) / N))).digest("hex"));
const cut = raw.slice(Math.floor(raw.length * 12 / N), Math.floor(raw.length * 13 / N)); cut[cut.length >> 1] ^= 1; const bad = createHash("sha256").update(cut).digest("hex"); // piece 13 with one wrong bit
const prompt = "Once there was a small bird who", tell = async seed => { let s = ""; for await (const t of model.generate(prompt, { max: 60, temp: .35, topP: .9, seed })) { s += t; } return s.replace(/\s+/g, " "); };
if (process.argv[2] === "list") { for (let s = 1; s <= 24; s++) console.log(s, await tell(s)); process.exit(); }
const seeds = [+(process.argv[2] || 1), +(process.argv[3] || 2)], stories = []; for (const s of seeds) stories.push(await tell(s));
const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString("base64");
fs.writeFileSync(new URL("../film/data.js", import.meta.url), `window.DATA=${JSON.stringify({ bytes: raw.length, seeds, prompt, stories, hashes, bad, ints: b64(all.slice(0, 120000)), plate: fs.readFileSync(new URL("f/plate.bin", D)).toString("base64") })};\n`);
console.log(raw.length, o, stories);
