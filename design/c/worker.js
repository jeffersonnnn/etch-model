// Runs the real model away from the page thread, builds the land from its weights, and hashes the real file.
import { Model } from "../shared/engine.js"; import { buildLand } from "./land.js";
const N = 8, hex = async b => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))].map(x => x.toString(16).padStart(2, "0")).join("");
const half = v => { const s = v < 0 ? 32768 : 0, a = Math.abs(v); if (a < 6.1e-5) return s; const e = Math.min(15, Math.floor(Math.log2(a))); return s | (e + 15) << 10 | Math.min(1023, Math.round((a / 2 ** e - 1) * 1024)); };
let model, raw, run = 0; const piece = i => raw.slice(Math.floor(raw.length * i / N), Math.floor(raw.length * (i + 1) / N));
onmessage = async ({ data: d }) => {
  if (d.init) {
    raw = new Uint8Array(await (await fetch("../shared/bird.etch")).arrayBuffer()); model = await Model.decode(raw.slice());
    const hashes = []; for (let i = 0; i < N; i++) hashes.push(await hex(piece(i))); postMessage({ ready: 1, hashes });
    const L = buildLand(model, d.mobile ? 45000 : 70000), tex = new Uint16Array(L.h.length * 2); for (let i = 0; i < L.h.length; i++) { tex[i * 2] = half(L.h[i]); tex[i * 2 + 1] = half(L.ao[i]); }
    const mini = new Float32Array(160 * 80); for (let j = 0; j < 80; j++) for (let i = 0; i < 160; i++) mini[j * 160 + i] = L.h[(j * 8 + 4) * 1280 + i * 8 + 4];
    postMessage({ land: { tex, mini, plots: L.plots, strata: L.strata } }, [tex.buffer, mini.buffer]);
  } else if (d.tamper !== undefined) { const p = piece(d.tamper); p[p.length >> 1] ^= 1; postMessage({ tampered: d.tamper, hash: await hex(p) }); }
  else if (d.prompt !== undefined) {
    const id = ++run; let buf = "", n = 0, words = 0;
    for await (const t of model.generate(d.prompt, { max: 150, temp: .35, topP: .9, seed: d.seed })) {
      if (id !== run) return; if (/[<>\[\]\t_\ufffd|{}~^#*=\\/@$%&+]/.test(t)) break; // a bad symbol ends the story
      buf += t; words += /^\s/.test(t); if (words > 40 && /[.!?]"?$/.test(buf.trimEnd())) break;
      if (++n % 6 === 0) { postMessage({ rid: d.id, text: buf }); buf = ""; await new Promise(r => setTimeout(r)); }
    }
    if (id === run) postMessage({ rid: d.id, text: buf, done: 1 });
  }
};
