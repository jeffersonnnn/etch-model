// Etch a Model engine: decodes an .etch file and runs the model. Plain JavaScript, no dependencies.
// Written to Bitcoin once. Every model page loads it by inscription ID.

// ---------- entropy decoder (the mirror of packages/press/etchpress/coder.py, integer maths only) ----------
const N = 6, SLOTS = 1024, UN = 14, NODES = 2 + UN + 24, KINDS = 10, LR = 10;
const SQ = new Int32Array(4096), ST = new Int32Array(4096).fill(2047), DT = new Int32Array(256);
{
  const t = [1, 2, 3, 6, 10, 16, 27, 45, 73, 120, 194, 310, 488, 747, 1101, 1546, 2047, 2549, 2994, 3348, 3607, 3785, 3901, 3975, 4022, 4050, 4068, 4079, 4085, 4089, 4092, 4093, 4094];
  for (let i = 0; i < 4096; i++) {
    const d = Math.min(i - 2048, 2047), w = d & 127, j = (d >> 7) + 16;
    SQ[i] = (t[j] * (128 - w) + t[Math.min(j + 1, 32)] * w + 64) >> 7;
  }
  for (let x = -2047, p = 0; x < 2048; x++) { const v = SQ[x + 2048]; for (let k = p; k <= v; k++) ST[k] = x; p = Math.max(p, v + 1); }
  for (let n = 0; n < 256; n++) DT[n] = Math.floor(131072 / (2 * n + 3));
}
const mk = (nodes, slots) => ({ slots, p: new Uint16Array(nodes * N * slots).fill(32768), n: new Uint8Array(nodes * N * slots), w: new Int32Array(nodes * N).fill(22000) });

class Decoder {
  constructor(b) {
    this.b = b; this.lo = 0; this.hi = 0xffffffff; this.i = 4;
    this.x = ((b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3]) >>> 0;
    this.m = mk(KINDS * NODES, SLOTS); this.s = new Int32Array(N);
  }
  bit(m, node, cx, limit) {
    const { p, n, w, slots } = m, s = this.s, wo = node * N;
    let dot = 0;
    for (let i = 0; i < N; i++) { const q = ST[p[(wo + i) * slots + cx[i]] >> 4]; s[i] = q; dot += q * w[wo + i]; }
    dot = Math.floor(dot / 65536); dot = dot > 2047 ? 2047 : dot < -2047 ? -2047 : dot;
    let px = SQ[dot + 2048]; px = px < 1 ? 1 : px > 4095 ? 4095 : px;
    const r = this.hi - this.lo, mid = this.lo + (r >>> 12) * px + (((r & 4095) * px) >>> 12), b = this.x <= mid ? 1 : 0;
    if (b) this.hi = mid; else this.lo = mid + 1;
    while (((this.lo ^ this.hi) & 0xff000000) === 0) {
      this.lo = (this.lo << 8) >>> 0; this.hi = ((this.hi << 8) | 255) >>> 0;
      this.x = ((this.x << 8) | (this.i < this.b.length ? this.b[this.i] : 0)) >>> 0; this.i++;
    }
    const err = ((b << 12) - px) * LR;
    for (let i = 0; i < N; i++) {
      w[wo + i] += (s[i] * err + 32768) >> 16;
      const k = (wo + i) * slots + cx[i];
      p[k] += Math.floor(((b ? 65535 : 0) - p[k]) * DT[n[k]] / 65536);
      if (n[k] < limit) n[k]++;
    }
    return b;
  }
  tensor(R, C, kind) {
    const out = new Int32Array(R * C), col = new Int32Array(C).fill(8), cx = new Int32Array(N), sg = new Int32Array(N), K = kind * NODES, m = this.m;
    const lv = v => v < 12 ? v >> 1 : v < 32 ? 6 + ((v - 12) >> 2) : v < 64 ? 11 + ((v - 32) >> 4) : v < 128 ? 13 : v < 320 ? 14 : 15;
    const c3 = v => v < 0 ? (v < -3 ? 3 : -v) : v > 3 ? 3 : v, sn = v => v > 0 ? 1 : v < 0 ? 2 : 0;
    for (let r = 0, o = 0; r < R; r++) {
      let row = 8, a1 = 0, a2 = 0, s1 = 0;
      for (let c = 0; c < C; c++, o++) {
        const up = r > 0 ? out[o - C] : 0, u2 = r > 1 ? out[o - 2 * C] : 0;
        const qr = lv(row), qc = lv(col[c]), m1 = a1 > 3 ? 3 : a1, m2 = a2 > 3 ? 3 : a2, mu = c3(up), m3 = c3(u2);
        cx[0] = qr * 16 + qc; cx[1] = m1 * 64 + m2 * 16 + mu * 4 + m3; cx[2] = qr * 16 + m1 * 4 + m2; cx[3] = qc * 16 + mu * 4 + m3;
        cx[4] = lv((row + col[c]) >> 1) * 4 + Math.min(m1 + mu, 3); cx[5] = C > 1 ? Math.min(Math.floor(c * 1024 / C), 1023) : Math.min(r, 1023);
        let a = 0;
        if (this.bit(m, K, cx, 250)) {
          const su = sn(up);
          sg[0] = 0; sg[1] = s1; sg[2] = su; sg[3] = s1 * 3 + su; sg[4] = cx[5]; sg[5] = sn(u2);
          const neg = this.bit(m, K + 1, sg, 250);
          a = 1;
          while (a < UN && this.bit(m, K + 1 + a, cx, 250)) a++;
          if (a === UN) {
            let nb = 0, y = 1;
            while (this.bit(m, K + 2 + UN + Math.min(nb, 11), sg, 60)) nb++;
            for (let j = nb - 1; j >= 0; j--) y = y * 2 + this.bit(m, K + 2 + UN + 12 + Math.min(j, 11), sg, 60);
            a = y + UN - 1;
          }
          out[o] = neg ? -a : a; s1 = neg ? 2 : 1;
        } else s1 = 0;
        a2 = a1; a1 = a;
        const z = Math.min(a, 40) * 16;
        row += (z - row + 4) >> 3; col[c] += (z - col[c] + 2) >> 2;
      }
    }
    return out;
  }
  bytes(n) {
    const m = this.bm ||= mk(8, 65536), d = new Uint8Array(n), cx = new Int32Array(N), h = [];
    for (let i = 0; i < n; i++) {
      const a = d[i - 1] || 0, b = d[i - 2] || 0, c = d[i - 3] || 0, e = d[i - 4] || 0;
      h[0] = 0; h[1] = a + 1; h[2] = a * 271 + b * 37 + 11; h[3] = a * 577 + b * 101 + c * 13 + 5; h[4] = a * 811 + b * 211 + c * 59 + e * 7 + 3; h[5] = b + 300;
      let y = 1;
      for (let j = 0; j < 8; j++) { for (let q = 0; q < N; q++) cx[q] = (h[q] * 8191 + y * 127) & 65535; y = y * 2 + this.bit(m, j, cx, 60); }
      d[i] = y;
    }
    return d;
  }
}

// ---------- tokenizer: a list of byte strings in merge order ----------
const enc = new TextEncoder(), SPLIT = /'s|'t|'re|'ve|'m|'ll|'d| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+/gu;
const key = (b, i = 0, j = b.length) => { let s = ""; for (; i < j; i++) s += String.fromCharCode(b[i]); return s; };

class Tokenizer {
  constructor(lens, text, mode, bos, eos) {
    Object.assign(this, { mode, bos, eos }); this.t = []; this.r = new Map();
    let o = 0;
    lens.forEach((n, i) => { const b = text.slice(o, o + n); o += n; this.t.push(b); const k = key(b); if (n && (!this.r.has(k) || (mode === 0 && n === 1))) this.r.set(k, i); });
  }
  merge(s, out) {
    const p = [];
    if (this.mode) for (const b of enc.encode(s)) p.push(String.fromCharCode(b));
    else for (const ch of s) { const b = enc.encode(ch), k = key(b); if (this.r.has(k)) p.push(k); else for (const x of b) p.push(String.fromCharCode(x)); }
    for (;;) {
      let best = 1 / 0, at = -1;
      for (let i = 0; i + 1 < p.length; i++) { const r = this.r.get(p[i] + p[i + 1]); if (r < best) { best = r; at = i; } }
      if (at < 0) break;
      p.splice(at, 2, p[at] + p[at + 1]);
    }
    for (const k of p) if (this.r.has(k)) out.push(this.r.get(k));
  }
  encode(s) {
    const out = this.bos >= 0 ? [this.bos] : [];
    if (s) for (const [w] of (this.mode ? s.matchAll(SPLIT) : (" " + s).matchAll(/ ?[^ ]+| +/g))) this.merge(w, out);
    return out;
  }
}

// ---------- model ----------
const dot = (w, o, x, n) => {
  let a = 0, b = 0, c = 0, d = 0, i = 0;
  for (; i + 3 < n; i += 4) { a += w[o + i] * x[i]; b += w[o + i + 1] * x[i + 1]; c += w[o + i + 2] * x[i + 2]; d += w[o + i + 3] * x[i + 3]; }
  for (; i < n; i++) a += w[o + i] * x[i];
  return a + b + c + d;
};

export class Model {
  static async decode(b, progress) {
    if (key(b, 0, 5) !== "ETCH\x01") throw Error("not an .etch file");
    const v = [], gpt = b[5] === 1, fl = b[6]; let p = 7;
    for (let i = 0; i < 10; i++) { let x = 0, s = 0, q; do { q = b[p++]; x += (q & 127) * 2 ** s; s += 7; } while (q > 127); v.push(x); }
    const f = new DataView(b.buffer, b.byteOffset + p, 8), m = new Model(); p += 8;
    const [vocab, dim, hidden, layers, heads, kv, seq] = v, hd = dim / heads, hh = heads * hd, kk = kv * hd, w = {};
    Object.assign(m, { gpt, vocab, dim, hidden, layers, heads, kv, seq, hd, w, eps: f.getFloat32(0, true), theta: f.getFloat32(4, true), tied: fl & 1, act: fl >> 1 & 1 });
    const d = new Decoder(b.subarray(p)), lens = d.bytes(vocab);
    m.tok = new Tokenizer(lens, d.bytes(v[9]), fl >> 2 & 1, v[7] - 1, v[8] - 1);
    const L = [["emb", vocab, dim, 1]];
    if (gpt) L.push(["pos", seq, dim, 2]);
    for (let i = 0; i < layers; i++) {
      const a = (n, r, c, k) => L.push([i + "." + n, r, c, k]);
      a("q", hh, dim, 3); a("k", kk, dim, 3); a("v", kk, dim, 4); a("o", dim, hh, 5);
      if (!gpt) a("gate", hidden, dim, 6);
      a("up", hidden, dim, 6); a("down", dim, hidden, 7); a("n1", 0, dim, 8); a("n2", 0, dim, 8);
      if (gpt) for (const [n, c] of [["n1b", dim], ["n2b", dim], ["qb", hh], ["kb", kk], ["vb", kk], ["ob", dim], ["upb", hidden], ["downb", dim]]) a(n, 0, c, 9);
    }
    L.push(["norm", 0, dim, 8]); if (gpt) L.push(["normb", 0, dim, 9]); if (!m.tied) L.push(["head", vocab, dim, 1]);
    const total = L.reduce((s, [, r, c]) => s + (r || 1) * c, 0); let done = 0, last = Date.now();
    m.params = total;
    const one = () => d.tensor(1, 1, 0)[0], sum = n => { const x = d.tensor(n, 1, 0); for (let i = 1; i < n; i++) x[i] += x[i - 1]; return x; };
    for (const [n, r, c, k] of L) {
      const e = one(), out = w[n] = new Float32Array((r || 1) * c);
      if (!r) { const mean = one(), q = d.tensor(1, c, k), s = 2 ** (e / 4); for (let i = 0; i < c; i++) out[i] = (q[i] + mean) * s; }
      else {
        const R = sum(r), C = sum(c), q = d.tensor(r, c, k);
        for (let i = 0, o = 0; i < r; i++) for (let j = 0; j < c; j++, o++) out[o] = q[o] && q[o] * 2 ** ((e + R[i] + C[j]) / 4);
      }
      done += out.length;
      if (progress && (Date.now() - last > 40 || done === total)) { progress(done / total, n); await new Promise(r => setTimeout(r)); last = Date.now(); }
    }
    m.ctx = Math.min(seq, 1024); m.reset();
    return m;
  }
  reset() { this.n = 0; this.K = []; this.V = []; for (let i = 0; i < this.layers; i++) { this.K.push(new Float32Array(this.ctx * this.kv * this.hd)); this.V.push(new Float32Array(this.ctx * this.kv * this.hd)); } }
  norm(x, n) {
    const g = this.w[n], b = this.w[n + "b"], D = this.dim, y = new Float32Array(D); let m = 0, s = 0;
    if (b) { for (let i = 0; i < D; i++) m += x[i]; m /= D; }
    for (let i = 0; i < D; i++) s += (x[i] - m) ** 2;
    s = 1 / Math.sqrt(s / D + this.eps);
    for (let i = 0; i < D; i++) y[i] = (x[i] - m) * s * g[i] + (b ? b[i] : 0);
    return y;
  }
  lin(n, x, r) { const w = this.w[n], b = this.gpt && this.w[n + "b"], c = x.length, y = new Float32Array(r); for (let i = 0; i < r; i++) y[i] = dot(w, i * c, x, c) + (b ? b[i] : 0); return y; }
  // One token in, the scores of the next token out (or nothing when quiet).
  step(id, quiet) {
    const { dim, hd, heads, kv, gpt, w, hidden } = this, t = this.n++, x = w.emb.slice(id * dim, id * dim + dim), rep = heads / kv;
    if (gpt) for (let i = 0; i < dim; i++) x[i] += w.pos[t * dim + i];
    const rot = (a, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < hd; i += 2) { const f = t / this.theta ** (i / hd), c = Math.cos(f), s = Math.sin(f), o = j * hd + i, u = a[o], v = a[o + 1]; a[o] = u * c - v * s; a[o + 1] = u * s + v * c; } };
    for (let l = 0; l < this.layers; l++) {
      const p = l + ".", KW = kv * hd, K = this.K[l], V = this.V[l];
      let h = this.norm(x, p + "n1");
      const q = this.lin(p + "q", h, heads * hd), k = this.lin(p + "k", h, KW), v = this.lin(p + "v", h, KW), a = new Float32Array(heads * hd);
      if (!gpt) { rot(q, heads); rot(k, kv); }
      K.set(k, t * KW); V.set(v, t * KW);
      const sc = new Float32Array(t + 1);
      for (let j = 0; j < heads; j++) {
        const g = Math.floor(j / rep) * hd, qj = q.subarray(j * hd, j * hd + hd); let mx = -1 / 0, z = 0;
        for (let i = 0; i <= t; i++) { const s = dot(K, i * KW + g, qj, hd) / Math.sqrt(hd); sc[i] = s; if (s > mx) mx = s; }
        for (let i = 0; i <= t; i++) z += sc[i] = Math.exp(sc[i] - mx);
        for (let i = 0; i <= t; i++) { const s = sc[i] / z, o = i * KW + g; for (let e = 0; e < hd; e++) a[j * hd + e] += s * V[o + e]; }
      }
      let y = this.lin(p + "o", a, dim);
      for (let i = 0; i < dim; i++) x[i] += y[i];
      h = this.norm(x, p + "n2");
      const u = this.lin(p + "up", h, hidden);
      if (gpt) for (let i = 0; i < hidden; i++) u[i] = this.act ? u[i] * 0.5 * (1 + erf(u[i] / Math.SQRT2)) : 0.5 * u[i] * (1 + Math.tanh(Math.sqrt(2 / Math.PI) * (u[i] + 0.044715 * u[i] ** 3)));
      else { const g = this.lin(p + "gate", h, hidden); for (let i = 0; i < hidden; i++) u[i] *= g[i] / (1 + Math.exp(-g[i])); }
      y = this.lin(p + "down", u, dim);
      for (let i = 0; i < dim; i++) x[i] += y[i];
    }
    if (quiet) return;
    const h = this.norm(x, "norm"), W = w.head || w.emb, o = new Float32Array(this.vocab);
    for (let i = 0; i < this.vocab; i++) o[i] = dot(W, i * dim, h, dim);
    return o;
  }
  // Streams text pieces. Options: max, temp, topP, seed, signal.
  async *generate(prompt, { max = 256, temp = 0.8, topP = 0.9, seed = Date.now(), signal } = {}) {
    let ids = this.tok.encode(prompt), s = seed >>> 0, first = !prompt && !this.tok.mode, logits, last = Date.now();
    const rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    if (!ids.length) ids = [0];
    const feed = a => { this.reset(); a = a.slice(-Math.floor(this.ctx / 2)); a.forEach((id, i) => { logits = this.step(id, i < a.length - 1); }); };
    feed(ids);
    const dec = new TextDecoder();
    for (let c = 0; c < max; c++) {
      let id = 0;
      if (temp <= 0) { for (let i = 1; i < logits.length; i++) if (logits[i] > logits[id]) id = i; }
      else {
        let mx = -1 / 0, z = 0; for (const v of logits) if (v > mx) mx = v;
        const p = logits.map(v => Math.exp((v - mx) / temp)); for (const v of p) z += v;
        const o = [...p.keys()].filter(i => p[i] > z * 1e-5).sort((a, b) => p[b] - p[a]); let cum = 0, n = 0;
        while (n < o.length && cum < topP * z) cum += p[o[n++]];
        let r = rnd() * cum; id = o[0]; for (let i = 0; i < n; i++) { r -= p[o[i]]; if (r <= 0) { id = o[i]; break; } }
      }
      if (id === this.tok.bos || id === this.tok.eos) return;
      ids.push(id);
      let b = this.tok.t[id]; if (first && b[0] === 32) b = b.subarray(1); first = false;
      yield dec.decode(b, { stream: true });
      if (Date.now() - last > 12) { await new Promise(r => setTimeout(r)); last = Date.now(); }
      if (signal?.aborted) return;
      if (this.n >= this.ctx) feed(ids); else logits = this.step(id);
    }
  }
}
function erf(x) { const t = 1 / (1 + 0.3275911 * Math.abs(x)), y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x < 0 ? -y : y; }
