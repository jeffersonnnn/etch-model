import { facts, price } from "../shared/facts.js"; import { createScene, cl, ss, mix, BAD, N } from "./scene.js"; import { art } from "./notes.js";
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], el = (t, p = {}, ...c) => { const e = Object.assign(document.createElement(t), p); e.append(...c); return e; };
const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches, touch = matchMedia("(hover:none)").matches, KEEP = p => 546 * (p.pieces + 2);
const usd = n => "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), int = n => Math.round(n).toLocaleString("en-US"), size = b => b >= 1e6 ? (b / 1e6).toFixed(1) + " MB" : int(b / 1e3) + " KB";
const bird = price(facts.birdBytes), slots = { kb: facts.birdKB, price: usd(bird.usd), miner: usd(bird.minerUsd), service: usd(bird.serviceUsd), keep: int(KEEP(bird)), bytes: int(facts.birdBytes) }; $$("[data-f]").forEach(e => e.textContent = slots[e.dataset.f]);
const perParam = facts.birdBytes / facts.birdParams, x = { drag: 0, ratio: Math.sqrt(facts.birdBytes / facts.birdBytesBefore), bad: -1, badT: 0, shake: 0, cost: .5, part: .13, pieces: 1, filled: 0, bar: 96 };
$("#hint").textContent = (touch ? "Touch" : "Point at") + " the bird to read the weights that draw it";

// ---- the model
const worker = new Worker("worker.js", { type: "module" }); let scene, ready = false, gid = 0, queue = "", done = true, timer = 0, idle = 0, said = "", hashes = [], film = null, k0 = 0, live = false;
worker.onmessage = async ({ data: d }) => {
  if (d.error) return console.warn("The model did not load:", d.error);
  if (d.ready) { ready = true; hashes = d.hashes; hash(); write(); try { scene = await createScene($("#gl"), $("#ov"), { ints: d.ints, pr: Math.min(devicePixelRatio, 1.5), touch }); start(); art($$("#notes canvas"), d.ints); window.__s = scene; } catch (e) { console.warn("The drawing did not start:", e.message); } }
  else if (d.tampered !== undefined) { if (x.bad !== d.tampered) return; $("#h2").textContent = d.hash.slice(0, 24); $("#h2").className = $("#h3").className = "no"; $("#h3").textContent = `Piece ${d.tampered + 1} is wrong, so the model will not run`; }
  else if (d.id === gid) { queue += d.text; done = !!d.done; if (!timer) tick(); }
};
worker.postMessage({ init: 1 });
function write() { clearTimeout(timer); clearTimeout(idle); timer = 0; gid++; queue = ""; done = false; said = $("#pr").value.trim() || "Once there was a small bird who"; $("#out").replaceChildren(said); $("#out").style.transform = ""; worker.postMessage({ prompt: said, id: gid, seed: 1 + Math.floor(Math.random() * 1e9) }); }
function tick() {
  timer = 0; if (document.hidden || film || (k0 > 0 && k0 < 8)) { timer = setTimeout(tick, 350); return; }
  if (reduced) { if (done) { said += queue; $("#out").append(queue); queue = ""; fit(); } else timer = setTimeout(tick, 100); return; }
  const m = queue.match(/^\s*\S+(?=\s)/) || (done && queue.trim() ? [queue] : null);
  if (!m) { if (!done) timer = setTimeout(tick, 60); else idle = setTimeout(() => { if (document.activeElement !== $("#pr")) write(); }, 7000); return; }
  queue = queue.slice(m[0].length); const w = m[0].trim(); scene?.speak(); // the word leaves the eye now and reaches the beak as it is printed
  timer = setTimeout(tick, /[.!?]"?$/.test(w) ? 760 : /,$/.test(w) ? 520 : 330); const id = gid; setTimeout(() => { if (id !== gid) return; said += " " + w; $("#out").append(" ", el("span", { className: "w", textContent: w })); fit(); last(); }, scene ? 330 : 0);
}
const last = () => { const s = said.split(/(?<=[.!?]"?)\s+/); $("#last").textContent = s.slice(-2).join(" "); };
const fit = () => { const o = $("#out"), v = o.parentElement, lh = parseFloat(getComputedStyle(o).lineHeight); v.style.maxHeight = "none"; v.style.maxHeight = Math.floor((v.clientHeight + .5) / lh) * lh + "px"; const over = Math.round((o.scrollHeight - v.clientHeight) / lh); o.style.transform = over > 0 ? `translateY(${-over * lh}px)` : ""; };
$("#pf").onsubmit = e => { e.preventDefault(); if (ready) write(); };

// ---- upload, link, estimate
const est = $("#est"), showEst = (...n) => { est.replaceChildren(...n); est.hidden = false; const b = el("button", { type: "button", textContent: "Close" }); b.onclick = () => est.hidden = true; est.append(b); }, fail = m => showEst(el("p", { className: "err", textContent: m }));
function estimate(name, params) {
  if (params > 30e6) { fail(`${name} has about ${(params / 1e6).toFixed(0)} million parameters. The limit is 30 million.`); return null; }
  const b = params * perParam, p = price(b); showEst(el("b", { textContent: "About " + usd(p.usd) }), el("p", { textContent: `An estimate for ${name}: ${int(params)} parameters, ${size(b)} after shrinking, ${p.pieces} ${p.pieces === 1 ? "piece" : "pieces"}` })); return { name, p };
}
async function count(f) {
  if (!/\.bin$/i.test(f.name)) try { const n = Number(new DataView(await f.slice(0, 8).arrayBuffer()).getBigUint64(0, true)); if (n > 8 && n < 2e7 && n < f.size) { const h = JSON.parse(await f.slice(8, 8 + n).text()); let t = 0; for (const k in h) if (k !== "__metadata__") t += h[k].shape.reduce((a, b) => a * b, 1); if (t) return t; } } catch { /* no header: use the size */ }
  return f.size / 4;
}
async function take(f) { if (!f) return; if (!/\.(safetensors|bin)$/i.test(f.name)) return fail(`${f.name} isn't a .safetensors or .bin file.`); if (!f.size) return fail(`${f.name} is empty.`); const e = estimate(f.name, await count(f)); if (e) play(e); }
$("#file").onchange = e => { take(e.target.files[0]); e.target.value = ""; };
$("#up").onsubmit = async e => {
  e.preventDefault(); const m = $("#hf").value.trim().match(/^(?:https?:\/\/)?(?:www\.)?(?:huggingface\.co\/|hf\.co\/)?([\w.-]+\/[\w.-]+?)(?:\/(?:tree|blob|resolve)\/.*)?\/?$/); if (!m) return fail("Paste a link such as huggingface.co/roneneldan/TinyStories-1M."); showEst(el("p", { textContent: "Reading the size from Hugging Face" }));
  try { const r = await fetch(`https://huggingface.co/api/models/${m[1]}?blobs=true`); if (!r.ok) throw 0; const j = await r.json(), s = j.siblings || [], w = s.find(a => /\.safetensors$/.test(a.rfilename)) || s.find(a => /\.bin$/.test(a.rfilename)), n = j.safetensors?.total || (w?.size || 0) / 4; if (!n) return fail("That repository has no .safetensors or .bin weights."); const q = estimate(m[1], n); if (q) play(q); } catch { fail("Hugging Face didn't return that model. Check the link, or drop the file here."); }
};
let dragN = 0, dragTo = 0; const over = on => { document.body.classList.toggle("over", on); dragTo = +on; wake(); }, files = e => e.dataTransfer?.types.includes("Files");
addEventListener("dragenter", e => { if (files(e)) { e.preventDefault(); dragN++; over(true); } }); addEventListener("dragover", e => files(e) && e.preventDefault()); addEventListener("dragleave", () => { dragN = Math.max(0, dragN - 1); if (!dragN) over(false); });
addEventListener("drop", e => { if (!e.dataTransfer?.files.length) return; e.preventDefault(); dragN = 0; over(false); scrollTo({ top: 0, behavior: "instant" }); take(e.dataTransfer.files[0]); });

// ---- the film
const PH = ["Separating the portrait into its plates", n => `Cutting piece ${Math.min(n + 1, N)} of ${N} into its block`, "Every piece is in a block", "Laying each piece over its proof", `Piece ${BAD + 1} doesn't match, so it is refused`, "The right copy matches", "Every hash matches, so the model runs"];
function play(e) { if (!scene || film) return; scrollTo({ top: 0, behavior: "instant" }); document.body.classList.add("film"); x.bar = $("#bar").offsetHeight; film = { t: reduced ? 9.4 : 0, r: rel(0) }; $("#b2").textContent = (e ? `${e.name}: ${e.p.pieces} ${e.p.pieces === 1 ? "piece" : "pieces"}, about ${usd(e.p.usd)}. ` : "The bird model fits in one piece. ") + `This film shows a larger model, in ${N} pieces.`; $("#stop").focus({ preventScroll: true }); wake(); }
function stop() { if (!film) return; film = null; document.body.classList.remove("film"); $("#b1").textContent = ""; $("#show").focus({ preventScroll: true }); wake(); if (done && !queue) write(); }
$("#show").onclick = () => play(); $("#stop").onclick = stop; addEventListener("keydown", e => e.key === "Escape" && stop()); $("#again").onclick = () => { scrollTo({ top: 0, behavior: reduced ? "instant" : "smooth" }); $("#hf").focus({ preventScroll: true }); };

// ---- hashes, cost, gallery
function hash() { const h = hashes[BAD]?.slice(0, 24) || ""; $("#h1").textContent = $("#h2").textContent = h; $("#h2").className = $("#h3").className = ""; $("#h3").textContent = "Every piece matches, so the model runs"; $("#byte").textContent = "Change one byte"; }
function tamper(i) { if (x.bad >= 0) { x.bad = -1; hash(); } else { x.bad = i; x.badT = 0; x.shake = 1; $("#h1").textContent = hashes[i].slice(0, 24); $("#byte").textContent = "Put the byte back"; worker.postMessage({ tamper: i }); } wake(); }
$("#byte").onclick = () => tamper([5, 6, 9, 10, 13][Math.random() * 5 | 0]);
let costTo = .5; function cost() {
  const v = $("#rg").value / 100, n = v === 0 ? facts.birdParams : Math.round(facts.birdParams * (30e6 / facts.birdParams) ** v / 1e4) * 1e4, p = price(n * perParam); $("#cp").textContent = int(n); $("#cm").textContent = usd(p.minerUsd); $("#cs").textContent = usd(p.serviceUsd); $("#ck").textContent = usd(KEEP(p) * facts.satUsd); $("#cn").textContent = p.pieces; $("#rg").setAttribute("aria-valuetext", `${int(n)} parameters, about ${usd(p.usd)}`);
  costTo = Math.max(.2, Math.sqrt(n / 30e6)); x.part = p.service / (p.service + p.miner); x.pieces = p.pieces; const s = usd(p.usd), r = $("#roll"); if (r.children.length !== s.length) r.replaceChildren(...[...s].map(c => /\d/.test(c) ? el("i", { className: "d" }, el("b", {}, ...Array.from({ length: 10 }, (_, i) => el("span", { textContent: i })))) : el("i", { className: "p", textContent: c }))); [...s].forEach((c, i) => { const d = r.children[i], g = /\d/.test(c); if (g !== (d.className === "d")) return r.replaceChildren(), cost(); if (g) d.firstChild.style.transform = `translateY(${-c * 1.1}em)`; }); wake();
}
$("#rg").oninput = cost;
[[facts.birdName, facts.birdParams, facts.birdBytes], ["Lighthouse logs", 12e5], ["Chess openings", 48e5], ["Soup recipes", 75e5], ["Moon tables", 6e5]].forEach(([n, p, b], i) => $("#notes").append(el("li", { className: "note" }, el("span", { className: "tag", textContent: i ? "Sample" : "The model on this page" }), i ? el("div", { className: "art" }, el("canvas")) : el("div", { className: "stage" }), el("b", { textContent: n }), el("small", {}, el("span", { textContent: int(p) + " parameters" }), el("span", { textContent: (i ? "about " : "") + size(b || p * perParam) })))));

// ---- scroll and frame
const secs = $$("[data-bg]"), pins = secs.map((s, i) => i ? s.firstElementChild : s), stages = secs.map(s => s.querySelector(".stage")), texts = secs.map((s, i) => i ? [...s.querySelectorAll(".tx,.notes,.gal h2")] : []), ops = []; let geo = [], ys = scrollY, seen = 0, mx, my, met = false; const wake = () => seen = performance.now();
const rel = i => { const a = stages[i].getBoundingClientRect(), b = pins[i].getBoundingClientRect(); return { x: a.left, y: a.top - (live || !i ? b.top : 0), w: a.width, h: a.height }; }, abs = i => { const a = stages[i].getBoundingClientRect(); return { x: a.left, y: a.top, w: a.width, h: a.height }; };
function measure() { live = !!scene && !reduced && innerWidth >= 1120 && innerHeight >= 640; document.body.classList.toggle("live", live); geo = secs.map(s => ({ top: s.offsetTop, h: s.offsetHeight })); wake(); }
const fade = (i, o) => { if (ops[i] !== o) { ops[i] = o; texts[i].forEach(t => { t.style.opacity = o; t.style.pointerEvents = o < .4 ? "none" : ""; }); } };
function frame(dt) {
  const vh = scene.vh, y = live ? ys : scrollY; let k = 0; geo.forEach((g, i) => { if (y >= g.top - 1) k = i; }); k0 = k; const n = Math.min(k + 1, secs.length - 1), v = { up: secs[k].dataset.bg, lo: secs[n].dataset.bg, edge: n > k ? geo[n].top - scrollY : 1e6, scroll: scrollY, x, mx, my }; let list = [];
  x.drag += (dragTo - x.drag) * Math.min(1, dt * 9); x.cost += (costTo - x.cost) * Math.min(1, dt * 8); x.badT += dt; x.shake *= Math.exp(-dt * 5);
  if (film) { film.t += reduced ? 0 : dt; x.home = scene.states[0](film.r, 0, { drag: 0 }); const q = scene.film(film.t, x); list = [q]; const p = PH[q.info.phase], s = typeof p === "string" ? p : p(q.info.n); if ($("#b1").textContent !== s) $("#b1").textContent = s; if (q.info.end) stop(); }
  else if (live) {
    const g = geo[k], end = g.top + g.h - vh, p = k ? cl((y - g.top) / Math.max(1, end - g.top)) : 0, t = n > k ? cl((y - end) / vh) : 0, e = ss(.1, .9, t), a = scene.states[k](rel(k), p, x);
    list = [t > .001 ? scene.blend(a, scene.states[n](rel(n), 0, x), e) : a]; const rt = n > k ? cl((scrollY - end) / vh) : 0; secs.forEach((_, i) => i && fade(i, i === k ? 1 - ss(.02, .3, rt) : i === n ? ss(.66, .92, rt) : 0)); if (rt > .5) k0 = n; sizeText(k === 1 ? p : k > 1 ? 1 : 0);
  } else { secs.forEach((_, i) => { const r = abs(i); if (r.y > vh || r.y + r.h < 0) return; let p = i === 3 ? 1 : ss(vh * .95, vh * .12, r.y); if (reduced) p = [0, 1, 1, 1, 1, 1, 1, 1, 1][i]; if (i === 1) sizeText(p); list.push(scene.states[i](r, p, x)); }); secs.forEach((_, i) => i && fade(i, 1)); list.sort((a, b) => b.lens - a.lens); }
  if (k0 === 2 || !live) { const t = `An example with ${N} pieces: ${x.filled} ${x.filled === 1 ? "is" : "are"} in a block`; if ($("#cnt").textContent !== t) $("#cnt").textContent = t; }
  // until a pointer comes, the loupe drifts over the bird by itself
  const l = scene.S.lens, q = list[0]; if (!met && !reduced && q?.lens && k === 0 && !film) { const T = scene.S.time, s = q.s, cx = q.a[0] + 1.5 * 240 * s, cy = q.a[1] + 2 * 240 * s; l.tx = cx + (Math.sin(T * .37 - .5) * 190 + 20) * s; l.ty = cy + (110 + Math.sin(T * .53 + .6) * 200) * s; l.on = T > 1.4; }
  if (live) l.on = l.on && (met ? hover && scene.states.length : 1); scene.render(list, dt, v);
}
const sizeText = p => { const s = int(facts.birdBytesBefore * (facts.birdBytes / facts.birdBytesBefore) ** ss(.36, .88, p)) + " bytes"; if ($("#sz").textContent !== s) $("#sz").textContent = s; };
let hover = false; const point = e => { wake(); mx = e.clientX; my = e.clientY; const st = e.target.closest?.(".stage"), l = scene?.S.lens; if (!l) return; hover = !!st && !film; if (st) { met = true; $("#hint").style.opacity = 0; l.on = 1; l.tx = mx; l.ty = my; } else if (met) l.on = 0; };
addEventListener("pointermove", point, { passive: true }); addEventListener("pointerdown", point, { passive: true }); addEventListener("pointerup", e => { if (e.pointerType === "touch") setTimeout(() => { if (scene) { scene.S.lens.on = 0; met = false; } }, 900); }); document.documentElement.addEventListener("pointerleave", () => { hover = false; if (scene && met) scene.S.lens.on = 0; });
stages[3].addEventListener("click", e => { const q = scene?.shown; if (!q) return; let b = -1, d = 1e9; for (let i = 0; i < N; i++) { const z = Math.hypot(q.a[i * 4] - e.clientX, q.a[i * 4 + 1] - e.clientY); if (z < d) { d = z; b = i; } } if (d < 200 * q.s) tamper(b); });
function start() {
  measure(); let then = performance.now(), lost = false; $("#gl").addEventListener("webglcontextlost", e => { e.preventDefault(); lost = true; document.body.classList.remove("live"); texts.forEach((_, i) => i && fade(i, 1)); if (film) stop(); }); ["scroll", "keydown", "wheel"].forEach(n => addEventListener(n, wake, { passive: true }));
  const loop = now => { if (lost) return; requestAnimationFrame(loop); if (document.hidden || window.__hold) { then = now; return; } const busy = film || now - seen < 2500 || (live && Math.abs(ys - scrollY) > .3); if (reduced && !busy) { then = now; return; } if (now - then < (busy ? 14 : 30)) return; const dt = Math.min(.05, (now - then) / 1000); then = now; ys += (scrollY - ys) * (1 - Math.exp(-11 * dt)); if (Math.abs(ys - scrollY) < .2) ys = scrollY; frame(dt); }; requestAnimationFrame(loop);
  if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
}
addEventListener("resize", () => { scene?.size(); measure(); fit(); }); document.fonts?.ready.then(() => { measure(); fit(); }); cost(); sizeText(0);
