// Copy of design/f/engraver.js with two options: dens (line pitch) and region (cut only this box).
// Draws the plate: a robin, as lines. Runs once, offline (see NOTES.md), and the result is plate.bin.
// No picture goes in. The form is a hand-placed outline, a feather-growth field, a light, and about 3,000 feathers.
export const W = 960, H = 1200;
const { hypot, atan2, cos, sin, PI, exp, min, max, abs, floor, sqrt } = Math;
const cl = (x, a = 0, b = 1) => min(b, max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
let seed = 7; const rnd = () => { seed = seed + 1831565813 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const gauss = (x, y, cx, cy, sx, sy = sx, a = 0) => { const dx = x - cx, dy = y - cy, c = cos(a), s = sin(a), u = (dx * c + dy * s) / sx, v = (-dx * s + dy * c) / sy; return exp(-(u * u + v * v) / 2); };
export function spline(P, closed, step = 4) {
  const o = [], n = P.length, at = i => closed ? P[(i + n) % n] : P[cl(i, 0, n - 1)];
  for (let i = 0; i < (closed ? n : n - 1); i++) { const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], k = max(2, Math.ceil(hypot(c[0] - b[0], c[1] - b[1]) / step)); for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t; o.push([0, 1].map(q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3))); } }
  if (!closed) o.push(P[n - 1]); return o;
}
// ---- the outline
const BODY = [[792, 404], [778, 344], [738, 276], [670, 220], [580, 194], [484, 202], [398, 244], [336, 312], [300, 396], [282, 486], [262, 580], [224, 680], [174, 790], [128, 910], [96, 1040], [76, 1200], [830, 1230], [896, 1100], [922, 980], [920, 866], [896, 760], [858, 672], [822, 604], [800, 548], [790, 496], [790, 450]];
export const EYE = { x: 668, y: 384, r: 43 };
const UP = { top: [[776, 408], [804, 408], [846, 418], [888, 436], [920, 460]], bot: [[752, 444], [796, 447], [840, 450], [884, 455], [920, 460]] };
const LO = { top: [[754, 446], [796, 449], [840, 452], [882, 457], [908, 461]], bot: [[774, 473], [804, 476], [846, 474], [880, 468], [908, 461]] };
// ---- the way feathers grow
const GROW = [[775, 375, -.55, -.83], [735, 318, -.72, -.7], [670, 258, -.88, -.47], [580, 218, -1, -.08], [490, 226, -.94, .34], [410, 268, -.72, .69], [345, 350, -.45, .89], [305, 440, -.2, .98], [282, 560, -.24, .97], [235, 690, -.4, .92], [180, 820, -.38, .93], [120, 1000, -.25, .97], [100, 1180, -.1, 1],
[740, 402, -.97, -.2], [705, 350, -.85, -.52], [640, 325, -1, -.05], [590, 345, -.93, .36], [560, 395, -.75, .66], [560, 450, -.62, .78], [610, 450, -.85, .52], [680, 450, -.97, .22], [735, 455, -.95, .3], [500, 330, -.83, .55], [430, 420, -.5, .86], [480, 520, -.45, .89],
[765, 492, -.6, .8], [720, 520, -.62, .78], [640, 540, -.55, .83], [775, 560, -.1, 1], [700, 620, -.28, .96], [600, 640, -.34, .94], [820, 660, .3, .95], [740, 740, .1, 1], [640, 780, -.1, 1], [870, 780, .25, .97], [800, 860, .1, 1], [700, 900, -.08, 1], [895, 920, -.02, 1], [840, 1020, -.16, .99], [720, 1060, -.2, .98], [600, 1000, -.25, .97], [600, 1180, -.25, .97], [860, 1130, -.35, .94], [740, 1190, -.3, .95], [400, 640, -.45, .89], [360, 800, -.5, .86], [520, 880, -.3, .95], [400, 1000, -.45, .89], [280, 1000, -.42, .9], [300, 1180, -.35, .94]].map(([x, y, a, b]) => { const l = hypot(a, b); return [x, y, a / l, b / l]; });
function flow(x, y) {
  let a = 0, b = 0; for (const g of GROW) { const d = (x - g[0]) ** 2 + (y - g[1]) ** 2 + 500, w = 1 / (d * sqrt(d)); a += g[2] * w; b += g[3] * w; }
  const dx = x - EYE.x, dy = (y - EYE.y) * 1.08, r = hypot(dx, dy), k = ss(96, 46, r); // round the eye
  if (k > 0) { let tx = -dy / r, ty = dx / r; const l = hypot(a, b); a /= l; b /= l; if (tx * a + ty * b < 0) { tx = -tx; ty = -ty; } a = mix(a, tx, k); b = mix(b, ty, k); }
  return atan2(b, a);
}
export function build(canvasOf, { dens = 1, region = null } = {}) {
  seed = 7; const N = W * H, id = new Uint8Array(N), ang = new Float32Array(N), tuU = new Float32Array(N).fill(9), tuV = new Float32Array(N), tuR = new Float32Array(N), T1 = new Float32Array(N), T2 = new Float32Array(N), TS = new Float32Array(N);
  const mask = (P, v) => { const c = canvasOf(W, H), g = c.getContext("2d", { willReadFrequently: true }); g.beginPath(); P.forEach((p, i) => g[i ? "lineTo" : "moveTo"](...p)); g.closePath(); g.fill(); const d = g.getImageData(0, 0, W, H).data; for (let i = 0; i < N; i++) if (d[i * 4 + 3] > 127) id[i] = v; };
  const bodyP = spline(BODY, true); mask(bodyP, 1);
  // coarse field, then read it with bilinear steps
  const fs = 8, fw = W / fs + 2, fh = H / fs + 2, fa = new Float32Array(fw * fh * 2); for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) { const a = flow(i * fs, j * fs); fa[(j * fw + i) * 2] = cos(a); fa[(j * fw + i) * 2 + 1] = sin(a); }
  const F = (x, y) => { x = cl(x / fs, 0, fw - 1.01); y = cl(y / fs, 0, fh - 1.01); const i = x | 0, j = y | 0, u = x - i, v = y - j, q = (a, b, c) => fa[((j + b) * fw + i + a) * 2 + c], s = c => mix(mix(q(0, 0, c), q(1, 0, c), u), mix(q(0, 1, c), q(1, 1, c), u), v); return atan2(s(1), s(0)); };
  // ---- tufts: far ones first, so each feather covers the root of the next
  const size = (x, y) => { const d = hypot(x - 790, (y - 440)); return mix(11, 44, ss(20, 620, d)) * (hypot(x - EYE.x, y - EYE.y) < 80 ? .62 : 1); };
  const sites = [], cell = 12, occ = new Map(); for (let k = 0; k < 60000; k++) { const x = rnd() * W, y = rnd() * H; if (id[(y | 0) * W + (x | 0)] !== 1) continue; const s = size(x, y) * .62, R = Math.ceil(s / cell), ci = x / cell | 0, cj = y / cell | 0; let ok = 1; for (let j = -R; j <= R && ok; j++) for (let i = -R; i <= R; i++) { const p = occ.get((cj + j) * 999 + ci + i); if (p && hypot(p[0] - x, p[1] - y) < s) { ok = 0; break; } } if (ok) { const p = [x, y, s / .62]; occ.set(cj * 999 + ci, p); sites.push(p); } }
  sites.sort((a, b) => hypot(b[0] - 800, (b[1] - 430)) - hypot(a[0] - 800, (a[1] - 430)));
  for (const [x, y, s] of sites) { const a = F(x, y) + (rnd() - .5) * .34, c = cos(a), n = sin(a), L = s * 1.5, B = s * .64, r = .85 + rnd() * .3; for (let j = max(0, floor(y - L)); j < min(H, y + L); j++) for (let i = max(0, floor(x - L)); i < min(W, x + L); i++) { const dx = i - x, dy = j - y, u = (dx * c + dy * n) / L, v = (-dx * n + dy * c) / B; const lim = u > 0 ? 1 - u * u * .9 : 1; if (u < -1 || u > 1 || abs(v) > lim) continue; const q = j * W + i; tuU[q] = u; tuV[q] = v; tuR[q] = r; ang[q] = a; } }
  // ---- wing: long feathers first, small ones last
  const wing = [], Bx = 500, By = 742, A0 = 2.16;
  const feather = (t, v, L, w, a, row, k) => { const ax = cos(A0), ay = sin(A0), nx = -ay, ny = ax; wing.push({ x: Bx + ax * t + nx * v, y: By + ay * t + ny * v, L, w, a, row, k }); };
  for (let k = 8; k >= 0; k--) feather(150 + (8 - k) * 4, 10 + k * 23, 540 - k * 14, 31, A0 - .13 + k * .03, 3, k);
  for (let k = 9; k >= 0; k--) feather(96 + abs(k - 4) * 2, -4 + k * 23.5, 196 - k * 4, 30, A0 - .16 + k * .038, 2, k);
  for (let k = 9; k >= 0; k--) feather(44 + abs(k - 4) * 3, 2 + k * 22, 112, 26, A0 - .2 + k * .045, 1, k);
  for (let r = 4; r >= 0; r--) for (let k = 8; k >= 0; k--) feather(r * 21 - 42 + abs(k - 4) * 4, 8 + k * 22 + (r % 2) * 11, 50 + r * 3, 18, A0 - .2 + k * .05, 0, k);
  const wid = new Int16Array(N).fill(-1), wu = new Float32Array(N), wv = new Float32Array(N);
  wing.forEach((f, q) => { const c = cos(f.a), s = sin(f.a), E = f.L + 4; for (let j = max(0, floor(f.y - E)); j < min(H, f.y + E); j++) for (let i = max(0, floor(f.x - E)); i < min(W, f.x + E); i++) { const dx = i - f.x, dy = j - f.y, u = (dx * c + dy * s) / f.L; if (u < 0 || u > 1) continue; const bend = f.row === 3 ? 10 * sin(u * 3) : 0, v = (-dx * s + dy * c + bend) / f.w, e = 1 - ((u - (f.row === 0 ? .4 : .72)) / (f.row === 0 ? .6 : .28)) ** 2, lim = u > (f.row === 0 ? .4 : .72) ? sqrt(max(0, e)) : min(1, .5 + u * 3); if (abs(v) > lim) continue; const o = j * W + i; if (!id[o]) continue; wid[o] = q; wu[o] = u; wv[o] = v; } });
  for (let i = 0; i < N; i++) if (wid[i] >= 0) id[i] = 2;
  mask([...spline(LO.top), ...spline(LO.bot).reverse()], 4); mask([...spline(UP.top), ...spline(UP.bot).reverse()], 3);
  for (let j = 320; j < 470; j++) for (let i = 590; i < 740; i++) if (hypot(i - EYE.x, j - EYE.y) < EYE.r + 8) id[j * W + i] = 5;
  // ---- where the bird is orange (second ink)
  const c2 = canvasOf(W, H), g2 = c2.getContext("2d", { willReadFrequently: true }); const ORG = spline([[790, 360], [742, 322], [690, 322], [640, 336], [594, 372], [574, 430], [580, 500], [572, 590], [548, 690], [560, 800], [620, 890], [710, 946], [810, 960], [930, 930], [930, 600], [800, 500]], true);
  const blur = (P, r) => { g2.clearRect(0, 0, W, H); g2.filter = `blur(${r}px)`; g2.beginPath(); P.forEach((p, i) => g2[i ? "lineTo" : "moveTo"](...p)); g2.closePath(); g2.fill(); g2.filter = "none"; const d = g2.getImageData(0, 0, W, H).data, o = new Float32Array(N); for (let i = 0; i < N; i++) o[i] = d[i * 4 + 3] / 255; return o; };
  const org = blur(ORG, 9), orgW = blur(ORG, 46), inner = blur(bodyP, 60), wingShade = (() => { g2.clearRect(0, 0, W, H); g2.filter = "blur(16px)"; const im = g2.createImageData(W, H); for (let i = 0; i < N; i++) if (id[i] === 2) im.data[i * 4 + 3] = 255; const c3 = canvasOf(W, H); c3.getContext("2d").putImageData(im, 0, 0); g2.drawImage(c3, 14, 10); g2.filter = "none"; const d = g2.getImageData(0, 0, W, H).data, o = new Float32Array(N); for (let i = 0; i < N; i++) o[i] = d[i * 4 + 3] / 255; return o; })();
  const lit = (x, y) => { // two soft volumes, head over breast, light from the upper right
    const L = [.52, -.56, .64], n = (cx, cy, rx, ry) => { const a = (x - cx) / rx, b = (y - cy) / ry, r = a * a + b * b, z = sqrt(max(.02, 1 - r)); const l = hypot(a, b, z); return [a / l, b / l, z / l, r]; }, h = n(552, 428, 268, 232), b = n(530, 930, 400, 420), k = ss(1.12, .62, h[3]), m = [0, 1, 2].map(i => mix(b[i], h[i], k)), l = hypot(...m); return (m[0] * L[0] + m[1] * L[1] + m[2] * L[2]) / l; };
  for (let y = 0, q = 0; y < H; y++) for (let x = 0; x < W; x++, q++) {
    const fade = ss(1196, 1010, y + 46 * sin(x * .011 + 1) + abs(x - 500) * .16) * ss(30, 130, x + (1200 - y) * .02);
    const l = lit(x, y), sh = cl(.62 - l * .62, 0, 1); let a = 0, b = 0;
    if (id[q] === 1) {
      const o = org[q], halo = cl(orgW[q] * 2.1 - o * 1.9), back = ss(700, 330, x + (y - 420) * .12) * ss(1120, 700, y + (x - 300) * .9), belly = ss(850, 1010, y + (x - 600) * .1) * ss(360, 560, x);
      let base = mix(.54, .4, ss(300, 560, y)); base = mix(base, .3, halo * .8); base = mix(base, .1, belly * (1 - o)); base = mix(base, .17, o);
      a = base * (.5 + 1.25 * sh) + sh * sh * .3;
      a += .26 * gauss(x, y, 620, 600, 150, 34, -.12) * (1 - .25 * o); // head over breast
      a += .3 * gauss(x, y, 752, 516, 40, 22, .3); // under the beak
      a += .5 * gauss(x, y, 726, 414, 26, 9, .28); // lores
      a += .34 * wingShade[q] * ss(430, 560, x + (y - 700) * .5);
      a -= .16 * gauss(x, y, 620, 290, 90, 30, .3); a -= .1 * gauss(x, y, 800, 760, 60, 120, -.2);
      a += .13 * ss(.66, .5, inner[q]) * (x < 480 ? 1 : .6); a = min(a, .62 + .2 * a); TS[q] = a * fade;
      const u = tuU[q], v = tuV[q]; if (u < 2) { const tip = ss(.25, .85, u), rim = ss(.6, 1, abs(v)) ; const m = (1.34 - .95 * tip + .55 * rim * (1 - tip)) * tuR[q]; a *= mix(1, m, .74); a += .05 * (1 - tip) * rim; }
      b = o * (.5 + .62 * sh + (tuU[q] < 2 ? .3 * (.3 - tuU[q]) : 0) + .2 * gauss(x, y, 620, 610, 160, 46, -.12)) * (1 - .42 * gauss(x, y, 812, 740, 64, 130)); a *= fade; b *= fade;
    } else if (id[q] === 2) {
      const f = wing[wid[q]], u = wu[q], v = wv[q], edge = ss(.62, .95, v), tip = ss(.82, 1, u); a = .5 + .24 * (1 - v) * .5 + .3 * ss(.16, .0, abs(v)) * 0;
      if (f.row === 3) a = .74 - .5 * edge - .12 * ss(-.4, .3, v); else if (f.row === 2) a = .68 - .46 * edge - .3 * tip; else if (f.row === 1) a = .62 - .4 * edge - .34 * tip; else a = .74 - .5 * ss(.4, .98, u) - .14 * abs(v);
      a += .34 * ss(-.55, -1, v); a += .3 * ss(f.row === 3 ? .5 : .34, f.row === 3 ? .34 : .05, u) * (f.row ? 1 : .4); a *= .72 + .75 * sh; a *= fade;
    } else if (id[q] === 3 || id[q] === 4) a = .5;
    T1[q] = cl(a, 0, .97); T2[q] = cl(b, 0, .95);
  }
  const dark = (t, x, y) => { const i = floor(x -= .5), j = floor(y -= .5), u = x - i, v = y - j, q = (a, b) => a < 0 || b < 0 || a >= W || b >= H ? 0 : t[b * W + a]; return mix(mix(q(i, j), q(i + 1, j), u), mix(q(i, j + 1), q(i + 1, j + 1), u), v); }, ID = (x, y) => { x |= 0; y |= 0; return x < 0 || y < 0 || x >= W || y >= H ? 0 : id[y * W + x]; };
  // ---- evenly spaced lines along a field (Jobard and Lefer)
  const lines = []; // { p: [x, y, width]..., ink, part }
  function streams({ dir, inside, sep, tone, ink = 0, part = 0, main = 0, step = 3, test = .62, minLen = 26, maxTurn = .5, gain = 1, tries = 1 }) {
    { const s0 = sep, i0 = inside; sep = (x, y) => s0(x, y) * dens; step *= dens; minLen *= dens; if (region) inside = (x, y) => x > region[0] && y > region[1] && x < region[2] && y < region[3] && i0(x, y); }
    const g = max(3, 10 * dens), gw = Math.ceil(W / g) + 2, grid = new Map(), key = (x, y) => floor(y / g) * gw + floor(x / g), add = p => { const k = key(p[0], p[1]); (grid.get(k) || grid.set(k, []).get(k)).push(p); };
    const near = (x, y, d, own) => { const R = Math.ceil(d / g); const ci = floor(x / g), cj = floor(y / g); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const c = grid.get((cj + j) * gw + ci + i); if (c) for (const p of c) if ((p[0] - x) ** 2 + (p[1] - y) ** 2 < d * d) return true; } return false; };
    const walk = (x, y, s) => { const o = []; let a0 = dir(x, y); for (let k = 0; k < 900 / dens; k++) { const a = dir(x, y), mx = x + cos(a) * step * .5 * s, my = y + sin(a) * step * .5 * s, b = dir(mx, my); if (abs(atan2(sin(b - a0), cos(b - a0))) > maxTurn) break; a0 = b; x += cos(b) * step * s; y += sin(b) * step * s; if (!inside(x, y) || near(x, y, sep(x, y) * test)) break; o.push([x, y]); } return o; };
    const queue = [], made = []; const tryAt = (x, y) => { if (!inside(x, y) || near(x, y, sep(x, y) * .98)) return; const P = [...walk(x, y, -1).reverse(), [x, y], ...walk(x, y, 1)]; if (P.length * step < minLen) return; P.forEach(add); made.push(P); queue.push(P); };
    const flush = () => { while (queue.length) { const P = queue.shift(); for (let i = 0; i < P.length; i += 2) { const [x, y] = P[i], a = dir(x, y), d = sep(x, y); tryAt(x - sin(a) * d, y + cos(a) * d); tryAt(x + sin(a) * d, y - cos(a) * d); } } };
    for (let k = 0; k < 1500 * tries; k++) { tryAt(rnd() * W, rnd() * H); flush(); }
    for (const P of made) { const n = P.length; lines.push({ ink, part, main, p: P.map(([x, y], i) => [x, y, sep(x, y) * cl(tone(x, y), 0, 1) * gain * min(1, (i + 1) / 5, (n - i) / 5)]) }); }
  }
  const barb = (x, y) => { const q = (y | 0) * W + (x | 0), f = F(x, y); return f + (tuU[q] < 2 ? cl(tuV[q], -1, 1) * .2 : 0); };
  const body = (x, y) => ID(x, y) === 1, sepB = (x, y) => mix(5.1, 6.6, ss(60, 420, hypot(x - 760, y - 430)));
  streams({ dir: barb, inside: body, sep: sepB, tone: (x, y) => dark(T1, x, y) * 1.08, main: 1 });
  // second cut, only in the shade
  streams({ dir: (x, y) => F(x, y) + .78, inside: (x, y) => body(x, y) && dark(TS, x, y) > .34, sep: () => 6.6, tone: (x, y) => ss(.3, .8, dark(TS, x, y)) * (.34 + .4 * dark(T1, x, y)), minLen: 40 });
  streams({ dir: (x, y) => F(x, y) - .8, inside: (x, y) => body(x, y) && dark(TS, x, y) > .54, sep: () => 6.8, tone: (x, y) => ss(.5, .86, dark(TS, x, y)) * (.3 + .4 * dark(T1, x, y)), minLen: 40 });
  // second ink: follows the form across the feathers
  streams({ dir: (x, y) => F(x, y) + 1.28 + .12 * sin(y * .02), inside: (x, y) => body(x, y) && dark(T2, x, y) > .03, sep: () => 6.4, tone: (x, y) => dark(T2, x, y) * 1.16, ink: 1, main: 1, maxTurn: .4 });
  streams({ dir: (x, y) => F(x, y) + .6, inside: (x, y) => body(x, y) && dark(T2, x, y) > .66, sep: () => 7, tone: (x, y) => ss(.6, .95, dark(T2, x, y)) * .55, ink: 1, maxTurn: .4, minLen: 36 });
  // ---- wing barbs, cut feather by feather
  wing.forEach((f, q) => { const c = cos(f.a), s = sin(f.a), gap = f.row === 3 ? 6 : f.row === 0 ? 5 : 5.6, pt = (u, v) => { const bend = f.row === 3 ? 10 * sin(u * 3) : 0; const X = u * f.L, Y = v * f.w - bend; return [f.x + X * c - Y * s, f.y + X * s + Y * c]; };
    const put = P => { let run = []; const end = () => { if (run.length > 3) { const n = run.length; lines.push({ ink: 0, part: 0, main: 1, p: run.map(([x, y, w], i) => [x, y, w * min(1, (i + 1) / 2, (n - i) / 3)]) }); } run = []; }; for (const [x, y, w] of P) { const i = (y | 0) * W + (x | 0); if (x >= 0 && y >= 0 && x < W && y < H && wid[i] === q && id[i] === 2) run.push([x, y, w]); else end(); } end(); };
    for (const side of [-1, 1]) for (let t = 0; t * gap < f.L; t++) { const P = []; for (let k = 0; k <= 14; k++) { const v = k / 14, u = t * gap / f.L + (v * .95 + v * v * .25) * f.w * (f.row === 0 ? .9 : 1.5) / f.L; if (u > 1) break; const [x, y] = pt(u, side * v); P.push([x, y, gap * .98 * dark(T1, x, y)]); } put(P); }
    const Sh = []; for (let k = 0; k <= f.L / 3; k++) { const u = k * 3 / f.L, [x, y] = pt(u, 0); Sh.push([x, y, (f.row === 3 ? 3.4 : 2.4) * (1 - u * .7) * ss(1180, 1010, y + abs(x - 500) * .16)]); } put(Sh);
    if (f.row) { const E = []; for (let k = 0; k <= f.L / 3; k++) { const u = k * 3 / f.L, [x, y] = pt(u, -.97); E.push([x, y, 1.9 * ss(1180, 1010, y + abs(x - 500) * .16)]); } put(E); } });
  // ---- beak: lines that run to the tip
  const beak = (S, n, part, tone) => { const a = spline(S.top, false, 3), b = spline(S.bot, false, 3), M = 46, at = (P, t) => { const i = t * (P.length - 1), k = min(P.length - 2, i | 0), f = i - k; return [mix(P[k][0], P[k + 1][0], f), mix(P[k][1], P[k + 1][1], f)]; }; for (let k = 0; k <= n; k++) { const v = k / n, P = []; for (let i = 0; i <= M; i++) { const t = i / M, A = at(a, t), B = at(b, t), h = hypot(A[0] - B[0], A[1] - B[1]) / n; const x = mix(A[0], B[0], v), y = mix(A[1], B[1], v); P.push([x, y, min(h * .98 + (k % n ? 0 : 1.1), 1 + h) * tone(t, v) * min(1, (i + 1) / 4)]); } lines.push({ ink: 0, part, p: P }); } };
  beak(UP, 11, 1, (t, v) => cl(.92 - .74 * gauss(t, v, .42, .3, .26, .11) - .3 * gauss(t, v, .5, .8, .4, .07) + .5 * gauss(t, v, .2, .62, .05, .07)));
  beak(LO, 8, 2, (t, v) => cl(.95 - .5 * gauss(t, v, .4, .62, .3, .13)));
  { const S = UP, a = spline(S.top, false, 3), b = spline(S.bot, false, 3); for (let t = .06; t < .8; t += .024) { const A = a[t * (a.length - 1) | 0], B = b[t * (b.length - 1) | 0], P = []; for (let k = 0; k <= 10; k++) { const v = .42 + k / 10 * .58; P.push([mix(A[0], B[0], v) + (v - .4) * 12, mix(A[1], B[1], v), 1.7 * sin(PI * k / 10) * (1 - t * .6)]); } lines.push({ ink: 0, part: 1, p: P }); } }
  // ---- eye: rings. part 3 = eyeball, part 4 = lid
  const hi = (x, y) => { const c = cos(-.32), s = sin(-.32), dx = x - EYE.x - 12, dy = y - EYE.y + 14, u = dx * c - dy * s, v = dx * s + dy * c; return ss(1.12, .9, max(abs(u) / 11.5, abs(v) / 8.5)); };
  for (let k = 0, r = 1.2; r <= EYE.r + .5; r += 2.2, k++) { const n = max(10, r * 2 * PI / 3 | 0), P = []; for (let i = 0; i <= n; i++) { const a = i / n * 2 * PI + k * 1.7, x = EYE.x + cos(a) * r, y = EYE.y + sin(a) * r; let t = r < 28 ? 1.15 : r > EYE.r - 5 ? 1.15 : .84; if (r >= 28) t -= .6 * ss(.1, 1, cos(a - 2.1)) * ss(26, 31, r) * ss(EYE.r, EYE.r - 5, r); t += r > 24 ? .4 * ss(-.2, -1, sin(a)) : 0; t *= 1 - hi(x, y);  P.push([x, y, 2.2 * cl(t, 0, 1.2)]); } lines.push({ ink: 0, part: 3, p: P }); }
  for (let k = 0; k < 0; k++) { const a = k / 64 * 2 * PI, c = cos(a), s = sin(a), P = []; for (let i = 0; i <= 5; i++) { const r = EYE.r + 2.4 + i * 1.5; P.push([EYE.x + c * r - s * i * .5, EYE.y + s * r + c * i * .5, (s < -.1 ? 1.7 : 1.1) * sin(PI * (i + .6) / 6)]); } lines.push({ ink: 0, part: 0, p: P }); }
  for (const [r, w] of [[EYE.r + 7.6, 1.9]]) { const P = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * 2 * PI + 2.4; P.push([EYE.x + cos(a) * r * 1.03, EYE.y + sin(a) * r, w * (.75 + .6 * ss(.3, -1, sin(a)))]); } lines.push({ ink: 0, part: 0, p: P }); }
  for (const [o, w] of [[0, 4.6], [3.6, 3], [-5, 1.8]]) { const P = []; for (let i = 0; i <= 40; i++) { const u = i / 40 * 2 - 1; P.push([EYE.x + u * (EYE.r + 5) + 1, EYE.y - 35 - o + 27 * u * u + 5 * u, w * (1 - u ** 4)]); } lines.push({ ink: 0, part: 0, p: P }); }
  for (let k = 0; k < 13; k++) { const y0 = -EYE.r + 3 + k * (EYE.r * 2 - 6) / 12, w = sqrt(max(0, EYE.r ** 2 - y0 * y0)) - 1, P = []; for (let i = 0; i <= 18; i++) { const u = i / 18 * 2 - 1; P.push([EYE.x + u * w, EYE.y + y0 + 5 * (1 - u * u) - 2, (k === 12 ? 5 : 3.6) * sqrt(max(0, 1 - u * u * .9))]); } lines.push({ ink: 0, part: 4, p: P }); }
  // ---- bristles at the gape, and loose barbs that break the outline
  const flick = (x, y, a, L, w, bend = 0) => { const P = []; for (let i = 0; i <= 8; i++) { const t = i / 8; P.push([x, y, w * (1 - t) + .15]); a += bend / 8; x += cos(a) * L / 8; y += sin(a) * L / 8; } lines.push({ ink: 0, part: 0, p: P }); };
  for (const [x, y, a, L] of [[758, 434, .12, 46], [756, 440, .3, 42], [762, 426, -.05, 42], [762, 452, .5, 34]]) flick(x, y, a, L, 1.7, .5);
  for (let i = 0; i < bodyP.length; i += 2 + (rnd() * 3 | 0)) { const [x, y] = bodyP[i]; if (y > 1060 || (x > 750 && y > 390 && y < 486)) continue; const nx = bodyP[(i + 1) % bodyP.length][1] - y, ny = -(bodyP[(i + 1) % bodyP.length][0] - x), l = hypot(nx, ny) || 1, a = F(x, y), out = atan2(ny / l, nx / l); const g = .22 + rnd() * .2, s = sin(out - a) > 0 ? 1 : -1; flick(x - nx / l * 5, y - ny / l * 5, a + s * g, (x < 420 ? 10 : 13) + rnd() * 18, .9 + rnd() * .9, -s * .2); }
  // ---- guilloche behind the bird, second ink: part 5
  const gx = 480, gy = 560, free = (x, y) => { if (x < 3 || y < 3 || x > W - 3 || y > H - 3) return 0; for (const [a, b] of [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]]) if (ID(x + a, y + b)) return 0; return 1; };
  for (const [R, A, n, K] of [[392, 62, 18, 9], [392, -62, 18, 9], [300, 60, 12, 6], [300, -60, 12, 6]]) for (let k = 0; k < K; k++) { let run = []; const end = () => { if (run.length > 6) lines.push({ ink: 1, part: 5, main: 1, p: run.map((p, i) => [p[0], p[1], p[2] * min(1, (i + 1) / 4, (run.length - i) / 4)]) }); run = []; }; const M = 1500; for (let i = 0; i <= M; i++) { const a = i / M * 2 * PI, r = R + A * cos(n * a + k / K * PI * 2 / 2) * (1 - k * .03) + 18 * cos(6 * a); const x = gx + cos(a) * r * 1.02, y = gy + sin(a) * r * 1.22; if (free(x, y)) run.push([x, y, 1.5 * ss(1200, 1000, y)]); else end(); } end(); }
  // ---- the key plate (part 6) and the ring of the token (part 7), both in the second ink
  const put = (part, P) => P.length > 2 && lines.push({ ink: 1, part, p: P }), ky = 640, kx = 122;
  for (const [R, A, n, K] of [[80, 15, 12, 6], [80, -15, 12, 6]]) for (let k = 0; k < K; k++) { const P = []; for (let i = 0; i <= 420; i++) { const a = i / 420 * 2 * PI, r = R + A * cos(n * a + k / K * PI); P.push([kx + cos(a) * r, ky + sin(a) * r, 1.7 + .7 * sin(a - .7)]); } put(6, P); }
  for (const r of [106, 100, 60, 55]) { const P = []; for (let i = 0; i <= 200; i++) { const a = i / 200 * 2 * PI; P.push([kx + cos(a) * r, ky + sin(a) * r, 3 + sin(a - .7)]); } put(6, P); }
  const halfAt = x => x < 232 ? 0 : x < 250 ? 34 : x < 264 ? 24 : x < 282 ? 38 : x < 296 ? 24 : x < 800 ? 19 : x < 812 ? 27 : 0;
  for (let v = -1; v <= 1.001; v += .125) { const P = []; for (let x = 226; x <= 826; x += 3) { const h = halfAt(x), l = .5 + .5 * v; P.push([x, ky + v * h, h ? h * .125 * (.2 + .66 * l) + (abs(v) > .99 ? 1.2 : 0) : 0]); } put(6, P); }
  for (const [a, b, d] of [[640, 676, 92], [690, 716, 66], [730, 778, 104]]) { for (let x = a; x <= b; x += 4) { const P = []; for (let y = 0; y <= d; y += 4) P.push([x, ky + 19 + y, 1.5 + 1.8 * (x - a) / (b - a)]); put(6, P); } put(6, [[a - 1, ky + 19 + d, 3], [(a + b) / 2, ky + 19 + d, 3], [b + 1, ky + 19 + d, 3]]); }
  const cx = 600, cy = 420; for (const [R, A, n, K] of [[378, 30, 36, 8], [378, -30, 36, 8]]) for (let k = 0; k < K; k++) { const P = []; for (let i = 0; i <= 1400; i++) { const a = i / 1400 * 2 * PI, r = R + A * cos(n * a + k / K * PI); P.push([cx + cos(a) * r, cy + sin(a) * r, 2.1]); } put(7, P); }
  for (const r of [416, 411, 345, 340]) { const P = []; for (let i = 0; i <= 400; i++) { const a = i / 400 * 2 * PI; P.push([cx + cos(a) * r, cy + sin(a) * r, 2.8]); } put(7, P); }
  return { lines, id, T1, T2 };
}
// plate.bin: for each line its length, ink, part and flag, then x, y (two bytes each) and width (one byte) for each point.
export function pack(lines) {
  const out = []; for (const l of lines) { const n = l.p.length, st = n > 14 && (l.main || l.part === 0 || l.part > 4) ? 2 : 1, q = l.p.filter((_, i) => i % st === 0 || i === n - 1), u = v => max(0, min(65535, Math.round(v * 40 + 2000))); out.push(q.length & 255, q.length >> 8, l.ink | l.part << 1 | (l.main ? 16 : 0)); for (const [x, y, w] of q) out.push(u(x) & 255, u(x) >> 8, u(y) & 255, u(y) >> 8, max(0, min(255, Math.round(w * 34)))); }
  return new Uint8Array(out);
}
