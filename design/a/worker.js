// Runs the real model away from the page thread. Sends: the weights that become pins, real piece hashes, and story text.
import { Model } from "../shared/engine.js";
const hex = async b => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))].map(x => x.toString(16).padStart(2, "0")).join("");
const N = 8, COLS = 64, ROWS = 8, EA = 72, ER = 5;
const RINGS = ["emb", "0.q", "0.up", "1.q", "2.q", "3.q", "4.q", "4.down"]; // one tensor for each ring
let model, raw, run = 0;
const piece = i => raw.slice(Math.floor(raw.length * i / N), Math.floor(raw.length * (i + 1) / N));
const norm = a => { const s = [...a].map(Math.abs).sort((x, y) => x - y); return { thr: s[Math.floor(s.length * .58)], top: s[Math.floor(s.length * .985)] || 1 }; };
onmessage = async ({ data: d }) => {
  if (d.init) {
    raw = new Uint8Array(await (await fetch("../shared/bird.etch")).arrayBuffer());
    model = await Model.decode(raw.slice());
    const pins = new Float32Array(N * COLS * ROWS), etch = new Uint8Array(EA * ER * N);
    RINGS.forEach((k, r) => {
      const w = model.w[k], dim = 64, rows = w.length / dim, live = Array.from({ length: rows }, (_, a) => a).filter(a => { for (let b = 0; b < 8; b++) if (w[a * dim + b]) return true; }), at = (a, b) => w[live[a % live.length] * dim + b % dim];
      const g = Float32Array.from({ length: COLS * ROWS }, (_, i) => at(Math.floor(i / ROWS), i % ROWS)), n = norm(g);
      g.forEach((v, i) => { v = Math.abs(v); pins[r * COLS * ROWS + i] = v > n.thr ? Math.min(1, v / n.top) : 0; });
      for (let y = 0; y < ER; y++) for (let x = 0; x < EA; x++) etch[(r * ER + y) * EA + x] = 255 * Math.min(1, Math.abs(at(x, y + 8)) / n.top);
    });
    const hashes = []; for (let i = 0; i < N; i++) hashes.push(await hex(piece(i)));
    postMessage({ ready: 1, pins, etch, hashes, sizes: hashes.map((_, i) => piece(i).length), params: model.params });
  } else if (d.tamper !== undefined) {
    const p = piece(d.tamper); p[p.length >> 1] ^= 1; postMessage({ tampered: d.tamper, hash: await hex(p) });
  } else if (d.stop) run++;
  else if (d.prompt !== undefined) {
    const id = ++run; let buf = "", n = 0, words = 0;
    for await (const t of model.generate(d.prompt, { max: d.max || 150, temp: .3, topP: .9, seed: d.seed })) {
      if (id !== run) return;
      if (/[<>\[\]\t_\ufffd|{}~^]/.test(t)) break; // the current bird file sometimes loses its way: end the story there
      buf += t; words += /^\s/.test(t);
      if (words > 42 && /[.!?]"?$/.test(buf.trimEnd())) break;
      if (++n % 6 === 0) { postMessage({ id: d.id, text: buf }); buf = ""; await new Promise(r => setTimeout(r)); if (id !== run) return; }
    }
    postMessage({ id: d.id, text: buf, done: 1 });
  }
};
