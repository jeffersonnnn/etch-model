// One clock, one window. The page sheets go through the window like paper through a press, and one orange piece hops from step to step.
const $ = s => document.querySelector(s), DUR = 59.5, VW = 1474, VH = 829.125, END = 55.2, { sin, PI, exp, min, max } = Math, D = window.DEMO, tl = gsap.timeline({ paused: true });
const cl = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t, io = (a, b, t) => { const x = cl((t - a) / (b - a)); return x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2; }, out = (a, b, t) => 1 - (1 - cl((t - a) / (b - a))) ** 4, bump = (a, b, t) => sin(PI * cl((t - a) / (b - a))), ring = (t, f, d) => t < 0 ? 0 : exp(-t * d) * sin(t * f);
waves($("#bg"), 1920, 1080, { a: .11, k: 1.5 });
{ const c = $("#reg"); c.width = 2880; c.height = 1620; c.style.width = "1920px"; const g = c.getContext("2d"); g.scale(1.5, 1.5); g.strokeStyle = "#14227f"; g.lineWidth = 2; for (const [x, y] of [[150, 64], [1770, 64], [150, 1016], [1770, 1016]]) { g.beginPath(); g.arc(x, y, 13, 0, 7); g.moveTo(x - 24, y); g.lineTo(x + 24, y); g.moveTo(x, y - 24); g.lineTo(x, y + 24); g.stroke(); } }

// ---- camera. A rect is [x, y, width] in the pixels of the page. vw is the width of the recorded window
const CAM = {
  home: { vw: 1280, k: [[0, [60, 74, 560]], [.95, [63, 76, 552]], [1.85, [440, 130, 840]], [6.7, [444, 132, 832]]] },
  report: { vw: 1280, k: [[6.2, [30, 124, 736]], [7.9, [36, 126, 726]], [8.7, [612, 190, 664]], [9.7, [614, 191, 660]], [10.75, [76, 30, 1128]], [14.9, [86, 32, 1108]], [15.9, [76, 108, 1128]], [16.9, [76, 108, 1128]], [17.7, [552, 165, 650]], [20.9, [556, 168, 640]]] },
  form: { vw: 1280, k: [[20.4, [80, 40, 1120]], [23.9, [84, 42, 1112]], [24.4, [84, 42, 1112]], [25.7, [60, 50, 900]], [27.2, [60, 50, 896]], [28.0, [96, 180, 680]], [30.4, [98, 182, 674]]] },
  file: { vw: 1280, k: [[29.9, [60, 434, 508]], [31.69, [62, 436, 500]], [31.7, [66, 180, 960]], [34.8, [70, 182, 950]], [35.5, [66, 50, 960]], [37.2, [68, 51, 955]]] },
  pay: { vw: 1280, k: [[36.7, [66, 50, 900]], [38.2, [66, 50, 896]], [39.0, [392, 170, 610]], [41.5, [394, 172, 602]]] },
  boxes: D.live === "testnet4" ? { vw: 1696, k: [[41, [0, 0, 1696]], [42.1, [4, 2, 1688]], [42.9, [262, 432, 920]], [46.1, [264, 434, 912]]] } : { vw: 1280, k: [[41, [0, 0, 1280]], [42.1, [4, 2, 1272]], [42.9, [66, 110, 1000]], [46.1, [68, 111, 994]]] },
  model: D.live === "testnet4" ? { vw: 1696, k: [[45.6, [0, 0, 1696]], [47.2, [8, 4, 1680]], [48.0, [280, 284, 1150]], [51.2, [282, 285, 1144]], [52.0, [280, 500, 800]], [55.8, [283, 502, 792]]] } : { vw: 1280, k: [[45.6, [0, 0, 1280]], [47.5, [4, 2, 1272]], [48.3, [70, 66, 1150]], [50.7, [72, 67, 1144]], [51.5, [70, 235, 790]], [55.8, [72, 236, 784]]] },
};
const at = (c, t) => { const k = c.k; let i = 0; while (i < k.length - 2 && k[i + 1][0] <= t) i++; const [a, A] = k[i], [b, B] = k[i + 1], e = io(a, b, t), q = [0, 1, 2].map(j => mix(A[j], B[j], e)), z = c.vw / q[2], s = VW / c.vw; return { x: q[0], y: q[1], z, s, px: (x, y) => [(x - q[0]) * s * z, (y - q[1]) * s * z] }; };
const ORDER = [["home", 0], ["report", 6.2], ["form", 20.4], ["file", 29.9], ["pay", 36.7], ["boxes", 41], ["model", 45.6]], SLIDE = .5;

// ---- clicks: [time, sheet, x, y in page pixels]
const CL = [[2.25, "home", 1166, 447], [16.6, "report", 222, 370], [21.1, "form", 250, 129], [22.1, "form", 250, 270], [23.95, "form", 212, 555], [30.55, "file", 222, 665], [33.85, "file", 267, 582], [36.45, "file", 190, 464], D.live === "testnet4" ? [44.85, "boxes", 398, 476] : [45.12, "boxes", 188, 153], D.live === "testnet4" ? [51.1, "model", 396, 537] : [50.35, "model", 186, 271]];
const CUTS = D.live === "testnet4" ? [31.7, 47.2] : [31.7];

// ---- captions, plate and rail
const X = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9], steps = 10, sx = i => i * (1480 - 24) / (steps - 1);
$("#rail").innerHTML = Array.from({ length: steps }, (_, i) => `<i style="left:${sx(i)}px"></i>`).join("") + '<div id="hop"></div>';
D.cap.forEach(([a, b, h, p], i) => { const e = document.createElement("div"); e.className = "c"; e.id = "c" + i; e.innerHTML = `<h2>${h.split(" ").map(w => `<span class="m"><span class="w">${w}</span></span>`).join(" ")}</h2><p>${p}</p>`; $("#caps").append(e);
  tl.set(e, { opacity: 0 }, 0); tl.set(e, { opacity: 1 }, i ? a + .02 : 0); if (i) { tl.fromTo(e.querySelectorAll(".w"), { yPercent: 130, rotation: 4 }, { yPercent: 0, rotation: 0, duration: .45, ease: "back.out(1.4)", stagger: .035, transformOrigin: "0% 100%" }, a + .06); tl.fromTo(e.querySelector("p"), { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: .35, ease: "power3.out" }, a + .34); }
  tl.to(e, { y: -22, opacity: 0, duration: .16, ease: "power2.in" }, b - .15); });
$("#u2").textContent = D.bar; gsap.set("#u2", { yPercent: 110 }); if (D.live === "testnet4") { tl.to("#u1", { yPercent: -110, duration: .4, ease: "power3.inOut" }, 41); tl.to("#u2", { yPercent: 0, duration: .4, ease: "power3.inOut" }, 41); }
tl.fromTo("#end h1", { clipPath: "inset(0 0 100% 0)", y: 60 }, { clipPath: "inset(0 0 -10% 0)", y: 0, duration: .7, ease: "power4.out" }, END + .3); tl.fromTo("#mark", { scale: .2, rotation: -30, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: .5, ease: "back.out(2)" }, END + .8); tl.fromTo("#url", { opacity: 0, x: -24 }, { opacity: 1, x: 0, duration: .45, ease: "power3.out" }, END + .95);
tl.fromTo("#end", { yPercent: 100 }, { yPercent: 0, duration: .6, ease: "power4.inOut" }, END - .1);

// ---- the bird on the last card
const un = (s, A) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return A ? new A(u.buffer) : u; };
const E = createEngraver($("#gl"), $("#ov"), { ints: un(DATA.ints, Int16Array), bin: un(DATA.plate), pr: 1.5, vw: 1920, vh: 1080 });

function draw(t) {
  ORDER.forEach(([n, a], i) => { const el = $("#s-" + n), b = ORDER[i + 1]?.[1] ?? 99, on = t >= a && t < b + SLIDE + .05; el.style.opacity = on ? 1 : 0; if (!on) return;
    const e = i ? io(a, a + SLIDE, t) : 1, o = io(b, b + SLIDE, t); el.style.zIndex = i; el.style.transform = `translateY(${((1 - e) * 100 - o * 22).toFixed(3)}%)`;
    const c = at(CAM[n], t), k = c.z; el.firstElementChild.style.transform = `translate(${(-c.x * c.s * k).toFixed(2)}px,${(-c.y * c.s * k).toFixed(2)}px) scale(${k.toFixed(5)})`; });
  // the window gives under each click and each new sheet
  let d = 0; for (const c of CL) d += ring(t - c[0], 26, 9) * .004; for (const [, a] of ORDER.slice(1)) d += ring(t - a - .42, 22, 8) * .006; $("#win").style.transform = `scale(${1 + d * .5},${1 - d})`;
  // the pointer: an arc, a pause, a press
  const cur = $("#cur"); let o = 0; for (const [T, n, x, y] of CL) if (t > T - .62 && t < T + .62) { const p = at(CAM[n], t).px(x, y), u = cl((t - T + .6) / .52), off = cl((t - T - .22) / .38), fx = (1 - (1 - u) ** 2) , fy = .5 - .5 * Math.cos(PI * u), pr = bump(T - .06, T + .12, t); cur.style.transform = `translate(${p[0] + (1 - fx) * 210 + off * off * 90 - 5}px,${p[1] + 44 + (1 - fy) * 190 + off * off * 130 - 3}px) rotate(${(1 - fx) * 14}deg) scale(${1 - pr * .2})`; o = min(cl((t - T + .6) / .12), 1 - off); } cur.style.opacity = o;
  // the stamp: it falls, gets flat, and rings
  const q = $("#cut"); q.style.opacity = 0; for (const T of CUTS) { const u = t - T; if (u >= -.02 && u < 1.5) { const f = cl((u + .02) / .12), s = 1 + (1 - f) * .9, r = ring(u - .1, 26, 9) * .22; q.style.opacity = u > 1.3 ? (1.5 - u) / .2 : f; q.style.transform = `rotate(-3deg) scale(${s + r},${s - r})`; } }
  // the number plate and the piece that hops along the rail
  let i = 0; while (i < D.cap.length - 1 && D.cap[i + 1][0] <= t) i++; const T = i ? D.cap[i][0] : -9, from = X[max(0, i - 1)], to = X[i], moved = from !== to, w = .42, u = cl((t - T) / w), ant = bump(T - .16, T + .02, t), h = $("#hop"), land = moved ? ring(t - T - w, 26, 8) * .34 : 0, air = moved ? sin(PI * u) : 0, ux = u * u * (3 - 2 * u);
  const nxt = D.cap[i + 1], an = nxt && X[i + 1] !== X[i] ? bump(nxt[0] - .18, nxt[0] + .04, t) : 0; h.style.transform = `translate(${mix(sx(from), sx(to), moved ? ux : 1)}px,${-air * 50}px) rotate(${moved ? u * 180 : 0}deg) scale(${1 + land + an * .28 - air * .12},${1 - land - an * .32 + air * .22})`;
  document.querySelectorAll("#rail i").forEach((e, k) => { e.style.background = k < to ? "#14227f" : "transparent"; });
  const pl = $("#plate"), num = String(X[t < T + .08 ? max(0, i - 1) : i] + 1); if (pl.textContent !== num) pl.textContent = num; const pr = moved ? ring(t - T - .1, 20, 7) * .16 : 0; pl.style.transform = `scale(${1 + pr},${1 - pr})`;
  if (t >= 55) { const y = t - END; E.render([E.whole({ x: 500, y: 552, w: 0, h: 0 }, { s: .9, gap: 0 })], t, { up: "blue", lo: "blue", edge: 1e6, scroll: 0, lens: { x: 0, y: 0, R: 100, M: 3.7, s: 0 }, pulse: [END + .75, -9, -9, -9], beak: 2.2 * bump(END + .75, END + 1.05, t), blink: max(bump(END + 1.6, END + 1.84, t), bump(END + 3.1, END + 3.34, t)), look: [4.2, .6], body: [-.035 * io(END + 2.2, END + 2.9, t) - ring(y - .75, 11, 3) * .05, 1 + ring(y - .75, 13, 4) * .02, 0] }); }
}
const clock = { t: 0 }; let shown = -1; const paint = t => { if (t !== shown) { shown = t; draw(t); } };
tl.to(clock, { t: DUR, duration: DUR, ease: "none", onUpdate: () => paint(clock.t) }, 0); addEventListener("hf-seek", e => paint(min(DUR, e.detail.time)));
(window.__hf ||= {}).buildReady = Object.assign(window.__hf?.buildReady || {}, { fonts: Promise.all(['400 40px Chonburi', '500 40px "Libre Franklin"', '700 40px "Libre Franklin"'].map(f => document.fonts.load(f))).then(() => { shown = -1; paint(clock.t); }) });
paint(0); window.__timelines["main"] = tl;
