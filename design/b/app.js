import { facts, price } from "../shared/facts.js";
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], el = (t, p = {}, ...c) => { const e = Object.assign(document.createElement(t), p); e.append(...c); return e; };
const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches, mobile = innerWidth <= 820, N = 8, cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const usd = n => "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), int = n => Math.round(n).toLocaleString("en-US"), size = b => b >= 1e6 ? (b / 1e6).toFixed(1) + " MB" : int(b / 1e3) + " KB", rest = p => p.total - p.miner - p.service;
const bird = price(facts.birdBytes), slot = { kb: facts.birdKB, price: usd(bird.usd), miner: usd(bird.minerUsd), service: usd(bird.serviceUsd), bytes: int(facts.birdBytes), dust: int(rest(bird)) }; $$("[data-f]").forEach(e => e.textContent = slot[e.dataset.f]);
const perParam = facts.birdBytes / facts.birdParams; // bytes for each parameter, from the bird model
let scene, scr = { k: 0, t: 0, p: 0 }, film = false, dirty = true, ys = scrollY, geo = []; const secs = [$(".hero"), ...$$(".sec")];

// ---- the model speaks
const worker = new Worker("worker.js", { type: "module" }); let ready = false, gid = 0, queue = "", done = true, timer = 0, idle = 0, text = "", hashes = [], bad = -1;
worker.onmessage = async ({ data: d }) => {
  if (d.ready) { ready = true; hashes = d.hashes; hashes.forEach((h, i) => { const b = el("button", { type: "button" }, el("span", { textContent: "Part " + (i + 1) }), el("b", { textContent: h.slice(0, 16) })); b.onclick = () => tamper(i); $("#hash").append(el("li", {}, b)); }); write(); measure(); }
  else if (d.bake) { try { const { createScene } = await import("./scene.js"); scene = createScene($("#gl"), { bake: d.bake, mobile, reduced }); window.__scene = scene; start(); } catch (e) { console.warn("The 3D scene did not start:", e); } }
  else if (d.tampered !== undefined) { if (bad !== d.tampered) return; const li = $("#hash").children[bad]; li.className = "no"; li.querySelector("b").textContent = d.hash.slice(0, 16); $("#vd").textContent = `Part ${bad + 1} doesn't match its hash, so the model will not run. Pick it again to put the byte back.`; }
  else if (d.rid === gid) { queue += d.text; done = !!d.done; if (!timer) tick(); }
};
const gl2 = (() => { try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; } })(); worker.postMessage({ init: 1, mobile, scene: gl2 });
function write() { clearTimeout(timer); clearTimeout(idle); timer = 0; gid++; queue = ""; done = false; text = $("#pr").value.trim() || "Once there was a small bird who"; $("#out").replaceChildren(text); $("#out").style.transform = ""; $("#last").textContent = text; worker.postMessage({ prompt: text, id: gid, seed: 1 + Math.floor(Math.random() * 1e9) }); }
function tick() {
  timer = 0; if (document.hidden || film || (scr.k > 0 && scr.k < 8 && scene)) { timer = setTimeout(tick, 400); return; }
  if (reduced) { if (done) { text += queue; $("#out").append(queue); $("#last").textContent = line(text); queue = ""; fit(); } else timer = setTimeout(tick, 100); return; }
  const m = queue.match(/^\s*\S+(?=\s)/) || (done && queue.trim() ? [queue] : null);
  if (!m) { if (!done) timer = setTimeout(tick, 60); else idle = setTimeout(() => { if (document.activeElement !== $("#pr")) write(); }, 7000); return; }
  queue = queue.slice(m[0].length); const wd = m[0].trim(), sp = /^\s/.test(m[0]) ? " " : ""; text += sp + wd; $("#out").append(sp, el("span", { className: "w", textContent: wd })); fit(); $("#last").textContent = line(text); scene?.word(wd.length);
  timer = setTimeout(tick, /[.!?]"?$/.test(wd) ? 800 : /,$/.test(wd) ? 520 : 270 + wd.length * 9);
}
const line = t => { const s = t.split(/(?<=[.!?]"?)\s+/); return s.at(-1).length < 24 && s.length > 1 ? s.slice(-2).join(" ") : s.at(-1); };
const fit = () => { const o = $("#out"), over = o.scrollHeight - o.parentElement.clientHeight, lh = parseFloat(getComputedStyle(o).lineHeight); o.style.transform = over > 3 ? `translateY(${-Math.ceil((over - 3) / lh) * lh}px)` : ""; };
$("#pf").onsubmit = e => { e.preventDefault(); if (ready) write(); };

// ---- upload, link, estimate
const est = $("#est"), showEst = (...n) => { est.replaceChildren(...n); est.hidden = false; measure(); }, fail = m => showEst(el("p", { className: "err", textContent: m }));
function estimate(name, params) { if (params > 30e6) { fail(`${name} has about ${(params / 1e6).toFixed(0)} million parameters. The limit is 30 million.`); return null; } const b = params * perParam, p = price(b); showEst(el("p", { textContent: `${name}: about ${int(params)} parameters, ${size(b)} after shrinking, ${p.pieces} ${p.pieces === 1 ? "piece" : "pieces"}. This is an estimate.` }), el("b", { textContent: usd(p.usd) })); return { name, p }; }
async function count(f) { if (/\.safetensors$/i.test(f.name)) try { const n = Number(new DataView(await f.slice(0, 8).arrayBuffer()).getBigUint64(0, true)); if (n > 8 && n < 2e7 && n < f.size) { const h = JSON.parse(await f.slice(8, 8 + n).text()); let t = 0; for (const k in h) if (k !== "__metadata__") t += h[k].shape.reduce((a, b) => a * b, 1); if (t) return t; } } catch { /* unreadable header: use the size */ } return f.size / 4; }
async function take(f) { if (!f) return; if (!/\.(safetensors|bin)$/i.test(f.name)) return fail(`${f.name} isn't a .safetensors or .bin file.`); if (!f.size) return fail(`${f.name} is empty.`); const e = estimate(f.name, await count(f)); if (e) play(e); }
$("#file").onchange = e => { take(e.target.files[0]); e.target.value = ""; };
$("#up").onsubmit = async e => { e.preventDefault(); const m = $("#hf").value.trim().match(/^(?:https?:\/\/)?(?:www\.)?(?:huggingface\.co\/|hf\.co\/)?([\w.-]+\/[\w.-]+?)(?:\/(?:tree|blob|resolve)\/.*)?\/?$/); if (!m) return fail("Paste a link such as huggingface.co/roneneldan/TinyStories-1M."); showEst(el("p", { textContent: "Reading the model's size from Hugging Face" }));
  try { const r = await fetch(`https://huggingface.co/api/models/${m[1]}?blobs=true`); if (!r.ok) throw 0; const j = await r.json(), s = j.siblings || [], w = s.find(x => /\.safetensors$/.test(x.rfilename)) || s.find(x => /\.bin$/.test(x.rfilename)), n = j.safetensors?.total || (w?.size || 0) / 4; if (!n) return fail("That repository has no .safetensors or .bin weights."); const q = estimate(m[1], n); if (q) play(q); } catch { fail("Hugging Face didn't return that model. Check the link, or drop the file here."); } };
if (mobile) $("#hf").placeholder = "name/model"; let dn = 0; const over = on => { document.body.classList.toggle("over", on); scene?.drag(+on); dirty = true; }, files = e => e.dataTransfer?.types.includes("Files");
addEventListener("dragenter", e => { if (files(e)) { e.preventDefault(); dn++; over(true); } }); addEventListener("dragover", e => { if (files(e)) e.preventDefault(); }); addEventListener("dragleave", () => { dn = Math.max(0, dn - 1); if (!dn) over(false); });
addEventListener("drop", e => { if (!e.dataTransfer?.files.length) return; e.preventDefault(); dn = 0; over(false); take(e.dataTransfer.files[0]); });

// ---- the film
const row = (host) => Array.from({ length: N }, (_, i) => { const b = el("li", { className: "bx", title: "Piece " + (i + 1) }, el("i")); host.append(b); return b; }), fillB = (bs, p) => bs.forEach((b, i) => b.style.setProperty("--f", p[i].toFixed(3))), boxes = row($("#boxes")), fb = row($("#b3")); let said = "";
function play(e) { if (!scene || film) return; scrollTo({ top: 0, behavior: "instant" }); ys = 0; film = true; document.body.classList.add("film"); scene.play(); if (reduced) { scene.filmTime = 9.4; dirty = true; setTimeout(end, 6000); } $("#b2").textContent = (e ? `${e.name}: ${usd(e.p.usd)} estimated, ${e.p.pieces} ${e.p.pieces === 1 ? "piece" : "pieces"}. ` : "The bird fits in one piece. ") + "This film shows a larger model, cut into eight."; $("#stop").focus({ preventScroll: true }); }
function end() { if (!film) return; film = false; const c = document.body.classList; if (!reduced) { c.add("back"); setTimeout(() => c.remove("back"), 1250); } c.remove("film"); scene.stop(); scene.settle = 1.7; dirty = true; setTimeout(() => $("#show").focus({ preventScroll: true }), reduced ? 0 : 1300); if (done && !queue) write(); }
$("#show").onclick = () => play(); $("#stop").onclick = end; addEventListener("keydown", e => e.key === "Escape" && end()); addEventListener("scroll", () => { if (film && scrollY > 60) end(); }, { passive: true });
$("#again").onclick = () => { scrollTo({ top: 0, behavior: reduced ? "instant" : "smooth" }); $("#hf").focus({ preventScroll: true }); };

// ---- hashes, cost, gallery
function tamper(i) { [...$("#hash").children].forEach((li, k) => { if (li.className === "no") { li.className = "ok"; li.querySelector("b").textContent = hashes[k].slice(0, 16); } }); if (bad === i) { bad = -1; $("#vd").textContent = "Every hash matches again."; } else { bad = i; worker.postMessage({ tamper: i }); } if (scene) scene.alive.bad = bad; dirty = true; }
let rate = facts.feeRate, shown = 0, aim = 0; const cr = $("#cr"); [1, 2, 5].forEach(r => { const b = el("button", { type: "button", textContent: r + " sat/vB" }); b.setAttribute("aria-pressed", r === rate); b.onclick = () => { rate = r; $$("#cf button").forEach(x => x.setAttribute("aria-pressed", x === b)); cost(); }; $("#cf").append(b); });
function cost() { const q = cr.value / 100, n = Math.round(260032 * (30e6 / 260032) ** q / 1e3) * 1e3, p = price(n * perParam, rate); cr.style.setProperty("--v", q * 100 + "%"); cr.setAttribute("aria-valuetext", int(n) + " parameters"); $("#cp").textContent = int(n); $("#cm").textContent = usd(p.minerUsd); $("#cs").textContent = usd(p.serviceUsd); $("#cd").textContent = int(rest(p)) + " sats"; $("#cn").textContent = p.pieces; aim = p.usd; if (reduced || !shown || !scene) $("#cb").textContent = usd(shown = aim); if (scene) { scene.alive.cost = p.pieces; scene.alive.size = .62 * (n / 260032) ** .165; } dirty = true; }
cr.oninput = cost; cost();
const gal = [[facts.birdName, facts.birdParams, "#e9e778", "#5b1a42"], ["Harbour weather", 1.2e6, "#7cc4c0", "#1f5a6b"], ["Chess openings", 4.8e6, "#f0a58a", "#a3223a"], ["Night bus poems", 2.6e6, "#8fd08e", "#3f7a5a"], ["Soup recipes", 7.5e6, "#f2d254", "#b8741c"], ["Moth names", 6e5, "#b9b4f0", "#5a4aa8"]];
gal.forEach(([n, p, a, b], i) => { const q = el("button", { type: "button" }, el("i"), el("b", { textContent: n }), el("small", { textContent: int(p) + " parameters" }), el("em", { textContent: i ? `Sample, about ${size(p * perParam)}` : `Running above, ${facts.birdKB} KB` })); q.firstChild.style.cssText = `--a:${a};--b:${b}`; q.setAttribute("aria-pressed", !i); q.onclick = () => { $$("#gal button").forEach(x => x.setAttribute("aria-pressed", x === q)); if (scene) { scene.alive.pick = i; scene.settle = 2; } dirty = true; }; const h = v => () => { if (scene) scene.alive.hover = v; dirty = true; }; q.onpointerenter = h(i); q.onpointerleave = h(-1); q.onfocus = h(i); q.onblur = h(-1); $("#gal").append(el("li", {}, q)); });

// ---- scroll: section k, progress p inside it, passage t to the next one
function measure() { const vh = innerHeight, flat = document.body.classList.contains("flat"); geo = secs.map((s, i) => { const pin = i ? s.firstElementChild : s, stg = pin.querySelector(".stage"), ph = pin.offsetHeight, off = i && !flat ? Math.min(0, vh - ph) : 0; if (i) pin.style.top = off + "px"; const top = s.getBoundingClientRect().top + scrollY, a = pin.getBoundingClientRect(), b = stg.getBoundingClientRect(); return { pin, a: top - off, b: top + s.offsetHeight - vh, r: { x: b.left - a.left, y: b.top - a.top + off, w: b.width, h: b.height } }; }); if (scene && !flat) scene.ledge(geo[0].r, $(".panel").getBoundingClientRect().top + scrollY); dirty = true; }
function locate(y) { let k = 0; for (let i = 0; i < geo.length; i++) if (y >= geo[i].a - 1) k = i; const g = geo[k], n = geo[k + 1]; return { k, p: cl((y - g.a) / Math.max(1, g.b - g.a)), t: n ? cl((y - Math.max(g.b, g.a)) / Math.max(1, n.a - Math.max(g.b, g.a))) : 0 }; }
function state() {
  let { k, p, t } = locate(reduced ? scrollY : ys), e = ss(.14, .9, t); if (reduced) { if (t > .5) k++; p = k === 2 || k === 3 ? 1 : k === 4 ? .2 : k ? .95 : 0; e = 0; }
  const A = { ...geo[k].r }; if (!k) A.y -= ys; scr = { k, t: e, p, rectA: A, rectB: geo[k + 1]?.r, film: { x: 0, y: 50, w: innerWidth, h: innerHeight - (mobile ? 230 : 150) } };
  const R = locate(scrollY); geo.forEach((g, i) => { if (!i) return; const o = i === R.k ? 1 - ss(.05, .42, R.t) : i === R.k + 1 ? ss(.58, .9, R.t) : 0; if (g.o !== o) { g.o = o; g.pin.style.opacity = o; g.pin.style.pointerEvents = o < .3 ? "none" : ""; } }); return scr;
}
let bn = -1;
function dom() {
  const P = scene.P, k = scr.k; if (shown !== aim) { shown += (aim - shown) * .16; if (Math.abs(aim - shown) < .02) shown = aim; $("#cb").textContent = usd(shown); }
  if (k <= 2) { let q = k === 1 ? ss(.1, .85, scr.p) : +(k === 2); q = q < .5 ? 8 * q ** 4 : 1 - (-2 * q + 2) ** 4 / 2; $("#szo").textContent = int(facts.birdBytesBefore * (facts.birdBytes / facts.birdBytesBefore) ** q) + " bytes"; }
  if (film) { const t = scene.filmTime, n = P.etch.filter(x => x > .99).length; fillB(fb, P.etch); const s = t < 2.4 ? "Cutting the model into pieces" : n < 8 ? `Etching piece ${n + 1} of 8 into its block` : t < 10.6 ? "Every piece is in a block" : t < 11.1 ? "Reading the pieces back" : t < 12.2 ? "Two pieces are in the wrong place, so they don't fit" : t < 13.3 ? "Every piece matches its outline" : t < 15.4 ? "Joining the pieces" : "Running again"; if (s !== said) $("#b1").textContent = said = s; if (t > scene.filmEnd && !reduced) end(); }
  if (k === 2) { fillB(boxes, P.etch); const n = P.etch.filter(x => x > .99).length; if (n !== bn) { bn = n; $("#bn").textContent = n ? `Example: a larger model, ${n} of 8 pieces in a block` : "Example: a larger model in eight pieces. Scroll to fill the boxes."; } }
  if (k === 3) [...$("#hash").children].forEach((li, i) => { if (li.className !== "no") li.className = P.ok[i] > .8 ? "ok" : ""; });
}
function start() {
  document.body.classList.remove("flat"); cost(); measure(); document.body.classList.add("live"); let last = performance.now(), seen = last, lost = false, slow = 0, n = 0; const gl = $("#gl"), wake = () => seen = performance.now(); ["scroll", "pointermove", "pointerdown", "keydown"].forEach(e => addEventListener(e, wake, { passive: true })); if (!mobile) addEventListener("pointermove", e => scene.pointer(e.clientX / innerWidth * 2 - 1), { passive: true });
  gl.addEventListener("webglcontextlost", e => { e.preventDefault(); lost = true; if (film) end(); document.body.classList.remove("live"); document.body.classList.add("flat"); geo.forEach(g => { g.pin.style.opacity = ""; g.pin.style.pointerEvents = ""; }); measure(); });
  const loop = now => { // 60 frames a second at most, 30 when only the idle drift moves, none when the tab is hidden
    if (lost) return; requestAnimationFrame(loop); if (document.hidden || window.__hold) { last = now; return; } if (reduced && !dirty) return; const busy = film || scr.t > 0 || now - seen < 2500; if (now - last < (busy ? 14.5 : 31)) return; const raw = now - last, dt = Math.min(.05, raw / 1000); last = now;
    if (busy && raw < 200) { slow += raw > 24 ? 1 : 0; if (++n === 90) { if (slow > 40) scene.slower(); n = slow = 0; } }
    ys += (scrollY - ys) * (reduced ? 1 : 1 - Math.exp(-8 * dt)); if (Math.abs(scrollY - ys) < .2) ys = scrollY; dirty = false; scene.scroll = state(); scene.frame(dt, busy); dom(); };
  requestAnimationFrame(loop); if (reduced) addEventListener("scroll", () => dirty = true, { passive: true }); if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
}
addEventListener("resize", () => { scene?.size(); measure(); }); document.fonts?.ready.then(() => { measure(); fit(); }); measure();
