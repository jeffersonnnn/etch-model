// Pen work: every line on the page is a filled ribbon whose width changes along the stroke, like a dip pen.
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const svgP = document.createElementNS("http://www.w3.org/2000/svg", "path");
export function sample(d, step = 3) {
  svgP.setAttribute("d", d); const L = svgP.getTotalLength(), n = Math.max(3, Math.round(L / step)), o = [];
  for (let i = 0; i <= n; i++) { const p = svgP.getPointAtLength(L * i / n); o.push([p.x, p.y]); } return o;
}
// pts -> outline of a stroke. w(t) gives the width at t in 0..1
export function ribbon(pts, w, wob = 0, r = Math.random) {
  const A = [], B = [], n = pts.length; let j = 0;
  for (let i = 0; i < n; i++) {
    const p = pts[Math.max(0, i - 1)], q = pts[Math.min(n - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const nx = -(q[1] - p[1]) / l, ny = (q[0] - p[0]) / l, k = w(i / (n - 1)) / 2; j = j * .7 + (r() - .5) * wob;
    const x = pts[i][0] + nx * j, y = pts[i][1] + ny * j;
    A.push([x + nx * k, y + ny * k]); B.push([x - nx * k, y - ny * k]);
  }
  const P = new Path2D(); A.forEach((a, i) => i ? P.lineTo(a[0], a[1]) : P.moveTo(a[0], a[1]));
  for (let i = n - 1; i >= 0; i--) P.lineTo(B[i][0], B[i][1]); P.closePath(); return P;
}
export const swell = (a, b, p = 1) => t => a + (b - a) * Math.pow(Math.sin(Math.PI * clamp(t, .02, .98)), p);
export const taper = (a, b) => t => a + (b - a) * t;
export const pen = (d, w, wob = 0, r, step = 3) => ribbon(sample(d, step), typeof w === "function" ? w : swell(w * .35, w), wob, r);
const add = (...ps) => { const P = new Path2D(); ps.forEach(p => P.addPath(p)); return P; };
const line = (x1, y1, x2, y2, w, bend = 0) => { const mx = (x1 + x2) / 2 - (y2 - y1) * bend, my = (y1 + y2) / 2 + (x2 - x1) * bend; return pen(`M${x1} ${y1}Q${mx} ${my} ${x2} ${y2}`, w, 0, undefined, 4); };

// ---------------------------------------------------------------- the bird, 100 units tall, feet at 0,0, faces right
const r0 = rng(7);
const BODY = "M4-84C-16-82-27-62-41-38C-49-25-50-17-40-13C-26-6-6-2 8-7C28-13 37-30 35-50C33-66 22-84 4-84Z";
const HEAD = "M-19 4C-22-12-12-25 3-25C17-25 24-14 23-3C22 9 14 18 1 19C-11 19-18 13-19 4Z";
const WING = "M17-60C5-66-8-60-20-47C-34-32-48-20-70-8C-52-6-34-8-18-13C2-19 18-32 21-46C22-53 21-57 17-60Z";
const B = {
  body: new Path2D(BODY), head: new Path2D(HEAD), wing: new Path2D(WING),
  bib: new Path2D("M12-62C26-62 34-54 35-46C36-30 27-14 8-8C0-6-10-6-16-8C2-18 18-30 19-46C19-54 16-59 12-62Z"),
  tail: new Path2D("M-38-24L-88 4L-94 12L-84 15L-72 12L-34-10Z"),
  tailInk: add(line(-38, -25, -93, 10, 3), line(-94, 12, -83, 16, 2.4), line(-83, 15, -34, -10, 3.2), line(-42, -20, -88, 11, 1.6), line(-40, -15, -82, 13, 1.4)),
  bodyInk: add(pen("M-4-83C-18-76-28-60-41-38", swell(1.5, 4.2), .25, r0), pen("M-40-13C-26-6-6-2 8-7C28-13 37-30 35-50C34-58 31-66 27-71", swell(1.6, 5), .25, r0)),
  headInk: add(pen("M-19 6C-22-12-12-25 3-25C14-25 21-19 23-9", swell(2.4, 4.6), .2, r0), pen("M22 3C20 11 16 16 9 18", swell(1, 2.6), 0)),
  wingInk: add(pen("M17-60C5-66-8-60-20-47C-34-32-48-20-70-8", swell(1.5, 4), .2, r0), pen("M-70-8C-52-6-34-8-18-13C2-19 18-32 21-46", swell(1.4, 3.6), .2, r0),
    pen("M8-52C-6-42-12-30-40-20", swell(.6, 2.6), 0), pen("M14-46C4-34-8-24-30-15", swell(.6, 2.6), 0), pen("M0-56C-14-46-24-34-52-18", swell(.6, 2.4), 0),
    line(-30, -27, -62, -10, 2.1, .05), line(-22, -22, -52, -9, 2, .05), line(-12, -18, -40, -9, 1.8, .05)),
  coverts: add(...[[10, -54], [4, -50], [-3, -46], [13, -47], [6, -42], [-1, -38], [-10, -38], [15, -40], [8, -34]].map(([x, y]) => pen(`M${x} ${y}q-6 1-7 6`, swell(.8, 2.2), 0))),
  hatchBack: add(...Array.from({ length: 9 }, (_, i) => { const t = i / 8, x = mix(-2, -44, t), y = mix(-78, -30, t); return line(x, y, x + 8 - t * 2, y + 9 + t * 3, 1.5, .1); })),
  hatchBelly: add(...Array.from({ length: 11 }, (_, i) => { const t = i / 10, a = mix(.15, 1.5, t), x = 4 + Math.cos(a) * 30, y = -36 + Math.sin(a) * 29; return line(x, y, x - Math.cos(a - .5) * mix(8, 13, r0()), y - Math.sin(a - .5) * 9, 1.6, .1); })),
  cap: new Path2D("M-19 4C-22-12-12-25 3-25C14-25 21-18 22-10C14-10 8-11 2-7C-4-2-6 6-8 18C-15 16-19 11-19 4Z"),
  capHatch: add(...Array.from({ length: 7 }, (_, i) => line(-14 + i * 5, -10 - Math.sin(i / 6 * 3) * 8, -17 + i * 4.6, 0 - Math.sin(i / 6 * 3) * 7, 1.5, .1))),
  cheek: add(line(-8, 8, -2, 13, 1.6, .2), line(-3, 7, 3, 12, 1.6, .2), line(3, 8, 8, 12, 1.4, .2)),
  beakU: new Path2D("M19-9C26-10 33-6 38-1C31 0 25 0 20-1Z"), beakL: new Path2D("M20-1C25 0 30 0 34 0C30 4 25 5 19 4Z"),
  leg: add(line(0, -10, -3, -1, 3.2), line(-9, 1, 7, 0, 3), line(5, 0, 7, 6, 2.4), line(-8, 0, -8, 6, 2.4)),
  fly: new Path2D("M48-2C44-14 30-18 14-15C-8-13-30-6-52 2L-86 6L-84 14L-50 13C-28 20 4 22 24 15C38 11 47 7 48-2Z"),
  flyBib: new Path2D("M40 6C30 14 8 20-12 18C-26 17-38 14-50 12C-30 12 4 8 18 0C28-2 38 0 40 6Z"),
  flyInk: add(pen("M46-8C40-16 28-18 14-15C-8-13-30-6-52 2L-86 6", swell(1.4, 4.4), .2, r0), pen("M-85 14L-50 13C-28 20 4 22 24 15C36 11 43 8 46 2", swell(1.4, 4.8), .2, r0), line(-56, 7, -86, 10, 1.8)),
};
const THIN = {
  bodyInk: add(pen("M-4-83C-18-76-28-60-41-38", swell(0.75, 2.10), .25, r0), pen("M-40-13C-26-6-6-2 8-7C28-13 37-30 35-50C34-58 31-66 27-71", swell(0.80, 2.50), .25, r0)),
  headInk: add(pen("M-19 6C-22-12-12-25 3-25C14-25 21-19 23-9", swell(1.20, 2.30), .2, r0), pen("M22 3C20 11 16 16 9 18", swell(0.50, 1.30), 0)),
  wingInk: add(pen("M17-60C5-66-8-60-20-47C-34-32-48-20-70-8", swell(0.75, 2.00), .2, r0), pen("M-70-8C-52-6-34-8-18-13C2-19 18-32 21-46", swell(0.70, 1.80), .2, r0),
    pen("M8-52C-6-42-12-30-40-20", swell(0.30, 1.30), 0), pen("M14-46C4-34-8-24-30-15", swell(0.30, 1.30), 0), pen("M0-56C-14-46-24-34-52-18", swell(0.30, 1.20), 0),
    line(-30, -27, -62, -10, 1.16, .05), line(-22, -22, -52, -9, 1.10, .05), line(-12, -18, -40, -9, 0.99, .05)),
};
// Breast feathers, in rows that follow the form.
const DOWN = add(...Array.from({ length: 52 }, (_, i) => { const row = i / 9 | 0, k = i % 9, x = -22 + k * 6.6 + (row % 2) * 3.3, y = -58 + row * 9.4; return pen(`M${x - 2.4} ${y}q2.400 4.200 5 .4`, swell(.25, 1.15), 0, undefined, 1.5); }));
// The mark of a piece: seven scratches. Their lengths and slants come from real weights. The same mark is on the breast and on the pole.
export function mark(ws, k) {
  const m = []; for (let i = 0; i < 7; i++) { const a = ws[(k * 97 + i * 13) % ws.length], b = ws[(k * 53 + i * 29 + 5) % ws.length]; m.push([clamp(.35 + Math.abs(a) * 2.6, .3, 1), clamp(b * 1.5, -.5, .5)]); } return m;
}
export const drawMark = (c, m, w, h, p = 1) => { // c already translated to the top left
  const g = w / 7; for (let i = 0; i < 7; i++) { const q = clamp(p * 7 - i); if (q <= 0) break; const [l, s] = m[i], x = g * (i + .5), y = h * (1 - l) / 2, L = h * l * q, t = Math.max(.7, g * .42);
    c.beginPath(); c.moveTo(x - s * g - t / 2, y); c.lineTo(x - s * g + t / 2, y + .4); c.lineTo(x + s * g * (2 * q - 1) + t * .18, y + L); c.lineTo(x + s * g * (2 * q - 1) - t * .18, y + L); c.fill(); }
};
const wingShape = (c, f, far) => { // f: -1 down .. 1 up
  const ty = -f * 78 - 4, tx = -22 + (1 - Math.abs(f)) * -26, N = 6; c.beginPath(); c.moveTo(20, -8);
  c.bezierCurveTo(14, -8 + ty * .5, tx + 22, ty * .95, tx, ty);
  for (let i = 1; i <= N; i++) { const t = i / N, x = mix(tx, -22, t) - Math.sin(t * Math.PI) * 16, y = mix(ty, 4, t), px = mix(tx, -22, t - .5 / N) - Math.sin((t - .5 / N) * Math.PI) * 10, py = mix(ty, 4, t - .5 / N); c.quadraticCurveTo(px + 9, py, x, y); }
  c.closePath(); c.fill();
  if (far) return; return [tx, ty];
};
/* o: {s size px, face 1|-1, head rad, hface 1|-1 (scaled), open 0..1 beak, blink, fluff, sleep, fly, flap, tilt, m mark, squash, crest}
   col: {ink, back, belly, breast, wing, cap} */
export function drawBird(c, x, y, o, col) {
  const k = o.s / 100; c.save(); c.translate(x, y);
  if (o.fly) {
    c.rotate(o.tilt * 1); c.scale(k * o.face, k); const f = o.flap;
    c.fillStyle = col.wingFar; wingShape(c, f * .9 + .12, 1);
    c.fillStyle = col.back; c.fill(B.fly); c.fillStyle = col.breast; c.fill(B.flyBib);
    c.fillStyle = col.ink; c.fill(B.flyInk);
    if (o.m && o.s > 20) { c.save(); c.translate(-2, 4); drawMark(c, o.m, 32, 14); c.restore(); }
    c.save(); c.translate(40, -6); c.rotate(o.head || 0); head(c, o, col); c.restore();
    c.fillStyle = col.wing; const [tx, ty] = wingShape(c, f); c.strokeStyle = col.ink; c.lineWidth = Math.max(2.6, 1 / k); c.lineJoin = "round"; c.stroke();
    if (o.s > 18) { c.lineWidth = 2; c.beginPath(); for (let i = 1; i < 6; i++) { const t = i / 6; c.moveTo(mix(tx, -22, t) - Math.sin(t * Math.PI) * 10, mix(ty, 4, t)); c.lineTo(mix(6, 12, t), mix(ty * .42, -6, t)); } c.stroke(); }
    c.restore(); return;
  }
  const q = o.squash || 0, fl = 1 + (o.fluff || 0) * .16; c.rotate(o.tilt || 0); c.scale(k * o.face * (1 + q * .5), k * (1 - q));
  c.fillStyle = col.leg; c.fill(B.leg); c.save(); c.translate(11, 0); c.fill(B.leg); c.restore();
  c.save(); c.translate(0, -6); c.rotate(o.tail || 0); c.fillStyle = col.wing; c.fill(B.tail); c.fillStyle = col.ink; c.fill(B.tailInk); c.restore();
  c.save(); c.translate(0, -8); c.scale(fl, mix(1, fl, .5)); c.translate(0, 4);
  c.fillStyle = col.belly; c.fill(B.body); c.fillStyle = col.breast; c.fill(B.bib);
  c.save(); c.clip(B.body); c.fillStyle = col.back; c.beginPath(); c.moveTo(-60, -95); c.lineTo(6, -95); c.quadraticCurveTo(4, -70, 0, -58); c.lineTo(-30, -10); c.lineTo(-60, 0); c.fill();
  if (o.s > 60) { c.fillStyle = col.ink; c.globalAlpha = .62; c.fill(FINE); c.globalAlpha = 1; } c.restore();
  c.fillStyle = col.ink; if (o.s > 17) { c.fill(B.hatchBelly); }
  if (o.m) { c.save(); c.translate(3, -46); c.rotate(-.12); c.beginPath(); drawMark(c, o.m, 27, 26); c.restore(); }
  if (o.s > 110) { c.save(); c.clip(B.body); c.globalAlpha = .7; c.fill(DOWN); c.restore(); } c.fill((o.s > 110 ? THIN : B).bodyInk); c.restore();
  // head
  c.save(); c.translate(9, -88 + (o.sleep || 0) * 12 + (o.nod || 0)); c.scale((o.hface || 1), 1); c.rotate((o.head || 0) + (o.sleep || 0) * .5); head(c, o, col); c.restore();
  c.save(); if (o.wingUp) { c.translate(12, -54); c.rotate(o.wingUp); c.translate(-12, 54); }
  c.translate(0, -4); c.fillStyle = col.wing; c.fill(B.wing); c.fillStyle = col.ink; if (o.s > 60) { c.save(); c.clip(B.wing); c.globalAlpha = .55; c.translate(-14, 2); c.fill(FINE); c.restore(); } if (o.s > 17) { c.fill(B.coverts); } c.fill((o.s > 110 ? THIN : B).wingInk); c.restore();
  c.restore();
}
function head(c, o, col) {
  const a = (o.open || 0);
  c.fillStyle = col.beak; c.save(); c.translate(19, -2); c.rotate(-a * .45); c.translate(-19, 2); c.fill(B.beakU); c.strokeStyle = col.ink; c.lineWidth = 2.2; c.stroke(B.beakU); c.restore();
  c.save(); c.translate(19, 0); c.rotate(a * .55); c.translate(-19, 0); c.fill(B.beakL); c.stroke(B.beakL); c.restore();
  c.fillStyle = col.belly; c.fill(B.head); c.fillStyle = col.breast; c.save(); c.clip(B.head); c.beginPath(); c.ellipse(8, 10, 15, 12, 0, 0, 7); c.fill(); c.restore();
  c.fillStyle = col.cap; c.fill(B.cap); c.fillStyle = col.ink; if (o.s > 60) { c.save(); c.clip(B.head); c.globalAlpha = .5; c.fill(FINEH); c.restore(); } if (o.s > 17) { c.fill(B.capHatch); c.fill(B.cheek); } c.fill((o.s > 110 ? THIN : B).headInk);
  if (o.crest) { c.fill(CREST); }
  if ((o.sleep || 0) > .5 || o.blink) { c.strokeStyle = col.ink; c.lineWidth = 2.4; c.beginPath(); c.arc(11, -8, 4, .2, 2.9); c.stroke(); }
  else { c.fillStyle = col.eye; c.beginPath(); c.arc(11, -7, 6, 0, 7); c.fill(); c.fillStyle = col.ink; c.beginPath(); c.arc(11.6, -7, 4.3, 0, 7); c.fill(); c.fillStyle = col.eye; c.beginPath(); c.arc(13, -8.6, 1.5, 0, 7); c.fill(); }
}
// Close birds get the engraver's treatment: upright lines whose weight follows the form.
const FINE = add(...Array.from({ length: 34 }, (_, i) => { const x = -44 + i * 2.35, dark = .35 + .65 * Math.abs((x - 2) / 40); return pen(`M${x} -86q${r0() * 2 - 1} 40 0 82`, t => .25 + dark * .95 * (.45 + .55 * Math.sin(t * 9 + i * .9) ** 2), .12, r0, 4); }));
const FINEH = add(...Array.from({ length: 20 }, (_, i) => { const x = -19 + i * 2.2; return pen(`M${x} -26l0 46`, t => .3 + (1 - t) * .9 * (.5 + .5 * Math.abs(x) / 20), .1, r0, 4); }));
const CREST = add(line(-2, -23, -16, -36, 3.4, .12), line(2, -24, -8, -38, 3, .12), line(-7, -21, -22, -30, 3, .12));

// ---------------------------------------------------------------- sprites: red = ink, green = cover, blue = shade. A shader gives them the colours of the hour.
const INK = "rgb(255,255,120)", BODYC = t => `rgb(0,255,${Math.round(t * 255)})`;
const sheet = (w, h, s) => { const c = document.createElement("canvas"); c.width = Math.round(w * s); c.height = Math.round(h * s); const x = c.getContext("2d"); x.scale(s, s); return [c, x]; };
export function treeSprite(w, h, s, seed, ws) {
  const [cv, c] = sheet(w, h, s), r = rng(seed), perches = [], limbs = [], twigs = []; const X0 = w / 2, Y0 = h - 6;
  const grow = (x, y, a, len, wd, lev) => {
    const n = Math.max(4, Math.round(len / 6)), pts = [[x, y]]; let an = a, curl = (r() - .5) * .05 + (lev ? -.012 * Math.sign(Math.cos(a)) : 0);
    for (let i = 0; i < n; i++) { an += curl + (r() - .5) * (lev ? .2 : .07); if (lev > 2) an += (-Math.PI / 2 - an) * .03; x += Math.cos(an) * len / n; y += Math.sin(an) * len / n; pts.push([x, y]); }
    const w2 = wd * (lev > 4 ? .35 : .66); limbs.push({ pts, w0: wd, w1: w2, lev });
    if (lev > 1) for (let i = 2; i < pts.length - 1; i += 2) { const dx = pts[i + 1][0] - pts[i - 1][0], dy = pts[i + 1][1] - pts[i - 1][1]; if (Math.abs(dy) < Math.abs(dx) * 1.35) perches.push([pts[i][0], pts[i][1] - mix(wd, w2, i / n) / 2]); }
    if (lev >= 7 || wd < .9) { const [ex, ey] = pts.at(-1); perches.push([ex, ey]); return; }
    const kids = lev === 0 ? 4 : r() < .34 ? 3 : 2, spread = lev === 0 ? .62 : mix(.42, .62, r());
    for (let i = 0; i < kids; i++) { const t = kids === 1 ? 0 : i / (kids - 1) - .5; grow(x, y, an + t * 2 * spread + (r() - .5) * .22, len * mix(.66, .86, r()) * (lev === 0 ? .78 : 1), w2 * mix(.62, .84, r()), lev + 1); }
    if (lev > 0 && lev < 5) { const [bx, by] = pts[Math.floor(n * mix(.35, .75, r()))]; grow(bx, by, an + (r() < .5 ? -1 : 1) * mix(.6, 1.1, r()), len * .55, w2 * .42, lev + 2); }
  };
  grow(X0, Y0, -Math.PI / 2 + .05, h * .25, w * .085, 0);
  limbs.sort((a, b) => b.lev - a.lev);
  for (const L of limbs) { const R = taper(L.w0, L.w1), o = Math.max(.5, Math.min(1.5, L.w0 * .16));
    c.fillStyle = INK; c.fill(ribbon(L.pts, t => R(t) + o * 2, .1, r));
    if (L.w0 > 2.2) { c.fillStyle = BODYC(.42); c.fill(ribbon(L.pts, R, 0, r)); }
  }
  for (const L of limbs) if (L.w0 > 3.4) { // bark: short strokes that follow the limb, closer on the shaded side
    const R = taper(L.w0, L.w1); c.fillStyle = INK; const N = Math.round(L.w0 * L.pts.length * .42);
    for (let i = 0; i < N; i++) { const u = r(), side = 1 - Math.pow(r(), 1.7) * 1.9, a = Math.floor(u * (L.pts.length - 3)), m = Math.min(L.pts.length - a, 3 + Math.floor(r() * 5)), q = L.pts.slice(a, a + m).map((p, j, arr) => { const e = arr[Math.min(j + 1, arr.length - 1)], b = arr[Math.max(0, j - 1)], l = Math.hypot(e[0] - b[0], e[1] - b[1]) || 1, d = side * R(u) * .46; return [p[0] - (e[1] - b[1]) / l * d, p[1] + (e[0] - b[0]) / l * d]; }); if (q.length > 2) c.fill(ribbon(q, swell(.2, .5 + Math.abs(ws[i % ws.length]) * 2.4), .1, r)); }
  }
  // roots
  c.fillStyle = INK; for (let i = -3; i <= 3; i++) if (i) c.fill(pen(`M${X0 + i * w * .012} ${Y0 - 26}Q${X0 + i * w * .02} ${Y0 - 6} ${X0 + i * w * .042} ${Y0 + 2}`, taper(1, 3.4), .2, r));
  perches.sort(() => r() - .5); const keep = []; for (const p of perches) if (p[1] < h * .74 && p[0] > 12 && p[0] < w - 12 && keep.every(q => Math.hypot(q[0] - p[0], (q[1] - p[1]) * 1.1) > 17)) keep.push(p);
  return { cv, perches: keep.map(([x, y]) => [x - X0, y - h]), w, h };
}
export function poleSprite(h, tw, s, ws, seed = 3, post) {
  const w = tw * 4.4, [cv, c] = sheet(w, h, s), r = rng(seed), X = w / 2, arm = tw * 1.62, lv = [18, 52, 86];
  const L = y => X - tw * .5 * mix(.78, 1, y / h), R = y => X + tw * .5 * mix(.78, 1, y / h);
  c.fillStyle = BODYC(.3); c.beginPath(); c.moveTo(L(8), 10); c.lineTo(X, 2); c.lineTo(R(8), 10); c.lineTo(R(h), h); c.lineTo(L(h), h); c.fill();
  c.fillStyle = BODYC(.62); c.beginPath(); c.moveTo(X + tw * .2, 6); c.lineTo(R(8), 10); c.lineTo(R(h), h); c.lineTo(X + tw * .24, h); c.fill();
  c.fillStyle = INK;
  for (let i = 0; i < h * .62; i++) { const side = 1 - Math.pow(r(), 1.5) * 1.95, y = 14 + r() * (h - 20), l = 10 + r() * 46, x = X + side * tw * .45 * mix(.78, 1, y / h), wt = Math.abs(ws[(i * 7) % ws.length]); if (Math.abs(side) < .62 && r() < .72) continue; c.fill(pen(`M${x} ${y}q${r() * 2 - 1} ${l / 2} ${r() - .5} ${l}`, swell(.2, .5 + wt * 2.2), .12, r, 5)); }
  for (let i = 0; i < 3; i++) { const y = h * mix(.35, .95, r()), x = X + tw * .3 * (r() < .5 ? -1 : 1); for (let k = 0; k < 3; k++) c.fill(pen(`M${x - 4 - k * 1.4} ${y}a${4 + k * 1.4} ${6 + k * 2.4} 0 1 0 ${8 + k * 2.8} 0`, swell(.3, 1), 0)); }
  c.fill(pen(`M${L(8)} 10L${L(h)} ${h}`, swell(1.6, 2.8), .3, r)); c.fill(pen(`M${R(8)} 10L${R(h)} ${h}`, swell(2, 3.6), .3, r)); c.fill(pen(`M${L(8) - 1} 11L${X} 2L${R(8) + 1} 11`, 3));
  if (!post) for (const y of lv) {
    c.fillStyle = BODYC(.5); c.fillRect(X - arm, y, arm * 2, 8); c.fillStyle = INK; c.fill(pen(`M${X - arm} ${y}L${X + arm} ${y}`, swell(1, 2))); c.fill(pen(`M${X - arm} ${y + 8}L${X + arm} ${y + 8}`, swell(1.6, 3))); c.fill(pen(`M${X - arm} ${y}v8M${X + arm} ${y}v8`, 1.6));
    c.fillRect(X - arm, y, 1.6, 8); c.fillRect(X + arm - 1.6, y, 1.6, 8); for (let i = 0; i < 7; i++) c.fill(line(X - arm + 4 + r() * arm * 1.8, y + 3 + r() * 3, X - arm + 16 + r() * arm * 1.6, y + 3 + r() * 3, .8));
    c.beginPath(); c.arc(X, y + 4, 2.4, 0, 7); c.fill();
    for (const sx of [-1, 1]) { const x = X + sx * (arm - 7); c.fillStyle = INK; c.fillRect(x - 1, y - 3, 2, 5); c.fillStyle = BODYC(0); c.beginPath(); c.moveTo(x - 5.4, y - 2); c.lineTo(x - 4.2, y - 8); c.quadraticCurveTo(x, y - 15, x + 4.2, y - 8); c.lineTo(x + 5.4, y - 2); c.closePath(); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.3; c.stroke(); c.beginPath(); c.moveTo(x - 4.4, y - 7); c.lineTo(x + 4.4, y - 7); c.moveTo(x + 2, y - 10); c.lineTo(x + 2.6, y - 3); c.stroke(); }
  }
  if (!post) for (const sx of [-1, 1]) { c.fillStyle = INK; c.fill(line(X + sx * arm * .6, 60, X + sx * tw * .3, 92, 2.6)); }
  return { cv, w, h, arm: arm - 7, lv: lv.map(y => y - 8), tw };
}
// A hand-drawn frame for a DOM box
export function frameSVG(w, h, o = {}) {
  const r = rng(o.seed || 5), lw = o.w || 2.2, k = () => (r() - .5) * 2, P = [], ov = o.over ?? 3;
  const e = [[-ov, 0, w + ov, 0], [w, -ov, w, h + ov], [w + ov, h, -ov, h], [0, h + ov, 0, -ov]];
  for (const [x1, y1, x2, y2] of e) { const pts = [], n = Math.max(4, Math.hypot(x2 - x1, y2 - y1) / 26 | 0); let j = 0; for (let i = 0; i <= n; i++) { j = j * .6 + k() * .5; const t = i / n; pts.push([mix(x1, x2, t) + (x1 === x2 ? j : 0), mix(y1, y2, t) + (y1 === y2 ? j : 0)]); }
    const A = [], C = []; pts.forEach((p, i) => { const q = lw * (.55 + .5 * Math.abs(Math.sin(i * 1.7 + w))) / 2, v = x1 === x2; A.push([p[0] + (v ? q : 0), p[1] + (v ? 0 : q)]); C.unshift([p[0] - (v ? q : 0), p[1] - (v ? 0 : q)]); }); P.push("M" + [...A, ...C].map(p => p.map(n => n.toFixed(1)).join(" ")).join("L") + "Z"); }
  return P.join("");
}
