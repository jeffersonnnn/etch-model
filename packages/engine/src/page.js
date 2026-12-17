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
  root.append(el("style", { textContent: `*{box-sizing:border-box}body{margin:0;background:#f5ccd0 repeating-radial-gradient(circle at 50% -40vh,#0000 0 11px,#14227f14 11px 12px);color:#14227f;font:18px/1.55 Georgia,'Times New Roman',serif}main{max-width:44rem;margin:0 auto;padding:7vh 20px 10vh}h1{font:900 clamp(2.2rem,8vw,4rem)/1 Didot,'Bodoni MT','Playfair Display',Georgia,serif;margin:0 0 .35em;overflow-wrap:anywhere}p{margin:0 0 1em}.b{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 1em}.b i{width:26px;height:26px;border:1.5px solid #14227f;font:italic 11px/23px Georgia,serif;text-align:center;transition:background .5s,color .5s}.b .ok{background:#14227f;color:#f5ccd0}.b .loading{background:#ff5a1c;color:#14227f}.b .failed{background:#fff;color:#a3180c;border-color:#a3180c}textarea,button{font:inherit;color:inherit;border:1.5px solid #14227f;border-radius:0;padding:.65em .85em;background:#fff0f1}textarea{width:100%;resize:vertical;display:block}button{background:#14227f;color:#fff0f1;cursor:pointer;margin-top:10px}button:hover{background:#0b1450}button:disabled{opacity:.55}:focus-visible{outline:3px solid #ff5a1c;outline-offset:2px}output{display:block;white-space:pre-wrap;margin:1.3em 0;min-height:9em;overflow-wrap:anywhere;font-size:1.25em;line-height:1.5}small{display:block;border-top:1.5px solid #14227f;padding-top:.8em}@media(prefers-reduced-motion:reduce){*{transition:none!important}}` }));
  const boxes = manifest.pieces.map((_, i) => el("i", { title: "Piece " + (i + 1), textContent: i + 1 })), st = el("p", { role: "status" }), ta = el("textarea", { rows: 2, value: m.prompt || "Once upon a time", maxLength: 2000 }), bt = el("button", { textContent: "Run the model", disabled: true }), out = el("output");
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
      try { for await (const t of model.generate(ta.value, { signal: stop.signal, max: 400, temp: m.temp ?? 0.6 })) out.textContent += t; } finally { stop = null; bt.textContent = "Run the model"; }
    };
    return model;
  } catch (e) { st.textContent = e.message; }
}
