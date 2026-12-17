// node stills.mjs [02 06 08 13 15 17]
import { browse, serve, OUT, sleep } from "./lib.mjs"; import { execFileSync } from "node:child_process"; import { join } from "node:path";
const F = { "02": "02-eight-times-smaller", "06": "06-testnet-proof", "08": "08-the-full-price", 13: "13-the-engine", 15: "15-the-quality-limit", 17: "17-etch-token" }, todo = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(F).sort(), s = await serve(OUT);
await browse(async p => { await p.goto(s.url + "src/stills.html"); await p.waitForFunction(() => window.ready, null, { timeout: 40000 }); await sleep(500); for (const k of todo) { const f = join(OUT, F[k] + ".png"); await p.locator("#s" + k).screenshot({ path: f }); execFileSync("sips", ["--resampleWidth", k === "08" ? "1620" : "2400", f], { stdio: "ignore" }); console.log(f); } }, { w: 1600, h: 900, dpr: 2 });
s.close(); process.exit(0);
