// Brand art of Etch a Model. Every picture is a true render of the engraved plate: line width = tone x a real weight of the model.
import { build, EYE, W, H } from "./engraver.js";
const { min, max, abs, sin, cos, PI, hypot, floor, ceil, atan2, round } = Math;
const cl = (x, a = 0, b = 1) => min(b, max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
const PINK = "#f5ccd0", BLUE = "#14227f", ORANGE = "#ff5a1c", FORM = "#fff1f1";
const canvasOf = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
const bytes = async u => (await fetch(u)).arrayBuffer();
const ints = new Int16Array(await bytes("ints.bin")), bin = new Uint8Array(await bytes("plate.bin"));
await Promise.all([["Chonburi", "chonburi-400", 400], ["Libre Franklin", "libre-franklin-500", 500], ["Libre Franklin", "libre-franklin-700", 700]].map(async ([n, f, w]) => document.fonts.add(await new FontFace(n, `url(${f}.woff2)`, { weight: String(w) }).load())));
const mags = Array.from(ints.subarray(0, 40000), abs).filter(Boolean).sort((a, b) => a - b), top = mags[floor(mags.length * .86)];
const wt = (i, f = 0) => min(1.25, mix(abs(ints[i % ints.length]), abs(ints[(i + 1) % ints.length]), f * f * (3 - 2 * f)) / top), gain = w => .5 + .92 * w;

// ---- the plate: the same lines and the same weights as the site (scene.js)
function readPlate() {
  const out = []; for (let o = 0; o < bin.length;) { const n = bin[o] | bin[o + 1] << 8, f = bin[o + 2]; o += 3; const p = []; for (let i = 0; i < n; i++, o += 5) p.push([((bin[o] | bin[o + 1] << 8) - 2000) / 40, ((bin[o + 2] | bin[o + 3] << 8) - 2000) / 40, bin[o + 4] / 34]); out.push({ ink: f & 1, part: f >> 1 & 7, main: f & 16, p }); } return out;
}
function weigh(lines, pitch = 10) { // one weight for each `pitch` units along every line; main lines also keep the place of each number
  let cur = 0; const sites = [];
  for (const l of lines) { l.w0 = cur; l.pitch = pitch; let s = 0, at = 0, i0 = cur++; l.p.forEach((q, i) => { if (i) { const p = l.p[i - 1]; s += hypot(q[0] - p[0], q[1] - p[1]); while (s - at > pitch) { at += pitch; i0 = cur++; if (l.main && q[2] > .25) sites.push({ x: q[0], y: q[1], a: atan2(q[1] - p[1], q[0] - p[0]), v: ints[i0 % ints.length], ink: l.ink, part: l.part }); } } q[3] = wt(i0, (s - at) / pitch); }); }
  return sites;
}
// Catmull-Rom, so a line stays a curve at high resolution
function smooth(p, k) { if (k < 2 || p.length < 3) return p; const o = [], n = p.length; for (let i = 0; i < n - 1; i++) { const a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(n - 1, i + 2)]; for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t, q = []; for (let m = 0; m < 4; m++) q.push(.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t2 + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t3)); o.push(q); } } o.push(p[n - 1]); return o; }
// a line of changing width as one filled shape. p: [x, y, width] in pixels
function ribbon(g, p) { const n = p.length; if (n < 2) return; let run = []; const end = () => { if (run.length > 1) { g.moveTo(run[0][0], run[0][1]); for (const r of run) g.lineTo(r[0], r[1]); for (let i = run.length - 1; i >= 0; i--) g.lineTo(run[i][2], run[i][3]); g.closePath(); } run = []; };
  for (let i = 0; i < n; i++) { const a = p[max(0, i - 1)], b = p[min(n - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, h = p[i][2] / 2, nx = -(b[1] - a[1]) / l * h, ny = (b[0] - a[0]) / l * h; if (h < .12) { end(); continue; } run.push([p[i][0] + nx, p[i][1] + ny, p[i][0] - nx, p[i][1] - ny]); } end(); }
const inkLines = (g, col, list) => { g.fillStyle = col; for (const p of list) { g.beginPath(); ribbon(g, p); g.fill(); } };

// ---- paper: tooth, fibre and a pale wave underprint, then the ink lies on it with a small raised edge (intaglio)
let seed = 9; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
function paper(g, w, h, col, under, u = 1, al = .13) {
  g.fillStyle = col; g.fillRect(0, 0, w, h); const t = canvasOf(512, 512), tg = t.getContext("2d"), im = tg.createImageData(512, 512); for (let i = 0; i < 512 * 512; i++) { const v = rnd(); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v < .5 ? 0 : 255; im.data[i * 4 + 3] = abs(v - .5) * 18; } tg.putImageData(im, 0, 0); g.fillStyle = g.createPattern(t, "repeat"); g.fillRect(0, 0, w, h);
  g.strokeStyle = under; g.globalAlpha = al; g.lineWidth = 1.1 * u; for (let k = 0; k < 2; k++) for (let y = -20 * u; y < h + 20 * u; y += 15 * u) { g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + 4 * u * sin(x / (96 * u) + k * PI) + 5 * u * sin(x / (350 * u) + y / (620 * u))); g.stroke(); } g.globalAlpha = 1;
}
const press = (g, layer, u = 1, a = .3) => { g.save(); g.shadowColor = `rgba(20,8,50,${a})`; g.shadowBlur = 3 * u; g.shadowOffsetX = -1.4 * u; g.shadowOffsetY = 2 * u; g.drawImage(layer, 0, 0); g.restore(); };
const layerOf = (w, h) => { const c = canvasOf(w, h); return [c, c.getContext("2d")]; };

// ---- a guilloche ring. Each thread is one wave; the weights set its width.
function rosette(g, cx, cy, sets, col, at = 0) { const list = []; let i = at; for (const { R, A, n, K, w, B = 0, m = 6, keep } of sets) for (const s of [1, -1]) for (let k = 0; k < K; k++) { const M = 2600, p = []; for (let j = 0; j <= M; j++) { const a = j / M * 2 * PI, r = R + A * s * cos(n * a + k / K * PI) + B * cos(m * a); p.push([cx + cos(a) * r, cy + sin(a) * r, keep && !keep(cx + cos(a) * r, cy + sin(a) * r) ? 0 : w * (.62 + .62 * wt(i + floor(j / 13), j % 13 / 13))]); } i += M / 13 | 0; list.push(p); } inkLines(g, col, list); }
const circle = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); };

// ---- draw the bird. T: plate units to pixels. lens: {x, y, r} in plate units opens the lines into the real numbers
const base = readPlate(), sites = weigh(base);
function bird(g, { lines = base, s, ox, oy, sub = 4, parts = [1, 1, 1, 1, 0, 0, 0, 0], inks = [BLUE, ORANGE], fat = 1.08, lens, vis, number = 1 }) {
  const M = lens?.m || 2.9, a0 = lens ? lens.r * .8 / M : 0, warp = (x, y) => { if (!lens) return [x, y, 1]; const dx = x - lens.x, dy = y - lens.y, l = hypot(dx, dy); if (l >= lens.r) return [x, y, 1]; const l2 = l < a0 ? l * M : lens.r - (lens.r - a0 * M) * ((lens.r - l) / (lens.r - a0)) ** 1.6, k = l2 / max(l, .001); return [lens.x + dx * k, lens.y + dy * k, mix(1, .13, ss(lens.r, a0 * .55, l))]; };
  for (const ink of [1, 0]) { const list = []; for (const l of lines) { if (l.ink !== ink || !parts[l.part]) continue; if (vis && !l.p.some(p => vis(p[0], p[1]))) continue;
      const near = lens && l.p.some(p => hypot(p[0] - lens.x, p[1] - lens.y) < lens.r); let d = 0, px, py; const q = smooth(l.p, near ? 8 : sub).map(([x, y, w]) => { if (px !== undefined) d += hypot(x - px, y - py); px = x; py = y; const i = floor(d / l.pitch), t = wt(l.w0 + i, d / l.pitch - i), [X, Y, k] = warp(x, y); return [X * s + ox, Y * s + oy, w * gain(t) * k * s * fat * parts[l.part]]; }); list.push(q); } inkLines(g, inks[ink], list); }
  if (lens) { const keep = []; for (const q of [...sites].sort((a, b) => b.ink - a.ink)) { if (q.part > 4) continue; const l = hypot(q.x - lens.x, q.y - lens.y); if (l > a0 * 1.06) continue; if (keep.some(k => { const dx = k.x - q.x, dy = k.y - q.y, c = cos(k.a), n = sin(k.a); return abs(dx * c + dy * n) < 7.8 && abs(dy * c - dx * n) < 5.2; })) continue; keep.push(q); }
    g.textAlign = "center"; g.textBaseline = "middle"; for (const q of keep) { const [X, Y] = warp(q.x, q.y), l = hypot(q.x - lens.x, q.y - lens.y); let a = q.a; if (cos(a) < 0) a += PI; g.save(); g.translate(X * s + ox, Y * s + oy); g.rotate(a); g.globalAlpha = 1 - .75 * ss(a0 * .8, a0 * 1.06, l); g.fillStyle = inks[q.ink]; g.font = `700 ${4.9 * M * s * number}px "Libre Franklin"`; g.fillText(String(q.v).replace("-", "\u2212"), 0, 0); g.restore(); } }
}

const head = readPlate().filter(l => !l.p.every(p => p[1] > 596 && p[0] < 530 && p[0] < 530 - (p[1] < 625 ? 60 : 0))); weigh(head, 15);
// ======== option A: the head in its rosette
export function headArt(c) {
  const g = c.getContext("2d"), w = c.width, C = w / 2, k = w / 1500; paper(g, w, w, PINK, BLUE, k); const R = 638 * k, s = 2.12 * k, ox = C - 597 * s, oy = C - 432 * s;
  const [a, ag] = layerOf(w, w); rosette(ag, C, C, [{ R: 682 * k, A: 34 * k, n: 40, K: 7, w: 3.6 * k }], ORANGE); rosette(ag, C, C, [{ R: 682 * k, A: 15 * k, n: 60, K: 2, w: 3.4 * k }], BLUE, 700); ag.strokeStyle = ORANGE; for (const [r, l] of [[729, 8], [634, 7]]) { circle(ag, C, C, r * k); ag.lineWidth = l * k; ag.stroke(); } press(g, a, k, .22);
  // the print stops at the ring; the beak goes over it
  const [b, bg] = layerOf(w, w); bg.save(); bg.beginPath(); bg.arc(C, C, R - 18 * k, 0, 7); bg.rect(C + 320 * k, C - 130 * k, 460 * k, 230 * k); bg.clip(); bird(bg, { lines: head, s, ox, oy, fat: 1.2 }); bg.restore(); press(g, b, k); return c;
}

// ======== option B: the eye is the loupe. The numbers of the model run round the iris.
let fine;
export function eyeArt(c) {
  const g = c.getContext("2d"), w = c.width, C = w / 2, k = w / 1500, s = 8.6 * k, ex = C - 10 * k, ey = C + 6 * k, ox = ex - EYE.x * s, oy = ey - EYE.y * s; paper(g, w, w, PINK, BLUE, k * 2, .1);
  if (!fine) { fine = build(canvasOf, { dens: .46, region: [EYE.x - 96, EYE.y - 96, EYE.x + 96, EYE.y + 96] }).lines.filter(l => l.part < 3 || l.part === 5); for (const l of fine) for (let n = 0; n < 5; n++) l.p = l.p.map((p, i, a) => i && i < a.length - 1 ? [0, 1, 2].map(m => (a[i - 1][m] + 2 * p[m] + a[i + 1][m]) / 4) : p); weigh(fine, 7); }
  const V = 94, [b, bg] = layerOf(w, w); bird(bg, { lines: fine, s, ox, oy, sub: 4, parts: [1, 0, 0, 0, 0, 0, 0, 0], fat: 1.22, vis: (x, y) => abs(x - EYE.x) < V && abs(y - EYE.y) < V && hypot(x - EYE.x, y - EYE.y) > 45 }); press(g, b, k * 1.3);
  // paper ring between the feathers and the ball
  circle(g, ex, ey, 49.4 * s); g.fillStyle = PINK; g.fill(); const [e, eg] = layerOf(w, w), list = []; let i = 5000;
  const ring = (r, tone, pitch) => { const n = ceil(r * 2 * PI * 2.4), p = []; for (let j = 0; j <= n; j++) { const a = j / n * 2 * PI + r, t = cl(tone(a, r), 0, 1.3); p.push([ex + cos(a) * r * s, ey + sin(a) * r * s, pitch * t * (.72 + .5 * wt(i + floor(j / 9), j % 9 / 9)) * s]); } i += n / 9 | 0; list.push(p); };
  for (let r = .6; r < 25; r += 1.05) ring(r, a => 1.2 - .62 * ss(.1, 1, cos(a - 2.1)) * ss(7, 20, r), 1.05);
  for (const r of [26.2, 41.6, 42.8]) ring(r, () => 1.1, 1.2); for (const r of [45.4, 47]) ring(r, a => .34 + .5 * ss(.3, -1, sin(a)), 1.2); inkLines(eg, BLUE, list);
  // iris: solid ink, light comes from the lower left as in the portrait; the numbers stay as paper
  eg.beginPath(); eg.arc(ex, ey, 42.4 * s, 0, 2 * PI); eg.closePath(); eg.moveTo(ex + 25.6 * s, ey); eg.arc(ex, ey, 25.6 * s, 0, 2 * PI, true); eg.fillStyle = BLUE; eg.fill();
  eg.textAlign = "center"; eg.textBaseline = "middle"; let v = 128; for (const [r, f] of [[28.6, 4.3], [33.2, 4.7], [38.3, 5.1]]) { let a = -PI / 2, A0 = a; while (true) { const q = ints[v++]; if (!q) continue; const t = String(q).replace("-", "\u2212"); eg.font = `700 ${f * s}px "Libre Franklin"`; const step = (eg.measureText(t).width / s + 1.7) / r; if (a + step > A0 + 2 * PI + .02) break; const m = a + step / 2, lit = .5 + .5 * cos(m - 2.15); eg.save(); eg.translate(ex + cos(m) * r * s, ey + sin(m) * r * s); eg.rotate(m + PI / 2); eg.fillStyle = abs(q) >= 12 ? ORANGE : PINK; eg.globalAlpha = .5 + .5 * lit; eg.fillText(t, 0, 0); eg.restore(); a += step; } }
  press(g, e, k * 1.5);
  // the window in the eye, cut with lines
  g.save(); g.translate(ex + 11.5 * s, ey - 13.5 * s); g.rotate(-.3); g.fillStyle = FORM; g.beginPath(); g.roundRect(-10.5 * s, -8 * s, 21 * s, 16 * s, 2.4 * s); g.fill(); g.clip(); const hl = []; for (let j = 0; j < 8; j++) { const p = []; for (let q = 0; q <= 40; q++) p.push([(-11 + q * .55) * s, (2.2 + j * .95 + .35 * sin(q * .25)) * s, (.1 + j * .075) * s * gain(wt(900 + j * 9 + floor(q / 5), q % 5 / 5))]); hl.push(p); } inkLines(g, BLUE, hl); g.restore(); return c;
}

// ======== option C: the mark, worked in guilloche on solid blue
function markPath(d) { const e = document.createElementNS("http://www.w3.org/2000/svg", "path"); e.setAttribute("d", d); return e; }
export function markArt(c) {
  const g = c.getContext("2d"), w = c.width, C = w / 2, k = w / 1500; paper(g, w, w, BLUE, PINK, k * 1.6, .2); const S = 28.4 * k, ox = C - 25.4 * S, oy = C - 26.8 * S, X = x => x * S + ox, Y = y => y * S + oy;
  const [a, ag] = layerOf(w, w); rosette(ag, C, C, [{ R: 688 * k, A: 28 * k, n: 48, K: 6, w: 3.8 * k }], ORANGE); rosette(ag, C, C, [{ R: 688 * k, A: 13 * k, n: 60, K: 2, w: 3.2 * k }], PINK, 900); ag.strokeStyle = PINK; for (const r of [728, 647]) { circle(ag, C, C, r * k); ag.lineWidth = 5 * k; ag.stroke(); } g.drawImage(a, 0, 0);
  const [b, bg] = layerOf(w, w); bg.save(); circle(bg, C, C, 630 * k); bg.rect(X(33), Y(16), S * 14, S * 13); bg.clip(); let at = 3000;
  // a feather: a band of paper with a braid of blue threads cut in it
  const band = (d, hw, cut = 1) => { const e = markPath(d), L = e.getTotalLength() * cut, N = 900, P = []; for (let i = 0; i <= N; i++) { const l = i / N * L, p = e.getPointAtLength(l), q = e.getPointAtLength(min(L, l + .05)), o = e.getPointAtLength(max(0, l - .05)), h = hypot(q.x - o.x, q.y - o.y) || 1; P.push([p.x, p.y, -(q.y - o.y) / h, (q.x - o.x) / h, l]); } const off = f => P.map((p, i) => { const [o, t] = f(p, i); return [X(p[0] + p[2] * o), Y(p[1] + p[3] * o), t * S]; }); inkLines(bg, PINK, [P.map(p => [X(p[0]), Y(p[1]), hw * 2 * S])]); const th = []; for (const sg of [1, -1]) for (let j = 0; j < 4; j++) { const i0 = at; at += 120; th.push(off((p, i) => [hw * .72 * sg * cos(p[4] * 1.15 + j / 4 * PI), .1 * (.5 + .9 * wt(i0 + floor(i / 9), i % 9 / 9))])); } for (const o of [-.86, .86]) th.push(off(() => [hw * o, .1])); inkLines(bg, BLUE, th); };
  band("M6 66V46C6 22 12 8 24 8c8 0 12 5 13 11", 1.95); band("M13 66V46c0-18 4-31 12-31", 1.7, .965); band("M19.5 66V46c0-10 2-17 6-21", 1.4);
  // breast: orange, with lines that follow the form
  const clip = d => { const p = new Path2D(), m = new DOMMatrix([S, 0, 0, S, ox, oy]); p.addPath(new Path2D(d), m); return p; }; const br = clip("M25 66V46c0-10 3-16 9-18 4 5 5 11 4 18V66z"); bg.fillStyle = ORANGE; bg.fill(br); bg.save(); bg.clip(br); const bl = []; for (let j = 0; j < 44; j++) { const p = []; for (let i = 0; i <= 60; i++) { const x = 24 + i * .27, u = (x - 24) / 16; p.push([X(x), Y(27 + j * .78 + 3.2 * (u - .55) ** 2 * 4 - 1), S * .78 * cl(.62 - .62 * u + .012 * j, .06, .8) * gain(wt(at + floor(i / 5), i % 5 / 5))]); } at += 13; bl.push(p); } inkLines(bg, BLUE, bl); bg.restore();
  const bk = clip("m34 18 12 5-12 4z"); bg.fillStyle = BLUE; bg.strokeStyle = BLUE; bg.lineWidth = 1.5 * S; bg.stroke(bk); bg.fillStyle = PINK; bg.fill(bk); bg.save(); bg.clip(bk); const kl = []; for (let j = 0; j < 8; j++) { const p = []; for (let i = 0; i <= 40; i++) { const t = i / 40; p.push([X(34 + 12 * t), Y(mix(18.4 + j * 1.16, 23, t)), S * .34 * (j > 4 ? 1.5 : .8) * (1 - t) * gain(wt(at + floor(i / 4), i % 4 / 4))]); } at += 11; kl.push(p); } inkLines(bg, BLUE, kl); bg.restore();
  bg.fillStyle = BLUE; circle(bg, X(27.7), Y(18.5), 5.5 * S); bg.fill(); bg.fillStyle = PINK; circle(bg, X(27.7), Y(18.5), 3.9 * S); bg.fill(); const er = []; for (let r = .12; r < 2.75; r += .24) { const p = []; for (let i = 0; i <= 120; i++) { const t = i / 120 * 2 * PI; p.push([X(27.9 + cos(t) * r), Y(18.5 + sin(t) * r), S * .24 * (.8 + .5 * wt(at + floor(i / 8), i % 8 / 8))]); } at += 15; er.push(p); } inkLines(bg, BLUE, er); bg.fillStyle = FORM; circle(bg, X(28.9), Y(17.5), .72 * S); bg.fill(); bg.restore(); g.drawImage(b, 0, 0); return c;
}

// ======== banner and link preview
const text = (g, t, x, y, px, col, f = "Chonburi", wgt = 400) => { g.font = `${wgt} ${px}px "${f}"`; g.fillStyle = col; g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillText(t, x, y); return g.measureText(t).width; };
function markAt(g, x, y, z, bg = BLUE, fg = PINK) { g.save(); g.translate(x, y); g.scale(z / 48, z / 48); g.fillStyle = bg; g.fillRect(0, 0, 48, 48); g.strokeStyle = fg; for (const [d, l] of [["M6 46C6 22 12 8 24 8c8 0 12 5 13 11", 3.6], ["M13 46c0-18 4-31 12-31", 3.2], ["M19.5 46c0-10 2-17 6-21", 2.6]]) { g.lineWidth = l; g.stroke(new Path2D(d)); } g.fillStyle = fg; g.fill(new Path2D("m34 18 12 5-12 4z")); g.fillStyle = ORANGE; g.fill(new Path2D("M25 46c0-10 3-16 9-18 4 5 5 11 4 18z")); g.fillStyle = fg; circle(g, 27.5, 18.5, 3.7); g.fill(); g.fillStyle = bg; circle(g, 28, 18.5, 2); g.fill(); g.restore(); }
const braid = (g, x, y, w, a, col, k) => { const list = []; for (const s of [1, -1]) for (let j = 0; j < 2; j++) { const p = []; for (let i = 0; i <= w / 4; i++) p.push([x + i * 4, y + a * s * sin(i * 4 / (a * 2.1) + j * PI / 2), 1.5 * k * gain(wt(700 + j * 90 + floor(i / 9), i % 9 / 9))]); list.push(p); } inkLines(g, col, list); };
function scene(g, w, h, { s, cx, cy, px, py, lens, k, rx = 1.02, ry = 1.22 }) { // rosette and bird. (px, py) on the plate sits on (cx, cy)
  const ox = cx - px * s, oy = cy - py * s, body = base.filter(l => l.part < 5), [a, ag] = layerOf(w, h); const gx = 560 * s + ox, gy = 500 * s + oy; rosette(ag, gx, gy, [{ R: 400 * s, A: 64 * s, n: 22, K: 8, w: 1.9 * s, B: 7 * s }, { R: 300 * s, A: 48 * s, n: 16, K: 6, w: 1.8 * s, B: 8 * s }], ORANGE); press(g, a, k, .18);
  // the bird is opaque: paper first, then ink
  g.save(); g.fillStyle = PINK; g.beginPath(); SHAPE.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](x * s + ox, y * s + oy)); g.fill(); g.beginPath(); for (const [x, y] of [[756, 444], [778, 410], [804, 410], [846, 420], [886, 438], [918, 460], [846, 473], [776, 472]]) g.lineTo(x * s + ox, y * s + oy); g.fill(); g.restore();
  const [b, bg] = layerOf(w, h); bird(bg, { lines: body, s, ox, oy, lens, sub: 3, fat: 1.12 }); press(g, b, k);
  if (lens) { const L = [bg, 0]; g.strokeStyle = BLUE; g.lineWidth = 2.2 * k; circle(g, lens.x * s + ox, lens.y * s + oy, lens.r * s); g.stroke(); }
}
import { spline } from "./engraver.js";
const SHAPE = spline([[778, 404], [768, 350], [730, 284], [665, 230], [580, 204], [486, 212], [404, 252], [344, 318], [308, 400], [290, 490], [270, 582], [232, 684], [182, 794], [136, 912], [104, 1040], [84, 1200], [822, 1230], [888, 1100], [914, 980], [912, 866], [888, 762], [850, 676], [814, 606], [792, 548], [782, 496], [782, 450]], true);
export function bannerArt(c) {
  const g = c.getContext("2d"), w = c.width, h = c.height, k = w / 4500; paper(g, w, h, PINK, BLUE, k * 2.2);
  scene(g, w, h, { s: 2.12 * k, cx: 3560 * k, cy: 790 * k, px: 600, py: 490, k: k * 2, lens: { x: 468, y: 560, r: 128 } });
  const x = 570 * k; markAt(g, x, 170 * k, 120 * k); let t = text(g, "etchamodel.xyz", x + 158 * k, 250 * k, 62 * k, BLUE, "Libre Franklin", 700); text(g, "$ETCH", x + 158 * k + t + 46 * k, 250 * k, 62 * k, "#b93200", "Libre Franklin", 700);
  text(g, "Put your AI", x - 6 * k, 500 * k, 192 * k, BLUE); text(g, "model on Bitcoin", x - 6 * k, 705 * k, 192 * k, BLUE); text(g, "Then anyone can run it from the chain.", x, 860 * k, 84 * k, BLUE, "Libre Franklin", 500); return c;
}
export function ogArt(c) {
  const g = c.getContext("2d"), w = c.width, h = c.height, k = w / 2400; paper(g, w, h, PINK, BLUE, k * 1.6);
  scene(g, w, h, { s: 1.42 * k, cx: 1850 * k, cy: 590 * k, px: 600, py: 480, k: k * 1.4, lens: { x: 468, y: 585, r: 128 } });
  const x = 120 * k; markAt(g, x, 112 * k, 104 * k); text(g, "Etch a Model", x + 134 * k, 186 * k, 60 * k, BLUE);
  text(g, "Put your AI", x - 4 * k, 500 * k, 156 * k, BLUE); text(g, "model on", x - 4 * k, 680 * k, 156 * k, BLUE); text(g, "Bitcoin", x - 4 * k, 860 * k, 156 * k, BLUE); braid(g, x, 944 * k, 880 * k, 11 * k, BLUE, 2 * k); text(g, "etchamodel.xyz", x, 1062 * k, 54 * k, BLUE, "Libre Franklin", 700); return c;
}
// the flat mark at a large size: the same points as mark.svg, with clean gaps round the eye and the beak
export function logoArt(c) { const g = c.getContext("2d"), z = c.width / 48, bk = new Path2D("m34 18 12 5-12 4z"); g.scale(z, z); g.fillStyle = BLUE; g.fillRect(0, 0, 48, 48); g.strokeStyle = PINK; for (const [d, l, q] of [["M6 46C6 22 12 8 24 8c8 0 12 5 13 11", 3.6, 1], ["M13 46c0-18 4-31 12-31", 3.2, .9], ["M19.5 46c0-10 2-17 6-21", 2.6, 1]]) { const p = new Path2D(d); g.lineWidth = l; g.setLineDash([markPath(d).getTotalLength() * q + (q === 1), 99]); g.stroke(p); } g.setLineDash([]);
  g.fillStyle = BLUE; circle(g, 27.5, 18.5, 5); g.fill(); g.strokeStyle = BLUE; g.lineWidth = 1.8; g.stroke(bk); g.fillStyle = PINK; g.fill(bk); circle(g, 27.5, 18.5, 3.7); g.fill(); g.fillStyle = BLUE; circle(g, 28, 18.5, 2); g.fill(); g.fillStyle = ORANGE; g.fill(new Path2D("M25 46c0-10 3-16 9-18 4 5 5 11 4 18z")); return c; }
const ART = { head: [headArt, 1500, 1500], eye: [eyeArt, 1500, 1500], mark: [markArt, 1500, 1500], banner: [bannerArt, 4500, 1500], og: [ogArt, 2400, 1260], logo: [logoArt, 1500, 1500] };
window.make = name => { const [f, w, h] = ART[name]; return f(canvasOf(w, h)).toDataURL("image/png").slice(22); };
window.ready = true;
