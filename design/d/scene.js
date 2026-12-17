import { clamp, mix, smooth, rng, drawBird, drawMark, mark, treeSprite, poleSprite, pen, swell } from "./ink.js";
import { Land } from "./land.js"; import { PAL, KEYS, flat, rgb } from "./pal.js";
export const N = PAL.length; const R = rng(2024), rnd = (a, b) => a + (b - a) * R(), TAU = Math.PI * 2;
const css = c => `rgb(${c.map(v => Math.round(clamp(v) * 255)).join(",")})`, m3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
// yellowhammer, linnet, blue tit, sparrow
const KIND = [["#7c5f43", "#f3e8cc", "#f1b434", "#98775a", "#8c6a49"], ["#7a5348", "#f1e2cf", "#d9776a", "#8d6a5a", "#9b5a4c"], ["#5d7280", "#f6eeca", "#f3cf5b", "#6f8ea3", "#3f6d92"], ["#6e5a48", "#ebe0c9", "#c9b48e", "#8d7357", "#5f4a3a"], ["#f0b02f", "#fff0bd", "#ffc93f", "#e39c22", "#f0a92a"]].map(k => k.map(rgb));
const INKC = rgb("#2b2623"), NIGHT = [.13, .16, .32];
export class Scene {
  constructor(gl, ov, weights, still) {
    this.ws = weights; this.land = new Land(gl, weights); this.ov = ov; this.c = ov.getContext("2d"); this.still = still;
    Object.assign(this, { T: 0, cam: 0, u: 0, p: new Array(N).fill(0), ptr: [-999, -999], pv: [0, 0], birds: [], chips: [], feathers: [], words: [], shake: 0, sing: 0, show: null, boxes: [], onShow: () => { }, onBox: () => { }, onCheck: () => { }, key: { a: .12, v: 0 }, q: 1 });
    this.far = Array.from({ length: 74 }, () => ({ x: rnd(0, 400), y: rnd(0, 200), vx: rnd(-40, 40), vy: rnd(-10, 10), f: R() * 9 }));
  }
  layout(W, H, pan) {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5); Object.assign(this, { W, H, pan, dpr }); this.ov.width = W * dpr; this.ov.height = H * dpr; this.land.size(W, H, dpr * this.q);
    const SW = this.SW = pan ? W : Math.max(W, 720); this.off = pan ? 0 : .742 * SW - W / 2; const gy = this.gy = pan ? H - 106 : H - 62;
    const ph = pan ? gy - 84 + 6 : Math.min(gy - 110, 388), tw = pan ? 32 : 26; this.topY = gy + 6 - ph;
    const old = this.birds; this.birds = []; this.words = []; this.chips = []; this.feathers = [];
    const L = this.land, ws = this.ws, k = Math.max(1.5, dpr);
    this.pole = L.sprite(poleSprite(ph, tw, k, ws)); this.post = L.sprite(poleSprite(pan ? 330 : 190, pan ? 92 : 58, k, ws, 9, true));
    const ts = pan ? clamp(W / 1280, .95, 1.35) : .78; this.trees = [[0, pan ? .553 : .6, 11], [3, .765, 23], [8, pan ? .575 : .62, 42]].map(([s, f, sd]) => { const sp = L.sprite(treeSprite(290 * ts, 370 * ts, k, sd, ws)); return { x: (s + f) * SW, y: gy + 4, sp, per: sp.perches, sway: 0, s }; });
    const fr = [[pan ? .664 : .88], [.5], [.5, .742], [.5], [.5], [.5], [.272], [.5], []], end = .972; this.poles = []; let hgt = 979951;
    fr.forEach((a, s) => { for (const f of [...a, end]) this.poles.push({ x: (s + f) * SW, s, f, no: hgt += 1 + (R() * 3 | 0), marks: [], shake: 0 }); });
    this.spans = []; for (let i = 0; i < this.poles.length - 1; i++) for (let lv = 0; lv < 3; lv++) { const a = this.poles[i], b = this.poles[i + 1], x1 = a.x + this.pole.arm, x2 = b.x - this.pole.arm, n = 26; this.spans.push({ i, lv, a, b, x1, x2, y: this.topY + this.pole.lv[lv], sag: clamp((x2 - x1) ** 2 * .00007, 5, 34), u: new Float32Array(n + 1), v: new Float32Array(n + 1), n, s: a.s, f: a.f, ld: new Float32Array(n + 1) }); }
    this.sp = (s, f, lv) => this.spans.findIndex(q => q.s === s && q.f === f && q.lv === lv);
    const bs = this.bs = pan ? 31 : 25;
    // the model in the tree
    const t0 = this.trees[0]; this.model = t0.per.slice(0, 26).map((_, i) => this.add({ s: bs * rnd(.82, .98), m: mark(ws, i), kind: [0, 0, 1, 2, 3][i % 5], per: { k: "t", tr: t0, i } }));
    // birds that live on the wires
    const busy = new Set(["1:0.5", "2:0.5", "2:0.742", "3:0.5", "5:0.5"]);
    for (const q of this.spans) { if (busy.has(q.s + ":" + q.f) || q.f === end && q.s < N - 2 && q.x2 - q.x1 < 200) continue; const hero = q.s === 0 && q.f < .9, wide = (q.x2 - q.x1) / SW, c = hero ? [3, 2, 1][q.lv] : q.s >= 6 ? [4, 5, 3][q.lv] : Math.round(wide * 8); let t = rnd(.08, .2); for (let i = 0; i < c; i++) { if (hero) t = [.1, .17, .12][q.lv] + i * .13; this.add({ s: bs * rnd(.9, 1.08), kind: R() * 4 | 0, m: mark(ws, this.birds.length + 40), per: { k: "w", sp: this.spans.indexOf(q), t }, home: 1 }); t += rnd(.07, .85 / c); if (t > .94) break; } }
    // the singer
    this.singer = this.add({ s: pan ? 96 : 64, kind: 0, m: mark(ws, 3), crest: 1, big: 1, per: pan ? { k: "w", sp: this.sp(0, .664, 2), t: .70 } : { k: "w", sp: this.sp(0, .88, 2), t: .5 }, face: -1 });
    if (!pan) { this.singer.per = { k: "s", x: this.poles[0].x, y: this.topY + 1 }; this.singer.face = -1; }
    // noon: the whole file weighs on one span
    this.load = []; for (let lv = 0; lv < 3; lv++) { const sp = this.sp(1, .5, lv), n = pan ? 18 : 12; for (let i = 0; i < n; i++) this.load.push(this.add({ s: (pan ? 35 : 26) * rnd(.94, 1.08), kind: [0, 3, 1, 2][(i + lv) % 4], m: mark(ws, i + lv * 18), per: { k: "w", sp, t: .05 + .9 * (i + .5 * (lv % 2) + .2) / n }, rank: 0 })); }
    const keep = pan ? 4 : 3; this.load.map(b => [R() - (b.kind === 0 ? .2 : 0), b]).sort((a, b) => a[0] - b[0]).forEach(([, b], i) => b.rank = i < keep ? 1e9 : this.load.length - i); this.keep = keep;
    // rain: nest boxes
    this.boxes = []; const bp = this.poles.filter(q => q.s === 2); let z = 0; bp.forEach((q, j) => { for (let r = 0; r < 4; r++) { const n = z++; this.boxes.push({ n, pole: q, y: this.topY + (pan ? 136 : 118) + r * (pan ? (ph - 180) / 4 : 60), fill: 0, bird: null, m: mark(ws, n + 5) }); } });
    this.boxB = this.boxes.map((b, i) => this.add({ s: bs, kind: [0, 2, 1][i % 3], m: b.m, fluff: .7, per: { k: "w", sp: this.sp(2, i % 12 < 6 ? .5 : .742, i % 3), t: .12 + .78 * ((i % 6) + .3) / 6 } })); this.boxB.forEach(q => q.h0 = q.per); this.boxT = 0; this.boxN = 0;
    // dusk: the flock comes home and is checked
    const t3 = this.trees[1], cp = this.checkPole = this.poles.find(q => q.s === 3); this.nC = pan ? 14 : 8; cp.marks = Array.from({ length: this.nC }, (_, i) => ({ m: mark(ws, i + 70), p: 1, age: 9, ok: 0 }));
    this.checkB = cp.marks.map((mk, i) => this.add({ s: bs * 1.05, kind: i % 4, m: mk.m, per: { k: "w", sp: this.sp(3, .5, i % 3), t: .06 + .88 * (i + .5) / this.nC }, home0: 1 })); this.checkReset(true);
    // blue hour, night, first light
    this.keyBird = this.add({ s: pan ? 250 : 140, kind: 2, m: mark(ws, 91), big: 1, per: { k: "s", x: (4 + .70) * SW, y: pan ? gy - 148 : gy - 96 } });
    for (let i = 0; i < 23; i++) this.add({ s: pan ? 27 : 21, kind: i < 20 ? 3 : 4, m: mark(ws, i + 120), per: { k: "w", sp: this.sp(5, .5, 0), t: .04 + i * .0418 } });
    const t8 = this.trees[2]; t8.per.slice(0, 44).forEach((_, i) => this.add({ s: bs * rnd(.8, .96), kind: [0, 0, 1, 2, 3][i % 5], m: mark(ws, i), per: { k: "t", tr: t8, i } }));
    this.last = this.add({ s: pan ? 250 : 140, kind: 0, crest: 1, m: mark(ws, 3), big: 1, face: pan ? -1 : 1, per: { k: "s", x: (8 + .82) * SW, y: pan ? gy - 148 : gy - 96 } });
    if (!pan) this.last.face = -1; this.posts = [this.keyBird, this.last];
    this.tones(this.u);
    // let the wires find their rest
    for (let i = 0; i < 260; i++) this.wires(1 / 120, true); this.show = null; this.first = true;
  }
  add(o) { const b = { x: 0, y: 0, vx: 0, vy: 0, st: "perch", face: R() < .5 ? 1 : -1, hd: 0, hf: 1, q: 0, qv: 0, ph: R() * TAU, bl: rnd(1, 5), lag: rnd(3, 9), sleep: 0, cool: 0, sz: 1, ...o }; const p = this.at(b.per); b.x = p[0]; b.y = p[1]; this.birds.push(b); return b; }
  sway(tr, y) { return tr.sway * Math.pow(clamp(-y / tr.sp.h), 1.6); }
  wy(q, t) { const f = clamp(t) * q.n, i = Math.min(q.n - 1, f | 0), u = mix(q.u[i], q.u[i + 1], f - i); return q.y + q.sag * 4 * t * (1 - t) + u; }
  at(p) { if (p.k === "w") { const q = this.spans[p.sp], t = p.t; return [mix(q.x1, q.x2, t), this.wy(q, t) - 1, (this.wy(q, t + .02) - this.wy(q, t - .02)) / ((q.x2 - q.x1) * .04)]; } if (p.k === "t") { const a = p.tr.per[p.i % p.tr.per.length]; return [p.tr.x + a[0] + this.sway(p.tr, a[1]), p.tr.y + a[1], 0]; } return [typeof p.x === "function" ? p.x() : p.x, typeof p.y === "function" ? p.y() : p.y, 0]; }
  fly(b, per, o = {}) {
    const [x, y] = this.at(per), d = Math.hypot(x - b.x, y - b.y), dur = o.dur || clamp(d / (o.sp || 430), .5, 2.6), up = o.up ?? clamp(d * .28, 26, 150), dir = Math.sign(x - b.x) || 1;
    const was = b.st === "flock" || (b.st === "fly" && !b.hop); b.b = { p0: [b.x, b.y], c1: was ? [b.x + b.vx * dur * .3, b.y + b.vy * dur * .3] : [b.x + dir * d * .12, b.y - up], per, t: 0, dur, dir, then: o.then, up }; b.st = "fly"; b.hop = o.hop; b.per = per; b.cling = null; b.dead = 0;
  }
  // ------------------------------------------------ the signature: tree, flock, poles, marks
  start(n, from) {
    const t0 = this.trees[0]; if (this.show) return false; n = clamp(Math.round(n), 6, Math.min(54, t0.per.length)); if (from) { this.model.forEach(b => { if (!b.hide) this.away(b); }); this.model = []; }
    this.poles.forEach(p => { if (p.s < 2) p.marks = []; });
    while (this.model.length < n) { const i = this.model.length, b = this.add({ s: this.bs * rnd(.82, .98), m: mark(this.ws, i), kind: [0, 0, 1, 2, 3][i % 5], per: { k: "t", tr: t0, i } }); if (from) { b.x = this.cam + from[0] + rnd(-60, 60); b.y = from[1] + rnd(-20, 20); b.st = 'fly'; b.b = { p0: [b.x, b.y], c1: [b.x, b.y], per: { k: 's', x: b.x, y: b.y }, t: 0, dur: 9, dir: 1, up: 10 }; } this.model.push(b); }
    while (this.model.length > n) { const b = this.model.pop(); b.leave = 1; this.away(b); }
    let wait = .2; this.model.forEach((b, i) => { const home = { k: "t", tr: t0, i }; if (Math.hypot(this.at(home)[0] - b.x, this.at(home)[1] - b.y) > 4) { wait = 1.7; setTimeout(() => this.show && this.fly(b, home, { sp: 620 }), this.still ? 0 : i * 22); } });
    this.show = { n, t: -wait, i: 0, done: 0, ph: "gather" }; this.onShow(0, n, "gather");
    if (this.still) { this.model.forEach((b, i) => { const pl = this.poles[i % 2]; pl.marks.push({ m: b.m, p: 1, age: 9 }); b.st = "perch"; b.per = this.slot(i); }); this.show = null; this.onShow(n, n, "done"); }
    return true;
  }
  slot(i) { const pan = this.pan, f = pan ? .664 : .88, a = [this.sp(0, f, 0), this.sp(0, f, 1), this.sp(0, .972, 0), this.sp(0, .972, 1)], l = i % 5 < 3 ? i % 2 : 2 + i % 2; return { k: "w", sp: a[l], t: pan && l < 2 ? .05 + .46 * ((i * .381966) % 1) : .07 + .87 * ((i * .381966) % 1) }; }
  away(b) { this.fly(b, { k: "s", x: b.x + rnd(300, 900) * (R() < .8 ? 1 : -1), y: -120 - rnd(0, 200) }, { sp: 520, then: () => { b.hide = 1; } }); }
  showStep(dt) {
    const S = this.show; if (!S) return; S.t += dt; const t = S.t, tr = this.trees[0];
    if (S.ph === "gather" && t > 0) { S.ph = "shake"; this.onShow(0, S.n, "shake"); }
    if (S.ph === "shake") { this.shake = smooth(0, .4, t) * (t < 1.1 ? 1 : 0); this.model.forEach((b, i) => { b.alarm = 1; if (b.st === "perch" && t > .75 + i * .016) { b.st = "flock"; b.alarm = 0; b.vx = rnd(-220, 160); b.vy = rnd(-330, -160); } }); if (t > 1.9) { S.ph = "flock"; this.shake = 0; } }
    if (S.ph === "flock" && t > 3.3) { S.ph = "etch"; S.next = t; this.onShow(0, S.n, "etch"); }
    if (S.ph === "etch" && S.i < S.n && t > S.next) {
      const i = S.i++, b = this.model[i], ps = this.poles.filter(p => p.s < 2).slice(0, 3), pl = ps[i % 2], row = pl.marks.length, mk = { m: b.m, p: 0, age: 0 }; pl.marks.push(mk); S.next = t + (S.n > 34 ? .12 : .17);
      const side = i % 4 < 2 ? -1 : 1; this.fly(b, { k: "s", x: pl.x + side * this.pole.tw * .62, y: () => 0 }, { sp: 520, then: () => { b.st = "cling"; b.cling = { pl, mk, side, t: 0, i }; pl.shake = 1; } }); b.per = b.b.per = { k: "s", x: pl.x + side * this.pole.tw * .5, y: this.markY(row) + 14 };
    }
    if (S.done >= S.n && !S.end) { S.end = t; } if (S.end && t > S.end + .8) { this.show = null; this.onShow(S.n, S.n, "done"); }
  }
  markY(r) { return this.topY + (this.pan ? 142 : 128) + r * (this.pan ? 19 : 15); }
  // ------------------------------------------------ the check
  checkReset(hard) { if (hard) { this.ck = { i: 0, t: 0, st: "wait" }; } this.ck.i = 0; this.ck.t = 0; this.ck.st = "wait"; this.checkPole.marks.forEach(m => m.ok = 0); this.checkB.forEach((b, i) => { const h = { k: "w", sp: this.sp(3, .5, i % 3), t: .06 + .88 * (i + .5) / this.nC }; b.m = this.checkPole.marks[i].m; b.hide = 0; b.alarm = 0; if (hard) { b.st = "perch"; b.per = h; [b.x, b.y] = this.at(h); } else this.fly(b, h); }); this.bad = Math.floor(this.nC * .6); this.checkB[this.bad].m = mark(this.ws, 333); }
  checkFix() { const C = this.ck; if (C.st !== "stop") return; if (this.still) { this.checkB.forEach((q, i) => { q.hide = 0; q.per = { k: "t", tr: this.trees[1], i: i * 2 }; this.checkPole.marks[i].ok = 1; }); C.st = "end"; this.onCheck("all", this.nC); return; } const b = this.checkB[this.bad], mk = this.checkPole.marks[this.bad]; b.m = mk.m; b.hide = 0; b.x = this.cam - 60; b.y = 120; mk.ok = 0; C.st = "go"; C.i = this.bad; C.t = .1; C.fixed = 1; }
  checkStep(dt) {
    const C = this.ck, on = Math.abs(this.u - 3) < .45; if (Math.abs(this.u - 3) > 1.3 && C.st !== "wait") { C.fixed = 0; this.checkReset(true); return; }
    if (this.still) { if (C.st === "wait" && on) { this.checkB.forEach((b, i) => { const mk = this.checkPole.marks[i]; if (i < this.bad) { mk.ok = 1; b.per = { k: "t", tr: this.trees[1], i: i * 2 }; } if (i === this.bad) { mk.ok = -1; b.hide = 1; } }); C.st = "stop"; this.onCheck("bad", this.bad + 1); } return; }
    if (C.st === "wait" && on && this.p[3] > .12) { C.st = "go"; C.t = .3; } if (C.st !== "go" || !on) return; C.t -= dt; if (C.t > 0) return;
    const i = C.i, b = this.checkB[i]; if (!b) { if (this.checkPole.marks.some(m => m.ok !== 1)) { C.t = .3; return; } C.st = "end"; this.checkB.forEach(q => q.joy = 1); this.onCheck("all", this.nC); return; }
    const pl = this.checkPole, mk = pl.marks[i], good = b.m === mk.m, tr = this.trees[1]; C.i++; C.t = .62; if (!good) { C.t = 1e9; }
    if (mk.ok === 1) { C.t = 0; return; }
    this.fly(b, { k: "s", x: pl.x + this.pole.tw * .5, y: this.markY(i) + 14 }, { sp: 640, then: () => { b.st = "look"; b.lk = 0; b.done = () => { mk.ok = good ? 1 : -1; this.onCheck(good ? "ok" : "bad", i + 1); if (good) this.fly(b, { k: "t", tr, i: i * 2 }, { sp: 480 }); else { pl.shake = 1.6; this.checkB.forEach(q => q.alarm = q === b ? 0 : 1); setTimeout(() => this.checkB.forEach(q => q.alarm = 0), 900); this.away(b); C.st = "stop"; } }; } });
  }
  // ------------------------------------------------ physics
  wires(dt, all) {
    const g = this.birds; for (const q of this.spans) q.ld.fill(0);
    for (const b of g) if (b.st === "perch" && b.per.k === "w" && !b.hide) { const q = this.spans[b.per.sp], i = clamp(b.per.t * q.n, 1, q.n - 1), j = i | 0, L = 6200 * Math.pow(b.s / 30, 1.35) * (b.big ? .45 : 1); q.ld[j] += L * (1 - i + j); q.ld[j + 1] += L * (i - j); }
    if (this.hang) for (const h of this.hang) for (const t of h.t) { const q = this.spans[h.sp], j = Math.round(t * q.n); if (q) q.ld[j] += h.w; }
    const W = this.W; for (const q of this.spans) { const a = q.x1 - this.cam, b = q.x2 - this.cam; if (!all && (b < -300 || a > W + 300)) continue; const { u, v, n, ld } = q, c = 5300 * (600 / Math.max(240, q.x2 - q.x1)) ** .5; for (let i = 1; i < n; i++) v[i] += (c * (u[i - 1] - 2 * u[i] + u[i + 1]) + ld[i] - 2.6 * v[i] + (all ? 0 : Math.sin(this.T * 1.3 + q.x1 * .01 + i * .35 + q.lv * 2) * 26 * this.gust)) * dt; for (let i = 1; i < n; i++) u[i] += v[i] * dt; }
  }
  thump(b) { const p = b.per; b.qv = 5.2; if (p.k !== "w") { if (p.k === "t") p.tr.kick = (p.tr.kick || 0) + 14 * b.b.dir; return; } const q = this.spans[p.sp], c = p.t * q.n, k = 210 * Math.pow(b.s / 30, .8); for (let i = 1; i < q.n; i++) q.v[i] += k * Math.exp(-((i - c) ** 2) / 3.4); }
  free(sp, t, me, gap) { const q = this.spans[sp], L = q.x2 - q.x1; return t > .035 && t < .965 && this.birds.every(b => b === me || b.hide || b.per.k !== "w" || b.per.sp !== sp || Math.abs(b.per.t - t) * L > gap * (b.s + me.s) / 2); }
  poke(sx, sy, speed) {
    const x = sx + this.cam; for (const b of this.birds) { if (b.st !== "perch" || b.cool > 0 || b.hide || b.alarm) continue; const dx = b.x - x, dy = b.y - b.s * .5 - sy, d = Math.hypot(dx, dy); if (d > 22 + b.s * .42) continue;
      if (b.big) { b.qv += 1.6; b.cool = .6; continue; } const dir = Math.sign(dx) || 1; b.cool = .45;
      if (b.per.k === "w") { const q = this.spans[b.per.sp], L = q.x2 - q.x1, o = [dir, -dir].map(s => b.per.t + s * b.s * 1.15 / L).find(t => this.free(b.per.sp, t, b, .78)); if (o !== undefined && (speed < 1500 || R() < .5)) { b.face = dir; this.fly(b, { ...b.per, t: o }, { hop: 1, dur: .3, up: 22 }); continue; } }
      if (b.per.k !== "s") { b.cool = 1.4; this.fly(b, b.per, { dur: rnd(1, 1.5), up: rnd(90, 170) }); b.b.c1[0] = b.x + dir * rnd(60, 160); }
    }
  }
  boids(list, dt) {
    const S = this.show, t = S ? S.t : 0, cx = this.cam + this.W * (this.pan ? .575 : .5) + Math.sin(t * 1.9) * this.W * (this.pan ? .03 : .2), cy = this.H * (this.pan ? .44 : .5) + Math.sin(t * 2.7) * this.H * .05;
    for (const b of list) { let ax = (cx - b.x) * 9, ay = (cy - b.y) * 11, vx = 0, vy = 0, n = 0; for (const o of list) { if (o === b) continue; const dx = b.x - o.x, dy = b.y - o.y, d = dx * dx + dy * dy; if (d < 2300) { const k = 42000 / (d + 60); ax += dx * k * .5; ay += dy * k * .5; } if (d < 9000) { vx += o.vx; vy += o.vy; n++; } } if (n) { ax += (vx / n - b.vx) * 2.4; ay += (vy / n - b.vy) * 2.4; } b.vx += ax * dt; b.vy += ay * dt; const v = Math.hypot(b.vx, b.vy), k = clamp(v, 240, 460) / (v || 1); b.vx *= k; b.vy *= k; b.x += b.vx * dt; b.y += b.vy * dt; }
  }
  step(dt) {
    this.T += dt; const T = this.T; this.gust = .7 + .6 * Math.sin(T * .37) + .3 * Math.sin(T * 1.1);
    const sub = Math.min(6, Math.ceil(dt * 120)); for (let i = 0; i < sub; i++) this.wires(dt / sub);
    for (const tr of this.trees) { tr.kick = (tr.kick || 0); tr.vel = (tr.vel || 0) + (-tr.sway * 90 - (tr.vel || 0) * 5 + tr.kick * 30 + Math.sin(T * .9 + tr.x) * 60 * this.gust) * dt; tr.kick = 0; tr.sway += tr.vel * dt; } const t0 = this.trees[0]; if (this.shake) { t0.sway = Math.sin(T * 41) * 11 * this.shake; t0.vel = 0; }
    this.showStep(dt); this.noon(dt); this.rainBoxes(dt); this.checkStep(dt);
    const fl = this.birds.filter(b => b.st === "flock"); if (fl.length) this.boids(fl, dt);
    const px = this.ptr[0] + this.cam, py = this.ptr[1], has = this.ptr[0] > -900, K = this.key; K.v += (-K.a * 19 - K.v * 1.1 + Math.sin(T * .8) * .5 * this.gust) * dt; if (has && Math.abs(px - this.keyX) < 70 && Math.abs(py - this.keyY - 70) < 100) K.v += clamp(this.pv[0] * .004, -3, 3) * dt * 8; K.a += K.v * dt; this.pv[0] *= .9;
    for (const b of this.birds) {
      b.cool -= dt; b.bl -= dt; if (b.bl < -.12) b.bl = rnd(1.5, 6); const vis = Math.abs(b.x - this.cam - this.W / 2) < this.W / 2 + 160; if (!vis && b.st === "perch") { [b.x, b.y] = this.at(b.per); continue; }
      b.qv += (-b.q * 420 - b.qv * 15) * dt; b.q += b.qv * dt;
      if (b.st === "perch") { const p = this.at(b.per); b.x = p[0]; b.y = p[1]; b.sl = p[2]; }
      else if (b.st === "fly") {
        const f = b.b; f.t += dt / f.dur; const t = clamp(f.t), e = b.hop ? t : mix(t, t * t * (3 - 2 * t), .55), q = this.at(f.per), c2 = b.hop ? [q[0], q[1] - f.up] : [q[0] - f.dir * Math.min(70, f.up), q[1] - Math.min(60, f.up)], i = 1 - e, a = i * i * i, d = 3 * i * i * e, g = 3 * i * e * e, h = e * e * e;
        const x = a * f.p0[0] + d * f.c1[0] + g * c2[0] + h * q[0], y = a * f.p0[1] + d * f.c1[1] + g * c2[1] + h * q[1]; if (dt > 0) { b.vx = (x - b.x) / dt; b.vy = (y - b.y) / dt; } b.x = x; b.y = y;
        if (f.t >= 1) { b.st = "perch"; b.hop = 0; if (f.per.k !== "s") this.thump(b); if (f.then) f.then(); }
      } else if (b.st === "cling") {
        const c = b.cling; c.t += dt; b.y = this.at(b.per)[1]; b.x = this.at(b.per)[0]; c.pk = Math.max(0, Math.sin(c.t * 30)); c.mk.p = clamp(c.t / .62); if (R() < .5) this.chip(c.pl.x + c.side * 6, b.y - 14, c.side);
        if (c.t > .66) { this.show && (this.show.done++, this.onShow(this.show.done, this.show.n, "etch")); this.fly(b, this.slot(c.i), { sp: 430 }); }
      } else if (b.st === "look") { b.lk += dt; [b.x, b.y] = this.at(b.per); if (b.lk > .34) { b.st = "perch"; b.done(); } }
      if (b.st === "fly" || b.st === "flock") { if (Math.abs(b.vx) > 30) b.face = Math.sign(b.vx); b.ph += dt * (b.vy < 0 ? 27 : 17); b.tl = mix(b.tl || 0, clamp(Math.atan2(b.vy, Math.abs(b.vx)), -.8, .7) * b.face, Math.min(1, dt * 12)); continue; }
      // heads follow the pointer. Each bird has its own delay.
      const hx = b.x, hy = b.y - b.s * .88; let dx = has ? px - hx : Math.sin(T * .31 + b.ph) * 200, dy = has ? py - hy : 60 * Math.sin(T * .43 + b.ph * 2); const wa = this.pal.night > .6 && !b.big && !(has && Math.hypot(dx, dy) < 210) && this.u > 5.4 && this.u < 7.6; b.sleep = mix(b.sleep, wa ? 1 : 0, Math.min(1, dt * 2.4));
      if (b.sing) { dx = b.face * 80; dy = 26; } const tf = Math.sign(dx || 1) * b.face, ta = clamp(Math.atan2(dy, Math.abs(dx) + 30), -.75, .7); if (Math.abs(dx) > 14) b.hf += (tf - b.hf) * Math.min(1, dt * b.lag * 1.6); b.hd += (ta - b.hd) * Math.min(1, dt * b.lag);
      if (!b.big && Math.abs(b.hf) > .97 && b.hf < 0 && R() < dt * .12 && b.per.k === "w") { b.face *= -1; b.hf = 1; b.qv = 2; }
    }
    this.singer.open = Math.max(0, (this.singer.open || 0) - dt * 7); this.last.open = Math.max(0, (this.last.open || 0) - dt * 6);
    for (const p of this.poles) { p.shake *= Math.pow(.02, dt); for (const m of p.marks) m.age += dt; }
    this.chips = this.chips.filter(c => (c.l -= dt) > 0); for (const c of this.chips) { c.vy += 900 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.r += c.w * dt; if (c.y > this.gy) { c.y = this.gy; c.vx *= .5; c.vy = 0; } }
    this.feathers = this.feathers.slice(-170); for (const f of this.feathers) { f.a += dt; if (f.y >= f.stop) continue; f.t += dt; const dc = f.x - (1 + (this.pan ? .742 : 5)) * this.SW; if (Math.abs(dc) < 185 && f.y < 330) f.vx += Math.sign(dc) * 700 * dt; f.vx += (Math.cos(f.t * 2.6) * 120 - f.vx * 1.4 + 14 * this.gust) * dt; f.vy += (62 + Math.abs(Math.cos(f.t * 2.6)) * 40 - f.vy) * 2 * dt; f.x += f.vx * dt; f.y += f.vy * dt; } this.feathers = this.feathers.filter(f => f.a < 26);
    this.words = this.words.filter(w => { w.t += dt / w.d; if (w.t >= 1) { w.end && w.end(); return false; } return true; });
    if (this.murmur !== false) { const W = this.W, z = this.u < .5 && this.pan, cx = W * ((z ? .55 : .74) + (z ? .012 : .1) * Math.sin(T * .31)), cy = this.H * (z ? .40 : this.pan && this.u < 7.5 ? .56 : .36) + 14 * Math.sin(T * .43); for (const b of this.far) { let ax = (cx - b.x) * .5, ay = (cy - b.y) * .9, vx = 0, vy = 0, n = 0; for (const o of this.far) { const dx = b.x - o.x, dy = b.y - o.y, d = dx * dx + dy * dy; if (d < 130) { ax += dx * 3.4; ay += dy * 3.4; } if (d < 1400) { vx += o.vx; vy += o.vy; n++; } } ax += (vx / n - b.vx) * 1.4; ay += (vy / n - b.vy) * 1.4; b.vx += ax * dt; b.vy += ay * dt; const v = Math.hypot(b.vx, b.vy), k = clamp(v, 34, 82) / (v || 1); b.vx *= k; b.vy *= k; b.x += b.vx * dt; b.y += b.vy * dt; } }
  }
  chip(x, y, s) { if (this.chips.length < 160) this.chips.push({ x, y, vx: s * rnd(15, 85), vy: rnd(-150, 10), r: R() * 6, w: rnd(-14, 14), l: rnd(.4, .85), s: rnd(2, 4) }); }
  noon() { const n = this.load.length - this.keep, gone = Math.round(smooth(.14, .86, this.p[1]) * n); this.gone = gone / n; if (Math.abs(this.u - 1) > 1.6 && !this.still) return; for (const b of this.load) { if (b.rank > 1e8) continue; const out = b.rank <= gone; b.h0 ??= b.per; if (out && !b.out) { b.out = 1; this.still ? b.hide = 1 : this.fly(b, { k: "s", x: b.x + rnd(260, 700), y: -100 - rnd(0, 160) }, { sp: 480, then: () => b.hide = 1 }); const ctr = (1 + (this.pan ? .742 : 5)) * this.SW; if (!this.still && Math.abs(b.x - ctr) > 175) for (let z = 0; z < 3; z++) if (R() < .7) this.feathers.push({ x: b.x + rnd(-8, 8), y: b.y - 14, vx: rnd(-30, 50), vy: rnd(-60, 20), t: R() * 6, s: rnd(8, 15), k: b.kind, a: 0, stop: this.gy + rnd(4, 70) }); } else if (!out && b.out) { b.out = 0; if (b.hide) { b.x = b.h0 ? this.at(b.h0)[0] + rnd(300, 600) : b.x; b.y = -80; } b.hide = 0; this.still ? (b.per = b.h0, b.st = "perch") : this.fly(b, b.h0, { sp: 560 }); } } }
  rainBoxes(dt) {
    const on = Math.abs(this.u - 2) < .5; if (Math.abs(this.u - 2) > 1.3) { if (this.boxN) { this.boxN = 0; this.boxes.forEach((b, i) => { b.fill = 0; b.bird = null; const q = this.boxB[i]; q.hide = 0; q.sz = 1; q.st = "perch"; q.per = q.h0; }); this.onBox(0); } return; }
    for (const b of this.boxes) if (b.bird) b.fill = Math.min(1, b.fill + dt * 1.6); if (!on || this.p[2] < .08) return; this.boxT -= dt; if (this.boxT > 0 || this.boxN >= 12) return; this.boxT = this.still ? 0 : .95; const i = this.boxN++, b = this.boxes[i], q = this.boxB[i];
    if (this.still) { q.hide = 1; b.bird = q; b.fill = 1; return this.onBox(this.boxN); } this.fly(q, { k: "s", x: b.pole.x, y: b.y + 30 }, { sp: 380, then: () => { q.hide = 1; b.bird = q; b.pole.shake = .6; this.onBox(this.boxes.filter(z => z.bird).length); } });
  }
  // ------------------------------------------------ drawing
  tones(u) { const i = clamp(Math.floor(u), 0, N - 1), j = Math.min(N - 1, i + 1), f = smooth(.28, .72, u - i), a = PAL[i], b = PAL[j], A = this["f" + i] ||= flat(a), B = this["f" + j] ||= flat(b); this.P = A.map((v, k) => mix(v, B[k], f)); const s = a.sun.map((v, k) => mix(v, b.sun[k], f)), o = k => this.P.slice(KEYS.indexOf(k) * 3, KEYS.indexOf(k) * 3 + 3); this.pal = { night: mix(a.night, b.night, f), dim: mix(a.dim, b.dim, f), rain: Math.max(0, 1 - Math.abs(u - 2) * 1.9), sun: s, ink: o("ink"), skyB: o("skyB"), skyT: o("skyT"), wA: o("wA"), wB: o("wB"), text: m3(rgb(a.text), rgb(b.text), smooth(.46, .54, u - i)), gd: o("gd"), gr: o("gr") }; return this.pal; }
  draw() {
    const { c, W, H, cam, dpr, pan } = this, pal = this.tones(this.u), D = pal.dim, inkS = css(pal.ink), tint = v => css(m3(v, NIGHT, D * .8));
    const vis = (x, m) => x - cam > -m && x - cam < W + m, sp = [], col = { a: pal.wA, b: pal.wB, i: pal.ink };
    for (const t of this.trees) if (vis(t.x, 260)) sp.push({ s: t.sp, x: t.x - cam - t.sp.w / 2, y: t.y - t.sp.h, sway: t.sway, ...col });
    for (const p of this.poles) if (vis(p.x, 90)) { p.sx = Math.sin(this.T * 46) * p.shake * 1.6; sp.push({ s: this.pole, x: p.x - cam - this.pole.w / 2, y: this.topY, sway: p.sx, ...col }); }
    for (const b of this.posts) if (vis(b.per.x, 200)) sp.push({ s: this.post, x: b.per.x - cam - this.post.w / 2 + (pan ? 6 : 4), y: b.per.y - 3, ...col });
    this.land.draw({ cam, T: this.T, gy: this.gy, rain: pal.rain, night: pal.night, SW: pan ? W : 0, wind: this.gust * (1 + pal.rain * .8), ptr: this.ptr, P: this.P, sun: [pal.sun[0] * W, pal.sun[1] * H, pal.sun[2] * (pan ? 1 : .62), pal.sun[3]] }, sp);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    // the far flock
    if (pal.rain < .3 && pal.night < .7) { c.strokeStyle = inkS; c.lineWidth = 1.1; c.globalAlpha = .62 * (1 - pal.rain * 3) * (1 - pal.night / .7); c.beginPath(); for (const b of this.far) { const f = Math.sin(this.T * 13 + b.f) * 2.2; c.moveTo(b.x - 3.6, b.y - f); c.quadraticCurveTo(b.x - 1.4, b.y - f * .5 - .6, b.x, b.y + .6); c.quadraticCurveTo(b.x + 1.4, b.y - f * .5 - .6, b.x + 3.6, b.y - f); } c.stroke(); c.globalAlpha = 1; }
    c.translate(-cam, 0); c.lineCap = "round"; c.lineJoin = "round";
    // stay wire of the first pole
    const wc = css(m3(pal.ink, [.74, .77, .9], Math.min(1, pal.night * 2.2) * .8)), f0 = this.poles[0]; if (vis(f0.x, 400)) { c.strokeStyle = wc; c.lineWidth = 1.4; c.beginPath(); c.moveTo(f0.x - 10, this.topY + 104); c.lineTo(f0.x - (pan ? 118 : 70), this.gy + 14); c.stroke(); }
    c.strokeStyle = wc; for (const q of this.spans) { if (q.x2 < cam - 20 || q.x1 > cam + W + 20) continue; c.lineWidth = 1.7; c.beginPath(); c.moveTo(q.x1, q.y); for (let i = 1; i <= q.n; i++) { const t = i / q.n, x = mix(q.x1, q.x2, t); c.lineTo(x, this.wy(q, t)); } c.stroke(); }
    c.lineWidth = 1.7; for (const p of this.poles) if (vis(p.x, 90)) { c.beginPath(); for (const l of this.pole.lv) { c.moveTo(p.x - this.pole.arm, this.topY + l); c.quadraticCurveTo(p.x, this.topY + l - 9, p.x + this.pole.arm, this.topY + l); } c.stroke(); }
    const pale = tint([.95, .86, .66]), saf = tint(rgb("#f1b434")), red = css(m3(rgb("#c23b2c"), [1, .55, .45], pal.night * .6));
    for (const p of this.poles) { if (!vis(p.x, 60)) continue; const mw = this.pole.tw * .80, st = pan ? 19 : 15;
      // block height, cut into a pale blaze
      const ny = this.topY + (pan ? 104 : 98); c.fillStyle = pale; c.beginPath(); c.moveTo(p.x - mw * 1.12, ny); c.lineTo(p.x + mw * 1.1, ny - 1.5); c.lineTo(p.x + mw * 1.14, ny + 19); c.lineTo(p.x - mw * 1.08, ny + 20.5); c.closePath(); c.fill(); c.lineWidth = 1.3; c.strokeStyle = inkS; c.stroke(); c.fillStyle = inkS; c.font = `${pan ? 13.5 : 11}px Suez`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(p.no.toLocaleString("en"), p.x, ny + 10);
      p.marks.forEach((m, r) => { const y = this.markY(r); if (y > this.gy - 18) return; const x = p.x - mw / 2, h = st - 4, a = clamp(m.p * 3); c.globalAlpha = a; c.fillStyle = m.age < 1.2 ? css(m3(rgb("#ffe7a6"), m3([.95, .86, .66], NIGHT, D * .8), clamp(m.age / 1.2))) : pale; c.beginPath(); c.moveTo(x - 1, y + 1); c.lineTo(x + mw * a, y - .6); c.lineTo(x + mw * a + 1, y + h); c.lineTo(x, y + h + 1); c.fill(); c.globalAlpha = 1; c.fillStyle = inkS; c.save(); c.translate(x + 1, y + 1.2); drawMark(c, m.m, mw - 2, h - 2, m.p); c.restore();
        if (m.ok) { c.strokeStyle = m.ok > 0 ? inkS : red; c.lineWidth = 2.6; c.beginPath(); const X = p.x - this.pole.tw * .5 - 15; if (m.ok > 0) { c.moveTo(X - 4, y + 6); c.lineTo(X, y + 11); c.lineTo(X + 8, y); } else { c.moveTo(X - 4, y); c.lineTo(X + 7, y + 12); c.moveTo(X + 7, y - 1); c.lineTo(X - 4, y + 12); } c.stroke(); } }); }
    for (const b of this.boxes) if (vis(b.pole.x, 60)) this.drawBox(c, b, inkS, tint, saf);
    // birds
    const cols = KIND.map(k => ({ ink: inkS, back: tint(k[0]), belly: tint(k[1]), breast: tint(k[2]), wing: tint(k[3]), wingFar: tint(m3(k[0], INKC, .25)), cap: tint(k[4]), leg: tint([.33, .25, .2]), beak: tint([.27, .23, .2]), eye: tint([1, .98, .93]) }));
    for (const f of this.feathers) { if (!vis(f.x, 20)) continue; c.save(); c.translate(f.x, f.y); c.rotate(Math.cos(f.t * 2.6) * .8 + .4); c.scale(f.s / 12, f.s / 12); c.globalAlpha = clamp((26 - f.a) * .5); c.fillStyle = [cols[f.k].wing, cols[f.k].breast][f.s > 12 ? 1 : 0]; c.beginPath(); c.moveTo(-13, 1); c.quadraticCurveTo(-4, -7, 11, -3); c.quadraticCurveTo(14, 1, 8, 3); c.quadraticCurveTo(-3, 6, -13, 1); c.fill(); c.strokeStyle = inkS; c.lineWidth = 1; c.stroke(); c.beginPath(); c.moveTo(-17, 2.5); c.quadraticCurveTo(-2, -1, 9, -.5); for (let i = 0; i < 4; i++) { c.moveTo(-6 + i * 4, 0); c.lineTo(-3 + i * 4, -3.4); } c.stroke(); c.restore(); } c.globalAlpha = 1;
    const small = [], big = []; for (const b of this.birds) if (!b.hide && vis(b.x, 60 + b.s)) (b.big ? big : small).push(b);
    for (const b of small) this.bird(c, b, cols); for (const b of big) this.bird(c, b, cols);
    if (vis(this.keyBird.x, 400)) this.drawKey(c, inkS, saf, tint, pale);
    c.fillStyle = pale; c.strokeStyle = inkS; c.lineWidth = .8; for (const k of this.chips) { c.save(); c.translate(k.x, k.y); c.rotate(k.r); c.globalAlpha = clamp(k.l * 3); c.beginPath(); c.moveTo(-k.s, 0); c.quadraticCurveTo(0, -k.s * .7, k.s, 0); c.quadraticCurveTo(0, -k.s * .15, -k.s, 0); c.fill(); c.stroke(); c.restore(); } c.globalAlpha = 1;
    c.translate(cam, 0); c.textAlign = "left"; c.textBaseline = "alphabetic"; for (const w of this.words) { const t = w.t, e = w.drift ? t : 1 - Math.pow(1 - t, 2.2), x1 = typeof w.x1 === "function" ? w.x1() : w.x1, y1 = typeof w.y1 === "function" ? w.y1() : w.y1; const x = mix(w.x0, x1, e) + (w.drift ? Math.sin(t * 5 + w.x1) * 12 : 0), y = mix(w.y0, y1, w.drift ? e : t * t) - Math.sin(Math.PI * t) * w.arc, s = mix(.5, 1, Math.min(1, t * 2.2)); c.save(); c.translate(x, y); c.rotate((1 - t) * w.rot); c.scale(s, s); c.font = w.font; c.fillStyle = w.col || inkS; c.globalAlpha = w.drift ? Math.min(1, t * 6, (1 - t) * 3) : 1; if (!w.drift) { c.strokeStyle = '#f8efd9'; c.lineWidth = 5; c.strokeText(w.s, 0, 0); } c.fillText(w.s, 0, 0); c.restore(); } c.globalAlpha = 1;
  }
  bird(c, b, cols) {
    const k = cols[b.kind], o = b.o ||= {}; Object.assign(o, { s: b.s, face: b.face, m: b.m, crest: b.crest, fly: 0, sleep: b.sleep, blink: b.bl < 0, fluff: (b.fluff || 0) + b.sleep * .7, hface: clamp(b.hf, -1, 1), head: b.hd, squash: clamp(b.q, -.3, .35), tilt: clamp((b.sl || 0) * .7, -.3, .3), open: b.open || 0, tail: 0, wingUp: 0, nod: 0 });
    if (b.joy) { o.open = Math.max(0, Math.sin(this.T * 9 + b.ph)); }
    if (b.alarm) { o.wingUp = .5 + .5 * Math.sin(this.T * 38 + b.ph); o.open = .7; }
    if (b.st === "fly" && b.hop) { o.wingUp = .7 * Math.sin(Math.PI * clamp(b.b.t)); o.tilt = -.12 * b.face; }
    else if (b.st === "fly" || b.st === "flock") { o.fly = 1; o.flap = Math.sin(b.ph); o.tilt = b.tl || 0; o.head = -.1; if (b.st === "fly" && b.b.t > .82 && b.b.per.k !== "s") { o.tilt -= .5 * b.face * smooth(.82, 1, b.b.t); } }
    else if (b.st === "cling" || b.st === "look") { const s = b.cling ? b.cling.side : 1; o.face = -s; o.hface = 1; o.tilt = s * .95; o.head = b.cling ? -.5 + b.cling.pk * .8 : -.3; o.nod = b.cling ? b.cling.pk * 4 : 0; }
    if (b === this.singer && b.open > .05) { o.head = b.hd - .22 * b.open; o.nod = -3 * b.open; }
    drawBird(c, b.x, b.y, o, k);
  }
  beak(b) { const k = b.s / 100; return [b.x - this.cam + b.face * 44 * k, b.y - 88 * k]; }
  drawBox(c, b, ink, tint, saf) {
    const x = b.pole.x + (b.pole.sx || 0) * .4, y = b.y, w = this.pan ? 50 : 40, h = this.pan ? 62 : 48, hl = b === this.hot; c.save(); c.translate(x, y); if (hl) c.scale(1.07, 1.07); c.fillStyle = tint([.93, .87, .74]); const bx = new Path2D(`M${-w / 2} 8L${w / 2} 4L${w / 2 - 2} ${h}L${-w / 2 + 2} ${h + 1}Z`); c.fill(bx);
    if (b.fill > 0) { c.save(); c.clip(bx); c.fillStyle = saf; c.beginPath(); const fy = h - (h - 2) * b.fill; c.moveTo(-w, h + 4); for (let i = 0; i <= 8; i++) c.lineTo(-w / 2 + w * i / 8, fy + Math.sin(i * 1.4 + this.T * 6) * 2 * (1 - b.fill)); c.lineTo(w, h + 4); c.fill(); c.restore(); }
    c.strokeStyle = ink; c.lineWidth = 1.9; c.stroke(bx); c.lineWidth = .9; c.beginPath(); for (let i = 1; i < 5; i++) { const X = -w / 2 + w * i / 5 + Math.sin(i * 7) * 2; c.moveTo(X, 12); c.lineTo(X + .6, 15 + 6 * Math.abs(Math.sin(i * 3 + b.n))); c.moveTo(X, h - 2); c.lineTo(X, h - 5 - 7 * Math.abs(Math.cos(i * 5 + b.n))); } for (let i = 0; i < 9; i++) { c.moveTo(w / 2 - 8, 12 + i * h / 11); c.lineTo(w / 2 - 2.5, 10 + i * h / 11); } c.stroke();
    c.fillStyle = tint([.42, .33, .26]); c.beginPath(); c.moveTo(-w / 2 - 6, 8); c.lineTo(-w / 2 - 3, 1); c.lineTo(w / 2 + 4, -4); c.lineTo(w / 2 + 7, 4); c.closePath(); c.fill(); c.lineWidth = 1.7; c.stroke(); c.fillStyle = ink; c.beginPath(); c.arc(0, h * .36, w * .21, 0, TAU); c.fill();
    if (b.bird && b.fill > .4) { c.save(); c.beginPath(); c.arc(0, h * .36, w * .2, 0, TAU); c.clip(); const k = b.bird, rr = clamp((b.fill - .4) * 1.7); c.translate(-6 * 1, h * .36 + 26 + 16 * (1 - rr)); const col = this.boxCol ||= {}; drawBird(c, 0, 0, { s: 34, face: 1, hface: 1, head: this.birds[0].hd * .6, m: null, blink: k.bl < 0 }, { ink, back: tint(KIND[k.kind][0]), belly: tint(KIND[k.kind][1]), breast: tint(KIND[k.kind][2]), wing: tint(KIND[k.kind][3]), cap: tint(KIND[k.kind][4]), leg: ink, beak: ink, eye: "#fff8ea" }); k.bl -= .016; if (k.bl < -.12) k.bl = rnd(1.5, 5); c.restore(); c.fillStyle = ink; c.save(); c.translate(-w * .3, h * .66); drawMark(c, b.m, w * .56, h * .24, clamp(b.fill * 2 - 1)); c.restore(); }
    else { c.fillStyle = ink; c.font = `${this.pan ? 16 : 13}px Suez`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(b.n + 1, 0, h * .78); }
    c.restore();
  }
  drawKey(c, ink, saf, tint, pale) {
    const b = this.keyBird, k = b.s / 100, f = b.face * Math.sign(b.hf || 1), a = b.hd, hx = b.x + b.face * 9 * k, hy = b.y - 88 * k, ox = 33 * Math.cos(a) + 2 * Math.sin(a), oy = 33 * Math.sin(a) - 1; const x = hx + f * ox * k * Math.abs(b.hf), y = hy + oy * k; this.keyX = x; this.keyY = y; const s = this.pan ? 1 : .6;
    c.save(); c.translate(x, y); c.rotate(this.key.a); c.scale(s, s); c.strokeStyle = ink; c.lineWidth = 2; c.beginPath(); c.ellipse(0, 15, 7, 17, 0, 0, TAU); c.stroke(); c.translate(0, 30);
    const K = this.kp ||= (() => { const P = new Path2D("M0 0C17 0 27 11 27 25C27 37 19 46 9 49L9 128L30 126L30 137L20 138L20 146L31 146L30 157L9 157L9 166C4 170-4 170-9 166L-9 49C-19 46-27 37-27 25C-27 11-17 0 0 0ZM0 12C-9 12-14 18-14 25C-14 33-8 38 0 38C8 38 14 33 14 25C14 18 9 12 0 12Z"); const H = new Path2D(); for (let i = 0; i < 26; i++) H.addPath(pen(`M2 ${52 + i * 4.4}l7 -2`, swell(.4, 1.8))); for (let i = 0; i < 12; i++) { const t = -.9 + i * .2; H.addPath(pen(`M${Math.cos(t) * 17} ${25 + Math.sin(t) * 16}L${Math.cos(t) * 26} ${25 + Math.sin(t) * 24}`, swell(.4, 1.9))); } return [P, H]; })(); c.fillStyle = saf; c.fill(K[0], "evenodd"); c.lineWidth = 2.6; c.stroke(K[0]); c.fillStyle = ink; c.fill(K[1]); c.fillRect(-11, 54, 22, 3); c.fillRect(-11, 62, 22, 2); c.restore();
    // the recovery file, nailed to the post
    c.save(); c.translate(b.per.x + 3, b.per.y + (this.pan ? 58 : 34)); c.rotate(-.06 + Math.sin(this.T * 1.4) * .012 * this.gust); c.scale(s, s); c.fillStyle = pale; c.strokeStyle = ink; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-50, -14); c.lineTo(48, -17); c.lineTo(51, 50); c.lineTo(34, 62); c.lineTo(-48, 60); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.moveTo(51, 50); c.lineTo(36, 48); c.lineTo(34, 62); c.stroke(); c.fillStyle = ink; c.beginPath(); c.arc(0, -8, 3.2, 0, TAU); c.fill(); c.font = "19px Suez"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("Recovery", 0, 12); c.fillText("file", -4, 33); c.restore();
  }
}
