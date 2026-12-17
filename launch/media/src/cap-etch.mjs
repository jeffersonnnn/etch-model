// The live flow for stories260K, up to the pay step and back on /recover. Nothing is paid. Every state becomes a picture in cap/flow.
// ADDR=<any testnet4 address> FILES=<private folder> node cap-etch.mjs
import { browse, CAP, sleep } from "./lib.mjs"; import vars from "../vars.js"; import { writeFileSync, mkdirSync } from "node:fs"; import { join } from "node:path";
const ID = "a8b39c4b03ba1c04568824745c1440ca", A = process.env.ADDR, KEEP = process.env.FILES, d = join(CAP, "flow"), meta = {}; mkdirSync(d, { recursive: true }); mkdirSync(KEEP, { recursive: true });
const still = p => p.addStyleTag({ content: "*{caret-color:transparent!important}" });
const snap = async (p, n, sel = {}) => { await sleep(1100); await p.screenshot({ path: join(d, n + ".png"), fullPage: true }); meta[n] = { h: await p.evaluate(() => document.documentElement.scrollHeight) }; for (const [k, s] of Object.entries(sel)) meta[n][k] = await p.evaluate(s => { const e = [...document.querySelectorAll(s)].pop(); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x, r.y + scrollY, r.width, r.height].map(Math.round); }, s); console.log(n, JSON.stringify(meta[n])); };
const part = async (p, s, n) => { await p.locator(s).last().screenshot({ path: join(d, n + ".png") }).catch(e => console.log(n, e.message.slice(0, 80))); };
await browse(async p => {
  await p.goto(`${vars.live}/etch?model=${ID}`); await p.waitForSelector(".etch-form", { timeout: 60000 }); await p.waitForSelector("[data-prompt=small][data-state=ready]", { timeout: 60000 }); await still(p);
  await snap(p, "ready", { steps: ".steps", sizes: ".sizes", samples: ".samples", tryit: ".try", run: "[data-prompt=small] [data-action=run]", form: ".etch-form", get: ".try .btn--quiet" });
  meta.steps = await p.locator(".steps__item").evaluateAll(a => a.map(e => { const r = e.getBoundingClientRect(); return [e.innerText, Math.round(r.y + scrollY), Math.round(r.height)]; })); meta.facts = await p.locator(".compare__facts").innerText(); console.log(JSON.stringify(meta.steps), meta.facts);
  await part(p, ".sizes", "el-sizes"); await part(p, ".samples", "el-samples"); await part(p, ".steps", "el-steps");
  await p.click("[data-prompt=small] [data-action=run]"); for (let i = 0; i < 12; i++) { await sleep(260); await part(p, ".try", `try-${String(i).padStart(2, "0")}`); } await p.waitForSelector("[data-prompt=small][data-state=ready]", { timeout: 60000 }).catch(() => {}); await part(p, ".try", "try-99");
  await p.fill("#f-name", "Little Stories"); await p.fill("#f-about", "A small story model, for a test of the website."); await p.fill("#f-ordinals", A); await p.fill("#f-refund", A); await p.click("[data-action=price]"); await p.waitForSelector("table.price", { timeout: 60000 });
  meta.price = await p.locator("table.price").innerText(); console.log(meta.price); await snap(p, "price", { receipt: ".receipt", make: "[data-action=make-key]" }); await part(p, ".receipt", "el-receipt");
  await p.click("[data-action=make-key]"); await p.waitForURL(/\/etch\/[0-9a-f]{32}$/); await p.waitForSelector("[data-action=download-recovery]"); await still(p);
  await snap(p, "file", { step: "[data-step=file]", btn: "[data-action=download-recovery]" });
  const [dl] = await Promise.all([p.waitForEvent("download"), p.click("[data-action=download-recovery]")]); const f = join(KEEP, dl.suggestedFilename()); await dl.saveAs(f); meta.fileName = dl.suggestedFilename();
  await snap(p, "file2", { step: "[data-step=file]", btn: "[data-action=download-recovery]", choose: ".choose-file" });
  await p.setInputFiles("#recovery-check", f); await p.waitForSelector("[data-step=pay]", { timeout: 60000 }); await snap(p, "pay", { step: "[data-step=pay]" });
  await p.goto(vars.live + "/recover"); await p.waitForSelector("#recover-file", { state: "attached" }); await sleep(800); await still(p); await snap(p, "recover", { choose: ".slip", stored: ".jobs" });
  await p.setInputFiles("#recover-file", f); await p.waitForFunction(() => /No payment/.test(document.body.innerText), null, { timeout: 40000 }).catch(() => {}); await snap(p, "recover2", { job: ".facts", choose: ".slip" });
}, { w: 760, h: 900, profile: process.env.PROF }).finally(() => writeFileSync(join(d, "meta.json"), JSON.stringify(meta, null, 1)));
