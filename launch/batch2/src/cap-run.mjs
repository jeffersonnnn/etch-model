// A real run on the live site: node cap-run.mjs start | ready. It uses one public model from the Hub.
import { browse, sleep } from "../../media/src/lib.mjs"; import { writeFileSync, readFileSync } from "node:fs"; import { fileURLToPath } from "node:url";
const D = fileURLToPath(new URL("motion/assets/cap/", import.meta.url)), REPO = "Maykeye/TinyLLama-v0", what = process.argv[2], meta = {};
const at = (p, s) => p.evaluate(s => [...document.querySelectorAll(s)].map(e => { const r = e.getBoundingClientRect(); return [r.x, r.y + scrollY, r.width, r.height].map(v => +v.toFixed(1)); }), s);
await browse(async p => {
  if (what === "start") {
    await p.goto("https://etchamodel.xyz/etch"); await p.waitForSelector("#upload-files", { state: "attached" }); await p.evaluate(() => document.fonts.ready); await sleep(2500);
    await p.screenshot({ path: D + "s0.png", fullPage: true }); meta.box = await at(p, "section.upload"); const i = p.locator("section.upload input[type=text], section.upload input[type=url], section.upload input:not([type=file])").first(); meta.input = await i.evaluate(e => { const r = e.getBoundingClientRect(); return [r.x, r.y + scrollY, r.width, r.height]; });
    await i.fill(REPO); await sleep(400); await p.screenshot({ path: D + "s1.png", fullPage: true }); const b = p.locator("section.upload button", { hasText: "Fetch it" }); meta.btn = await b.evaluate(e => { const r = e.getBoundingClientRect(); return [r.x, r.y + scrollY, r.width, r.height]; }); await b.click();
    await p.waitForURL(/model=/, { timeout: 30000 }); writeFileSync(D + "url.txt", p.url()); for (let n = 0; n < 12; n++) { await sleep(2500); await p.screenshot({ path: `${D}p${n}.png`, fullPage: true }); } console.log(p.url(), (await p.locator("main").innerText()).slice(0, 900));
  } else {
    await p.goto(readFileSync(D + "url.txt", "utf8")); await p.waitForSelector("[data-prompt=small][data-state=ready]", { timeout: 90000 }); await p.addStyleTag({ content: "*{caret-color:transparent!important}" }); await sleep(2500); await p.screenshot({ path: D + "ready.png", fullPage: true });
    for (const s of [".steps__item", ".sizes", ".sizes *", ".compare__facts", ".compare", ".try"]) meta[s] = await at(p, s); meta.text = await p.locator("main").innerText(); console.log(meta.text.slice(0, 3000));
  }
}, { w: 760, h: 900 }).finally(() => writeFileSync(D + what + ".json", JSON.stringify(meta, null, 1))); process.exit(0);
