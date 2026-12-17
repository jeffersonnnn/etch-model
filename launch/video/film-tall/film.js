// One plate, one clock. T is the film clock (music bar 1 is T = 1). The video starts at T = 0.7, with a picture already there.
const T0 = .7, DUR = 30.9, { W: PW, H: PH, N, TS, BAD } = PLATE, { cl, ss, mix, back } = EZ, { sin, cos, PI, exp, min, max, floor, log } = Math;
const root = document.querySelector("[data-composition-id]"), VW = +root.dataset.width, VH = +root.dataset.height, TALL = VH > VW;
const un = (s, A) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return A ? new A(u.buffer) : u; };
const E = createEngraver(document.getElementById("gl"), document.getElementById("ov"), { ints: un(DATA.ints, Int16Array), bin: un(DATA.plate), pr: 1.5, vw: VW, vh: VH }), g = E.g;
const io = (a, b, t) => { const x = cl((t - a) / (b - a)); return x < .5 ? 8 * x ** 4 : 1 - (-2 * x + 2) ** 4 / 2; }, out = (a, b, t) => 1 - (1 - cl((t - a) / (b - a))) ** 4, bump = (a, b, t) => sin(PI * cl((t - a) / (b - a))), lg = (a, b, t) => a * exp(log(b / a) * t), ring = (t, f, d) => t < 0 ? 0 : exp(-t * d) * sin(t * f);

// ---- times
const words1 = DATA.stories[0].trim().split(" ").slice(0, 10), words2 = DATA.stories[1].trim().split(" ").slice(0, 12);
const say1 = words1.map((_, i) => i < 5 ? 1 + i * .435 : 3.32 + (i - 5) * .29), say2 = words2.map((_, i) => 25.36 + i * .145), says = [...say1, ...say2];
const ORD = [6, 13, 10, 0, 1, 2, 3, 4, 5, 7, 8, 9, 12, 11, 14, 15, 16, 17, 18, 19], RK = ORD.map((_, i) => ORD.indexOf(i)); // box k holds plate ORD[k], so the eye is cut first
const LAND = Array.from({ length: N }, (_, i) => i < 3 ? 13.9 + i * .58 : 15.5 + (i - 3) * .145), CUT = i => i < 3 ? .55 : .34;
const HOMEIN = Array.from({ length: N }, (_, i) => i === BAD ? 21.55 : 20.6 + i * .068), FIX = 23.5, CHORD = 23.62, END = 27.3;
const BLINK = [2.9, 11.05, 23.95, 24.17, 28.9, 30.1];

// ---- places
const HM = TALL ? { x: 540, y: 925, s: .7 } : { x: 500, y: 552, s: .9 };
const SH = TALL ? { n: 5, Q: 172, gx: 22, gy: 44, x: 540, y: 820, z: 2.3 } : { n: 7, Q: 222, gx: 30, gy: 42, x: 960, y: 655, z: 1.95 };
const rows = Math.ceil(N / SH.n), bw = i => [(i % SH.n - (SH.n - 1) / 2) * (SH.Q + SH.gx), (floor(i / SH.n) - (rows - 1) / 2) * (SH.Q + SH.gy)];
const whole = (x, y, s, gap = 0) => E.whole({ x, y, w: 0, h: 0 }, { s, gap });

// where a box is on the screen: the camera looks at the box that is cut, then pulls out to the sheet
function boxAt(i, T) {
  const e = io(15.15, 17.3, T), z = lg(SH.z, 1, e), k = io(14.2, 14.6, T) + io(14.78, 15.2, T), a = bw(floor(k)), b = bw(min(2, floor(k) + 1)), fx = mix(mix(a[0], b[0], k % 1), 0, e), fy = mix(a[1], 0, e), p = bw(i), cx = mix(TALL ? 330 : 420, SH.x, e);
  return [(p[0] - fx) * z + cx, (p[1] - fy) * z + mix(TALL ? 800 : 660, SH.y, e), SH.Q * z];
}
const mono = (t, x, y, f, c, w = 700, al = "left") => { g.font = `${w} ${f}px "Libre Franklin"`; g.fillStyle = c; g.textAlign = al; g.textBaseline = "middle"; g.fillText(t, x, y); };

function draw(T) {
  let q, v = { up: "paper", lo: "paper", edge: 1e6, scroll: 0 }, lens = { x: 0, y: 0, R: 100, M: 3.7, s: 0 };
  const push = 1 + .025 * io(.7, 5.4, T);
  if (T < 12.7) { // ---- the bird, the dive into the ink, the plates
    const dive = io(6.1, 7.95, T) * (1 - io(9.9, 11.15, T)), ant = .06 * bump(5.75, 6.35, T), s0 = HM.s * (T < 8 ? push : 1), px = mix(585, 640, dive) + 26 * (T - 7.9) * dive * .5, py = mix(590, 640, dive);
    const eff = lg(s0 * 3.7, TALL ? 6.6 : 7.4, dive) * (1 - ant), M = lg(3.7, 1, dive), s = eff / M, hx = HM.x + (px - PW / 2) * s0, hy = HM.y + (py - PH / 2) * s0, lx = mix(hx, VW / 2, dive), ly = mix(hy, VH / 2, dive);
    const sep = T < 11.2 ? 0 : back(cl((T - 11.36) / .42)), press = bump(11.12, 11.42, T), gap = -0 + sep * 24;
    q = whole(lx - (px - PW / 2) * s, ly - (py - PH / 2) * s, s * (1 - .035 * press) * (1 - .05 * cl(sep)), gap);
    if (sep > 0) for (let i = 0; i < N; i++) q.a[i * 4 + 3] = ring(T - 11.4 - i % 4 * .02, 17, 4.5) * ((i * 13 % 7) / 7 - .43) * .12; // the plates settle after the snap
    const on = back(cl((T - 5.2) / .4)) * (1 - ss(10.95, 11.2, T)); lens = { x: lx, y: ly, R: lg(TALL ? 130 : 165, 2700, dive), M, s: cl(on, 0, 1.1), wave: [[(T - 7.96) * 1000, T > 7.9 ? .3 : 0], [(T - 9.1) * 1000, T > 9.1 ? .3 : 0]] };
    v.scroll = dive * 500;
    q.over = () => { if (sep > 0) E.corners(q, (a, b) => E.reg(a, b, 11, cl(sep, 0, 1.2))); };
  } else if (T < 19.5) { // ---- down to the next sheet: one box for each piece
    const pan = io(12.75, 13.65, T), hy = HM.y - pan * VH * 1.02; q = whole(HM.x, hy, HM.s * .95, 24); Object.assign(v, { lo: "blue", edge: VH * (1 - pan), scroll: pan * VH });
    for (let i = 0; i < N; i++) {
      const j = i * 4, r = RK[i], L = LAND[r], d = r < 3 ? .62 : .44, u = cl((T - L + d) / d), k = u * u * (r < 3 ? 1.9 - .9 * u : 1), [bx, by, Q] = boxAt(r, T), sy = by + (1 - pan) * VH, c = cl((T - L - .04) / CUT(r)); if (u <= 0) continue;
      const arc = sin(u * PI); q.a[j] = mix(q.a[j], bx, 1 - (1 - u) ** 2) ; q.a[j + 1] = mix(q.a[j + 1], sy, k); q.a[j + 2] = mix(q.a[j + 2], Q / TS, u); q.a[j + 3] = arc * ((i * 13 % 7) / 7 - .43) * 1.1;
      const fall = arc * .16, hit = T - L, sq = ring(hit, 24, 9) * .14; q.sq[i * 2] = 1 - fall + sq; q.sq[i * 2 + 1] = 1 + fall - sq; // stretch in the fall, squash on the box
      if (u >= 1) { q.b[j] = c >= 1 ? 2 : c; q.b[j + 2] = .16; }
    }
    q.over = () => {
      if (pan < 1) { g.save(); g.globalAlpha = 1 - pan; E.corners(whole(HM.x, hy, HM.s * .95, 24), (a, b) => E.reg(a, b, 11)); g.restore(); }
      let n = 0; for (let i = 0; i < N; i++) { const [bx, by, Q] = boxAt(i, T), y = by + (1 - pan) * VH, c = (T - LAND[i]) / CUT(i); if (c >= 1) n++; if (y - Q / 2 < VH + 60) E.box(bx, y, Q, i + 1, c >= 1, c > 0 && c < 1); }
      for (let i = 0; i < 4; i++) { const c = (T - LAND[i] - .04) / CUT(i); if (c > 0 && c < 1) E.cutter(q, ORD[i], c, TALL ? 2 : 2.2); }
      const t = `An example with ${N} pieces: ${n} ${n === 1 ? "is" : "are"} in a block`; if ($("#count").textContent !== t) $("#count").textContent = t;
    };
  } else { // ---- back from the chain, over the proof
    const pan = io(19.5, 20.35, T), join = back(cl((T - CHORD + .06) / .4)), gap = 10 * (1 - join), hs = HM.s * (T > CHORD ? 1 : 1), t2 = T - CHORD;
    q = whole(HM.x, HM.y, hs, gap); const tgt = q.a.slice(); Object.assign(v, pan < 1 ? { up: "blue", lo: "paper", edge: VH * (1 - pan), scroll: VH * (1 + pan) } : { scroll: VH * 2 });
    if (T < CHORD + .5) for (let i = 0; i < N; i++) {
      const j = i * 4, L = HOMEIN[RK[i]], d = .62, u = cl((T - L + d) / d), k = 1 - (1 - u) ** 3, [bx, by, Q] = boxAt(RK[i], 19.8), arc = sin(u * PI), m = cl((T - L) / .3), rot = (i * 13 % 7) / 7 - .43;
      q.a[j] = mix(bx, tgt[j], k); q.a[j + 1] = mix(by - pan * VH, tgt[j + 1], k) - arc * 60; q.a[j + 2] = mix(Q / TS, tgt[j + 2], k) * (1 + arc * .08); q.a[j + 3] = arc * rot * .9;
      q.c[i] = .9 * ss(0, .5, u) * (1 - ss(.7, 1, m)); q.b[j + 3] = .075 * (1 - back(m)); const sq = ring(T - L, 22, 9) * .06; q.sq[i * 2] = 1 + sq; q.sq[i * 2 + 1] = 1 - sq;
      if (i === BAD && T > L) {
        const b = T - L; q.c[i] = .95; q.b[j + 3] = .06 + .012 * sin(b * 22) * exp(-b * 3); q.a[j] += sin(b * 46) * 11 * exp(-b * 5);
        const f = cl((b - .72) / .42); q.a[j + 1] += -18 * bump(.6, .84, b) + f * f * VH * .75; q.a[j + 3] += f * .7 - .05 * bump(.6, .84, b); // it draws back, then falls
        if (b > 1.16) { const w = cl((T - FIX + .34) / .34), z = w * w; q.c[i] = 0; q.b[j + 3] = 0; q.a[j] = tgt[j]; q.a[j + 1] = mix(tgt[j + 1] - 620, tgt[j + 1], z); q.a[j + 2] = tgt[j + 2]; q.a[j + 3] = (1 - w) * .4; q.b[j + 1] = ss(0, .3, w); const s = ring(T - FIX, 24, 9) * .12, st = w < 1 ? w * .1 : 0; q.sq[i * 2] = 1 + s - st; q.sq[i * 2 + 1] = 1 - s + st; }
      }
    }
    if (T > END - .1) { const e = io(END, END + .75, T); Object.assign(v, { up: "paper", lo: "blue", edge: VH * (1 - e) }); if (e >= 1) v.up = "blue"; }
    const box0 = whole(HM.x, HM.y, hs, 10), gone = ss(CHORD + .02, CHORD + .3, T);
    q.over = () => {
      if (pan < 1) for (let i = 0; i < N; i++) { const [bx, by, Q] = boxAt(i, 19.8); if (by - pan * VH + Q > 0) E.box(bx, by - pan * VH, Q, i + 1, true, false); }
      if (gone >= 1) return; g.save(); g.globalAlpha = 1 - gone; g.translate(0, (1 - pan) * VH);
      E.corners(box0, (a, b) => E.reg(a, b, 9));
      // the list: real SHA-256 sums of 20 slices of the bird file
      const two = TALL ? 4 : 2, per = N / two, X = TALL ? 70 : 1010, Y = TALL ? 300 : 545, cw = TALL ? 242 : 430, lh = TALL ? 42 : 48, f = TALL ? 23 : 28, len = TALL ? 8 : 14;
      for (let i = 0; i < N; i++) {
        const x = X + floor(i / per) * cw, y = Y + i % per * lh, L = HOMEIN[i], bad = i === BAD && T > L + .2 && T < FIX + .12, ok = i === BAD ? T > FIX + .12 : T > L + .2, a = ss(L - .5, L - .2, T); if (a <= 0) continue; g.globalAlpha = (1 - gone) * a;
        const no = String(i + 1).padStart(2, "0"), c = bad ? "#c93200" : PLATE.BLUE, sx = bad ? sin((T - L) * 46) * 6 * exp(-(T - L - .2) * 6) : 0; mono(no, x + sx, y, f, c, 700); mono((bad ? DATA.bad : DATA.hashes[i]).slice(0, len), x + (TALL ? 36 : 48) + sx, y, f, c, 500);
        const tx = x + cw - (TALL ? 44 : 100), r = f * .34; if (ok) E.tick(tx, y, r * back(cl((T - (i === BAD ? FIX + .12 : L + .2)) / .25)), PLATE.BLUE); else if (bad) { g.strokeStyle = c; g.lineWidth = 3.5; g.beginPath(); g.moveTo(tx - r, y - r); g.lineTo(tx + r, y + r); g.moveTo(tx + r, y - r); g.lineTo(tx - r, y + r); g.stroke(); }
      }
      const b = T - HOMEIN[BAD] - .3; if (b > 0 && b < .9) { const f = cl((b - .42) / .42); g.globalAlpha = 1; E.refuse(tgt[BAD * 4] , tgt[BAD * 4 + 1] + f * f * VH * .75, TS * hs, cl(b * 7)); }
      g.restore();
    };
  }
  // ---- the bird itself: beak, head, eye. Closed forms of the word times, so a seek is exact
  const near = says.filter(w => T > w - .3 && T < w + 1.2); v.beak = min(2.9, near.reduce((a, w) => { const d = T - w + .06; return a + (d < 0 ? 0 : 3.4 * ss(0, .07, d) * exp(-max(0, d - .07) * 13)); }, 0));
  const last = says.filter(w => T > w - .33).slice(-4).map(w => w - .33); while (last.length < 4) last.push(-9); if (T > 28.4) last[0] = 28.46; else if (T > CHORD && T < 25) last[0] = CHORD; v.pulse = last;
  const live = T < 5.6 ? 1 : T > CHORD ? ss(CHORD, CHORD + .3, T) : 0, t3 = T - CHORD, t4 = T - 28.46;
  let tilt = .012 * sin(T * 1.3) + near.reduce((a, w) => a - ring(T - w, 15, 6) * .022, 0) - ring(t3, 13, 3.2) * .07 + (T > 28 ? -ring(t4, 10, 3) * .05 - .035 * io(29.3, 29.9, T) : 0);
  v.body = [tilt * live, 1 + live * (.004 * sin(T * 2.1) + ring(t3, 15, 4.5) * .035 + ring(t4, 13, 4) * .02), near.reduce((a, w) => a - ring(T - w, 15, 7) * 3, 0) * live];
  v.blink = BLINK.reduce((a, b) => max(a, T > b && T < b + .24 ? sin((T - b) / .24 * PI) ** .7 : 0), 0); const dn = io(5.1, 5.5, T) * (T < 12 ? 1 : 0); v.look = [mix(4.2, -1, dn), mix(.6, 3.6, dn)]; v.lens = lens;
  E.render([q], T, v);
}

// ---- words on the page
const $ = s => document.querySelector(s), at = T => T - T0, tl = gsap.timeline({ paused: true });
$("#status").textContent = WORDS.status;
const split = el => { el.innerHTML = el.innerHTML.split(/<br\s*\/?>/).map(l => `<span class="ln">${l.trim().split(" ").map(w => `<span class="m"><span class="w">${w}</span></span>`).join(" ")}</span>`).join(""); return el.querySelectorAll(".w"); };
const enter = (s, T, o = {}) => document.querySelectorAll(s).forEach((el, k) => tl.fromTo(split(el), { yPercent: 150, rotation: 5 }, { yPercent: 0, rotation: 0, duration: .55, ease: "back.out(1.5)", stagger: o.st ?? .05, transformOrigin: "0% 100%" }, at(T) + k * .12));
const leave = (s, T) => tl.to(s, { y: -46, opacity: 0, duration: .2, ease: "power2.in", stagger: .03 }, at(T));
const story = (s, list, times) => { const o = $(s); list.forEach((w, i) => { const e = document.createElement("span"); e.className = "sw"; e.textContent = w; o.append(" ", e); tl.fromTo(e, { opacity: 0, y: 16, scaleX: .86, scaleY: 1.14 }, { opacity: 1, y: 0, scaleX: 1, scaleY: 1, duration: .24, ease: "back.out(2.2)" }, at(times[i])); tl.fromTo(e, { color: "#c93200" }, { color: "#14227f", duration: .5, ease: "none" }, at(times[i]) + .22); }); };
story("#s1", words1, say1); leave("#c1 > *", 5.25);
tl.fromTo("#c2 .card", { scaleY: 0, transformOrigin: "50% 100%" }, { scaleY: 1, duration: .42, ease: "back.out(1.3)" }, at(7.35)); enter("#c2 h2", 7.5); tl.fromTo("#c2 p", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: .35, ease: "power3.out" }, at(7.7)); tl.to("#c2 .in", { opacity: 0, duration: .12, ease: "none" }, at(9.7)); tl.to("#c2 .card", { scaleY: 0, transformOrigin: "50% 100%", duration: .22, ease: "power3.in" }, at(9.72));
enter("#c3 h2", 11.35); leave("#c3 > *", 12.72);
enter("#c4 h2", 13.35); tl.fromTo("#count", { opacity: 0 }, { opacity: 1, duration: .25, ease: "none" }, at(13.6)); leave("#c4 h2, #count", 19.25);
tl.fromTo("#slot", { opacity: 0 }, { opacity: 1, duration: .04, ease: "none" }, at(13.62)); tl.to("#slot", { opacity: 0, duration: .1, ease: "none" }, at(19.45)); // pieces come out from under the headline
enter("#c5 h2", 20.05, { st: .04 }); leave("#c5 > *", 21.8);
enter("#c5b h2", 21.95, { st: .03 }); leave("#c5b > *", 23.7);
// the page was in a browser all the time
const Z = TALL ? { s: .8, y: 80 } : { s: .76, y: 92 };
tl.to("#page", { scale: Z.s, y: Z.y, duration: .95, ease: "expo.inOut" }, at(23.85)); tl.fromTo("#win", { opacity: 0 }, { opacity: 1, duration: .2, ease: "none" }, at(24.1));
tl.fromTo("#site > *", { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: .45, ease: "back.out(1.4)", stagger: .07 }, at(24.02)); enter("#c6 h2", 24.35);
tl.fromTo("#cur", { x: 420, y: 520, rotation: 14 }, { x: 0, duration: .75, ease: "power2.out" }, at(24.4)); tl.to("#cur", { y: 0, rotation: 0, duration: .75, ease: "sine.inOut" }, at(24.4)); // x and y have different eases: an arc
tl.to("#cur", { scale: .84, duration: .08, ease: "power2.in" }, at(25.12)); tl.to("#cur", { scale: 1, duration: .3, ease: "back.out(3)" }, at(25.2)); tl.to("#btn", { scaleX: .95, scaleY: .88, duration: .08, ease: "power2.in" }, at(25.12)); tl.to("#btn", { scaleX: 1, scaleY: 1, duration: .4, ease: "elastic.out(1.1,.45)" }, at(25.2)); tl.to("#cur", { x: 300, y: 330, opacity: 0, duration: .4, ease: "power2.in" }, at(25.7));
story("#s2", words2, say2);
// the last card
leave("#c6 > *", END - .15); tl.to("#site > *", { opacity: 0, y: -30, duration: .2, ease: "power2.in" }, at(END - .02)); tl.to("#win", { opacity: 0, duration: .25, ease: "none" }, at(END + .1)); tl.to("#page", { scale: 1, y: 0, duration: .8, ease: "expo.inOut" }, at(END + .05));
enter("#c7 h1", 27.62, { st: .075 }); tl.fromTo("#mark", { scale: .2, rotation: -30, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: .5, ease: "back.out(2)" }, at(28.3)); enter("#c7 .url", 28.36); tl.fromTo("#status", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: .4, ease: "power3.out" }, at(28.95));
// the engraving follows the same clock
const clock = { t: 0 }; let shown = -1; const paint = t => { if (t !== shown) { shown = t; draw(T0 + t); } };
tl.to(clock, { t: DUR, duration: DUR, ease: "none", onUpdate: () => paint(clock.t) }, 0);
addEventListener("hf-seek", e => paint(min(DUR, e.detail.time))); window.__draw = draw;
(window.__hf ||= {}).buildReady = Object.assign(window.__hf?.buildReady || {}, { fonts: Promise.all(['400 40px Chonburi', '500 40px "Libre Franklin"', '700 40px "Libre Franklin"'].map(f => document.fonts.load(f))).then(() => { shown = -1; paint(clock.t); }) });
paint(0); window.FILM = tl;
