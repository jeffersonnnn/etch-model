// Records the live first page at its real speed: node rec-home.mjs bird | check | token
import { browse, CAP, sleep } from "./lib.mjs"; import vars from "../vars.js"; import { writeFileSync, mkdirSync, rmSync } from "node:fs"; import { join } from "node:path";
const what = process.argv[2] || "bird", dir = join(CAP, what); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
const W = 480, H = 1240;
await browse(async (p, ctx) => {
  if (what === "check") await ctx.addInitScript(() => { Math.random = () => .3; }); // the same tile each time: piece 7, with the eye
  await p.goto(vars.live); await p.waitForFunction(() => !["loading", undefined].includes(document.querySelector("[data-prompt=home]")?.dataset.state), null, { timeout: 60000 }); await sleep(1500);
  const rect = s => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, s), meta = { w: W, h: H, frames: [], marks: {} };
  let t0 = Date.now(), on = true; const shot = async () => { const t = Date.now() - t0, f = String(meta.frames.length).padStart(4, "0") + ".jpg"; await p.screenshot({ type: "jpeg", quality: 95, path: join(dir, f) }); meta.frames.push({ f, t: (t + Date.now() - t0) / 2 }); };
  const go = async (ms, until) => { const s = Date.now(); while (Date.now() - s < ms) { await shot(); if (until && await until()) break; } };
  if (what === "token") { await p.setViewportSize({ width: 1280, height: 800 }); await p.evaluate(() => document.querySelector("[data-section=token]").scrollIntoView({ block: "center", behavior: "instant" })); await p.mouse.move(1270, 10); await sleep(3500); await p.screenshot({ path: join(dir, "token.png") }); meta.stage = await rect("[data-section=token] .stage"); }
  if (what === "check") {
    await p.evaluate(() => { const e = document.querySelector("[data-section=check] .stage"); scrollTo({ top: e.getBoundingClientRect().top + scrollY - 10, behavior: "instant" }); }); await sleep(3500);
    meta.stage = await rect("[data-section=check] .stage"); meta.hash = await rect("[data-section=check] .hash"); meta.btn = await rect("[data-section=check] .btn");
    const b = p.locator("[data-section=check] .btn"); await b.hover(); await sleep(500); t0 = Date.now(); await go(700); meta.marks.press = Date.now() - t0; await Promise.all([b.click(), go(2700)]); meta.marks.back = Date.now() - t0; meta.bad = await p.evaluate(() => document.querySelector("[data-section=check] .hash").innerText); await Promise.all([b.click(), go(2600)]);
  }
  if (what === "bird") {
    await p.evaluate(() => { const e = document.querySelector("[data-section=hero] .stage"); scrollTo({ top: e.getBoundingClientRect().top + scrollY - 10, behavior: "instant" }); }); const st = () => p.evaluate(() => document.querySelector("[data-prompt=home]").dataset.state);
    for (let i = 0; i < 90 && await st() === "running"; i++) await sleep(400); // the page writes a first story by itself
    meta.stage = await rect("[data-section=hero] .stage"); meta.row = await rect(".prompt__label"); meta.input = await rect("#prompt-home"); meta.btn = await rect(".prompt__run"); meta.say = await rect(".say"); meta.view = await rect(".view");
    const b = p.locator(".prompt__run"); await b.hover(); await sleep(300); t0 = Date.now(); await go(600); meta.marks.press = Date.now() - t0; await Promise.all([b.click(), go(12000, async () => /[.!?]"?\s*$/.test(await p.evaluate(() => document.querySelector(".prompt__text").textContent)))]); await go(900); meta.text = await p.evaluate(() => document.querySelector(".say").textContent);
  }
  writeFileSync(join(dir, "meta.json"), JSON.stringify(meta, null, 1)); console.log(what, meta.frames.length, "frames", JSON.stringify({ ...meta, frames: undefined }));
}, { w: W, h: H, dpr: 2 });
