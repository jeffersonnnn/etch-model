// The tray. One renderer, one feather. Each section gives a "state" (a list of trays, strips, lines and panes) and this file draws it.
import { QUAD, CAUST_V, CAUST_F, PAPER, STRIP_V, STRIP, SIGN, SHADE, COPY, GLASS } from "./glsl.js";
export const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const io = x => { x = cl(x); return x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2; }, outC = x => 1 - (1 - cl(x)) ** 3;
const settle = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.exp(-6.5 * x) * Math.cos(9 * x) * (1 - x); // slow in, small overshoot, rest
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
export const COL = { dry: "#cbbfe0", wet: "#8fb3c6", night: "#14343f", ink: "#0f2a33", light: "#fff0a8", glow: "#f3e3a4", bad: "#d63a18" };
const AS = 4.1881, NOCLIP = [-1e4, -1e4, 3e4, 3e4];

export async function createScene(cv, { small, reduced, fibres }) {
  const gl = cv.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "default", preserveDrawingBuffer: false }); if (!gl) throw Error("no WebGL2");
  const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.bindAttribLocation(p, 0, "a"); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(p, i); u[k.name.replace("[0]", "")] = [gl.getUniformLocation(p, k.name), k.type]; } return { p, u }; };
  let cur; const use = P => { cur = P; gl.useProgram(P.p); }, set = o => { for (const k in o) { const e = cur.u[k]; if (!e) continue; const [l, t] = e, v = o[k]; t === gl.FLOAT ? v.length ? gl.uniform1fv(l, v) : gl.uniform1f(l, v) : t === gl.FLOAT_VEC2 ? gl.uniform2fv(l, v) : t === gl.FLOAT_VEC3 ? gl.uniform3fv(l, v) : t === gl.FLOAT_VEC4 ? gl.uniform4fv(l, v) : gl.uniform1i(l, v); } };
  const P = { cau: prog(CAUST_V, CAUST_F), paper: prog(QUAD, PAPER), strip: prog(STRIP_V, STRIP), sign: prog(STRIP_V, SIGN), shade: prog(STRIP_V, SHADE), copy: prog(QUAD, COPY), glass: prog(STRIP_V, GLASS) };
  const buf = d => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; }, bind = b => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); };
  const quad = buf(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])); const GN = small ? 90 : 130, gv = new Float32Array(GN * GN * 12); { let i = 0; for (let y = 0; y < GN; y++) for (let x = 0; x < GN; x++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 0], [1, 1], [0, 1]]) { gv[i++] = (x + a) / GN; gv[i++] = (y + b) / GN; } } const grid = buf(gv);
  const tex = (src, { rep, pm, mip = true } = {}) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!pm); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); for (const a of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, a, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); if (mip) gl.generateMipmap(gl.TEXTURE_2D); if (aniso && mip) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; };
  const img = async u => { const i = new Image(); i.src = u; await i.decode(); return i; };
  const big = !small && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 4096; const [fi, mi] = await Promise.all([img(big ? "feather.webp" : "feather-s.webp"), img("map.webp")]);
  const tF = tex(fi, { pm: true }), tM = tex(mi), tFib = tex(fibre(fibres), { rep: true }), tS = tex(signature(), { pm: true });
  const target = (w, h, rep) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); for (const a of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, a, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h, del() { gl.deleteTexture(t); gl.deleteFramebuffer(f); } }; };
  const CS = small ? 320 : 512, cau = target(CS, CS, true); let scn, W, H, D;
  const c3 = Object.fromEntries(Object.entries(COL).map(([k, v]) => [k, hex(v)]));
  function size() { W = innerWidth; H = cv.clientHeight || innerHeight; D = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.5); cv.width = Math.round(W * D); cv.height = Math.round(H * D); scn?.del(); scn = target(cv.width, cv.height); }
  size();

  const rip = Array.from({ length: 6 }, () => [0, 0, 9, 0]); let ri = 0, time = 4; const waves = [];
  const bindT = (u, t) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); };

  // draw helpers -------------------------------------------------------------------------------------------------
  const wv = [-1, -1, -1, -1];
  function strip(mode, s) {
    const u0 = s.u0 ?? 0, u1 = s.u1 ?? 1, um = (u0 + u1) / 2, half = (u1 - u0) / 2 * s.L + Math.abs(s.home || 0) + 34, hh = s.L / AS / 2 + 34, c = Math.cos(s.rot || 0), n = Math.sin(s.rot || 0), ex = Math.abs(c) * half + Math.abs(n) * hh, ey = Math.abs(n) * half + Math.abs(c) * hh; let x = s.x + (s.home || 0) / 2 - ex, y = s.y - ey, w = ex * 2, h = ey * 2; if (mode === 0) { w += 50; h += 60; }
    const k = s.clip || NOCLIP, X = Math.max(x, k[0], 0), Y = Math.max(y, k[1], 0), X2 = Math.min(x + w, k[0] + k[2], W), Y2 = Math.min(y + h, k[1] + k[3], H); if (X2 <= X || Y2 <= Y) return;
    const ws = s.waves === true ? wv : s.waves || [-1, -1, -1, -1];
    set({ uMode: mode, uQ: [X, Y, X2 - X, Y2 - Y], uC: [s.x, s.y, um], uRot: [c, n], uU: [u0, u1], uL: s.L, uFlip: s.flip || 1, uShift: s.shift || 0, uLift: s.lift || 0, uAlpha: s.a ?? 1, uStir: s.stir ?? 1, uHome: s.home || 0, uClose: s.close || 0, uRev: s.rev ?? 1, uW: s.w ?? (small ? .65 : .75), uWarm: s.warm || 0, uBad: s.bad || 0, uGlow: s.glow || 0, uWave: ws, uClip: k });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function render(L, scroll) {
    const common = { uT: time, uRip: rip.flat(), uScroll: scroll };
    if (L.trays.length) { // light through the surface
      gl.bindFramebuffer(gl.FRAMEBUFFER, cau.f); gl.viewport(0, 0, CS, CS); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); use(P.cau); bind(grid); set(common);
      for (const [m, d] of [[[1, 0, 0], .0235], [[0, 1, 0], .0250], [[0, 0, 1], .0265]]) { set({ uMask: m, uDepth: d }); gl.drawArrays(gl.TRIANGLES, 0, GN * GN * 6); }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, scn.f); gl.viewport(0, 0, scn.w, scn.h); gl.disable(gl.BLEND); bind(quad); use(P.paper); bindT(0, tFib); bindT(1, cau.t);
    const tr = new Float32Array(24), ts = new Float32Array(24); L.trays.slice(0, 6).forEach((t, i) => { tr.set([t.x, t.y, t.w, t.h], i * 4); ts.set([t.full ?? 1, t.light ?? 1, t.table ?? 0, t.r ?? 20], i * 4); });
    set({ ...common, uRes: [scn.w, scn.h], uDpr: D, tFib: 0, tCau: 1, uN: Math.min(6, L.trays.length), uTray: tr, uTs: ts, uDark: L.dark || [1e7, -1e7, 0, 0], cDry: c3.dry, cWet: c3.wet, cNight: c3.night, cLight: c3.light, cGlow: c3.glow }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const ready = () => { use(P.strip); bindT(0, tF); bindT(1, tM); bindT(2, cau.t); set({ ...common, uVp: [W, H], tF: 0, tM: 1, tCau: 2, uPx: 1 / D, cInk: c3.ink, cLight: c3.light, cBad: c3.bad }); }; ready();
    for (const s of L.lines) if ((s.rev ?? 1) > 0 && (s.a ?? 1) > .004) strip(2, s);
    if (L.sign) { use(P.sign); bindT(0, tS); const r = L.sign.r; set({ ...common, uVp: [W, H], uQ: [r[0] - 12, r[1] - 12, r[2] + 24, r[3] + 24], uR: r, uP: L.sign.p, tS: 0, cInk: c3.ink, cLight: c3.light }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    if (L.panes.length) { use(P.shade); for (const p of L.panes) if (p.a > .01) { set({ uVp: [W, H], uQ: [p.x - 30, p.y - 20, p.w + 80, p.h + 70], uR: [p.x, p.y, p.w, p.h], uA: p.a }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } }
    ready(); for (const s of L.strips) if ((s.a ?? 1) > .004) { strip(0, s); strip(1, s); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.disable(gl.BLEND); use(P.copy); bindT(0, scn.t); set({ tS: 0, uRes: [scn.w, scn.h] }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (L.panes.length) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); use(P.glass); set({ tS: 0, uVp: [W, H], cLight: c3.light, uT2: time }); for (const p of L.panes) if (p.a > .01 && p.x < W && p.x + p.w > 0 && p.y < H && p.y + p.h > 0) { set({ uQ: [p.x - 2, p.y - 2, p.w + 4, p.h + 4], uR: [p.x, p.y, p.w, p.h], uFl: p.fl || 17, uA: p.a, uPow: p.pow ?? .9 }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } }
  }

  // states -------------------------------------------------------------------------------------------------------
  const S = { W: () => W, H: () => H, time: () => time }, st = { hover: [0, 0, 0, 0], bad: -1, badT: 0, parts: [.81, .12, .07], size: .7, drag: 0, filmT: -1 };
  const list = () => ({ trays: [], lines: [], strips: [], panes: [], sign: null, dark: null });
  const tray = (L, r, o = {}) => (L.trays.push({ ...r, ...o }), r);
  const inner = r => [r.x + 9, r.y + 9, r.w - 18, r.h - 18];
  const bob = (k = 0) => ({ dx: Math.sin(time * .31 + k) * 4, dy: Math.sin(time * .47 + k * 2) * 3.2, rot: Math.sin(time * .23 + k) * .006 });
  const fit = (r, k = 1) => Math.min(r.w * 1.0, r.h * AS) * k;

  const states = {
    hero(L, r, p) { tray(L, r, { r: small ? 16 : 26 }); const b = bob(), l = small ? r.w * 1.02 : Math.min(r.w * 1.045, r.h * AS * 1.25); L.strips.push({ x: r.x + r.w / 2 + (small ? 0 : r.w * .012) + b.dx, y: r.y + r.h / 2 + 6 + b.dy * .8, L: l, rot: -.012 + b.rot * .5, waves: true, stir: 1 + st.drag * 1.2, lift: st.drag * .35 }); },
    shrink(L, r, p) {
      tray(L, r); const l = fit(r, .97), k = io(cl((p - .44) / .36)), x = r.x + r.w / 2, y = r.y + r.h / 2, b = bob(2), s = lerp(1, .2664, k); // area goes from 1,056,540 to 75,000
      for (const [z, i] of [[1, 0], [.74, 1], [.48, 2]]) L.lines.push({ x, y, L: l * z, rev: ss(0, .12, 1 - s - (1 - z) * .92 - .015) * 1.0, a: [.85, .34, .24][i] });
      L.strips.push({ x: x + b.dx * (1 - k * .5), y: y + b.dy, L: l * s, rot: b.rot, warm: .2, lift: ss(0, .4, k) * .25, stir: 1 + Math.sin(k * Math.PI) * 2 });
    },
    boxes(L, r, p) {
      tray(L, r, { r: small ? 14 : 20 }); const N = 12, cols = small ? 6 : 12, rows = N / cols, m = small ? 14 : 24, g = small ? 6 : 10, pw = (r.w - m * 2 - g * (cols - 1)) / cols, ph = (r.h - m * 2 - g * (rows - 1)) / rows, q = cl((p - .04) / .86) * (N + 1.2), done = [], clip = inner(r); const l = Math.min(pw * .93 * N, ph * .90 * AS);
      for (let i = 0; i < N; i++) {
        const c = i % cols, w = Math.floor(i / cols), px = r.x + m + c * (pw + g), py = r.y + m + w * (ph + g), k = cl((q - i) / 1.25), go = outC(k), rev = cl((q - i - .85) / .75), b = bob(i * 1.7); done.push(rev);
        const from = r.x + r.w + pw; const x = lerp(from, px + pw / 2, reduced && k > 0 ? 1 : go); const str = { x, y: py + ph / 2, L: l, u0: i / N, u1: (i + 1) / N, clip };
        L.lines.push({ ...str, x: px + pw / 2, rev }); if (k > 0) L.strips.push({ ...str, y: str.y + b.dy * .5 - ss(.5, 1, rev) * 7, x: x + b.dx * .3, lift: .1, stir: .7, rot: b.rot * 2, warm: .35, glow: Math.sin(rev * Math.PI) * .5 });
        L.panes.push({ x: px, y: py, w: pw, h: ph, a: 1, fl: small ? 9 : pw / 6, pow: .95 });
      } st.boxes = done;
    },
    hash(L, r, p) {
      tray(L, r, { table: 1, r: 20 }); const N = 8, l = fit(r, .93), gap = r.w * .0035, x0 = r.x + r.w / 2, y = r.y + r.h / 2, clip = inner(r), at = []; const q = cl((p - .16) / .42) * (N + .6);
      for (let i = 0; i < N; i++) {
        const u0 = i / N, u1 = (i + 1) / N, x = x0 + ((u0 + u1) / 2 - .5) * (l + gap * N), bad = st.bad === i ? ss(0, .45, time - st.badT) : st.was === i ? 1 - ss(0, .5, time - st.badT) : 0, k = settle(cl(q - i)), b = bob(i), sh = bad > 0 && st.bad === i ? Math.sin((time - st.badT) * 34) * Math.exp(-(time - st.badT) * 4) * 7 : 0;
        const ok = k * (1 - bad); at.push(bad > .5 ? -1 : k > .97 ? 1 : 0); L.lines.push({ x, y, L: l, u0, u1, bad, w: .75 + bad * .5 });
        L.strips.push({ x: x + sh, y: y - (1 - ok) * (r.h * .16) * (bad ? 1 : 1) + b.dy * (1 - ok), L: l, u0, u1, shift: bad > .3 ? (i > 3 ? -i / N : (6 - i) / N) : 0, lift: (1 - ok) * .8, warm: .55, stir: .5 + (1 - ok), bad: bad * .25, rot: (1 - ok) * .05 * Math.sin(i * 2.1 + 1), glow: Math.sin(cl(k) * Math.PI) * .35, clip });
      } st.at = at;
    },
    key(L, r, p) {
      tray(L, r, { table: .9, light: .5 }); const k = io(cl((p - .24) / .42)), R = [r.x + r.w * .09, r.y + r.h * .50, r.w * .80, r.w * .80 * .5]; L.sign = { r: R, p: reduced ? 1 : k }; const pt = path(reduced ? 1 : k), l = Math.max(r.h * 1.42, r.w * 1.3), mv = k > 0 && k < 1 ? 1 : 0; const rest = 1 - ss(0, .06, k) + ss(.94, 1, k);
      const rot = 2.28 + Math.sin(k * 40) * .03 * mv + pt[0] * .12, flip = -1, c = Math.cos(rot), n = Math.sin(rot), qx = .4925 * l, qy = (.255 - .5) / AS * l * flip, b = bob(4); const tx = R[0] + pt[0] * R[2] + b.dx * rest, ty = R[1] + pt[1] * R[3] - rest * 12 + b.dy * rest;
      L.strips.push({ x: tx - (qx * c - qy * n), y: ty - (qx * n + qy * c), L: l, rot, flip, lift: .30 + rest * .4, warm: .2, stir: 1 + mv * 1.4, clip: small ? inner(r) : [r.x - 60, r.y - 46, r.w + 200, r.h + 37] });
    },
    cost(L, r, p) {
      tray(L, r); const l = fit(r, .95) * lerp(.46, 1, st.size), gap = Math.min(26, r.w * .022) * ss(.1, .4, p), P0 = st.parts; let a = 0; const y = r.y + r.h / 2, x0 = r.x + r.w / 2 - (l + gap * 2) / 2;
      P0.forEach((w, i) => { const u0 = a, u1 = a + w; a = u1; const b = bob(i * 2), x = x0 + (u0 + u1) / 2 * l + gap * i; L.lines.push({ x, y, L: l, u0, u1, a: .9 }); const up = st.part === i ? 1 : 0; st.pl = st.pl || [0, 0, 0]; st.pl[i] += (up - st.pl[i]) * .14; L.strips.push({ x: x + b.dx * .5, y: y + b.dy - st.pl[i] * 13, L: l, u0, u1, lift: .1 + st.pl[i] * .55, warm: .25, glow: st.pl[i] * .5, stir: .9 + st.pl[i] }); });
    },
    print(L, r, p, i) {
      const h = st.hover[i] += ((st.hot === i || (i === 0 && st.hot == null) ? 1 : 0) - st.hover[i]) * (reduced ? 1 : .09); tray(L, r, { full: .25 + .75 * h, light: h, r: 14 }); const l = Math.min(r.h * .9, r.w * AS * .82), x = r.x + r.w / 2, y = r.y + r.h / 2, v = [{ flip: 1 }, { flip: -1 }, { flip: 1, u0: 0, u1: .62, k: 1.42, o: .19 }, { flip: -1, u0: .1, u1: .86, k: 1.18, o: .02 }][i] || {}, b = bob(i * 3), L1 = Math.min(l * (v.k || 1), r.w * AS * .92);
      const base = { x, y: y, L: L1, rot: Math.PI / 2, flip: v.flip, u0: v.u0, u1: v.u1 }; L.lines.push({ ...base, rev: 1 }); if (h > .02) L.strips.push({ ...base, y: y - (1 - h) * 26 + b.dy, x: x + b.dx * .6, a: ss(0, .5, h), lift: (1 - h) * .9 + .05, warm: .2, clip: inner(r) });
    },
    token(L, r, p) { tray(L, r); const l = fit(r, 1.16), b = bob(6), x = r.x + r.w / 2, y = r.y + r.h / 2; L.lines.push({ x, y, L: l, a: .5, clip: inner(r) }); L.strips.push({ x: x + b.dx, y: y + b.dy, L: l, rot: b.rot, warm: .3, clip: inner(r) }); const w = r.w * .46, q = lerp(.04, .5, ss(.1, .9, p)) + Math.sin(time * .2) * .015; L.panes.push({ x: r.x + r.w * q, y: r.y + 22, w, h: r.h - 44, a: 1, fl: small ? 16 : 27, pow: .95 }); },
    close(L, r, p) { tray(L, r, { r: small ? 16 : 26 }); const l = small ? r.w * 2.1 : r.w * 1.72, b = bob(8); L.strips.push({ x: r.x + r.w * lerp(.62, .40, p) + b.dx, y: r.y + r.h * .5 + b.dy, L: l, rot: -.03 + b.rot, waves: true, warm: .3, clip: inner(r) }); },
  };

  // the film -----------------------------------------------------------------------------------------------------
  const N = 8, WRONG = 5; const T = { open: 1.35, cut: 1.35, down: 2.9, step: .46, lift: 9.05, check: 10.0, close: 15.2, end: 18.4 }; const times = [...Array(N)].map((_, i) => T.check + i * .30 + (i > WRONG ? 2.05 : 0)); let hit = {};
  function film(L, h0, t) {
    const back = io((t - 16.9) / 1.3), e = io(t / T.open) * (1 - back), m = small ? 10 : 28, F = { x: m, y: small ? 12 : 22, w: W - m * 2, h: H - (small ? 150 : 118) }, r = { x: lerp(h0.x, F.x, e), y: lerp(h0.y, F.y, e), w: lerp(h0.w, F.w, e), h: lerp(h0.h, F.h, e) }; tray(L, r, { light: 1 - .25 * e, r: lerp(small ? 16 : 26, 24, e) });
    const cols = small ? 4 : 8, rows = N / cols, g = small ? 8 : 14, mx = small ? 14 : 30, pw = (F.w - mx * 2 - g * (cols - 1)) / cols, ph = small ? Math.min(190, F.h * .27) : Math.min(pw * 1.95, F.h * .46), top = F.y + (small ? F.h * .13 : F.h * .255), py0 = F.y + F.h * (small ? .30 : .50) ;
    const hl = small ? h0.w * 1.02 : Math.min(h0.w * 1.045, h0.h * AS * 1.25), fl = small ? F.w * .9 : Math.min(F.w * .80, F.h * .40 * AS), ls = Math.min(pw * .95 * N, ph * .9 * AS); // resting length, strip length under glass
    const hx = h0.x + h0.w / 2 + (small ? 0 : h0.w * .012), hy = h0.y + h0.h / 2 + 6, b = bob(); const zip = cl((t - T.close - .55) / 1.25), shut = t > T.close; st.pane = [];
    for (let i = 0; i < N; i++) {
      const c = i % cols, w = Math.floor(i / cols), um = (i + .5) / N - .5, pcx = F.x + mx + c * (pw + g) + pw / 2, pcy = py0 + w * (ph + (small ? 26 : 0)) + ph / 2; st.pane.push([pcx, pcy + ph / 2]);
      const cut = io((t - T.cut - .5 - (N - 1 - i) * .05) / 1.15), t0 = T.down + i * T.step, dn = io((t - t0) / .95), rev = cl((t - t0 - .85) / 1.35), up = io((t - t0 - 2.35) / .85), ck = t - times[i];
      // from one feather, to separate strips above the glass, to the pane, and back up
      let L0 = lerp(hl, fl, io(t / T.open)), x = lerp(hx, W / 2, e || (t > T.open ? 1 : 0)) + um * L0, y = lerp(hy, top, io(t / T.open)), lift = .12 * e;
      const gx = small ? W / 2 + um * F.w * .97 : pcx; x = lerp(x, gx, cut); const inG = dn * (1 - up); x = lerp(x, pcx, small ? inG : 0); y = lerp(y, pcy, inG) - Math.sin(cl((t - t0) / .95) * Math.PI) * 14; let L1 = lerp(L0, ls, small ? inG : cut); lift += Math.sin(inG * Math.PI) * .5;
      let shift = 0, bad = 0, home = 0, cz = 0, glow = Math.sin(rev * Math.PI) * .45;
      if (ck > 0 && !shut) { let k; if (i === WRONG) { if (ck < 2.0) { k = settle(ck / .55) * (1 - io((ck - 1.25) / .6)); shift = -.625; bad = ss(.35, .55, ck) * (1 - ss(1.4, 1.9, ck)); x += Math.sin(ck * 40) * 6 * Math.exp(-Math.max(0, ck - .45) * 4) * ss(.42, .46, ck); } else k = settle((ck - 2.0) / .55); } else k = settle(ck / .55); x = lerp(x, pcx, k); y = lerp(y, pcy, k); L1 = lerp(L1, ls, k); lift = lerp(.35, 0, cl(k)); glow = Math.sin(cl((ck - (i === WRONG ? 2.3 : .3)) / .9) * Math.PI) * .7 * (i === WRONG && ck < 2.2 ? 0 : 1); }
      if (shut) { const j = io((t - T.close) / 1.25), bl = lerp(fl, hl, back), cx = lerp(W / 2, hx, back), cy = lerp(F.y + F.h * (small ? .13 : .255), hy, back); L1 = lerp(ls, bl, j); const full = cx + um * L1, gp = (small ? 5 : 11) * (i - 3.5); x = lerp(pcx, full + gp, j); y = lerp(pcy, cy, j) - Math.sin(j * Math.PI) * 20; home = -gp * ss(.9, 1, j); cz = zip; if (zip >= 1) { x = full; home = 0; } lift = Math.sin(j * Math.PI) * .6; }
      const base = { L: L1, u0: i / N, u1: (i + 1) / N }; const la = 1 - back;
      L.lines.push({ ...base, L: ls, x: pcx, y: pcy, rev, a: la, bad, glow: ck > .2 && !bad && !shut ? Math.sin(cl((ck - (i === WRONG ? 2.4 : .35)) / 1.0) * Math.PI) : 0, w: .85 });
      if (t < T.cut + .45 || (shut && zip >= 1)) continue;
      const bb = bob(i * 1.3); L.strips.push({ ...base, x: x + bb.dx * .35 * (1 - inG), y: y + bb.dy * .7, lift, shift, bad: bad * .3, home, close: cz, glow, warm: .3, stir: 1 + lift, waves: shut && true, rot: bb.rot * (1 - inG) * 1.4 });
      for (const [k, at, s] of [["d" + i, t0 + .85, .8], ["c" + i, times[i] + .25, .55]]) if (t > at && !hit[k]) { hit[k] = 1; ripple(pcx, pcy, s); }
    }
    if (t < T.cut + .45 || (shut && zip >= 1)) { const k = io(t / T.open), z = shut ? back : 0; L.strips.push({ x: (shut ? lerp(W / 2, hx, z) : lerp(hx, W / 2, k)) + b.dx * .6, y: (shut ? lerp(F.y + F.h * (small ? .13 : .255), hy, z) : lerp(hy, top, k)) + b.dy, L: shut ? lerp(fl, hl, z) : lerp(hl, fl, k), rot: -.012 * (1 - e) + b.rot, waves: true, warm: .3, stir: 1 + (1 - k), glow: shut ? Math.max(0, 1 - (t - T.close - 1.8) / 1.1) * .8 : ss(T.cut, T.cut + .4, t) * .6 }); if (shut && !hit.z) { hit.z = 1; wave(); ripple(W / 2, F.y + F.h * .25, 1); } }
    for (let i = 0; i < N; i++) { const c = i % cols, w = Math.floor(i / cols), a = outC((t - 1.75 - i * .07) / .9), o = io((t - T.lift - .25 - (N - 1 - i) * .06) / .7); if (a <= 0 || o >= 1) continue; L.panes.push({ x: F.x + mx + c * (pw + g) + (1 - a) * 90 + o * 60, y: py0 + w * (ph + (small ? 26 : 0)), w: pw, h: ph, a: cl(a * 1.4) * (1 - o), fl: pw / 6, pow: .95 }); }
    st.etched = [...Array(N)].map((_, i) => cl((t - T.down - i * T.step - .85) / 1.35)); st.checked = times.filter((c, i) => t > c + (i === WRONG ? 2.4 : .4)).length; st.wrong = t > times[WRONG] + .35 && t < times[WRONG] + 2.0;
  }

  function ripple(x, y, w = .6) { rip[ri] = [x, y + S.scroll, 0, w]; ri = (ri + 1) % 6; }
  function wave() { waves.push({ u: 1.02, t: 0 }); if (waves.length > 4) waves.shift(); }
  const api = {
    st, T, size, ripple, wave, get now() { return time; }, get filmT() { return st.filmT; }, play() { st.filmT = 0; hit = {}; }, stop() { st.filmT = -1; },
    // stages: [{ kind, i, rect, p }] in viewport pixels
    frame(dt, stages, dark, scroll) {
      S.scroll = scroll; if (!reduced) time += Math.min(dt, .05); for (const r of rip) { r[2] += dt; if (r[2] > 4) r[3] = 0; } for (const w of waves) { w.t += dt; w.u = 1.02 - 1.12 * Math.pow(w.t / 1.5, .85); } while (waves[0] && waves[0].u < -.1) waves.shift(); for (let i = 0; i < 4; i++) wv[i] = waves[i] ? waves[i].u : -1;
      const L = list(); L.dark = dark; if (st.filmT >= 0) { st.filmT += reduced ? 0 : dt; const h = stages.find(s => s.kind === "hero"); if (h) film(L, h.rect, st.filmT); } else for (const s of stages) states[s.kind](L, s.rect, reduced ? (s.kind === "boxes" ? 1 : .62) : s.p, s.i);
      render(L, scroll);
    },
    pixels(x, y, w, h) { const o = new Uint8Array(w * h * 4); gl.readPixels(Math.round(x * D), Math.round(cv.height - (y + h) * D), w, h, gl.RGBA, gl.UNSIGNED_BYTE, o); return o; },
  };
  return api;
}

// paper fibre: the length and the angle of each fibre come from one real weight of the bird model
function fibre(w) {
  const n = 1024, c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#808080"; g.fillRect(0, 0, n, n); let s = 7; const rnd = () => ((s = Math.imul(s ^ s >>> 15, 1 | s) + 0x6d2b79f5 | 0, (s ^ s >>> 14) >>> 0) / 4294967296); const at = i => w && w.length ? w[i % w.length] : rnd() * 2 - 1; g.lineCap = "round";
  for (let i = 0; i < 5200; i++) { const v = at(i * 3), x = rnd() * n, y = rnd() * n, l = 10 + Math.min(1, Math.abs(v)) * 62, a = v * 5 + rnd() * 6.283, b = a + (rnd() - .5) * 1.6; g.strokeStyle = rnd() < .5 ? `rgba(255,255,255,${.05 + rnd() * .13})` : `rgba(0,0,0,${.04 + rnd() * .11})`; g.lineWidth = .7 + rnd() * 1.7; for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { if (x + ox < -90 || x + ox > n + 90 || y + oy < -90 || y + oy > n + 90) continue; g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + Math.cos(a) * l * .5, y + oy + Math.sin(a) * l * .5, x + ox + (Math.cos(a) + Math.cos(b)) * l * .5, y + oy + (Math.sin(a) + Math.sin(b)) * l * .5); g.stroke(); } }
  const d = g.getImageData(0, 0, n, n), q = d.data; // tooth: three sizes of periodic noise
  const lat = k => { const a = new Float32Array(k * k).map(() => rnd() - .5); return (x, y) => { const fx = x / n * k, fy = y / n * k, i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, U = u * u * (3 - 2 * u), V = v * v * (3 - 2 * v), A = (p, r) => a[(r % k) * k + p % k]; return (A(i, j) * (1 - U) + A(i + 1, j) * U) * (1 - V) + (A(i, j + 1) * (1 - U) + A(i + 1, j + 1) * U) * V; }; }; const n1 = lat(9), n2 = lat(48), n3 = lat(220);
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) { const big = n1(x, y), mid = n2(x, y), fine = n3(x, y); q[i] = q[i] + mid * 22 + fine * 46 + (rnd() - .5) * 16; q[i + 1] = 128 + big * 150 + mid * 60 + (rnd() - .5) * 34; q[i + 2] = 128; q[i + 3] = 255; } g.putImageData(d, 0, 0); return c;
}
// a signature as one curve. path(p) gives the pen position, and the picture stores the distance along the line.
const PTS = [[.03, .52], [.09, .30], [.16, .12], [.17, .34], [.12, .74], [.15, .84], [.21, .58], [.26, .44], [.27, .62], [.31, .66], [.35, .48], [.38, .46], [.37, .64], [.43, .62], [.50, .20], [.52, .10], [.49, .34], [.47, .66], [.53, .62], [.57, .48], [.59, .62], [.64, .58], [.68, .46], [.69, .62], [.75, .58], [.83, .40], [.94, .34], [.80, .78], [.52, .86], [.28, .90]];
const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
const LINE = (() => { const o = []; for (let i = 0; i < PTS.length - 1; i++) for (let k = 0; k < 24; k++) { const t = k / 24, q = [-1, 0, 1, 2].map(j => PTS[cl(i + j, 0, PTS.length - 1)]); o.push([cr(q[0][0], q[1][0], q[2][0], q[3][0], t), cr(q[0][1], q[1][1], q[2][1], q[3][1], t)]); } let s = 0; o[0][2] = 0; for (let i = 1; i < o.length; i++) o[i][2] = s += Math.hypot(o[i][0] - o[i - 1][0], (o[i][1] - o[i - 1][1]) * .5); o.forEach(p => p[2] /= s); return o; })();
function path(p) { let i = LINE.findIndex(q => q[2] >= p); if (i < 1) i = p <= 0 ? 1 : LINE.length - 1; const a = LINE[i - 1], b = LINE[i], t = cl((p - a[2]) / Math.max(1e-6, b[2] - a[2])); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; }
function signature() { const c = document.createElement("canvas"); c.width = 1024; c.height = 512; const g = c.getContext("2d"); g.lineCap = "round"; for (let i = 1; i < LINE.length; i++) { const a = LINE[i - 1], b = LINE[i], v = Math.round(a[2] * 255), an = Math.atan2((b[1] - a[1]) * .5, b[0] - a[0]); g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 3 + 4.5 * Math.abs(Math.sin(an + .5)); g.beginPath(); g.moveTo(a[0] * 1024, a[1] * 512); g.lineTo(b[0] * 1024, b[1] * 512); g.stroke(); } return c; }
