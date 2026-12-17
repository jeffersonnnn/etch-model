import { addressToScript } from "@etch/btc";
import { chromium } from "playwright-core";
import { newKey, payAddressOf, xonlyOf } from "../../../packages/btc/src/keys";
import { serve } from "./dev"; import { fakeBackend } from "./fake-backend"; import { buildSite } from "./build";
const out = process.argv[2]!, only = process.argv[3];
await buildSite();
const fake = await fakeBackend(0); const srv = serve(0, fake.url); const url = `http://127.0.0.1:${srv.port}`;
const b = await chromium.launch({ headless: true, executablePath: "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser", args: ["--disable-extensions"] });
const c = await b.newContext({ viewport: { width: 1280, height: 850 }, acceptDownloads: true });
await c.addInitScript(() => { (window as any).unisat = { requestAccounts: async () => [] }; });
const page = await c.newPage();
page.on("console", (m) => m.type() === "error" && console.log("CONSOLE", m.text().slice(0, 300))); page.on("pageerror", (e) => console.log("PAGEERR", e.message));
const shot = async (n: string) => {
  for (const w of [1280, 390]) { await page.setViewportSize({ width: w, height: w === 390 ? 844 : 850 }); await page.waitForTimeout(w === 1280 ? 2200 : 500);
    const o = await page.evaluate(() => { const W = document.documentElement.clientWidth; return { sw: document.documentElement.scrollWidth, W, bad: [...document.querySelectorAll("main *,header *,footer *")].filter((e) => !e.closest(".ring,svg,.sr-only,.lost__sheet") && e.getBoundingClientRect().right > W + 1).slice(0, 3).map((e) => e.className || e.tagName) }; });
    if (o.sw > o.W || o.bad.length) console.log("OVERFLOW", n, w, JSON.stringify(o));
    await page.screenshot({ path: `${out}/${n}-${w}.png`, fullPage: true }); }
  await page.setViewportSize({ width: 1280, height: 850 }); console.log("shot", n);
};
const phase = (p: string) => page.waitForSelector(`.etch-job[data-phase=${p}]`, { timeout: 40000 });
const A = payAddressOf(xonlyOf(newKey()), "regtest");
async function toPay(shots: boolean, model: string) {
  await page.goto(`${url}/etch?model=${model}`); await page.waitForSelector(".etch-form", { timeout: 60000 });
  if (shots) { await page.click("[data-action=price]"); await shot("compare"); await page.click("[data-prompt=small] [data-action=run]"); await page.waitForTimeout(1500); }
  await page.fill("#f-name", "Small Bird"); await page.fill("#f-about", "A story model about a small bird that wants to see the sea."); await page.fill("#f-ordinals", A); await page.fill("#f-refund", A);
  await page.click("[data-action=price]"); await page.waitForSelector("table.price"); if (shots) await shot("price");
  await page.click("[data-action=make-key]"); await page.waitForSelector("[data-step=file]");
  const [d] = await Promise.all([page.waitForEvent("download"), page.click("[data-action=download-recovery]")]); if (shots) await shot("file");
  const f = `${out}/rec.json`; await d.saveAs(f); await page.setInputFiles("#recovery-check", f); await page.waitForSelector("[data-step=pay]"); return f;
}
const pay = async (n: number) => { const a = await page.evaluate(() => document.querySelector(".pay-to__address")!.textContent!); fake.chain.pay(addressToScript(a, "regtest"), n); };
const total = () => page.evaluate(() => Number(document.querySelector<HTMLElement>(".pay-to__amount")!.dataset.sats));
try {
  if (!only || only.includes("s")) { for (const [n, p] of [["etch", "/etch"], ["gallery", "/gallery"], ["token", "/token"], ["recover", "/recover"], ["lost", "/nope"]]) { await page.goto(url + p); await page.waitForTimeout(700); await shot(n!); } }
  await page.goto(`${url}/etch`); await page.fill("#upload-hub", "x"); await page.click("[data-action=fetch]"); await shot("etch-error");
  await page.setInputFiles("#upload-files", `${import.meta.dir}/../../../packages/press/work/stories260K.bin`);
  await page.waitForURL(/model=/, { timeout: 20000 }).catch(async () => { console.log(await page.locator(".upload__status").innerText()); }); await page.waitForSelector(".steps"); await page.waitForTimeout(800);
  const model = new URL(page.url()).searchParams.get("model")!; await page.screenshot({ path: `${out}/press.png` });
  const rec = await toPay(true, model); await shot("pay");
  const t = await total(); await pay(3000); await phase("under"); await shot("under"); await page.click("[data-panel=refund] summary"); await page.waitForFunction(() => (document.querySelector("#f-refund-rate") as HTMLInputElement)?.value); await page.click("[data-action=refund-look]"); await page.waitForSelector("[data-action=refund-go]"); await shot("refund");
  await pay(t + 5000 - 3000); await phase("writing"); await shot("writing"); await page.click("[data-panel=fee] summary"); await page.fill("#f-fee-rate", "9"); await page.click("[data-action=raise-look]"); await page.waitForTimeout(1500); await shot("raise");
  fake.chain.mine(); await page.waitForTimeout(12000); await shot("writing2"); const miner = setInterval(() => fake.chain.mine(), 2500);
  await page.waitForSelector("[data-action=open-model]", { timeout: 120000 }); await shot("done"); const job = page.url(); clearInterval(miner);
  await page.click("[data-action=open-model]"); await page.waitForSelector(".model[data-state=ready]"); await page.click("[data-prompt=model] [data-action=run]"); await page.waitForTimeout(2500); await shot("model"); await page.screenshot({ path: `${out}/model-fold.png` });
  await page.goto(`${url}/gallery`); await page.waitForSelector(".gallery__item img"); await page.waitForTimeout(800); await shot("gallery-full");
  await page.goto(`${url}/recover`); await page.setInputFiles("#recover-file", rec); await page.waitForTimeout(1500); await shot("recover-file");
  await page.route("**/api/etches/**", (r) => r.abort()); await page.route("**/api/gallery/**", (r) => r.abort()); await page.goto(job); await page.waitForTimeout(1500); await shot("offline");
  await page.goto(`${url}/etch/${"a".repeat(32)}`); await page.waitForTimeout(1200); await shot("missing");
} catch (e) { console.log("ERR", (e as Error).message.slice(0, 600)); await page.screenshot({ path: `${out}/err.png`, fullPage: true }); }
await b.close(); fake.stop(); srv.stop(true); process.exit(0);
