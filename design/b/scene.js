import * as THREE from "three"; import * as G from "./glsl.js"; import { EYE, EYER, SEEDS, N } from "./bird.js";
const V3 = THREE.Vector3, cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2, Y = new V3(0, 1, 0);
const heavy = x => { x = cl(x); return x < .5 ? 8 * x ** 4 : 1 - (-2 * x + 2) ** 4 / 2; };
export const WY = -.62, H = .72, M = 24; // water level, half block, blocks in the chain
// light for each stop: zenith, horizon, cloud, hills, water, stone, sun colour, night
const L = (top, hor, cloud, ridge, water, stone, light, night = 0, lit = 0) => ({ top, hor, cloud, ridge, water, stone, light, night, lit });
const DAY = L([.17, .25, .54], [1.12, 1.05, .96], [1.3, 1.2, 1.1], [.16, .10, .32], [.17, .19, .32], [.92, .89, .88], [1.42, 1.28, 1.0]);
const WHITE = L([.27, .34, .60], [1.18, 1.12, 1.04], [1.4, 1.34, 1.28], [.26, .21, .38], [.30, .31, .42], [.95, .92, .90], [1.3, 1.2, 1.0]);
const GOLD = L([.40, .36, .44], [1.35, 1.12, .50], [1.5, 1.25, .86], [.36, .18, .28], [.42, .35, .34], [.95, .88, .78], [1.5, 1.2, .62]);
const LILAC = L([.20, .13, .34], [1.25, .74, .58], [1.2, .74, .78], [.20, .09, .24], [.24, .15, .30], [.72, .62, .68], [1.15, .72, .52], .25, .05);
const PLUM = L([.022, .008, .034], [.42, .12, .17], [.16, .05, .12], [.022, .006, .022], [.030, .010, .034], [.26, .16, .22], [.34, .20, .26], .8, .55);
const LIGHTS = [DAY, WHITE, DAY, WHITE, GOLD, GOLD, LILAC, PLUM, DAY];

export function createScene(canvas, { bake, mobile, reduced }) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "default", alpha: false }); R.autoClear = false; R.outputColorSpace = THREE.LinearSRGBColorSpace; R.sortObjects = true;
  let dpr = Math.min(devicePixelRatio || 1, mobile ? 1.35 : 1.5); const gl = R.getContext(); const U = v => ({ value: v }), raw = (v, f, u, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: v, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, ...o });
  const tri = new THREE.BufferGeometry(); tri.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const quad = m => { const q = new THREE.Mesh(tri, m); q.frustumCulled = false; return q; }, cam0 = new THREE.Camera(), S1 = new THREE.Scene(), slot = quad(null); S1.add(slot);
  const pass = (m, rt) => { slot.material = m; R.setRenderTarget(rt); R.render(S1, cam0); R.setRenderTarget(null); };
  const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
  const tSky = rt(2048, 1024, { type: THREE.UnsignedByteType, wrapS: THREE.RepeatWrapping }), tStone = rt(1024, 1024, { type: THREE.UnsignedByteType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), SR = mobile ? 320 : 512, shA = rt(SR, SR), shB = rt(SR, SR), phA = rt(SR, SR), phB = rt(SR, SR);
  pass(raw(G.quadV, G.skyF, {}), tSky); pass(raw(G.quadV, G.stoneF, {}), tStone);
  const t3 = (d, f, t, lin) => { const x = new THREE.Data3DTexture(d, ...bake.n); x.format = f; x.type = t; x.minFilter = x.magFilter = lin ? THREE.LinearFilter : THREE.NearestFilter; x.unpackAlignment = 1; x.needsUpdate = true; return x; };
  const tS = t3(bake.SB, THREE.RGFormat, THREE.HalfFloatType, true), tV = t3(bake.V, THREE.RGBAFormat, THREE.UnsignedByteType, true), tP = t3(bake.H, THREE.RGBAFormat, THREE.UnsignedByteType, false), tEt = new THREE.DataTexture(bake.tile, bake.T * 3, bake.T * 3, THREE.RGFormat); tEt.minFilter = tEt.magFilter = THREE.LinearFilter; tEt.unpackAlignment = 1; tEt.needsUpdate = true;

  const vec = a => new V3(...a), sun = new V3(-.46, .50, -.60).normalize(), c = Object.fromEntries(["cTop", "cHor", "cCloud", "cRidge", "cWater", "cStone", "cLight"].map(k => [k, U(new V3())]));
  const shR = new THREE.Vector4(-2.1, -1.7, 5.2, 4.4), pulses = Array.from({ length: 4 }, () => new THREE.Vector4(-1, 0, 0, 8)), turn = new THREE.Vector4();
  const W = { ...c, tSky: U(tSky.texture), tStone: U(tStone.texture), tShade: U(shB.texture), uSun: U(sun), uFront: U(1.2), uBack: U(-1.7), uTime: U(0), uNight: U(0), uShR: U(shR), uCam: U(new V3()), uVP: U(new THREE.Matrix4()), uIVP: U(new THREE.Matrix4()), uAO: U(new THREE.Vector4(0, 0, 1, 1)) };
  const dyeA = [.04, .26, 4.4], dyeB = [1.5, 6.2, 2.1], B = { tS: U(tS), tV: U(tV), tP: U(tP), bMin: U(vec(bake.pieces[N].lo)), bSz: U(vec(bake.sz)), cPulse: U(new V3(2.5, 2.25, .62)), eye: U(vec(EYE)), eyeR: U(EYER), uPu: U(pulses), uSd: U(SEEDS.map(vec)), uLit: U(0) };
  const noPl = Array.from({ length: 7 }, () => new THREE.Vector4()), pls = bake.pieces.map(p => p.planes.length ? p.planes.map(q => new THREE.Vector4(...q)) : noPl), pc = bake.pieces.map(p => vec(p.lo).add(vec(p.hi)).multiplyScalar(.5)), defs = mobile ? { STEPS: 34, STMIN: ".011" } : { STEPS: 64, STMIN: ".0055" }, defB = mobile ? { STEPS: 22, STMIN: ".016" } : { STEPS: 40, STMIN: ".009" };
  const pre = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, transparent: true };

  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .05, 400); scene.add(quad(raw(G.quadV, G.worldF, W, { depthWrite: true, depthTest: true, depthFunc: THREE.AlwaysDepth }))); scene.children[0].renderOrder = -9;
  const cube = new THREE.BoxGeometry(1, 1, 1), zero = new THREE.Vector4(), glass = m => { const p = bake.pieces[m], pad = m === N ? .06 : .0, u = { ...W, ...B, uTurn: U(m === N ? turn : zero), dyeA: U(vec(dyeA)), dyeB: U(vec(dyeB)), uPl: U(pls[m]), uPc: U(m === N ? -1 : m), uGrow: U(0), uSeam: U(0), bbLo: U(vec(p.lo).addScalar(-pad)), bbHi: U(vec(p.hi).addScalar(pad)), oCam: U(new V3()), uPx: U(.001), uFog: U(0), uAlpha: U(1), uBad: U(0), uClip: U(new THREE.Vector4()), uBlk: U(new THREE.Matrix4()) }; const q = new THREE.Mesh(cube, raw(G.birdV, G.birdF, u, { ...pre, side: THREE.BackSide, defines: defs })); q.frustumCulled = false; q.matrixAutoUpdate = false; q.u = u; scene.add(q); return q; };
  const body = glass(N), shards = SEEDS.map((_, i) => glass(i));

  // rounded block
  const bg = new THREE.BoxGeometry(H * 2, H * 2, H * 2, 10, 10, 10), bp = bg.attributes.position, bn = bg.attributes.normal, rr = .055, v = new V3(), w = new V3(); for (let i = 0; i < bp.count; i++) { v.fromBufferAttribute(bp, i); ["x", "y", "z"].forEach(k => { const e = Math.abs(v[k]) / H; v[k] = Math.sign(v[k]) * (e > .99 ? H : e > .75 ? H - rr : e > .55 ? H - rr * 1.01 : v[k]); }); w.copy(v).clampScalar(-H + rr, H - rr); v.sub(w); const n = v.lengthSq() ? v.clone().normalize() : new V3().fromBufferAttribute(bn, i); w.addScaledVector(n, rr); bp.setXYZ(i, w.x, w.y, w.z); bn.setXYZ(i, n.x, n.y, n.z); }
  const blk = mir => { const u = { ...W, ...B, uTurn: U(zero), dyeA: U(vec(dyeA)), dyeB: U(vec(dyeB)), uPl: U(noPl), uPc: U(-1), uGrow: U(0), uSeam: U(0), oCam: U(new V3()), bbLo: U(new V3()), bbHi: U(new V3()), uToP: U(new THREE.Matrix4()), uH: U(H), uEtch: U(0), uGlowE: U(0), uMir: U(mir), uShow: U(1), uBad: U(0), uHov: U(0), uHas: U(0), uEH: U(1), uTile: U(new THREE.Vector4()), tEt: U(tEt), uRes: U(new THREE.Vector2()) }, q = new THREE.Mesh(bg, raw(G.blockV, G.blockF, u, { ...pre, depthTest: !mir, depthWrite: !mir, defines: defB })); q.matrixAutoUpdate = false; q.frustumCulled = false; q.u = u; scene.add(q); return q; };
  const blocks = [], mirs = []; { let x = -.15, z = -4.3, h = .58; for (let i = 0; i < M; i++) { const b = blk(0), yaw = Math.PI / 2 - h; b.pos = new V3(x, WY + H - .05, z); b.yaw = yaw; b.q = new THREE.Quaternion().setFromAxisAngle(Y, yaw); blocks.push(b); if (i < (mobile ? 7 : 13)) mirs.push(blk(1)); const st = 2.02; x += Math.sin(h) * st; z -= Math.cos(h) * st; if (i > 6) h = Math.max(-.10, h - .085); } }
  const vote = blk(0); vote.pos = new V3(1.75, H + .005, -.35); vote.yaw = -.12; vote.q = new THREE.Quaternion().setFromAxisAngle(Y, vote.yaw);
  // the outline of the first file size, drawn in the air
  const ghost = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), raw(`in vec3 position; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec2 u; void main(){ u=position.xy*.5+.5; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`, `precision highp float; in vec2 u; out vec4 O; uniform sampler2D tEt; uniform float uA; void main(){ vec2 e=texture(tEt,(vec2(2.)+clamp(u,.01,.99))/3.).rg; float d=abs(e.x-.502)*31.9,w=fwidth(d); float l=smoothstep(.10+w,.10,d); O=vec4(vec3(.20,.05,.14)*l,l)*uA; }`, { tEt: U(tEt), uA: U(0) }, { ...pre, side: THREE.DoubleSide })); ghost.matrixAutoUpdate = false; scene.add(ghost);

  // shadow and caustics on the stone
  const shU = { ...W, ...B, dyeA: U(vec(dyeA)), dyeB: U(vec(dyeB)), uInv: U(Array.from({ length: 8 }, () => new THREE.Matrix4())), uPA: U(pls.slice(0, 8).flat()), uCount: U(1), uGrow: U(0), uTurn: U(turn), uFade: U(1) }, shM = raw(G.quadV, G.shadeF, shU), blM = raw(G.quadV, G.blurF, { tA: U(null), tB: U(null), uD: U(new THREE.Vector2()), uMix: U(0) });
  const gx = mobile ? 130 : 230, gy = mobile ? 100 : 170, gp = new Float32Array(gx * gy * 3); for (let j = 0, o = 0; j < gy; j++) for (let i = 0; i < gx; i++) { gp[o++] = ((i + .5 + (j % 2) * .5 - .25) / gx) * 2 - 1; gp[o++] = (j + .5) / gy * 2 - 1; gp[o++] = 0; } const phG = new THREE.BufferGeometry(); phG.setAttribute("position", new THREE.BufferAttribute(gp, 3));
  const inv0 = new THREE.Matrix4(), PS = 3.2, phS = new THREE.Scene(), splat = Math.PI * (PS / 2) ** 2 / 2 * (shR.z / SR) * (shR.w / SR), E = (2 * 1.34 / gx) * (2 * .95 / gy) / splat / sun.y, phU = { uE: U(E) }; const phot = [1.475, 1.505, 1.545].map((eta, ch) => { const p = new THREE.Points(phG, raw(G.photonV, G.photonF, { ...W, ...B, ...phU, dyeA: U(vec(dyeA)), dyeB: U(vec(dyeB)), uInv0: U(inv0), uTurn: U(turn), uEta: U(eta), uSize: U(PS), uCh: U(ch) }, { blending: THREE.AdditiveBlending, transparent: true })); p.frustumCulled = false; p.matrixAutoUpdate = false; phS.add(p); return p; });
  function shade() {
    const whole = body.visible || st.s <= .06; shU.uCount.value = whole ? 1 : 8; if (whole) shU.uInv.value[0].copy(body.matrix).invert(); else shards.forEach((s, i) => shU.uInv.value[i].copy(s.matrix).invert()); pass(shM, shA);
    R.setRenderTarget(phA); R.setClearColor(0, 1); R.clear(); if (whole) { inv0.copy(shU.uInv.value[0]); phU.uE.value = E * (1 - .8 * st.fog) * st.s * st.s; phot.forEach(p => { p.matrix.copy(body.matrix); p.matrixWorld.copy(body.matrix); }); R.render(phS, cam0); } R.setRenderTarget(null);
    const b = blM.uniforms, go = (a, o, x, y, t, m = 0) => { b.tA.value = a.texture; b.uD.value.set(x / SR, y / SR); b.tB.value = t; b.uMix.value = m; pass(blM, o); }; go(phA, phB, .9, 0, null); go(phB, phA, 0, .9, null); go(shA, phB, 1.6, 0, null); go(phB, shB, 0, 1.6, phA.texture, .62);
  }

  // ---- state. Every value follows its target on a damped spring.
  const spr = (x = 0) => ({ x, v: 0, t: x }), step = (s, dt, w = 5.2, z = .9) => { const n = Math.ceil(dt / .012); for (let i = 0; i < n; i++) { s.v += (w * w * (s.t - s.x) - 2 * z * w * s.v) * dt / n; s.x += s.v * dt / n; } return s.x; };
  const A = SEEDS.map(() => ({ a: spr(), b: spr(), e: spr(), gl: spr(), r: spr(), bad: spr(), hold: spr() })), gap = spr(), seam = spr(), head = spr(), nod = spr(), scl = spr(1), fogS = spr(), drag = spr(), swap = spr(), costS = Array.from({ length: M }, () => spr(1)), hov = Array.from({ length: M }, () => spr()), fill = spr(), voteS = spr(), yawS = spr(3.66);
  const st = { s: 1, fog: 0 }, api = { alive: { bad: -1, cost: 1, size: 1, hover: -1, pick: 0 }, P: { etch: new Float32Array(N), ok: new Float32Array(N) }, scroll: { k: 0, t: 0, p: 0 }, film: false, filmTime: 0 };
  const gapDir = SEEDS.map((s, i) => pc[i].clone().sub(new V3(-.05, .6, 0)).multiplyScalar(.9).add(new V3(0, .12, 0))), TINT = [[dyeA, dyeB], [[2.4, .5, .25], [3.2, 1.2, .7]], [[.12, 1.1, 2.2], [.3, 3.4, 3.2]], [[.9, .18, 1.9], [2.6, .7, 2.2]], [[.06, .7, 4.4], [.5, 2.4, 4.6]], [[.9, 1.3, .22], [2.6, 3.2, .9]]].map(p => p.map(vec));
  const fit = i => Math.min(.94, .50 / bake.ext[i]);

  // ---- camera stops: focus, height and width that must fit, yaw, pitch, lens
  const at = (f, s, w, yaw, pitch, fov = 30) => ({ f, s, w, yaw, pitch, fov }), bpos = i => blocks[i].pos.toArray();
  const mid = (i, dx = 0, dy = 0, dz = 0) => { const p = bpos(i); return [p[0] + dx, p[1] + dy, p[2] + dz]; };
  const chain2 = () => { const p = api.scroll.k === 2 ? api.scroll.p : api.scroll.k > 2 ? 1 : 0, n = cl((p - .1) * 1.12 * 6.2, .3, 5.2), j = Math.floor(n), f = n - j, a = blocks[j].pos, b = blocks[j + 1].pos; return at([mix(a.x, b.x, f) + .55, a.y + .22, mix(a.z, b.z, f) - .2], 2.3, mobile ? 3.2 : 5.0, .62, .17, 32); };
  const stops = () => [
    at([-.10, .67, 0], 1.52, 2.34, 0, .135, 30),
    at([-.22, 1.22, 0], 3.0, 6.1, 0, .10, 30),
    chain2(),
    at(mid(3, .30, .06, -.5), 1.9, mobile ? 4.4 : 14.6, .84, .07, 24),
    at([.02, .72, .1], 1.95, 2.9, -.42, .16, 30),
    at([.7, .9, -2.4], 3.3, 5.6, -.06, .17, 34),
    at(mid(api.alive.pick, .22, .04, -.3), 1.95, mobile ? 2.2 : 3.3, .74, .12, 30),
    at([.72, .74, 0], 1.9, 3.5, .1, .10, 30),
    at([-.14, .69, 0], 1.42, 2.4, -.3, .07, 26)];
  const C = { fx: spr(), fy: spr(), fz: spr(), d: spr(8), yaw: spr(), pitch: spr(.2), fov: spr(30), sx: spr(), sy: spr() }; let vw = 1, vh = 1, first = true;
  const solve = (s, r) => { const th = Math.tan(s.fov * Math.PI / 360), d = Math.max(s.s / (2 * th) * vh / r.h, s.w / (2 * th) * vh / r.w); return { fx: s.f[0], fy: s.f[1], fz: s.f[2], d, yaw: s.yaw, pitch: s.pitch, fov: s.fov, sx: (r.x + r.w / 2) / vw * 2 - 1, sy: 1 - (r.y + r.h / 2) / vh * 2 }; };
  const eyeOf = g => new V3(g.fx + g.d * Math.sin(g.yaw) * Math.cos(g.pitch), g.fy + g.d * Math.sin(g.pitch), g.fz + g.d * Math.cos(g.yaw) * Math.cos(g.pitch));
  const aim = (g) => { cam.fov = g.fov; cam.aspect = vw / vh; cam.updateProjectionMatrix(); cam.projectionMatrix.elements[8] = -g.sx; cam.projectionMatrix.elements[9] = -g.sy; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.position.copy(eyeOf(g)); cam.rotation.set(-g.pitch, g.yaw, 0, "YXZ"); cam.updateMatrixWorld(); };
  let front = 1.2; api.ledge = (rect, y) => { if (!rect) return; const g = solve(stops()[0], rect); aim(g); const p = new V3(0, 1 - y / vh * 2, .5).unproject(cam).sub(cam.position).normalize(), t = -cam.position.y / p.y; front = cl(cam.position.z + p.z * t, .62, 3); };

  // ---- story
  let pi = 0, lookT = 0, look = .1, px = 0; api.word = len => { const p = pulses[pi++ % 4]; p.set(-.05, 1, Math.random(), 8.5); nod.v -= .5; if (T > lookT) { look = [-.5, .12, .42, -.15, .6][Math.floor(Math.random() * 5)]; lookT = T + 1.6 + Math.random() * 2.2; } }; api.pointer = x => px = x; api.drag = v => drag.t = v;
  api.play = () => { api.film = true; api.filmTime = 0; }; api.stop = () => { api.film = false; api.filmTime = 0; };
  const FILM = [[0, 0], [2, 1], [9.2, 2], [10.6, 3], [13.6, 4], [16, 5]]; api.filmEnd = 17.4;

  let T = 0, tick = 0, lastKey = "";
  const m4 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), p1 = new V3(), p2 = new V3(), p3 = new V3(), one = new V3(), twist = new THREE.Quaternion();
  function targets(k, p) { // what each stop asks of the pieces
    const o = { g: 0, seam: 0, s: 1, fog: 0, yaw: 3.66, a: Array(N).fill(0), b: Array(N).fill(0), e: Array(N).fill(0), gl: Array(N).fill(0), hold: 0, swap: 0, fill: 0, vote: 0, ghost: 0, cost: M }, al = api.alive;
    if (k === 1) { const q = heavy(ss(.1, .85, p)); o.s = mix(2.414, 1, q); o.fog = 1 - ss(.35, 1, q); o.ghost = 1; o.yaw = Math.PI + .04; }
    if (k === 2) { o.g = ss(.0, .1, p) * .26; for (let i = 0; i < N; i++) { const q = p * 1.16 - .04 - i * .104; o.a[i] = ss(0, .14, q); o.b[i] = ss(.13, .21, q); o.e[i] = cl((q - .19) / .13); o.gl[i] = ss(.3, .34, q) * .35; } }
    if (k === 3) for (let i = 0; i < N; i++) { const q = p * 1.2 - .06 - i * .07; o.a[i] = 1; o.b[i] = 1 - ss(0, .12, q); o.e[i] = 1; o.gl[i] = .25 + ss(.14, .2, q) * .75; }
    if (k === 4) { o.g = .012 * (1 - ss(.7, .86, p)); o.hold = 1 - heavy(ss(.35, .85, p)); o.seam = ss(.8, .88, p) * (1 - ss(.9, .98, p)); o.yaw = 3.5; o.split = p < .9; }
    if (k === 5) { o.s = al.size; o.cost = al.cost; o.yaw = 3.5; for (let i = 0; i < N; i++) o.e[i] = 0; }
    if (k === 6) { o.fill = 1; o.s = .03; }
    if (k === 7) { o.vote = 1; o.yaw = 5.9; }
    if (k === 8) o.yaw = 3.95; return o;
  }
  function filmTargets(t) { const o = targets(0, 0), i0 = 2.1; o.seam = ss(.1, .9, t) * (1 - ss(1.1, 1.6, t)) + ss(14.5, 15, t) * (1 - ss(15.2, 16.2, t)); o.g = ss(.9, 1.5, t) * .36 * (1 - ss(14.1, 14.8, t)); o.split = t > .85 && t < 15.1;
    for (let i = 0; i < N; i++) { const s = i0 + i * .62, back = 13.1 + (N - 1 - i) * .09; o.a[i] = ss(s, s + 1.3, t) * (1 - ss(back, back + 1.1, t)); o.b[i] = ss(s + 1.25, s + 1.95, t) * (1 - ss(10.3 + i * .1, 11 + i * .1, t)); o.e[i] = cl((t - s - 1.8) / .95); o.gl[i] = ss(s + 2.7, s + 2.9, t) * .4 + ss(11.3 + i * .12, 11.5 + i * .12, t) * .7 * (1 - ss(13, 13.8, t)); if (i === 3 || i === 4) o.gl[i] = mix(o.gl[i], 1, ss(11, 11.3, t) * (1 - ss(12.2, 12.5, t))); } o.swap = ss(10.35, 11, t) * (1 - ss(11.9, 12.6, t)); o.bad = ss(11.1, 11.3, t) * (1 - ss(11.9, 12.1, t)); return o; }
  const filmCam = (t, r) => { const n = cl((t - 2.6) / .62 - .6, 0, 7), j = Math.floor(n), f = n - j, A0 = blocks[j].pos, A1 = blocks[Math.min(7, j + 1)].pos, m = [mix(A0.x, A1.x, f), mix(A0.y, A1.y, f), mix(A0.z, A1.z, f)];
    if (t < 2.4) return at([-.1, .78, 0], 2.5, 3.5, -.1, .2, 30); if (t < 9.0) return at([m[0] + .1, m[1] + .2, m[2] + .7], 2.9, mobile ? 3 : 5.4, .66, .17, 32); if (t < 10.5) return at(mid(5, .4, .7, 0), 4.6, mobile ? 6 : 11, .12, .16, 34); if (t < 13.3) return at(mid(3, .5, .2, .4), 2.8, mobile ? 4 : 8.2, .66, .14, 31); return at([-.1, .72, 0], 2.0, 3.0, -.15, .16, 30); };
  const lerpO = (a, b, t) => { const o = {}; for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].map((v, i) => mix(v, b[k][i], t)) : typeof a[k] === "number" ? mix(a[k], b[k] ?? 0, t) : t < .5 ? a[k] : b[k]; o.split = t < .5 ? a.split : b.split; return o; };

  api.size = () => { vw = innerWidth; vh = canvas.clientHeight || innerHeight; R.setPixelRatio(dpr); R.setSize(vw, vh, false); first = true; }; api.size();
  api.slower = () => { if (dpr > 1) { dpr = Math.max(1, dpr - .25); R.setPixelRatio(dpr); R.setSize(vw, vh, false); } }; api.dpr = () => dpr;
  api.frame = dt => {
    const S = api.scroll, still = reduced || first, t = S.t, SS = stops(); T += reduced ? 0 : dt; if (api.film) api.filmTime += dt; const ft = api.filmTime;
    let o = targets(S.k, S.p); if (t > 0) o = lerpO(targets(S.k, 1), targets(S.k + 1, 0), t); if (api.film) o = filmTargets(ft);
    // camera
    let g; if (api.film) g = solve(filmCam(ft), S.film); else { g = solve(SS[S.k], S.rectA); if (t > 0) { const h = solve(SS[S.k + 1], S.rectB); for (const k in g) g[k] = k === "d" ? Math.exp(mix(Math.log(g.d), Math.log(h.d), t)) : mix(g[k], h[k], t); } }
    if (S.k > 0 && !api.film && !reduced) { g.yaw += Math.sin(T * .21) * .012 + px * .03 * Math.min(1, S.k + t); g.pitch += Math.sin(T * .17) * .006; }
    const om = api.film ? 2.5 : api.settle > 0 ? 4.6 : 14; api.settle = Math.max(0, (api.settle || 0) - dt); for (const k in C) { C[k].t = g[k]; if (still) C[k].x = g[k], C[k].v = 0; else step(C[k], dt, om, 1); } if (!api.film && om === 14 && S.k === 0 && t === 0) { C.sx.x = g.sx; C.sy.x = g.sy; }
    aim(Object.fromEntries(Object.entries(C).map(([k, s]) => [k, s.x])));
    // light
    const la = LIGHTS[S.k], lb = LIGHTS[Math.min(8, S.k + 1)], lt = api.film ? 0 : t, m3 = (u, k) => u.value.set(...la[k].map((x, i) => mix(x, lb[k][i], lt))); m3(c.cTop, "top"); m3(c.cHor, "hor"); m3(c.cCloud, "cloud"); m3(c.cRidge, "ridge"); m3(c.cWater, "water"); m3(c.cStone, "stone"); m3(c.cLight, "light"); W.uNight.value = mix(la.night, lb.night, lt); B.uLit.value = mix(la.lit, lb.lit, lt) + drag.x * .25; W.uTime.value = T;
    W.uFront.value = front; W.uCam.value.copy(cam.position); W.uVP.value.copy(cam.projectionMatrix).multiply(cam.matrixWorldInverse); W.uIVP.value.copy(W.uVP.value).invert();
    // springs
    const go = (s, v, w, z) => { s.t = v; if (still) s.x = v, s.v = 0; else step(s, dt, w, z); return s.x; };
    const quick = api.film ? 7 : 8; go(drag, drag.t, 6); const gg = go(gap, o.g + drag.x * .05, 7, .62), se = go(seam, Math.max(o.seam, drag.x), 8); st.s = go(scl, o.s, 6); st.fog = cl(go(fogS, o.fog, 7)); go(yawS, o.yaw, 5); go(swap, o.swap, 6, .9); go(fill, o.fill, 5); go(voteS, o.vote, 5);
    const calm = api.film || o.g > .001 || o.hold > .01 || drag.x > .02; go(head, calm ? 0 : S.k === 1 ? .0 : look * .8 - px * .35, 3.2, .85); go(nod, 0, 6, .5); turn.set(Math.abs(head.x) < .002 ? 0 : head.x, calm ? 0 : nod.x * .5 + Math.sin(T * .9) * .012, 0, 0);
    pulses.forEach(p => { if (p.y > 0) { p.x += dt * 1.25; if (p.x > .86) p.y = Math.max(0, p.y - dt * 4); } });
    const split = !!o.split || A.some(s => s.a.x > .004) || gg > .004, breath = reduced ? 1 : 1 + Math.sin(T * 1.3) * .0025;
    q1.setFromAxisAngle(Y, yawS.x); body.matrix.compose(p1.set(0, 0, 0), q1, one.set(st.s, st.s * breath, st.s)); body.visible = !split && st.s > .06; body.u.uSeam.value = se; body.u.uFog.value = st.fog * .9;
    const al = api.alive;
    for (let i = 0; i < N; i++) { const s = A[i], m = shards[i], b = blocks[i], bad = !api.film && S.k === 3 && al.bad === i ? 1 : 0, a = go(s.a, o.a[i], quick, .82), bb = go(s.b, bad ? 0 : o.b[i], quick, .85), e = go(s.e, o.e[i], 14, 1); go(s.gl, Math.max(o.gl[i], bad), 9); const isSw = i === 3 || i === 4; go(s.bad, bad || (isSw ? o.bad || 0 : 0), 10); go(s.r, bad ? 1 : 0, 6, .4); const hold = go(s.hold, i === 6 ? o.hold : 0, 5, .85);
      m.visible = split && !(S.k > 3 && !api.film && a > .5); api.P.etch[i] = e; api.P.ok[i] = s.gl.x; const f = mix(st.s, fit(i), cl(a));
      p1.copy(pc[i]).addScaledVector(gapDir[i], gg + hold * .03).applyMatrix4(body.matrix); // home
      const nx = Math.sin(b.yaw), nz = Math.cos(b.yaw), other = blocks[i === 3 ? 4 : 3].pos; p2.copy(b.pos); if (isSw && swap.x > .001) p2.lerp(other, cl(swap.x)); const out = H + .34, zf = mix(out, .33, bb) + (isSw ? Math.sin(cl(swap.x) * Math.PI) * .5 * (i === 3 ? 1 : .2) : 0) + s.r.x * .16; p2.x += nx * zf; p2.z += nz * zf; if (!reduced) p2.y += Math.sin(T * 1.1 + i * 1.9) * .022 * a * (1 - bb);
      p3.lerpVectors(p1, p2, cl(a, -.1, 1.1)); p3.y += Math.sin(cl(a) * Math.PI) * (1.05 + (i % 3) * .22); q2.copy(q1).slerp(b.q, cl(a)); if (a > .001 && a < .999) { twist.setFromAxisAngle(w.set(Math.sin(i * 2.1), .6, Math.cos(i * 1.7)).normalize(), Math.sin(cl(a) * Math.PI) * 1.1); q2.multiply(twist); }
      if (s.r.x > .001 || s.bad.x > .01) { twist.setFromAxisAngle(w.set(0, 0, 1), s.r.x * .55 + (isSw && api.film ? s.bad.x * .5 : 0)); q2.multiply(twist); }
      if (hold > .001) { const u = new V3(Math.cos(cam.rotation.y), 0, -Math.sin(cam.rotation.y)), fw = new V3(Math.sin(cam.rotation.y), 0, Math.cos(cam.rotation.y)); p1.copy(p3).addScaledVector(u, .62 * hold).addScaledVector(fw, 1.35 * hold); p1.y += .30 * hold + Math.sin(Math.PI * cl(hold)) * .15; p3.copy(p1); twist.setFromAxisAngle(fw, hold * 1.57 + (reduced ? 0 : Math.sin(T * .6) * .05 * hold)); q2.premultiply(twist); }
      m.matrix.compose(p3, q2, one.setScalar(f)).multiply(m4.makeTranslation(-pc[i].x, -pc[i].y, -pc[i].z)); m.at = p3.clone(); m.u.uBad.value = cl(s.bad.x); m.u.uSeam.value = 0; const inBlock = a > .5 && bb > .004; m.u.uClip.value.set(H, H, H, inBlock ? 1 : 0); m.u.uBlk.value.copy(m4.compose(b.pos, b.q, one.setScalar(1)).invert()); if (bb > .985 && a > .9) m.visible = false;
    }
    const setB = (b, u, i) => { b.matrix.compose(b.pos, b.q, one.setScalar(1)); const whole = fill.x > .02 && i < 6, s = A[i]; u.uShow.value = 1; u.uHov.value = 0; u.uBad.value = 0; u.uEtch.value = 0; u.uGlowE.value = 0; u.uHas.value = 0;
      if (b === vote) { u.uShow.value = cl(voteS.x); const c = (T * .16) % 1.5; u.uTile.value.set(2, 2, 0, 0); u.uEH.value = .62; u.uEtch.value = reduced ? 1 : cl(c * 1.25); u.uGlowE.value = .55 + .3 * Math.sin(T * 2) * (c > .8 ? 1 : 0); u.uHov.value = .12; return; }
      const cs = go(costS[i], i < o.cost ? 1 : 0, 6); u.uShow.value = cs; u.uHov.value = go(hov[i], whole && (al.hover === i ? 1 : al.pick === i ? .22 : 0) || (S.k === 5 && !t ? .25 * cs : 0), 7);
      const n = whole ? N : i; if (whole || i < N) { const p = bake.pieces[n]; u.uPc.value = whole ? -1 : i; u.uPl.value = pls[n]; u.bbLo.value.set(...p.lo); u.bbHi.value.set(...p.hi); u.uTile.value.set(n % 3, Math.floor(n / 3), 0, 0);
        if (whole) { const f = .56 / bake.ext[N] * cl(fill.x); u.uHas.value = 1; m4.compose(p1.set(0, 0, .30), q2.identity(), one.setScalar(f)).multiply(m.makeTranslation(-pc[N].x, -pc[N].y, -pc[N].z)); u.uToP.value.copy(m4).invert(); u.uEH.value = .56; u.uEtch.value = cl(fill.x * 1.2 - .1); u.uGlowE.value = u.uHov.value; u.dyeA.value = TINT[i][0]; u.dyeB.value = TINT[i][1]; }
        else { const show = s.b.x > .004 && s.a.x > .5 && S.k < 5; u.uHas.value = show ? 1 : 0; u.uToP.value.copy(shards[i].matrix).invert().multiply(b.matrix); u.uEH.value = bake.ext[i] * fit(i); u.uEtch.value = cl(s.e.x); u.uGlowE.value = cl(s.gl.x, 0, 1.2); u.uBad.value = cl(s.bad.x); u.dyeA.value = B0[0]; u.dyeB.value = B0[1]; } } };
    const m = m5; R.getDrawingBufferSize(res); const list = []; blocks.forEach((b, i) => { setB(b, b.u, i); b.visible = b.u.uShow.value > .01; b.u.oCam.value.copy(cam.position).applyMatrix4(m4.copy(b.matrix).invert()); b.u.uRes.value = res; list.push([b, b.pos.distanceTo(cam.position)]); const r = mirs[i]; if (r) { for (const k of ["uShow", "uHov", "uBad", "uEtch", "uGlowE", "uHas", "uPc", "uPl", "uEH", "dyeA", "dyeB"]) r.u[k].value = b.u[k].value; r.u.bbLo.value.copy(b.u.bbLo.value); r.u.bbHi.value.copy(b.u.bbHi.value); r.u.uTile.value.copy(b.u.uTile.value); r.u.uToP.value.copy(b.u.uToP.value); r.u.uRes.value = res; r.matrix.makeTranslation(0, 2 * WY, 0).scale(one.set(1, -1, 1)).multiply(b.matrix); r.u.oCam.value.copy(cam.position).applyMatrix4(m4.copy(r.matrix).invert()); r.visible = b.visible; r.renderOrder = 0; } });
    setB(vote, vote.u, 0); vote.visible = voteS.x > .02; vote.u.oCam.value.copy(cam.position).applyMatrix4(m4.copy(vote.matrix).invert()); vote.u.uRes.value = res; list.push([vote, vote.pos.distanceTo(cam.position)]);
    const px1 = 2 * Math.tan(cam.fov * Math.PI / 360) / res.y; [body, ...shards].forEach(q => { q.u.oCam.value.copy(cam.position).applyMatrix4(m4.copy(q.matrix).invert()); q.u.uPx.value = px1; list.push([q, (q.at || p1.set(0, .6, 0)).distanceTo(cam.position)]); });
    list.sort((a, b) => b[1] - a[1]).forEach(([q], i) => q.renderOrder = 1 + i); scene.traverse(q => { if (!q.matrixAutoUpdate) q.matrixWorld.copy(q.matrix); });
    const gh = o.ghost * ss(1.02, 1.25, st.s + .12); ghost.visible = gh > .01; if (ghost.visible) { ghost.material.uniforms.uA.value = gh * .85; const f = 2.414; ghost.matrix.compose(p1.set(0, pc[N].y * f, -.02), q1, one.setScalar(bake.ext[N] * f)).multiply(m4.makeTranslation(pc[N].x / bake.ext[N], 0, 0)); ghost.matrixWorld.copy(ghost.matrix); ghost.renderOrder = 60; }
    const away = A.reduce((x, s) => x + cl(s.a.x), 0) / N; shU.uFade.value = 1 - away; W.uAO.value.set(-shR.x - shR.z / 2, -shR.y - shR.w / 2, st.s, 1 - away);
    const key = [turn.x, turn.y, st.s, yawS.x, gg, away, split, st.fog].map(x => (+x).toFixed(3)).join(); if ((key !== lastKey && (tick++ % 2 === 0 || split)) || first) { lastKey = key; shade(); }
    R.setRenderTarget(null); R.render(scene, cam); first = false;
  };
  const m5 = new THREE.Matrix4(), res = new THREE.Vector2(), B0 = [vec(dyeA), vec(dyeB)]; api.renderer = R; api.cam = cam; return api;
}
