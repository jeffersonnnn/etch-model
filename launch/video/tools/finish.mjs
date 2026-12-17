// Run when the bird is in a block: node launch/video/tools/finish.mjs
// It reads the heights from the live site, stops if one part has no height, fills in vars.js and words.js, and renders the film in both sizes and the GIFs 01 and 18.
import { readFileSync, writeFileSync } from "node:fs"; import { execFileSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const V = fileURLToPath(new URL("..", import.meta.url)), M = V + "../media/", e = await (await fetch("https://etchamodel.xyz/api/etch/7c4656986cacc74a935b1504c6a5d9c9")).json();
const all = [...e.pieces, e.manifest, e.page, ...e.transactions], piece = e.pieces[0]; if (all.some(x => !x.height)) { console.log("Not in a block yet:", all.map(x => `${x.kind} ${x.height}`).join(", ")); process.exit(1); }
console.log(all.map(x => `${x.kind} ${x.height}`).join(", ")); const n = piece.height.toLocaleString("en-US"), edit = (f, a, b) => { const t = readFileSync(f, "utf8"); if (!a.test(t)) throw Error("no match in " + f); writeFileSync(f, t.replace(a, b)); };
edit(M + "vars.js", /mainnetBlock: (null|\d+),/, `mainnetBlock: ${piece.height},`);
edit(V + "film/words.js", /const live = "\w+";/, 'const live = "mainnet";'); edit(V + "film/words.js", /mainnet: \{[^}]*\},.*/, `mainnet: { block: "${n}", bytes: "${piece.size.toLocaleString("en-US")}", cost: "$7.08" }, // read from the live site, see ../NOTES.md`);
const run = (c, a, env) => execFileSync(c, a, { stdio: "inherit", env: { ...process.env, ...env } }), v = process.argv[2] || "v3";
for (const k of ["wide", "tall"]) { const o = `${V}renders/launch-${k}-${v}.mp4`; run(V + "tools/render.sh", [k, o, "-q", "looks", "-f", "60"]); run(V + "tools/small.sh", [o], { FPS: "60" }); }
run("node", [M + "make.mjs", "01", "18"]);
