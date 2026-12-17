// Runs the real model away from the page thread. Sends: the real integers behind the weights, real tile hashes, and the story.
const hex = async b => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))].map(x => x.toString(16).padStart(2, "0")).join(""), N = 20;
let model, raw, run = 0; const piece = i => raw.slice(Math.floor(raw.length * i / N), Math.floor(raw.length * (i + 1) / N));
async function load() {
  raw = new Uint8Array(await (await fetch("../shared/bird.etch")).arrayBuffer());
  // The engine turns the stored integers into floats and drops them. This keeps a copy, so the loupe shows the numbers in the file.
  const src = await (await fetch("../shared/engine.js")).text(), mark = "F=A.tensor(p,f,S);", patched = src.includes(mark);
  const { Model } = patched ? await import(URL.createObjectURL(new Blob([src.replace(mark, mark + "(s.ints||={})[y]=F;")], { type: "text/javascript" }))) : await import("../shared/engine.js");
  model = await Model.decode(raw.slice()); const ints = [];
  for (const [k, w] of Object.entries(model.w)) { const q = model.ints?.[k]; if (q) ints.push(q); else if (!patched && w.length > 999) { let m = 1e9; for (const v of w) if (v && Math.abs(v) < m) m = Math.abs(v); ints.push(Int32Array.from(w, v => Math.round(v / m))); } }
  // leave out empty rows (words that the model never uses), so every part of the portrait gets ink
  const all = new Int16Array(ints.reduce((a, b) => a + b.length, 0)); let o = 0; for (const a of ints) for (let i = 0; i < a.length; i += 64) { const row = a.subarray(i, i + 64); let z = 0; for (const v of row) z += !v; if (z < row.length * .5) { all.set(row, o); o += row.length; } }
  const hashes = []; for (let i = 0; i < N; i++) hashes.push(await hex(piece(i)));
  const used = all.slice(0, o); postMessage({ ready: 1, ints: used, hashes }, [used.buffer]);
}
onmessage = async ({ data: d }) => {
  if (d.init) return load().catch(e => postMessage({ error: e.message }));
  if (d.tamper !== undefined) { const p = piece(d.tamper); p[p.length >> 1] ^= 1; return postMessage({ tampered: d.tamper, hash: await hex(p) }); }
  if (d.stop) return run++;
  const id = ++run; let buf = "", n = 0, words = 0;
  for await (const t of model.generate(d.prompt, { max: 150, temp: .35, topP: .9, seed: d.seed })) {
    if (id !== run) return;
    if (/[^\x20-\x7e\n\u2018\u2019\u201c\u201d]|[<>\[\]_|{}~^\\]/.test(t)) break; // the sample model sometimes loses its way: end the story there
    buf += t; words += /^\s/.test(t); if (words > 38 && /[.!?]"?$/.test(buf.trimEnd())) break;
    if (++n % 6 === 0) { postMessage({ id: d.id, text: buf }); buf = ""; await new Promise(r => setTimeout(r)); if (id !== run) return; }
  }
  postMessage({ id: d.id, text: buf, done: 1 });
};
