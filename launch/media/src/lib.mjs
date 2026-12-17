// Shared helpers: the browser lock, one Brave, a small file server. Only this process's own browser is closed.
import { createRequire } from "node:module"; import { mkdirSync, rmdirSync, readFileSync, existsSync, statSync } from "node:fs"; import { createServer } from "node:http"; import { dirname, join, extname, normalize } from "node:path"; import { fileURLToPath } from "node:url";
export const SRC = dirname(fileURLToPath(import.meta.url)), OUT = join(SRC, ".."), REPO = join(SRC, "../../.."), CAP = join(SRC, "cap");
const { chromium } = createRequire(join(REPO, "apps/web/package.json"))("playwright-core"), LOCK = "/tmp/etch-browser.lock"; let held = false;
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function lock() { for (;;) { try { mkdirSync(LOCK); held = true; return; } catch { await sleep(5000); } } }
export function unlock() { if (held) { held = false; try { rmdirSync(LOCK); } catch {} } }
process.on("exit", unlock); for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => process.exit(1));
// run fn(ctx) with a browser under the lock. It stops by itself after `max` seconds, so other agents get the lock.
export async function browse(fn, { w = 1280, h = 800, dpr = 2, profile, max = 225, gpu = true, cast = false } = {}) {
  await lock(); let ctx, b; const timer = setTimeout(() => { console.log("time is up"); ctx?.close().finally(() => process.exit(2)); }, max * 1000);
  const o = cast ? { viewport: null, acceptDownloads: true } : { viewport: { width: w, height: h }, deviceScaleFactor: dpr, acceptDownloads: true }, l = { headless: true, executablePath: process.env.BROWSER || "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser", args: ["--disable-extensions", "--renderer-process-limit=2", "--hide-scrollbars", ...(gpu ? ["--use-angle=metal"] : []), ...(cast ? [`--force-device-scale-factor=${dpr}`, `--window-size=${w},${h + 81}`] : [])] };
  try { if (profile) ctx = await chromium.launchPersistentContext(profile, { ...l, ...o }); else { b = await chromium.launch(l); ctx = await b.newContext(o); } const p = ctx.pages()[0] || await ctx.newPage(); p.on("pageerror", e => console.log("ERR", e.message)); p.on("console", m => m.type() === "error" && console.log("LOG", m.text().slice(0, 200))); return await fn(p, ctx); }
  finally { clearTimeout(timer); await ctx?.close().catch(() => {}); await b?.close().catch(() => {}); unlock(); }
}
const type = { ".css": "text/css", ".jpg": "image/jpeg", ".js": "text/javascript", ".html": "text/html", ".png": "image/png", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".json": "application/json" };
export async function serve(root = OUT) { const s = createServer((q, r) => { const f = join(root, normalize(decodeURIComponent(q.url.split("?")[0]))); if (!f.startsWith(root) || !existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": type[extname(f)] || "application/octet-stream" }); r.end(readFileSync(f)); }); await new Promise(r => s.listen(0, "127.0.0.1", r)); return { url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() }; }
