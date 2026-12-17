// Builds the relief of the land from the real weights. Each octave of the mountain is one weight matrix, read as a lattice of heights.
// Then water runs over it (droplet erosion), so the weights become ridges, gullies and valleys.
export const LX = 40, LZ = 20, TW = 1280, TH = 640; // the land in world units, and the size of the height texture
const W = 640, H = 320, cl = (x, a, b) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
function lattice(w, cols) {
  const rows = w.length / cols, live = []; let s = 0, n = 0;
  for (let r = 0; r < rows; r++) { let z = 0; for (let c = 0; c < cols; c++) z += Math.abs(w[r * cols + c]); if (z) live.push(r); }
  for (const r of live) for (let c = 0; c < cols; c++) { s += w[r * cols + c] ** 2; n++; }
  const k = 1 / (Math.sqrt(s / n) * 1.7), R = live.length, at = (x, y) => cl(w[live[((y % R) + R) % R] * cols + ((x % cols) + cols) % cols] * k, -1, 1);
  return (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10);
    const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1); return a + (b - a) * u + (c - a + (a - b - c + d) * u) * v; };
}
export function buildLand(model, drops = 70000) {
  const t = k => lattice(model.w[k], model.dim), O = ["0.q", "0.up", "1.q", "1.up", "2.q", "3.up", "4.q"].map(t), warp = [t("2.up"), t("3.q")], h = new Float32Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    let x = (i + .5) / W * LX - LX / 2, z = (j + .5) / H * LZ - LZ / 2; const wx = x + warp[0](x * .22 + 5, z * .22) * 1.3, wz = z + warp[1](x * .22, z * .22 + 9) * 1.3;
    let r = 0, a = .5, f = .2, prev = 1; for (let q = 0; q < O.length; q++) { const ca = Math.cos(.5 + q * 1.1), sa = Math.sin(.5 + q * 1.1); let v = 1 - Math.abs(O[q]((wx * ca - wz * sa) * f + 11.3, (wx * sa + wz * ca) * f + 4.7)); v *= v; r += v * a * prev; prev = cl(v * 1.5, 0, 1); a *= .5; f *= 2.03; }
    const spine = -3.6 + 1.5 * Math.sin(x * .21 + .8), d = Math.abs(wz - spine), along = .2 + .8 * Math.exp(-(((x - 1.5) / 6.2) ** 2)) + .34 * Math.exp(-(((x + 12) / 4.4) ** 2)) + .42 * Math.exp(-(((x - 13.5) / 3.8) ** 2));
    const env = along * (Math.exp(-((d / 5.4) ** 1.35)) * .85 + .25 * Math.exp(-((d / 1.7) ** 2)));
    let y = env * (4.6 + 5 * r) + r * 1.15 + 5.2 * Math.exp(-(((Math.hypot(x - .7, (z + 4.4) * 1.1) - r * .9) / 1.9) ** 2)) * (.6 + .5 * r); { const cap = Math.max(9.4 - 1.5 * Math.hypot(x - .7, (z + 4.4) * .92), 4.3 + 1.2 * Math.sin(x * .9)) + r * 2.1, k = cl(.5 + (y - cap) * .9, 0, 1); y = y + (cap - y) * k; } const fd = Math.hypot((x - .5) / 10.5, (z - 8) / 5.8), field = 1 - ss(.62, 1.12, fd + O[0](x * .3, z * .3) * .08);
    y += (.45 + (10 - z) * .17 + O[1](x * .13, z * .13) * .3 - y) * field; h[j * W + i] = y / 10;
  }
  // water
  let seed = 7; const rnd = () => { seed = (seed + 1831565813) | 0; let b = Math.imul(seed ^ seed >>> 15, 1 | seed); b = b + Math.imul(b ^ b >>> 7, 61 | b) ^ b; return ((b ^ b >>> 14) >>> 0) / 4294967296; };
  const br = [], R = 3; let bs = 0; for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const q = R - Math.hypot(x, y); if (q > 0) { br.push([y * W + x, q]); bs += q; } } br.forEach(b => b[1] /= bs);
  for (let n = 0; n < drops; n++) { let x = 4 + rnd() * (W - 9), y = 4 + rnd() * (H - 9), dx = 0, dy = 0, sp = 1, wa = 1, sed = 0;
    for (let l = 0; l < 34; l++) { const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * W + i, a = h[k], b = h[k + 1], c = h[k + W], d = h[k + W + 1], gx = (b - a) * (1 - v) + (d - c) * v, gy = (c - a) * (1 - u) + (d - b) * u, ho = a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
      dx = dx * .08 - gx * .92; dy = dy * .08 - gy * .92; const m = Math.hypot(dx, dy); if (!m) break; dx /= m; dy /= m; x += dx; y += dy; if (x < 4 || y < 4 || x >= W - 5 || y >= H - 5) break;
      const i2 = x | 0, j2 = y | 0, u2 = x - i2, v2 = y - j2, k2 = j2 * W + i2, hn = h[k2] * (1 - u2) * (1 - v2) + h[k2 + 1] * u2 * (1 - v2) + h[k2 + W] * (1 - u2) * v2 + h[k2 + W + 1] * u2 * v2, dh = hn - ho, cap = Math.max(-dh, .0015) * sp * wa * 5;
      if (sed > cap || dh > 0) { const q = dh > 0 ? Math.min(dh, sed) : (sed - cap) * .3; sed -= q; h[k] += q * (1 - u) * (1 - v); h[k + 1] += q * u * (1 - v); h[k + W] += q * (1 - u) * v; h[k + W + 1] += q * u * v; }
      else { const q = Math.min((cap - sed) * .3, -dh); for (const [o, w] of br) h[k + o] -= q * w; sed += q; }
      sp = Math.sqrt(Math.max(0, sp * sp - dh * 40)); wa *= .985; } }
  // rock falls until no slope is too steep
  const tal = 10 / W * 4 * .155; for (let q = 0; q < 46; q++) for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const k = (q & 1 ? H - 1 - j : j) * W + (q & 1 ? W - 1 - i : i); let b = k, m = 0; for (const o of [1, -1, W, -W]) { const d = h[k] - h[k + o]; if (d > m) { m = d; b = k + o; } } if (m > tal) { const d = (m - tal) * .42; h[k] -= d; h[b] += d; } }
  // smooth a little, then enlarge with a cubic filter
  let g = h; for (let q = 0; q < 2; q++) { const h = g; g = new Float32Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = Math.max(0, i - 1), b = Math.min(W - 1, i + 1), c = Math.max(0, j - 1) * W, d = Math.min(H - 1, j + 1) * W, e = j * W; g[e + i] = h[e + i] * .4 + (h[e + a] + h[e + b] + h[c + i] + h[d + i]) * .15; } }
  const out = new Float32Array(TW * TH), B = f => [(1 - f) ** 3 / 6, (3 * f ** 3 - 6 * f * f + 4) / 6, (-3 * f ** 3 + 3 * f * f + 3 * f + 1) / 6, f ** 3 / 6];
  for (let j = 0; j < TH; j++) { const y = (j + .5) / 2 - .5, y0 = Math.floor(y), by = B(y - y0); for (let i = 0; i < TW; i++) { const x = (i + .5) / 2 - .5, x0 = Math.floor(x), bx = B(x - x0); let s = 0; for (let q = 0; q < 4; q++) { const r = cl(y0 - 1 + q, 0, H - 1) * W; let l = 0; for (let p = 0; p < 4; p++) l += bx[p] * g[r + cl(x0 - 1 + p, 0, W - 1)]; s += l * by[q]; } out[j * TW + i] = s * 10; } }
  // how open each place is to the sky: its height against the mean height around it
  const ao = new Float32Array(TW * TH); for (const [rad, k] of [[10, .55], [42, .3]]) { let s = out; for (const [st, len, other] of [[1, TW, TH], [TW, TH, TW]]) { const d = new Float32Array(TW * TH), os = st === 1 ? TW : 1; for (let o = 0; o < other; o++) { let sum = 0; const b0 = o * os; for (let i = -rad; i <= rad; i++) sum += s[b0 + cl(i, 0, len - 1) * st]; for (let i = 0; i < len; i++) { d[b0 + i * st] = sum / (2 * rad + 1); sum += s[b0 + cl(i + rad + 1, 0, len - 1) * st] - s[b0 + cl(i - rad, 0, len - 1) * st]; } } s = d; } for (let i = 0; i < ao.length; i++) ao[i] += (out[i] - s[i]) * k; }
  for (let i = 0; i < ao.length; i++) ao[i] = cl(.78 + ao[i], .25, 1.15);
  // each plot: its lowest and highest place, and points on its contour lines in the order in which the line burns
  const plots = Array.from({ length: 8 }, (_, p) => { const x0 = (p % 4) * 320, z0 = (p >> 2) * 320, at = (u, v) => out[(z0 + cl(Math.round(v * 320), 0, 319)) * TW + x0 + cl(Math.round(u * 320), 0, 319)]; let lo = 99, hi = -99; for (let v = 0; v < 1; v += .02) for (let u = 0; u < 1; u += .02) { const q = at(u, v); lo = Math.min(lo, q); hi = Math.max(hi, q); }
    lo -= .02; const k = 11 / (hi - lo), pts = []; for (let n = 0; n < 24000 && pts.length < 260; n++) { const u = .03 + rnd() * .94, v = .03 + rnd() * .94, c = (at(u, v) - lo) * k, L = Math.round(c); if (Math.abs(c - L) < .05) pts.push([u, v, order(L, u, v)]); } return { lo, k, pts }; });
  const strata = Array.from({ length: model.layers }, (_, l) => { const w = model.w[l + ".up"]; let s = 0; for (const x of w) s += x * x; return Math.sqrt(s / w.length); });
  return { h: out, ao, plots, strata };
}
export const order = (L, u, v) => { const q = Math.atan2(v - .5, u - .5) / 6.2831853 + .5 + L * .381966; return q - Math.floor(q); };
