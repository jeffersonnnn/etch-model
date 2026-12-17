// The real bird model, away from the page thread: story text, real weights for the paper fibre, real hashes of the pieces.
import { Model } from "../shared/engine.js";
const N = 8, hex = async b => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))].map(x => x.toString(16).padStart(2, "0")).join(""); let model, raw, run = 0;
const piece = i => raw.slice(Math.floor(raw.length * i / N), Math.floor(raw.length * (i + 1) / N)), nap = () => new Promise(r => setTimeout(r));
onmessage = async ({ data: d }) => {
  if (d.init) {
    raw = new Uint8Array(await (await fetch("../shared/bird.etch")).arrayBuffer()); const hashes = []; for (let i = 0; i < N; i++) hashes.push(await hex(piece(i)));
    model = await Model.decode(raw.slice()); const w = model.w["0.q"], m = w.reduce((a, v) => Math.max(a, Math.abs(v)), 1e-9), fibres = Float32Array.from(w.filter(v => v), v => v / m * 2.5); postMessage({ ready: 1, hashes, fibres });
  } else if (d.tamper !== undefined) { const p = piece(d.tamper); p[p.length >> 1] ^= 1; postMessage({ tampered: d.tamper, hash: await hex(p) }); }
  else if (d.prompt !== undefined) {
    const id = ++run; let all = "", sent = 0, n = 0;
    const bad = t => t.search(/[^A-Za-z0-9 .,!?'"\n:;-]/), words = t => (t.match(/\S+/g) || []).length;
    for await (const t of model.generate(d.prompt, { max: 150, temp: .35, topP: .9, seed: d.seed })) {
      if (id !== run) return; all += t; const b = bad(all); let end = b >= 0; if (end) all = all.slice(0, b); // the current bird file can lose its way: cut the story there
      if (!end && words(all) > 44 && /[.!?]"?$/.test(all.trimEnd())) end = true;
      if (end) break; if (++n % 5 === 0) { const k = all.lastIndexOf(" "); if (k > sent) { postMessage({ id: d.id, text: all.slice(sent, k) }); sent = k; } await nap(); if (id !== run) return; }
    }
    postMessage({ id: d.id, text: all.slice(sent), done: 1 });
  }
};
