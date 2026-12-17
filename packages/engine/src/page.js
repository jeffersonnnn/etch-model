// The page part of the engine. A model page is a few lines of HTML: it holds the manifest (the
// inscription ID, size and SHA-256 of every piece) and calls mount(manifest).
import { Model } from "./engine.js";
export { Model };

const hex = async b => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))].map(x => x.toString(16).padStart(2, "0")).join("");

// Fetches each piece, checks its size and hash, joins them, checks the whole. get(id) returns bytes.
export async function load(manifest, { get, onPiece } = {}) {
  get ||= async id => { const r = await fetch("/content/" + id); if (!r.ok) throw Error("HTTP " + r.status); return new Uint8Array(await r.arrayBuffer()); };
  const n = manifest.pieces.length, parts = Array(n); let next = 0;
  const work = async () => {
    for (let i; (i = next++) < n;) {
      const p = manifest.pieces[i]; let b, err;
      onPiece?.(i, "loading");
      for (let k = 0; k < 4 && !b; k++) try { b = await get(p.id); } catch (e) { err = e; await new Promise(r => setTimeout(r, 800 * (k + 1))); }
      if (!b) { onPiece?.(i, "failed"); throw Error(`Piece ${i + 1} did not load (${err.message})`); }
      if (b.length !== p.size || await hex(b) !== p.sha256) { onPiece?.(i, "failed"); throw Error(`Piece ${i + 1} does not match its hash, so the model will not run`); }
      parts[i] = b; onPiece?.(i, "ok");
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, n) }, work));
  const all = new Uint8Array(manifest.size); let o = 0;
  for (const b of parts) { all.set(b, o); o += b.length; }
  if (o !== manifest.size || await hex(all) !== manifest.sha256) throw Error("The joined file does not match its hash, so the model will not run");
  return all;
}

export async function mount(manifest, root = document.body) {
  const m = manifest.meta || {}, el = (t, p = {}, ...c) => { const e = Object.assign(document.createElement(t), p); e.append(...c); return e; };
  document.title = m.name || "Etched model";
  root.append(el("style", { textContent: `*{box-sizing:border-box}body{margin:0;background:#f3efe4;color:#1d1a14;font:18px/1.55 Georgia,serif}main{max-width:42rem;margin:0 auto;padding:8vh 20px}h1{font-size:clamp(2rem,7vw,3.4rem);line-height:1.05;margin:0 0 .4em;font-weight:400}p{margin:0 0 1em}.b{display:flex;flex-wrap:wrap;gap:5px;margin:0 0 1em}.b i{width:18px;height:18px;border:1.5px solid #1d1a14;border-radius:2px;transition:background .4s}.b .ok{background:#1d1a14}.b .loading{background:#c9bfa5}.b .failed{background:#b3261e}textarea,button{font:inherit;color:inherit;border:1.5px solid #1d1a14;border-radius:3px;padding:.6em .8em;background:#fffdf6}textarea{width:100%;resize:vertical}button{background:#1d1a14;color:#f3efe4;cursor:pointer;margin-top:8px}button:hover{background:#4a4233}button:disabled{opacity:.5}:focus-visible{outline:3px solid #a4632a;outline-offset:2px}output{display:block;white-space:pre-wrap;margin-top:1.4em;min-height:8em;overflow-wrap:anywhere}small{color:#5d5544}` }));
  const boxes = manifest.pieces.map((_, i) => el("i", { title: "Piece " + (i + 1) })), st = el("p", { role: "status" }), ta = el("textarea", { rows: 2, value: m.prompt || "Once upon a time", maxLength: 2000 }), bt = el("button", { textContent: "Run the model", disabled: true }), out = el("output");
  ta.setAttribute("aria-label", "Prompt");
  root.append(el("main", {}, el("h1", { textContent: m.name || "Etched model" }), el("p", { textContent: m.about || "" }), el("div", { className: "b" }, ...boxes), st, ta, bt, out, el("small", { textContent: "The model and the code on this page are stored in Bitcoin blocks. It runs on your device." })));
  let ok = 0;
  try {
    const raw = await load(manifest, { onPiece: (i, s) => { boxes[i].className = s; if (s === "ok") ok++; st.textContent = `${ok} of ${boxes.length} pieces read from the chain and checked`; } });
    const model = await Model.decode(raw, f => { st.textContent = `Every hash matches. Unpacking ${Math.round(f * 100)}%`; });
    st.textContent = `${model.params.toLocaleString("en")} parameters in ${raw.length.toLocaleString("en")} bytes. Every hash matches.`;
    let stop; bt.disabled = false;
    bt.onclick = async () => {
      if (stop) { stop.abort(); return; }
      stop = new AbortController(); bt.textContent = "Stop"; out.textContent = ta.value;
      try { for await (const t of model.generate(ta.value, { signal: stop.signal, max: 400 })) out.textContent += t; } finally { stop = null; bt.textContent = "Run the model"; }
    };
    return model;
  } catch (e) { st.textContent = e.message; }
}
