import { facts, price } from "../shared/facts.js";
import { createScene, cl, ss } from "./scene.js";
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], el = (t, p = {}, ...c) => { const e = Object.assign(document.createElement(t), p); e.append(...c); return e; };
const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches, small = innerWidth <= 860;
const usd = n => "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), int = n => Math.round(n).toLocaleString("en-US"), size = b => b >= 1e6 ? (b / 1e6).toFixed(1) + " MB" : int(b / 1e3) + " KB", held = p => p.total - p.miner - p.service;
const bird = price(facts.birdBytes), slots = { kb: facts.birdKB, price: usd(bird.usd), miner: usd(bird.minerUsd), service: usd(bird.serviceUsd), bytes: int(facts.birdBytes), held: int(held(bird)) }; $$("[data-f]").forEach(e => e.textContent = slots[e.dataset.f]);
const per = facts.birdBytes / facts.birdParams; // bytes for each parameter, from the bird model
let scene, film = false, dirty = true, ready = false;

// ---- the model
const worker = new Worker("worker.js", { type: "module" }), START = "Once there was a small bird who"; let gid = 0, queue = "", done = true, timer = 0, idle = 0, text = START, hashes = [];
worker.onmessage = ({ data: d }) => {
  if (d.ready) { ready = true; hashes = d.hashes; $("#go").disabled = false; parts(); write(); boot(d.fibres); }
  else if (d.tampered !== undefined) { if (bad !== d.tampered) return; const li = $("#parts").children[bad]; li.className = "no"; li.querySelector("b").textContent = d.hash.slice(0, 6); $("#vd").textContent = `Part ${bad + 1} no longer matches its hash, so the model won't run. Pick it again to put the byte back.`; }
  else if (d.id === gid) { queue += d.text; done = !!d.done; if (!timer) tick(); }
}; worker.onerror = e => { $("#out").textContent = "The bird model did not load. Reload the page to try again."; console.warn(e.message); boot(); }; worker.postMessage({ init: 1 });
function write() { clearTimeout(timer); clearTimeout(idle); timer = 0; gid++; queue = ""; done = false; text = $("#pr").value.trim() || START; $("#out").replaceChildren(text); $("#out").style.transform = ""; worker.postMessage({ prompt: text, id: gid, seed: 1 + Math.floor(Math.random() * 1e9) }); }
const at = (k, fx, fy) => { const r = $(`[data-k=${k}]`).getBoundingClientRect(); return [r.x + r.width * fx, r.y + r.height * fy]; };
function tick() {
  timer = 0; if (document.hidden || film) { timer = setTimeout(tick, 400); return; } const mid = scrollY > innerHeight * .9 && scrollY < document.body.scrollHeight - innerHeight * 2; if (mid) { timer = setTimeout(tick, 400); return; }
  const m = queue.match(/^\s*\S+(?=\s)/) || (done && queue.trim() ? [queue] : null);
  if (!m) { if (!done) timer = setTimeout(tick, 60); else if (!reduced) idle = setTimeout(() => { if (document.activeElement !== $("#pr")) write(); }, 7000); return; }
  if (reduced) { if (!done) { timer = setTimeout(tick, 80); return; } text += queue; $("#out").append(queue); queue = ""; } else { queue = queue.slice(m[0].length); const w = m[0].trim(); text += " " + w; $("#out").append(/^\s/.test(m[0]) ? " " : "", el("span", { className: "w", textContent: w })); if (scene) { scene.wave(); const low = scrollY > innerHeight, [x, y] = low ? at("close", .9, .5) : at("hero", .93, .36); scene.ripple(x, y, .55); } }
  const o = $("#out"), over = o.scrollHeight - o.parentElement.clientHeight, lh = parseFloat(getComputedStyle(o).lineHeight); o.style.transform = over > 3 ? `translateY(${-Math.ceil((over - 3) / lh) * lh}px)` : ""; const s = text.split(/(?<=[.!?]"?)\s+/); $("#last").textContent = s.at(-1).length < 26 && s.length > 1 ? s.slice(-2).join(" ") : s.at(-1);
  const w = m[0]; timer = setTimeout(tick, /[.!?]"?$/.test(w) ? 720 : /,$/.test(w) ? 460 : 270);
}
$("#pf").onsubmit = e => { e.preventDefault(); if (ready) write(); };

// ---- file, link, estimate
const show = (...n) => { $("#est").replaceChildren(...n); $("#est").hidden = false; dirty = true; }, fail = m => show(el("p", { className: "err", textContent: m }));
function estimate(name, n) { if (n > 30e6) { fail(`${name} has about ${int(n / 1e6)} million parameters. The limit is 30 million.`); return; } const p = price(n * per); show(el("p", { textContent: `Estimate for ${name}: about ${int(n)} parameters, ${size(n * per)} after shrinking, ${p.pieces} ${p.pieces === 1 ? "piece" : "pieces"}` }), el("b", { textContent: usd(p.usd) })); return { name, p }; }
async function count(f) { if (!/\.bin$/i.test(f.name)) try { const n = Number(new DataView(await f.slice(0, 8).arrayBuffer()).getBigUint64(0, true)); if (n > 8 && n < 2e7 && n < f.size) { const h = JSON.parse(await f.slice(8, 8 + n).text()); let t = 0; for (const k in h) if (k !== "__metadata__") t += h[k].shape.reduce((a, b) => a * b, 1); if (t) return t; } } catch { /* unreadable header: use the file size */ } return f.size / 4; }
async function take(f) { if (!f) return; if (!/\.(safetensors|bin)$/i.test(f.name)) return fail(`${f.name} isn't a .safetensors or .bin file.`); if (!f.size) return fail(`${f.name} is empty.`); const e = estimate(f.name, Math.max(1, Math.round(await count(f)))); if (e) play(e); }
$("#file").onchange = e => { take(e.target.files[0]); e.target.value = ""; };
$("#hff").onsubmit = async e => { e.preventDefault(); const m = $("#hf").value.trim().match(/^(?:https?:\/\/)?(?:www\.)?(?:huggingface\.co\/|hf\.co\/)?([\w.-]+\/[\w.-]+?)(?:\/(?:tree|blob|resolve)\/.*)?\/?$/); if (!m) return fail("Paste a link such as huggingface.co/roneneldan/TinyStories-1M."); show(el("p", { textContent: "Reading the size from Hugging Face" }));
  try { const r = await fetch(`https://huggingface.co/api/models/${m[1]}?blobs=true`); if (!r.ok) throw 0; const j = await r.json(), s = j.siblings || [], w = s.find(x => /\.safetensors$/.test(x.rfilename)) || s.find(x => /\.bin$/.test(x.rfilename)), n = j.safetensors?.total || (w?.size || 0) / 4; if (!n) return fail("That repository has no .safetensors or .bin weights."); const q = estimate(m[1], Math.round(n)); if (q) play(q); } catch { fail("Hugging Face didn't return that model. Check the link, or drop the file here."); } };
if (innerWidth < 1500) $("#hf").placeholder = small ? "name/model" : "hf.co/name/model";
let dn = 0; const over = v => { document.body.classList.toggle("over", v); dragging = v ? 1 : 0; }; let dragging = 0; const files = e => e.dataTransfer?.types.includes("Files");
addEventListener("dragenter", e => { if (files(e)) { e.preventDefault(); dn++; over(true); } }); addEventListener("dragover", e => files(e) && e.preventDefault()); addEventListener("dragleave", () => { dn = Math.max(0, dn - 1); if (!dn) over(false); }); addEventListener("drop", e => { if (!e.dataTransfer?.files.length) return; e.preventDefault(); dn = 0; over(false); take(e.dataTransfer.files[0]); });

// ---- the film
function play(e) { if (!scene || film) return; film = true; scrollTo({ top: 0, behavior: "instant" }); document.body.classList.add("film"); scene.play(); if (reduced) { scene.st.filmT = 6.2; setTimeout(end, 6000); }
  $("#b2").textContent = (e ? `${e.name} would take ${e.p.pieces} ${e.p.pieces === 1 ? "piece" : "pieces"}, about ${usd(e.p.usd)}. ` : "The bird model fits in one piece. ") + "This shows a larger model in eight pieces."; dirty = true; $("#stop").focus({ preventScroll: true }); }
function end() { if (!film) return; film = false; scene.stop(); document.body.classList.remove("film"); dirty = true; if (document.activeElement === $("#stop")) $("#show").focus({ preventScroll: true }); if (done && !queue) write(); }
$("#show").onclick = () => play(); $("#stop").onclick = end; addEventListener("keydown", e => e.key === "Escape" && end()); addEventListener("scroll", () => { dirty = true; if (film && scrollY > 40) end(); }, { passive: true });
$("#again").onclick = () => { scrollTo({ top: 0, behavior: reduced ? "instant" : "smooth" }); $("#hf").focus({ preventScroll: true }); };
let said = ""; const say = s => { if (s !== said) $("#b1").textContent = said = s; };

// ---- sections
const boxes = Array.from({ length: 12 }, (_, i) => { const l = el("li", { title: `Piece ${i + 1}` }, el("i"), el("span", { textContent: i + 1 })); $("#boxes").append(l); return l; }); let bad = -1;
function parts() { hashes.forEach((h, i) => { const b = el("button", { type: "button", title: h }, `Part ${i + 1}`, el("b", { textContent: h.slice(0, 6) })); b.onclick = () => tamper(i); $("#parts").append(el("li", {}, b)); }); }
function tamper(i) { const st = scene?.st, li = [...$("#parts").children]; if (bad >= 0) { li[bad].className = "ok"; li[bad].querySelector("b").textContent = hashes[bad].slice(0, 6); } if (st) { st.was = bad; st.badT = scene.now; } if (bad === i) { bad = -1; $("#vd").textContent = "Every hash matches again."; } else { bad = i; worker.postMessage({ tamper: i }); } if (st) st.bad = bad; dirty = true; }
let rate = facts.feeRate; const cr = $("#cr"); [1, 2, 5].forEach(r => { const b = el("button", { type: "button", textContent: r + " sat/vB" }); b.setAttribute("aria-pressed", r === rate); b.onclick = () => { rate = r; $$("#cf button").forEach(x => x.setAttribute("aria-pressed", x === b)); cost(); }; $("#cf").append(b); });
const show$ = [0, 0, 0], aim$ = [0, 0, 0]; let split = [.8, .13, .07], csize = .7;
function cost() { const v = cr.value / 100, n = Math.round(260032 * (30e6 / 260032) ** v / 1e3) * 1e3, p = price(n * per, rate), h = held(p), t = p.total; split = [p.miner / t, p.service / t, h / t]; csize = v; aim$[0] = p.minerUsd; aim$[1] = p.serviceUsd; aim$[2] = h * facts.satUsd; $("#cp").textContent = int(n); $("#chs").textContent = int(h) + " sats"; cr.setAttribute("aria-valuetext", int(n) + " parameters"); $("#cb").textContent = `${usd(p.usd)} in total for ${p.pieces} ${p.pieces === 1 ? "piece" : "pieces"}. This is an estimate.`; dirty = true; }
cr.oninput = cost; cost(); const money = k => aim$.forEach((a, i) => { show$[i] += (a - show$[i]) * k; if (Math.abs(a - show$[i]) < .006) show$[i] = a; const t = usd(show$[i]), e = [$("#cm"), $("#cs"), $("#ch")][i]; if (e.textContent !== t) e.textContent = t; }); money(1);
$$(".sum [data-i]").forEach(d => { d.onpointerenter = () => { if (scene) scene.st.part = +d.dataset.i; dirty = true; }; d.onpointerleave = () => { if (scene) scene.st.part = -1; dirty = true; }; });
[[facts.birdName, facts.birdParams, "Running above"], ["Harbour weather", 1.2e6, "Sample"], ["Chess openings", 4.8e6, "Sample"], ["Night bus poems", 2.6e6, "Sample"]].forEach(([n, p, t], i) => { const s = el("div", { className: "stage" }); s.dataset.k = "print"; s.dataset.i = i; const b = el("button", { type: "button" }, s, el("span", { className: "tag", textContent: t }), el("h3", { textContent: n }), el("span", { textContent: int(p) + " parameters" }), el("span", { textContent: (i ? "about " : "") + size(p * per) })); const on = v => () => { if (scene) scene.st.hot = v; dirty = true; }; b.onpointerenter = b.onfocus = on(i); b.onpointerleave = b.onblur = on(null); b.onclick = () => i ? on(i)() : ($("#pr").focus({ preventScroll: true }), scrollTo({ top: 0, behavior: reduced ? "instant" : "smooth" })); $("#gal").append(el("li", {}, b)); });

// ---- the frame: where each tray is on the screen, and how far the reader is through it
const stages = $$(".stage").map(e => ({ e, kind: e.dataset.k, i: +e.dataset.i || 0 })); const smooth = {};
function read(k) {
  const vh = innerHeight, out = []; for (const s of stages) { const r = s.e.getBoundingClientRect(); if (r.bottom < -90 || r.top > vh + 90) { if (k === 1) delete smooth[s.kind + s.i]; continue; } let p; if (s.kind === "boxes") { const q = $("#pieces").getBoundingClientRect(); p = cl(-q.top / Math.max(1, q.height - vh)); } else p = cl((vh - r.top) / (vh + r.height)); const id = s.kind + s.i, o = smooth[id] ?? p; smooth[id] = reduced ? p : o + (p - o) * k; out.push({ kind: s.kind, i: s.i, p: smooth[id], rect: { x: r.x, y: r.y, w: r.width, h: r.height } }); } return out;
}
const CAP = t => { const s = scene.st, T = scene.T, e = s.etched || [], n = e.filter(x => x >= 1).length; return t < T.cut ? "One model, whole" : t < T.down ? "Cut into eight exact strips" : n < 8 ? `Etching piece ${n + 1} into block ${n + 1}` : t < T.check ? "Eight pieces, eight blocks" : s.wrong ? "Piece 6 doesn't fit its line, so it is refused" : t < T.close - .2 ? `Checking the pieces: ${s.checked} of 8 fit` : t < T.close + 1.9 ? "Every piece fits" : "And it writes again"; };
let bn = -1;
async function boot(fibres) {
  try { scene = await createScene($("#gl"), { small, reduced, fibres }); } catch (e) { console.warn("The scene did not start:", e.message); return; }
  window.__scene = scene; document.body.classList.add("live"); let last = performance.now(), seen = last, lost = false; const wake = () => seen = performance.now(); ["scroll", "pointermove", "keydown", "pointerdown"].forEach(e => addEventListener(e, wake, { passive: true })); $("#gl").addEventListener("webglcontextlost", e => { e.preventDefault(); lost = true; end(); document.body.classList.remove("live"); });
  let mx = 0, my = 0, mt = 0; addEventListener("pointermove", e => { if (e.pointerType === "touch" || reduced || film) return; const n = performance.now(), d = Math.hypot(e.clientX - mx, e.clientY - my); if (n - mt > 170 && d > 26) { mt = n; mx = e.clientX; my = e.clientY; for (const s of stages) { const r = s.e.getBoundingClientRect(); if (mx > r.x && mx < r.right && my > r.y && my < r.bottom) scene.ripple(mx, my, .42); } } }, { passive: true });
  const loop = now => {
    if (lost) return; requestAnimationFrame(loop); if (document.hidden || window.__hold) { last = now; return; } if (reduced && !dirty) return; const busy = film || dirty || now - seen < 2200; if (now - last < (busy ? 14 : 30)) return; const dt = Math.min(.1, (now - last) / 1000); last = now;
    const v = read(1 - Math.exp(-dt * 9)), st = scene.st; dirty = false; const h = $("#hash").getBoundingClientRect(); st.drag += (dragging - st.drag) * Math.min(1, dt * 7); for (let i = 0; i < 3; i++) st.parts[i] += (split[i] - st.parts[i]) * (reduced ? 1 : Math.min(1, dt * 9)); st.size += (csize - st.size) * (reduced ? 1 : Math.min(1, dt * 9));
    const y = scrollY; if (v.length || (h.bottom > -60 && h.top < innerHeight + 60) || y !== loop.y || busy) scene.frame(dt, v, [h.top + y + 40, h.bottom + y - 40, 0, 0], y); loop.y = y; dom(v);
  }; requestAnimationFrame(loop);
}
function dom(v) {
  const st = scene.st; money(reduced ? 1 : .2); if (film) { const t = st.filmT; say(CAP(t)); if (t > scene.T.end) end(); }
  const s = v.find(x => x.kind === "shrink"); if (s) { const x = cl((s.p - .44) / .36), k = x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2, z = 1 + (Math.sqrt(facts.birdBytes / facts.birdBytesBefore) - 1) * (reduced ? 1 : k); $("#cnt").textContent = int(facts.birdBytesBefore * z * z); }
  if (v.some(x => x.kind === "boxes") && st.boxes) { st.boxes.forEach((f, i) => { boxes[i].style.setProperty("--f", f.toFixed(3)); boxes[i].classList.toggle("on", f > .55); }); const n = st.boxes.filter(f => f > .99).length; if (n !== bn) { bn = n; $("#bn").textContent = `Example of a larger model with twelve pieces: ${n} in a block`; } }
  if (st.at) [...$("#parts").children].forEach((li, i) => { if (li.className !== "no") { const c = st.at[i] === 1 ? "ok" : ""; if (li.className !== c) li.className = c; } });
}
addEventListener("resize", () => { scene?.size(); dirty = true; }); document.fonts?.ready.then(() => dirty = true);
