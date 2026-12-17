// Screen recorder for the demo video. It keeps every frame that the browser paints, with its time: const r = await recorder(page, dir)
import { mkdirSync, rmSync, writeFileSync } from "node:fs"; import { execFileSync } from "node:child_process"; import { join } from "node:path"; import { sleep } from "./lib.mjs";
export async function recorder(p, dir) {
  const cdp = await p.context().newCDPSession(p); let R = null;
  cdp.on("Page.screencastFrame", e => { cdp.send("Page.screencastFrameAck", { sessionId: e.sessionId }).catch(() => {}); if (!R) return; const f = String(R.frames.length).padStart(5, "0") + ".jpg"; writeFileSync(join(R.d, f), Buffer.from(e.data, "base64")); R.frames.push({ f, t: e.metadata.timestamp * 1000 }); });
  const now = () => Date.now() - R.t0;
  return {
    async start(name) { const d = join(dir, name); rmSync(d, { recursive: true, force: true }); mkdirSync(d, { recursive: true }); R = { name, d, frames: [], t0: Date.now(), marks: {} }; await cdp.send("Page.startScreencast", { format: "jpeg", quality: 93, maxWidth: 2560, maxHeight: 1440, everyNthFrame: 1 }); await sleep(150); },
    mark(k, v = {}) { R.marks[k] = { t: now(), ...v }; },
    async at(k, sel) { const b = await p.locator(sel).last().boundingBox(); this.mark(k, { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }); },
    async click(k, sel) { const l = p.locator(sel).last(); await l.hover(); await sleep(250); await this.at(k, sel); await l.click(); },
    // a scroll with slow in and slow out
    async scroll(sel, top, ms = 900) { await p.evaluate(([s, top, ms]) => new Promise(r => { const a = scrollY, b = Math.max(0, document.querySelector(s).getBoundingClientRect().top + scrollY - top), t0 = performance.now(), e = x => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2, f = t => { const x = Math.min(1, (t - t0) / ms); scrollTo({ top: a + (b - a) * e(x), behavior: "instant" }); x < 1 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); }), [sel, top, ms]); },
    // a 30 frames a second file at the real speed
    async stop() { const end = Date.now(); await cdp.send("Page.stopScreencast"); const { d, frames, t0, name, marks } = R; R = null; if (!frames.length) return console.log(name, "no frames"); const fr = frames.map(x => ({ ...x, t: Math.max(0, x.t - t0) })); fr[0].t = 0; const L = fr.map((x, i) => `file '${x.f}'\nduration ${Math.max(.001, ((fr[i + 1]?.t ?? end - t0) - x.t) / 1000).toFixed(4)}`).join("\n") + `\nfile '${fr.at(-1).f}'\n`; writeFileSync(join(d, "list.txt"), L);
      const o = join(dir, name + ".mp4"); execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", join(d, "list.txt"), "-vf", "fps=30,scale=2560:1440:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-preset", "fast", "-crf", "15", "-g", "15", "-movflags", "+faststart", o]); writeFileSync(join(dir, name + ".json"), JSON.stringify({ len: end - t0, frames: fr.length, marks }, null, 1)); rmSync(d, { recursive: true }); console.log(name, ((end - t0) / 1000).toFixed(1) + " s", fr.length, "frames", JSON.stringify(marks)); },
  };
}
