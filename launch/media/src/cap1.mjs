import { browse, CAP, sleep } from "./lib.mjs"; import vars from "../vars.js"; import { writeFileSync } from "node:fs"; import { join } from "node:path";
const SP = process.env.SP, log = [];
await browse(async p => {
  await p.goto(vars.live + "/etch"); await p.waitForSelector("#upload-files", { state: "attached" }); await p.evaluate(() => document.fonts.ready); await sleep(1200);
  await p.screenshot({ path: join(CAP, "etch-empty.png"), fullPage: true });
  await p.setInputFiles("#upload-files", "/Users/jefferson/dev/december/etch-model/packages/press/work/stories260K.bin");
  let last = "", n = 0; const t0 = Date.now();
  while (Date.now() - t0 < 170e3) { const s = await p.evaluate(() => [document.querySelector("main")?.innerText, !!document.querySelector(".samples")]).catch(() => null); if (s && s[0] !== last) { last = s[0]; const f = `press-${String(n++).padStart(2, "0")}.png`; await p.screenshot({ path: join(CAP, f), fullPage: true }); log.push({ f, t: Date.now() - t0, url: p.url(), text: s[0].slice(0, 700) }); console.log(f, Date.now() - t0, s[0].replace(/\n+/g, " | ").slice(0, 420)); } if (s?.[1]) break; await sleep(150); }
  console.log(p.url()); writeFileSync(join(CAP, "press.json"), JSON.stringify(log, null, 1));
}, { w: 760, h: 900, profile: SP + "/prof" });
