// One command for the media files. node launch/media/make.mjs            all that the filled-in values of vars.js allow
//                                  node launch/media/make.mjs 01 18 13   only these
import V from "./vars.js"; import { spawnSync } from "node:child_process"; import { dirname, join } from "node:path"; import { fileURLToPath } from "node:url"; import { writeFileSync } from "node:fs";
const S = join(dirname(fileURLToPath(import.meta.url)), "src"), ask = process.argv.slice(2).filter(a => /^\d\d$/.test(a)), run = (c, ...a) => { console.log("\n>", c, ...a); if (spawnSync(c, a, { cwd: S, stdio: "inherit" }).status) { console.log("FAILED:", a.join(" ")); process.exitCode = 1; } };
const bird = V.birdBytes && V.mainnetBlock, want = ask.length ? ask : [...(bird ? ["01", "18", "13", "17"] : []), ...(V.site ? ["20"] : []), ...(V.etchId ? ["05"] : []), ...(V.hfExample ? ["11"] : []), ...(V.refundFile ? ["16"] : [])]; if (!want.length) console.log("Fill in vars.js first.");
writeFileSync(join(S, "motion/vars.js"), `window.VARS=${JSON.stringify({ site: V.site })};\n`);
const draft = bird ? [] : ["--draft"]; if (want.some(k => k === "01" || k === "18")) { run("node", "rec-home.mjs", "bird"); run("node", "gif.mjs", ...want.filter(k => k === "01" || k === "18"), ...draft); }
if (want.includes("17")) run("node", "rec-home.mjs", "token"); if (want.includes("13")) run("sh", "-c", "cp ../../video/film/data.js assets/data.js");
if (want.includes("09")) { run("node", "rec-home.mjs", "check"); run("node", "gif.mjs", "09"); }
const still = want.filter(k => ["02", "06", "08", "13", "15", "17"].includes(k)); if (still.length) run("node", "stills.mjs", ...still);
const M = { "03": "03-upload-a-model", "07": "07-a-step-for-each-weight", 10: "10-recovery-file", 14: "14-yes-or-no", 20: "20-what-fits" }; for (const k of want.filter(k => M[k])) run("sh", "render.sh", k, M[k]);
for (const k of want.filter(k => ["05", "11", "16"].includes(k))) run("node", "states.mjs", k, ...(process.argv.includes("--send") ? ["--send"] : []));
