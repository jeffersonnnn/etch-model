import { facts, price } from "../shared/facts.js";
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], el = (t, p = {}, ...c) => { const e = Object.assign(document.createElement(t), p); e.append(...c); return e; };
const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches, mobile = innerWidth <= 820, N = 8;
const usd = n => "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), int = n => Math.round(n).toLocaleString("en-US");
const size = b => b >= 1e6 ? (b / 1e6).toFixed(1) + " MB" : int(b / 1e3) + " KB", cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const bird = price(facts.birdBytes), slots = { kb: facts.birdKB, price: usd(bird.usd), miner: usd(bird.minerUsd), service: usd(bird.serviceUsd), bytes: int(facts.birdBytes) };
$$("[data-f]").forEach(e => e.textContent = slots[e.dataset.f]);
const perParam = facts.birdBytes / facts.birdParams; // bytes for each parameter, from the bird model

let scr = { k: 0, t: 0, p: 0, p2: 0 }, geo = [], ys = scrollY, dirty = true; const secs = [$(".hero"), ...$$(".sec")];

// ---- model
const worker = new Worker("worker.js", { type: "module" }); let scene, ready = false, gid = 0, queue = "", done = true, timer = 0, outEl = $("#out"), lastText = "", idle = 0;
const boxRow = (host, n = N) => Array.from({ length: n }, (_, i) => { const f = el("i"), b = el("li", { className: "bx", title: "Piece " + (i + 1) }, f); host.append(b); return b; });
const fill = (bs, p) => bs.forEach((b, i) => b.style.setProperty("--f", p[i].toFixed(3)));
const boxes = boxRow($("#boxes")), filmBoxes = boxRow($("#b3"));
let hashes = [];
worker.onmessage = async ({ data: d }) => {
  if (d.ready) {
    ready = true; hashes = d.hashes;
    d.hashes.forEach((h, i) => { const b = el("button", { type: "button" }, el("span", { textContent: "Part " + (i + 1) }), el("b", { textContent: h.slice(0, 16) })); b.onclick = () => tamper(i); $("#hash").append(el("li", {}, b)); });
    write(); try { const { createScene } = await import("./scene.js"); scene = createScene($("#gl"), { pins: d.pins, etch: d.etch, mobile, reduced }); window.__scene = scene; start(); } catch (e) { console.warn("The 3D scene did not start:", e.message); }
  } else if (d.tampered !== undefined) {
    const li = $("#hash").children[d.tampered]; if (badPart !== d.tampered) return; li.className = "no"; li.querySelector("b").textContent = d.hash.slice(0, 16); $("#vd").textContent = `Part ${d.tampered + 1} doesn't match its hash, so the model will not run. Pick it again to put the byte back.`;
  } else if (d.id === gid) { queue += d.text; done = !!d.done; if (!timer) tick(); }
};
worker.postMessage({ init: 1 });

function write() {
  clearTimeout(timer); timer = 0; clearTimeout(idle); gid++; queue = ""; done = false; const prompt = $("#pr").value.trim() || "Once there was a small bird who";
  lastText = prompt; $("#out").replaceChildren(prompt); $("#out").style.transform = ""; $("#last").textContent = prompt; worker.postMessage({ prompt, id: gid, seed: 1 + Math.floor(Math.random() * 1e9) });
}
function tick() {
  timer = 0; if (document.hidden || film || (scr.k > 0 && scr.k < 7)) { timer = setTimeout(tick, 400); return; }
  if (reduced) { if (done) { $("#out").append(queue); $("#last").textContent = firstLine($("#out").textContent); queue = ""; fit(); } else timer = setTimeout(tick, 100); return; }
  const m = queue.match(/^\s*\S+(?=\s)/) || (done && queue.trim() ? [queue] : null);
  if (!m) { if (!done) timer = setTimeout(tick, 60); else idle = setTimeout(() => { if (document.activeElement !== $("#pr")) write(); }, 6500); return; }
  queue = queue.slice(m[0].length); const sp = m[0].match(/^\s*/)[0], wd = m[0].slice(sp.length); lastText += sp.replace(/\n/g, " ") + wd;
  $("#out").append(sp.replace(/\n+/g, " "), el("span", { className: "w", textContent: wd })); fit(); $("#last").textContent = firstLine(lastText);
  const teeth = scene?.pluck() || []; chime(teeth);
  timer = setTimeout(tick, /[.!?]"?$/.test(wd) ? 620 : /,$/.test(wd) ? 400 : 235);
}
const firstLine = t => { const s = t.split(/(?<=[.!?]"?)\s+/); return s.at(-1).length < 24 && s.length > 1 ? s.slice(-2).join(" ") : s.at(-1); };
const fit = () => { const o = $("#out"), over = o.scrollHeight - o.parentElement.clientHeight, lh = parseFloat(getComputedStyle(o).lineHeight); o.style.transform = over > 2 ? `translateY(${-Math.ceil((over - 2) / lh) * lh}px)` : ""; };
$("#pf").onsubmit = e => { e.preventDefault(); if (ready) write(); };

// ---- sound, off until asked for
let ac; const scale = [0, 2, 4, 7, 9];
$("#snd").onclick = e => { const b = e.currentTarget, on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", on); if (on) { ac ||= new AudioContext(); ac.resume(); chime([20, 30]); } };
function chime(teeth) {
  if (!ac || $("#snd").getAttribute("aria-pressed") !== "true") return; const pick = teeth.filter((_, i) => i % Math.ceil(teeth.length / 2 || 1) === 0).slice(0, 2);
  pick.forEach((j, n) => { const k = Math.floor(j / 4), f = 392 * 2 ** ((scale[k % 5] + 12 * Math.floor(k / 5)) / 12 - .0), t = ac.currentTime + .05 + n * .045; for (const [m, g, dd] of [[1, .07, 1.5], [2.76, .022, .5], [5.4, .009, .18]]) { const o = ac.createOscillator(), a = ac.createGain(); o.frequency.value = f * m; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .004); a.gain.exponentialRampToValueAtTime(.0001, t + dd); o.connect(a).connect(ac.destination); o.start(t); o.stop(t + dd); } });
}

// ---- upload, link and estimate
const est = $("#est");
const showEst = (...n) => { est.replaceChildren(...n); est.hidden = false; measure(); }, fail = m => showEst(el("p", { className: "err", textContent: m }));
function estimate(name, params) {
  if (params > 30e6) { fail(`${name} has about ${(params / 1e6).toFixed(0)} million parameters. The limit is 30 million.`); return null; }
  const b = params * perParam, p = price(b); showEst(el("p", { textContent: `${name}: about ${int(params)} parameters, ${size(b)} after shrinking, ${p.pieces} ${p.pieces === 1 ? "piece" : "pieces"}. This is an estimate.` }), el("b", { textContent: usd(p.usd) })); return { name, b, p };
}
async function countParams(f) {
  if (/\.bin$/i.test(f.name)) return f.size / 4;
  try { const n = Number(new DataView(await f.slice(0, 8).arrayBuffer()).getBigUint64(0, true)); if (n > 8 && n < 2e7 && n < f.size) { const h = JSON.parse(await f.slice(8, 8 + n).text()); let t = 0; for (const k in h) if (k !== "__metadata__") t += h[k].shape.reduce((a, b) => a * b, 1); if (t) return t; } } catch { /* the header can't be read: use the size */ }
  return f.size / 4;
}
async function take(f) {
  if (!f) return; if (!/\.(safetensors|bin)$/i.test(f.name)) return fail(`${f.name} isn't a .safetensors or .bin file.`); if (!f.size) return fail(`${f.name} is empty.`);
  const e = estimate(f.name, await countParams(f)); if (e) play(e);
}
$("#file").onchange = e => { take(e.target.files[0]); e.target.value = ""; };
$("#up").onsubmit = async e => {
  e.preventDefault(); const v = $("#hf").value.trim(), m = v.match(/^(?:https?:\/\/)?(?:www\.)?(?:huggingface\.co\/|hf\.co\/)?([\w.-]+\/[\w.-]+?)(?:\/(?:tree|blob|resolve)\/.*)?\/?$/);
  if (!m) return fail("Paste a link such as huggingface.co/roneneldan/TinyStories-1M."); showEst(el("p", { textContent: "Reading the model's size from Hugging Face" }));
  try { const r = await fetch(`https://huggingface.co/api/models/${m[1]}?blobs=true`); if (!r.ok) throw 0; const j = await r.json(), s = j.siblings || [], w = s.find(x => /\.safetensors$/.test(x.rfilename)) || s.find(x => /\.bin$/.test(x.rfilename)); const n = j.safetensors?.total || (w?.size || 0) / 4; if (!n) return fail("That repository has no .safetensors or .bin weights."); const q = estimate(m[1], n); if (q) play(q); } catch { fail("Hugging Face didn't return that model. Check the link, or drop the file here."); }
};
if (mobile) $("#hf").placeholder = "name/model";
let dragN = 0; const over = on => { document.body.classList.toggle("over", on); scene?.drag(+on); };
addEventListener("dragenter", e => { if (!e.dataTransfer?.types.includes("Files")) return; e.preventDefault(); dragN++; over(true); });
addEventListener("dragover", e => { if (e.dataTransfer?.types.includes("Files")) e.preventDefault(); });
addEventListener("dragleave", () => { dragN = Math.max(0, dragN - 1); if (!dragN) over(false); });
addEventListener("drop", e => { if (!e.dataTransfer?.files.length) return; e.preventDefault(); dragN = 0; over(false); if (scr.k || scr.t) scrollTo(0, 0); take(e.dataTransfer.files[0]); });

// ---- the film
let film = false, filmTimer = 0;
function play(e) {
  if (!scene || film) return; film = true; scrollTo({ top: 0, behavior: "instant" }); document.body.classList.add("film"); scene.play(); if (reduced) { scene.setFilm(12.6); filmTimer = setTimeout(end, 5000); dirty = true; }
  $("#b2").textContent = e ? `${e.name}: ${usd(e.p.usd)} estimated, ${e.p.pieces} ${e.p.pieces === 1 ? "piece" : "pieces"}. The film shows the bird model in eight.` : "The bird fits in one piece. Eight are shown here, the way a bigger model goes in."; $("#stop").focus({ preventScroll: true });
}
function end() { if (!film) return; film = false; clearTimeout(filmTimer); document.body.classList.remove("film"); scene.stopFilm(); dirty = true; if (document.activeElement === $("#stop")) $("#show").focus({ preventScroll: true }); if (done && !queue) write(); }
$("#show").onclick = () => play(); $("#stop").onclick = end; addEventListener("keydown", e => e.key === "Escape" && end()); addEventListener("scroll", () => { if (film && scrollY > 60) end(); }, { passive: true });
$("#again").onclick = () => { scrollTo({ top: 0, behavior: reduced ? "instant" : "smooth" }); $("#hf").focus({ preventScroll: true }); };
let said = ""; const say = s => { if (s !== said) $("#b1").textContent = said = s; };

// ---- sections: real sizes, boxes, hashes, cost, gallery
let badPart = -1;
function tamper(i) {
  [...$("#hash").children].forEach((li, k) => { if (li.className === "no") { li.className = "ok"; li.querySelector("b").textContent = hashes[k].slice(0, 16); } });
  if (badPart === i) { badPart = -1; $("#vd").textContent = "Every hash matches again."; } else { badPart = i; worker.postMessage({ tamper: i }); } if (scene) scene.alive.bad = badPart; dirty = true;
}
let rate = facts.feeRate; const cr = $("#cr");
[1, 2, 5].forEach(r => { const b = el("button", { type: "button", textContent: r + " sat/vB" }); b.setAttribute("aria-pressed", r === rate); b.onclick = () => { rate = r; $$("#cf button").forEach(x => x.setAttribute("aria-pressed", x === b)); cost(); }; $("#cf").append(b); });
let shown = 0, aim = 0; function cost() { const v = cr.value / 100, n = Math.round(260032 * (30e6 / 260032) ** v / 1e3) * 1e3, p = price(n * perParam, rate); cr.style.setProperty("--v", v * 100 + "%"); cr.setAttribute("aria-valuetext", int(n) + " parameters"); $("#cp").textContent = int(n); $("#cm").textContent = usd(p.minerUsd); $("#cs").textContent = usd(p.serviceUsd); $("#cn").textContent = p.pieces; aim = p.usd; if (reduced || !shown || !scene) $("#cb").textContent = usd(shown = aim); if (scene) scene.alive.cost = Math.max(1, Math.min(N, p.pieces)); costN = Math.max(1, Math.min(N, p.pieces)); dirty = true; }
let costN = 8; cr.oninput = cost; cost();
const gal = [[facts.birdName, facts.birdParams, "Etched with this engine"], ["Harbour weather", 1.2e6], ["Chess openings", 4.8e6], ["Night bus poems", 2.6e6], ["Soup recipes", 7.5e6], ["Moth names", 6e5]];
gal.forEach(([n, p], i) => { const b = el("button", { type: "button" }, el("span", { className: "tag", textContent: i ? "Sample" : "Running above" }), el("b", { textContent: n }), el("small", { textContent: int(p) + " parameters" }), el("small", { textContent: (i ? "about " : "") + size(p * perParam) })); b.setAttribute("aria-pressed", !i);
  b.onclick = () => { $$("#gal button").forEach(x => x.setAttribute("aria-pressed", x === b)); if (scene) scene.alive.pick = i; dirty = true; }; const h = v => () => { if (scene) scene.alive.hover = v; dirty = true; }; b.onpointerenter = h(i); b.onpointerleave = h(-1); b.onfocus = h(i); b.onblur = h(-1); $("#gal").append(el("li", {}, b)); });

// ---- scroll: section k, progress p inside it, passage t to the next one
function measure() {
  const vh = innerHeight, flat = document.body.classList.contains("flat"); geo = secs.map((s, i) => { const pin = i ? s.firstElementChild : s, st = [...pin.querySelectorAll(".stage")].filter(x => x.offsetParent !== null), pr = pin.getBoundingClientRect(), ph = pin.offsetHeight, off = i && !flat ? Math.min(0, vh - ph) : 0; if (i) pin.style.top = off + "px"; const top = s.getBoundingClientRect().top + scrollY;
    const rect = r => { const b = r.getBoundingClientRect(); return { x: b.left - pr.left, y: b.top - pr.top + off, w: b.width, h: b.height }; }; return { pin, top, h: s.offsetHeight, a: top - off, b: top + s.offsetHeight - vh, r: st.map(rect) }; }); dirty = true;
}
const ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
function locate(y) { let k = 0; for (let i = 0; i < geo.length; i++) if (y >= geo[i].a - 1) k = i; const g = geo[k], n = geo[k + 1], p = cl((y - g.a) / Math.max(1, g.b - g.a)), t = n ? cl((y - g.b) / Math.max(1, n.a - g.b)) : 0; return { k, p, t }; }
function frameState() {
  const L = locate(reduced ? scrollY : ys); let { k, p, t } = L; let e = ss(.16, .84, t); if (reduced) { if (t > .5) { k++; p = .9; } else p = k ? .9 : 0; e = 0; }
  const rA = k ? geo[k].r[0] : heroRect(), rB = geo[k + 1]?.r[0]; scr = { k, t: e, p, p2: 0, rectA: rA, rectB: rB, film: { x: 0, y: mobile ? 80 : 70, w: innerWidth, h: innerHeight - (mobile ? 250 : 190) } };
  const R = locate(scrollY); geo.forEach((g, i) => { const o = i === R.k ? 1 - ss(.08, .42, R.t) : i === R.k + 1 ? ss(.56, .86, R.t) : 0; if (g.o !== o) { g.o = o; if (i || !film) g.pin.style.opacity = o; g.pin.style.pointerEvents = o < .3 ? "none" : ""; } });
  return scr;
}
function heroRect() { const r = geo[0].r; if (r.length < 2) return { ...r[0], y: r[0].y - scrollY }; const c = innerHeight * .3, d = r[1].y - r[0].y, f = ss(r[0].y + r[0].h * .7, r[0].y + r[0].h * 1.6, scrollY); return { x: r[0].x, w: r[0].w, h: r[0].h, y: (f < .5 ? r[0].y : r[1].y) - scrollY }; }
let bar1 = -1;
function dom() {
  const P = scene.P, k = scr.k;
  if (shown !== aim) { shown += (aim - shown) * .22; if (Math.abs(aim - shown) < .02) shown = aim; $("#cb").textContent = usd(shown); }
  if (k <= 2) { const q = k === 1 ? ss(.16, .85, scr.p) : k === 2 ? 1 : 0, v = facts.birdBytesBefore * (facts.birdBytes / facts.birdBytesBefore) ** q; $("#szo").textContent = int(v) + " bytes"; $("#szb").style.setProperty("--r", (v / facts.birdBytesBefore * 100).toFixed(1)); }
  if (film) { const t = scene.filmTime; fill(filmBoxes, P.etch); const n = P.etch.filter(x => x > .995).length; say(t < 2.4 ? "Cutting the model into pieces" : n < 8 ? `Writing piece ${n + 1} of 8 into its block` : t < 13 ? "Every piece is in a block" : t < 15.3 ? "Reading the pieces back" : t < 17.4 ? "Checking each hash" : "Running again"); if (t > 19.1 || (t > 0 && !scene.filmTime)) end(); }
  if (k === 2) { fill(boxes, P.etch); const n = P.etch.filter(x => x > .995).length; if (n !== bar1) { bar1 = n; $("#bn").textContent = n ? `Example with eight pieces: ${n} in a block` : "Example with eight pieces. Scroll to fill the boxes."; } }
  if (k === 3) { const n = P.gv < .05 && scr.p > .5 ? 8 : Math.floor((P.gx + 5.4 + .1) / 10.8 * 8 + .3); [...$("#hash").children].forEach((li, i) => { if (li.className !== "no") li.className = i < n || (reduced) ? "ok" : ""; }); }
}
function start() {
  scene.alive.cost = costN; document.body.classList.remove("flat"); measure(); document.body.classList.add("live"); let last = performance.now();
  // 60 frames a second at most, 30 when nothing but the idle drift moves, none when the tab or the window is hidden
  let seen = 0, lost = false; const wake = () => seen = performance.now(); ["scroll", "pointermove", "pointerdown", "keydown"].forEach(e => addEventListener(e, wake, { passive: true })); wake();
  const gl = $("#gl"); gl.addEventListener("webglcontextlost", e => { e.preventDefault(); lost = true; if (film) end(); document.body.classList.remove("live"); document.body.classList.add("flat"); measure(); });
  const loop = now => {
    if (lost) return; requestAnimationFrame(loop); if (document.hidden || window.__hold) { last = now; return; } if (reduced && !dirty) return;
    const busy = film || scr.t > 0 || scr.k === 0 || scr.k === 8 || now - seen < 2500 || dirty; if (now - last < (busy ? 14.5 : 31)) return;
    const dt = Math.min(.1, (now - last) / 1000); last = now; ys += (scrollY - ys) * (reduced ? 1 : 1 - Math.exp(-9 * dt)); if (Math.abs(scrollY - ys) < .2) ys = scrollY; dirty = false; scene.scroll = frameState(); scene.frame(dt || .016, busy); dom();
  };
  requestAnimationFrame(loop); if (reduced) addEventListener("scroll", () => dirty = true, { passive: true });
  if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
}
addEventListener("resize", () => { measure(); scene?.size(); }); document.fonts?.ready.then(() => { measure(); fit(); }); measure();
