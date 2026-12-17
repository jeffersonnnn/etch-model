// Off the page thread: bakes the bird into 3D textures, lays threads and bubbles from the real weights, hashes, writes stories.
import { Model } from "../shared/engine.js"; import { bird, BOX, SEEDS, N } from "./bird.js";
const hex = async b => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))].map(x => x.toString(16).padStart(2, "0")).join("");
const fb = new Float32Array(1), ib = new Uint32Array(fb.buffer); // half floats for the GPU
const half = v => { fb[0] = v; const x = ib[0], s = x >>> 16 & 32768, e = (x >>> 23 & 255) - 112; return e <= 0 ? s : s | e << 10 | x >>> 13 & 1023; };
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), R = .06;

function bake(model, vox, K) {
  const { min, max } = BOX, n = [0, 1, 2].map(k => Math.ceil((max[k] - min[k]) / vox)), [X, Y, Z] = n, sz = n.map(v => v * vox), S = new Float32Array(X * Y * Z), id = (i, j, k) => (k * Y + j) * X + i, at = (i, k) => min[k] + (i + .5) * vox;
  // coarse pass first, fine only near the surface
  const C = 4, cx = Math.ceil(X / C) + 1, cy = Math.ceil(Y / C) + 1, cz = Math.ceil(Z / C) + 1, co = new Float32Array(cx * cy * cz);
  for (let k = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) co[(k * cy + j) * cx + i] = bird(at(i * C, 0), at(j * C, 1), at(k * C, 2));
  const tri = (f, a, b, x, y, z) => { const i = Math.min(a - 2, x | 0), j = Math.min(b - 2, y | 0), k = z | 0, u = x - i, v = y - j, w = z - k, o = (k * b + j) * a + i, q = p => (f[p] * (1 - u) + f[p + 1] * u) * (1 - v) + (f[p + a] * (1 - u) + f[p + a + 1] * u) * v; return q(o) * (1 - w) + q(o + a * b) * w; };
  for (let k = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { const c = tri(co, cx, cy, i / C, j / C, Math.min(cz - 1.001, k / C)); S[id(i, j, k)] = Math.abs(c) > .1 ? c : bird(at(i, 0), at(j, 1), at(k, 2)); }
  const sd = (x, y, z) => tri(S, X, Y, cl((x - min[0]) / vox - .5, 0, X - 1.01), cl((y - min[1]) / vox - .5, 0, Y - 1.01), cl((z - min[2]) / vox - .5, 0, Z - 1.01));

  // threads: K lines run from the tail to the beak. Two rows of real weights bend each one.
  const P = [[-1.2, .93], [-.86, .765], [-.5, .63], [-.15, .56], [.14, .6], [.35, .78], [.5, .97], [.7, 1.035], [.92, 1.005]], J = 56, cen = s => { const u = s * (P.length - 1), i = Math.min(P.length - 2, u | 0), t = u - i, g = k => P[cl(k, 0, P.length - 1)], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); return [0, 1].map(m => .5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t * t + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t ** 3)); };
  const wq = model.w["0.q"], wu = model.w["1.up"], norm = a => { const s = [...a].map(Math.abs).sort((x, y) => x - y); return s[Math.floor(s.length * .97)] || 1; }, nq = norm(wq), nu = norm(wu), curve = (a, m, row, u) => { const o = row * 64 % (a.length - 64), x = u * 11, i = x | 0, t = x - i, q = t * t * (3 - 2 * t); return cl((a[o + i * 5] * (1 - q) + a[o + i * 5 + 5] * q) / m, -1, 1); };
  const V = new Uint8Array(X * Y * Z * 4), H = new Uint8Array(X * Y * Z * 4), best = new Float32Array(X * Y * Z).fill(R); for (let i = 0; i < V.length; i += 4) V[i] = V[i + 1] = V[i + 2] = 128, V[i + 3] = 255;
  const line = (a, b, s0, s1, t) => { const lo = [0, 1, 2].map(k => Math.max(0, Math.floor((Math.min(a[k], b[k]) - R - min[k]) / vox - .5))), hi = [0, 1, 2].map(k => Math.min(n[k] - 1, Math.ceil((Math.max(a[k], b[k]) + R - min[k]) / vox - .5))), d = [0, 1, 2].map(k => b[k] - a[k]), L = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1e-9;
    for (let k = lo[2]; k <= hi[2]; k++) for (let j = lo[1]; j <= hi[1]; j++) for (let i = lo[0]; i <= hi[0]; i++) { const px = at(i, 0) - a[0], py = at(j, 1) - a[1], pz = at(k, 2) - a[2], h = cl((px * d[0] + py * d[1] + pz * d[2]) / L), vx = d[0] * h - px, vy = d[1] * h - py, vz = d[2] * h - pz, q = Math.sqrt(vx * vx + vy * vy + vz * vz), o = id(i, j, k); if (q < best[o]) { best[o] = q; const m = o * 4; V[m] = 128 + vx / R * 127; V[m + 1] = 128 + vy / R * 127; V[m + 2] = 128 + vz / R * 127; V[m + 3] = q / R * 255; H[m] = (s0 + (s1 - s0) * h) * 255; H[m + 1] = t * 255; } } };
  const pts = []; for (let t = 0; t < K; t++) { const th0 = t * 2.39996, f = Math.sqrt((t + .6) / K) * .84, row = []; for (let j = 0; j <= J; j++) { const s = j / J, [x, y] = cen(s), [x2, y2] = cen(Math.min(1, s + .01)), [x1, y1] = cen(Math.max(0, s - .01)), l = Math.hypot(x2 - x1, y2 - y1), nx = -(y2 - y1) / l, ny = (x2 - x1) / l, th = th0 + .75 * curve(wq, nq, t * 2, s) + s * 1.1, dx = nx * Math.cos(th), dy = ny * Math.cos(th), dz = Math.sin(th);
      let r = 0; while (r < .62 && sd(x + dx * r, y + dy * r, dz * r) < -.028) r += .012; const q = r * cl(f * (1 + .42 * curve(wu, nu, t * 2 + 1, s)), .02, .93); row.push([x + dx * q, y + dy * q, dz * q]); } for (let m = 0; m < 2; m++) for (let j = 1; j < J; j++) row[j] = row[j].map((v, k) => (row[j - 1][k] + 2 * v + row[j + 1][k]) / 4); pts.push(row); }
  pts.forEach((r, t) => { const a = t % 4 ? 2 + (t * 7) % 15 : 0, z = J - (t % 3 ? (t * 5) % 9 : 0); for (let j = a; j < z; j++) line(r[j], r[j + 1], j / J, (j + 1) / J, (t * .618) % 1); });
  for (let t = 0, c = 0; t < K && c < K * 1.6; t++) for (let j = 17; j < J - 10; j += 6) { if (Math.abs(wq[(t * 64 + j) % wq.length]) < nq * .35) continue; let b = 9, m = -1; for (let q = 0; q < K; q++) if (q !== t) { const d = Math.hypot(...pts[t][j].map((v, k) => v - pts[q][j + 3][k])); if (d < b && d > .05) b = d, m = q; } if (m >= 0 && b < .24) line(pts[t][j], pts[m][j + 3], j / J, (j + 3) / J, (t * .618) % 1), c++; }

  // bubbles: the largest weights of the word table
  const E = model.w.emb, ne = norm(E), B = new Float32Array(X * Y * Z).fill(.08), big = [...E.keys()].filter(i => Math.abs(E[i]) > ne * .9).slice(0, 900); let made = 0;
  for (const i of big) { if (made >= 230) break; const a = (i * .754877) % 1, b = (i * .569840) % 1, s = .04 + .9 * a, [x, y] = cen(s), th = b * 6.283, f = Math.sqrt((i * .4356) % 1); let r = 0; while (r < .6 && sd(x - Math.cos(th) * r * .5, y + Math.cos(th) * r * .86, Math.sin(th) * r) < -.05) r += .015; const c = [x - Math.cos(th) * r * f * .5, y + Math.cos(th) * r * f * .86, Math.sin(th) * r * f], q = .007 + .017 * cl((Math.abs(E[i]) / ne - .9) / 1.1) ** 1.4; if (sd(...c) > -.04) continue; made++;
    const lo = c.map((v, k) => Math.max(0, Math.floor((v - .1 - min[k]) / vox))), hi = c.map((v, k) => Math.min(n[k] - 1, Math.ceil((v + .1 - min[k]) / vox))); for (let k = lo[2]; k <= hi[2]; k++) for (let j = lo[1]; j <= hi[1]; j++) for (let l = lo[0]; l <= hi[0]; l++) { const d = Math.hypot(at(l, 0) - c[0], at(j, 1) - c[1], at(k, 2) - c[2]) - q, o = id(l, j, k); if (d < B[o]) B[o] = d; } }
  const SB = new Uint16Array(X * Y * Z * 2); for (let i = 0; i < S.length; i++) SB[i * 2] = half(S[i]), SB[i * 2 + 1] = half(B[i]);

  // pieces: cutting planes, bounds and the outline that gets etched (a distance field, plus the order in which it is drawn)
  const cell = (m, x, y, z) => { let b = -9; const s = SEEDS[m]; for (let q = 0; q < N; q++) if (q !== m) { const t = SEEDS[q], dx = t[0] - s[0], dy = t[1] - s[1], dz = t[2] - s[2], l = Math.hypot(dx, dy, dz); b = Math.max(b, ((x - (s[0] + t[0]) / 2) * dx + (y - (s[1] + t[1]) / 2) * dy + (z - (s[2] + t[2]) / 2) * dz) / l); } return b; };
  const lo = SEEDS.map(() => [9, 9, 9]), hi = SEEDS.map(() => [-9, -9, -9]), vol = new Float32Array(N);
  for (let k = 0; k < Z; k += 2) for (let j = 0; j < Y; j += 2) for (let i = 0; i < X; i += 2) if (S[id(i, j, k)] < .01) { const p = [at(i, 0), at(j, 1), at(k, 2)]; let m = 0, b = 9; SEEDS.forEach((s, q) => { const d = Math.hypot(p[0] - s[0], p[1] - s[1], p[2] - s[2]); if (d < b) b = d, m = q; }); vol[m]++; p.forEach((v, q) => { lo[m][q] = Math.min(lo[m][q], v - .03); hi[m][q] = Math.max(hi[m][q], v + .03); }); }
  const pieces = SEEDS.map((s, m) => ({ lo: lo[m], hi: hi[m], vol: vol[m], planes: SEEDS.filter((_, q) => q !== m).map(t => { const d = t.map((v, k) => v - s[k]), l = Math.hypot(...d), nn = d.map(v => v / l); return [...nn, nn.reduce((a, v, k) => a + v * (t[k] + s[k]) / 2, 0)]; }) })); pieces.push({ lo: min, hi: [max[0], max[1], max[2]], planes: [] });
  const T = 160, tile = new Uint8Array(T * 3 * T * 3 * 2), ext = [];
  pieces.forEach((p, m) => { const c = p.lo.map((v, k) => (v + p.hi[k]) / 2), e = Math.max(p.hi[0] - p.lo[0], p.hi[1] - p.lo[1]) / 2 * 1.16, M = new Uint8Array(T * T); ext.push(e);
    for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { const x = c[0] + ((i + .5) / T * 2 - 1) * e, y = c[1] + ((j + .5) / T * 2 - 1) * e; for (let z = p.lo[2]; z <= p.hi[2]; z += .022) if (x > min[0] && x < max[0] && y > min[1] && y < max[1] && sd(x, y, z) < 0 && (m === N || cell(m, x, y, z) < 0)) { M[j * T + i] = 1; break; } }
    const edge = []; for (let j = 1; j < T - 1; j++) for (let i = 1; i < T - 1; i++) { const o = j * T + i; if (M[o] && !(M[o - 1] && M[o + 1] && M[o - T] && M[o + T])) edge.push([i, j]); }
    let f = new Float32Array(T * T); for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { let b = 1e9; for (const q of edge) { const d = (q[0] - i) ** 2 + (q[1] - j) ** 2; if (d < b) b = d; } f[j * T + i] = (M[j * T + i] ? -1 : 1) * (Math.sqrt(b) + (M[j * T + i] ? .5 : -.5)); }
    for (let w = 0; w < 2; w++) { const g = f.slice(); for (let j = 1; j < T - 1; j++) for (let i = 1; i < T - 1; i++) { const o = j * T + i; g[o] = (f[o] * 4 + f[o - 1] * 2 + f[o + 1] * 2 + f[o - T] * 2 + f[o + T] * 2 + f[o - T - 1] + f[o - T + 1] + f[o + T - 1] + f[o + T + 1]) / 16; } f = g; }
    const ox = m % 3 * T, oy = Math.floor(m / 3) * T; for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { const o = ((oy + j) * T * 3 + ox + i) * 2; tile[o] = cl(128 + f[j * T + i] * 8, 0, 255); tile[o + 1] = ((Math.atan2(j - T / 2, i - T / 2) / 6.28319 + 1.25) % 1) * 255; } });
  return { n, sz, SB, V, H, pieces, tile, T, ext, threads: K, bubbles: made };
}

let model, raw, run = 0; const piece = i => raw.slice(Math.floor(raw.length * i / N), Math.floor(raw.length * (i + 1) / N));
onmessage = async ({ data: d }) => {
  if (d.init) {
    raw = new Uint8Array(await (await fetch("../shared/bird.etch")).arrayBuffer()); model = await Model.decode(raw.slice());
    const hashes = []; for (let i = 0; i < N; i++) hashes.push(await hex(piece(i))); postMessage({ ready: 1, hashes });
    if (d.scene) { const t = Date.now(), b = bake(model, d.mobile ? .021 : .0145, d.mobile ? 38 : 56); postMessage({ bake: b, ms: Date.now() - t }, [b.SB.buffer, b.V.buffer, b.H.buffer, b.tile.buffer]); }
  } else if (d.tamper !== undefined) { const p = piece(d.tamper); p[p.length >> 1] ^= 1; postMessage({ tampered: d.tamper, hash: await hex(p) }); }
  else if (d.prompt !== undefined) {
    const id = ++run; let buf = "", n = 0, words = 0;
    for await (const t of model.generate(d.prompt, { max: 150, temp: .35, topP: .9, seed: d.seed })) {
      if (id !== run) return; if (/[<>\[\]\t_\ufffd|{}~^#*=\\/@$%&+]/.test(t)) break; // a bad symbol ends the story
      buf += t; words += /^\s/.test(t); if (words > 40 && /[.!?]"?$/.test(buf.trimEnd())) break;
      if (++n % 6 === 0) { postMessage({ id, rid: d.id, text: buf }); buf = ""; await new Promise(r => setTimeout(r)); }
    }
    if (id === run) postMessage({ rid: d.id, text: buf, done: 1 });
  }
};
export { bake };
