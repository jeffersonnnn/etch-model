// The sheet. One set of engraved lines (plate.bin), inked by the weights of the model, drawn as ribbons in WebGL2.
// The plate has 4 x 5 tiles. Every state of the page is a position, a size and an amount of ink for each tile.
export const W = 960, H = 1200, COLS = 4, ROWS = 5, N = 20, TS = 240;
export const PINK = "#f5ccd0", BLUE = "#14227f", ORANGE = "#ff5a1c", BAD = 12;
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), { min, max, abs, sin, cos, PI, hypot, floor, exp, sqrt } = Math;
export const cl = (x, a = 0, b = 1) => min(b, max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
export const back = t => { t = cl(t) - 1; return 1 + 2.4 * t * t * t + 1.4 * t * t; };
// bg, key ink, second ink for each kind of paper
const BANDS = { paper: [PINK, BLUE, ORANGE], blue: [BLUE, PINK, "#ff7a45"], orange: [ORANGE, BLUE, "#ffe1df"] };
const VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 aP; layout(location=1) in vec4 aQ; layout(location=2) in vec4 aR;
uniform vec2 uV; uniform vec4 uA[20], uB[20]; uniform float uC[20], uPart[8]; uniform vec4 uLens, uMask; uniform vec3 uKey; uniform vec4 uPulse; uniform float uBeak, uBlink, uT, uQuant, uShare, uGhost, uLife; uniform vec2 uGhostO, uLook; uniform bool uProof; uniform float uEdge; uniform vec2 uNeg;
out float vD, vH, vInk, vHot, vA; 
void main(){
  vec2 p=aP.xy, n=aP.zw; float side=aQ.x, w=aQ.y, wt=aQ.z, rnd=aQ.w, ord=aR.w, ink=aR.z; int t=int(aR.x), part=int(aR.y);
  if(uQuant>0.) wt=mix(wt, floor(wt*2.+.5)/2., uQuant);
  float g=w*uPart[part];
  if(part!=3&&part!=4) g*=mix(1., .5+.92*wt, uLife); else g*=mix(1.,.94+.12*wt,uLife);
  vec2 e=p-vec2(668.,384.); float d=length(e);
  // a word runs from the eye to the beak, and some of it goes down the throat
  if(part<5){ float dir=smoothstep(-.35,.8,dot(e/max(d,1.),normalize(vec2(.96,.25))))+.55*smoothstep(.2,.9,dot(e/max(d,1.),normalize(vec2(.25,.97))))*smoothstep(640.,200.,d); vec4 q=(vec4(d)-(uT-uPulse)*620.)/46.; vec4 k=exp(-q*q)*step(uPulse,vec4(uT)); g*=1.+1.25*dir*(k.x+k.y+k.z+k.w); p+=e/max(d,1.)*dir*(k.x+k.y+k.z+k.w)*3.2; }
  if(part==2){ vec2 o=p-vec2(758.,447.); float a=uBeak*.085; p=vec2(758.,447.)+mat2(cos(a),sin(a),-sin(a),cos(a))*o; }
  if(part==1){ vec2 o=p-vec2(758.,447.); float a=-uBeak*.02; p=vec2(758.,447.)+mat2(cos(a),sin(a),-sin(a),cos(a))*o; }
  if(part==3){ p+=uLook*smoothstep(43.,20.,d); p.y=mix(p.y,384.+40.,uBlink); g*=1.-uBlink*.8; }
  if(part==4){ g*=smoothstep(.0,.35,uBlink); p.y=mix(384.-41.,p.y,uBlink); }
  if(part==6){ vec2 o=p-vec2(520.,640.); float a=uKey.z; p=vec2(520.,640.)+mat2(cos(a),sin(a),-sin(a),cos(a))*o+uKey.xy; }
  if(uMask.w>0.&&part<6) g*=1.-uMask.w*smoothstep(uMask.z-1.,uMask.z+1.,distance(p,uMask.xy));
  if(uGhost>0.) g*=uGhost;
  vec4 A=uA[t], B=uB[t]; vec2 c=vec2((mod(float(t),4.)+.5)*240.,(floor(float(t)/4.)+.5)*240.);
  float r=A.w; vec2 q=p-c; if(uProof){ r+=B.w; q+=vec2(B.w*26.,0.); g*=uC[t]*1.25; }
  mat2 R=mat2(cos(r),sin(r),-sin(r),cos(r)); vec2 s=R*(q*A.z)+A.xy; n=R*n; if(uGhost>0.) s+=uGhostO;
  // the cut: lines behind the front have ink, lines in front of it are only the faint transfer
  float cut=B.x, heat=0.; if(!uProof){ float on=smoothstep(cut+.001,cut-.004,ord); heat=on*smoothstep(cut-.13,cut-.01,ord)*step(cut,.9999)+0.; g=mix(g*B.z, g*(1.+.5*heat), on); }
  if(part==3&&!uProof&&(s.y>uEdge?uNeg.y:uNeg.x)>.5) g=max(0.,2.25-w)*uPart[3]*(1.-uBlink);
  g*=B.y*A.z;
  if(uShare>0.&&part<5&&p.x*.18+(1200.-p.y)<uShare) heat=1.;
  // the loupe
  if(uLens.w>.001){ vec2 o=s-uLens.xy; float l=length(o), Rr=uLens.z, M=3.7; float a0=Rr*.8/M; float l2=l<a0?l*M:l<Rr?Rr-(Rr-a0*M)*pow((Rr-l)/(Rr-a0),1.6):l; s=uLens.xy+o/max(l,.001)*mix(l,l2,uLens.w); float in_=smoothstep(Rr*1.0,a0*.55,l)*uLens.w; g*=mix(1.,.16,in_); }
  float h=max(g*.5,0.); vH=h; vInk=ink; vHot=uProof?1.:heat; vA=1.;
  float ex=h>.02?h+.8:0.; s+=n*side*ex; vD=side*ex;
  gl_Position=vec4(s.x/uV.x*2.-1.,1.-s.y/uV.y*2.,0.,1.);
}`;
const FS = `#version 300 es
precision highp float;
in float vD, vH, vInk, vHot, vA; out vec4 o; uniform float uPr, uEdge, uAlpha, uVh; uniform vec3 uK1, uK2, uL1, uL2; uniform bool uProof;
void main(){ float a=clamp((vH-abs(vD))*uPr+.5,0.,1.)*min(1.,vH*2.*uPr+.12)*uAlpha; if(a<.004) discard; float y=uVh-gl_FragCoord.y/uPr; bool lo=y>uEdge; vec3 k=lo?uL1:uK1, j=lo?uL2:uK2; vec3 c=mix(mix(k,j,vInk),j,vHot); o=vec4(c*a,a); }`;
const PV = `#version 300 es
void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.; gl_Position=vec4(p,0.,1.); }`;
// tinted paper: fibres, tooth, and a pale wave underprint
const PF = `#version 300 es
precision highp float; out vec4 o; uniform float uPr, uEdge, uVh, uScroll; uniform vec2 uV; uniform vec3 uG1, uG2, uU1, uU2;
float h(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){ vec2 s=vec2(gl_FragCoord.x/uPr,uVh-gl_FragCoord.y/uPr); bool lo=s.y>uEdge; vec2 p=s+vec2(0.,uScroll); vec3 g=lo?uG2:uG1, u=lo?uU2:uU1;
 float t=n(p*.9)*.5+n(p*.34)*.3+n(vec2(p.x*.05,p.y*.6))*.2; g*=.985+.03*t;
 float f=0.; for(int i=0;i<2;i++){ float a=float(i)*3.14159; float v=p.y/7.+1.15*sin(p.x/47.+a)+.8*sin(p.x/173.+p.y/310.); float d=abs(fract(v)-.5)/max(fwidth(v),1e-4); f=max(f,clamp(.95-d,0.,1.)); }
 float band=.35+.65*smoothstep(.25,.75,n(p*.0031+vec2(0.,4.))); o=vec4(mix(g,u,f*.075*band),1.); }`;

export async function createScene(gl2, ov, { ints, pr, light }) {
  const gl = gl2.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "low-power" }); if (!gl) throw Error("no WebGL2");
  const g = ov.getContext("2d"), bin = new Uint8Array(await (await fetch("/plate.bin")).arrayBuffer());
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace("[0]", ""); u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const L = prog(VS, FS), P = prog(PV, PF);

  // ---- ink the plate: walk along every line, one weight each 10 units
  const mags = Array.from(ints.subarray(0, 40000), abs).filter(Boolean).sort((a, b) => a - b), top = mags[floor(mags.length * .86)] || 1; let cur = 0; const next = () => ints[cur++ % ints.length];
  const segs = [], sites = Array.from({ length: N }, () => []); let seed = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let o = 0; o < bin.length;) {
    const n = bin[o] | bin[o + 1] << 8, f = bin[o + 2], ink = f & 1, part = f >> 1 & 7, main = f & 16; o += 3; const q = []; let s = 0, a = next(), b = next(), at = 0;
    for (let i = 0; i < n; i++, o += 5) { const x = ((bin[o] | bin[o + 1] << 8) - 2000) / 40, y = ((bin[o + 2] | bin[o + 3] << 8) - 2000) / 40, w = bin[o + 4] / 34; if (i) { const p = q[i - 1], d = hypot(x - p[0], y - p[1]); s += d; while (s - at > 10) { if (main && w > .25) { const k = cl(1 - (s - at - 10) / max(d, .01)), sx = mix(p[0], x, k), sy = mix(p[1], y, k), t = tileAt(sx, sy); sites[t].push([sx, sy, Math.atan2(y - p[1], x - p[0]), b, ink, part]); } at += 10; a = b; b = next(); } } const k = (s - at) / 10, e = k * k * (3 - 2 * k); q.push([x, y, w, min(1.25, mix(abs(a), abs(b), e) / top)]); }
    // cut the line where it crosses from one tile to another
    const id = rnd(); let r = [q[0]], t = tileAt(q[0][0], q[0][1]); const end = () => { if (r.length > 1) segs.push({ r, t, ink, part, id, main }); };
    for (let i = 1; i < n; i++) { const p = q[i - 1], c = q[i], u = tileAt((p[0] + c[0]) / 2, (p[1] + c[1]) / 2), v = tileAt(c[0], c[1]); if (v !== t) { const m = cross(p, c, t); r.push(m); end(); t = v; r = [m]; } r.push(c); } end();
  }
  // one number for each spot: the second ink has the right of way on the breast
  sites.forEach((a, t) => { const m = new Map(), keep = []; a.sort((p, q) => q[4] - p[4]); for (const p of a) { const i = floor(p[0] / 8), j = floor(p[1] / 8); let ok = 1; for (let y = -1; y < 2 && ok; y++) for (let x = -1; x < 2 && ok; x++) for (const q of m.get((j + y) * 999 + i + x) || []) { const dx = p[0] - q[0], dy = p[1] - q[1], c = cos(q[2]), n = sin(q[2]); if (abs(dx * c + dy * n) < 8.4 && abs(dy * c - dx * n) < 4.7) { ok = 0; break; } } if (ok) { const k = j * 999 + i; (m.get(k) || m.set(k, []).get(k)).push(p); keep.push(p); } } sites[t] = keep; });
  function tileAt(x, y) { return cl(floor(x / TS), 0, 3) + 4 * cl(floor(y / TS), 0, 4); }
  function cross(p, c, t) { const x0 = t % 4 * TS, y0 = floor(t / 4) * TS; let k = 1; for (const [a, b, e, s] of [[p[0], c[0], x0, -1], [p[0], c[0], x0 + TS, 1], [p[1], c[1], y0, -1], [p[1], c[1], y0 + TS, 1]]) if ((b - e) * s > 0 && b !== a) k = min(k, cl((e - a) / (b - a))); return p.map((v, i) => mix(v, c[i], k)); }
  // order of the cut inside each tile
  const by = Array.from({ length: N }, () => []); segs.forEach(s => { const m = s.r[s.r.length >> 1]; s.key = m[1] + m[0] * .42 + (s.main ? 0 : 34); by[s.t].push(s); }); by.forEach(a => a.sort((p, q) => p.key - q.key).forEach((s, i) => s.rank = i / a.length));
  segs.sort((a, b) => b.ink - a.ink || a.part - b.part);
  const np = segs.reduce((a, s) => a + s.r.length, 0), vb = new Float32Array(np * 24), ib = new Uint32Array((np - segs.length) * 6); let v = 0, ii = 0; const trail = Array.from({ length: N }, () => []), inkRow = new Float64Array(1500);
  for (const s of segs) { const r = s.r, n = r.length; for (let i = 0; i < n; i++) { const a = r[max(0, i - 1)], b = r[min(n - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, ord = s.rank * .9 + .1 * i / n; if (s.part < 5) { trail[s.t].push([ord, r[i][0], r[i][1]]); inkRow[cl(floor(r[i][0] * .18 + 1200 - r[i][1]), 0, 1499)] += r[i][2]; } for (const d of [-1, 1]) { vb.set([r[i][0], r[i][1], nx, ny, d, r[i][2], r[i][3], s.id, s.t, s.part, s.ink, ord], v * 12); v++; } if (i < n - 1) { const k = v - 2; ib.set([k, k + 1, k + 2, k + 1, k + 3, k + 2], ii); ii += 6; } } }
  trail.forEach(a => a.sort((p, q) => p[0] - q[0])); let sum = 0; const total = inkRow.reduce((a, b) => a + b, 0), cum = inkRow.map(x => (sum += x) / total), shareAt = f => { const i = cum.findIndex(x => x >= f); return i < 0 ? 1500 : i; };
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, vb, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ib, gl.STATIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); } gl.bindVertexArray(null);
  const empty = gl.createVertexArray();

  let vw = 0, vh = 0; const size = () => { const r = gl2.getBoundingClientRect(); vw = r.width; vh = r.height; for (const c of [gl2, ov]) { c.width = Math.round(vw * pr); c.height = Math.round(vh * pr); } }; size();
  const S = { time: 0, pulse: [-9, -9, -9, -9], pi: 0, beak: 0, beakV: 0, beakTo: 0, blink: 0, nextBlink: 2.5, look: [0, 0], lens: { x: 0, y: 0, vx: 0, vy: 0, s: 0, sv: 0, tx: 0, ty: 0, on: 0 }, burin: { x: 0, y: 0, on: 0 } };

  // a state: where each tile is and how much ink it has
  const blank = () => ({ a: new Float32Array(80), b: new Float32Array(80), c: new Float32Array(N), part: [1, 1, 1, 1, 1, 1, 0, 0], key: [0, 0, 0], mask: [600, 420, 336, 0], quant: 0, share: 0, ghost: 0, go: [0, 0], lens: true, over: null });
  const whole = (r, o = {}) => { const s = (o.s || min(r.w / W, r.h / H)), q = blank(), cx = r.x + r.w / 2 + (o.dx || 0), cy = r.y + r.h / 2 + (o.dy || 0), gap = o.gap || 0; for (let i = 0; i < N; i++) { q.a.set([cx + (i % 4 - 1.5) * (TS * s + gap), cy + (floor(i / 4) - 2) * (TS * s + gap), s, 0], i * 4); q.b.set([2, 1, 1, 0], i * 4); } q.s = s; return q; };
  const grid = (r, n = 10) => { const rows = Math.ceil(N / n), Q = min((r.w + 10) / n - 10, (r.h + 22) / rows - 22), q = blank(), x0 = r.x + (r.w - (n * (Q + 10) - 10)) / 2, y0 = r.y + (r.h - (rows * (Q + 22) - 22)) / 2; for (let i = 0; i < N; i++) { q.a.set([x0 + (i % n + .5) * (Q + 10) - 5, y0 + (floor(i / n) + .5) * (Q + 22) - 11 + 11, Q / TS, 0], i * 4); q.b.set([2, 1, 1, 0], i * 4); } q.s = Q / TS; q.Q = Q; return q; };
  const blend = (p, q, t) => { const o = blank(); for (let i = 0; i < N; i++) { const d = (i * 7 % N) / N * .34, k = ss(d, d + .66, t), l = sin(k * PI); for (let j = 0; j < 4; j++) { o.a[i * 4 + j] = mix(p.a[i * 4 + j], q.a[i * 4 + j], k); o.b[i * 4 + j] = mix(min(p.b[i * 4 + j], 1.2), min(q.b[i * 4 + j], 1.2), k); } o.b[i * 4] = max(min(p.b[i * 4], 1.2), min(q.b[i * 4], 1.2)); o.a[i * 4 + 3] += l * ((i * 13 % 7) / 7 - .43) * .5; o.a[i * 4 + 2] *= 1 - l * .06; o.c[i] = mix(p.c[i], q.c[i], k); } o.part = p.part.map((x, i) => mix(x, q.part[i], t)); o.key = p.key.map((x, i) => mix(x, q.key[i], t)); o.mask = p.mask.map((x, i) => i < 3 ? x : mix(x, q.mask[i], t)); o.quant = mix(p.quant, q.quant, t); o.share = t < .5 ? p.share * (1 - t * 2) : q.share * (t * 2 - 1); o.s = mix(p.s, q.s, t); o.lens = false; if (p.ghost && t < .3) { o.ghost = p.ghost * (1 - t / .3); o.go = p.go; } o.over = () => { g.save(); if (t < .4) { g.globalAlpha = 1 - t / .4; p.over?.(); } if (t > .6) { g.globalAlpha = (t - .6) / .4; q.over?.(); } g.restore(); }; return o; };

  // ---- marks on the overlay
  let edge = 1e6, up = BANDS.paper, lo = BANDS.paper; const col = (y, i) => (y > edge ? lo : up)[i];
  const reg = (x, y, r, k = 1) => { g.strokeStyle = col(y, 1); g.lineWidth = 1; g.beginPath(); g.moveTo(x - r * k, y); g.lineTo(x + r * k, y); g.moveTo(x, y - r * k); g.lineTo(x, y + r * k); g.stroke(); g.beginPath(); g.arc(x, y, r * .52 * k, 0, PI * 2); g.stroke(); };
  const crop = (x, y, w, h, l = 14, d = 7) => { g.strokeStyle = col(y, 1); g.lineWidth = 1; g.beginPath(); for (const [cx, cy, a, b] of [[x, y, -1, -1], [x + w, y, 1, -1], [x, y + h, -1, 1], [x + w, y + h, 1, 1]]) { g.moveTo(cx + a * d, cy); g.lineTo(cx + a * (d + l), cy); g.moveTo(cx, cy + b * d); g.lineTo(cx, cy + b * (d + l)); } g.stroke(); };
  // `show` is how much of the number shows. In the film a number waits until its tile has landed, and it keeps clean paper under it.
  const box = (x, y, Q, n, done, live, show = 1, clean = false) => { const c = col(y, 1); g.strokeStyle = c; g.lineWidth = live ? 1.8 : 1; g.strokeRect(x - Q / 2, y - Q / 2, Q, Q); g.fillStyle = c; const f = max(9, min(17, Q * .11)); g.font = `400 ${f}px Chonburi`; g.textAlign = "left"; g.textBaseline = "alphabetic"; const al = g.globalAlpha; g.globalAlpha = al * (done || live ? 1 : .8); const no = String(n).padStart(2, "0"), top = y - Q / 2 - 8 - f; if (clean) { g.globalAlpha = al; g.fillStyle = col(y, 0); g.fillRect(x - Q / 2 - 1, top + 3, g.measureText(no).width + 5, f + 3); if (done) g.fillRect(x + Q / 2 - f * 1.2, top + 3, f * 1.2 + 1, f + 3); g.fillStyle = c; g.globalAlpha = al * (done || live ? 1 : .8); } g.globalAlpha *= show; g.fillText(no, x - Q / 2 + 1, y - Q / 2 - 5); g.globalAlpha = al * (done || live ? 1 : .8); labels.push([x - Q / 2 - 3, top, g.measureText(no).width + 8, f + 7]); if (done) labels.push([x + Q / 2 - f * 1.3, top, f * 1.3 + 3, f + 7]); if (done) { const s = f * .34; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x + Q / 2 - s * 3.2, y - Q / 2 - 5 - s); g.lineTo(x + Q / 2 - s * 2.1, y - Q / 2 - 4); g.lineTo(x + Q / 2 - 1, y - Q / 2 - 6 - s * 2); g.stroke(); } g.globalAlpha = al; };
  // a clip with a hole for each number, so that the tool can not cross one
  let labels = []; const under = () => { g.beginPath(); g.rect(0, 0, vw, vh); for (const [x, y, w, h] of labels) g.rect(x, y, w, h); g.clip("evenodd"); };
  const burin = (x, y, s = 1) => { const c = col(y, 1), k = col(y, 2); g.save(); under(); g.translate(x, y); g.scale(s, -s); g.rotate(-.62); g.fillStyle = c; g.strokeStyle = col(y, 0); g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(12, -5.5); g.lineTo(62, -5.5); g.lineTo(62, 3.5); g.lineTo(5, 3.5); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(60, -7); g.lineTo(72, -8); g.bezierCurveTo(88, -20, 112, -17, 113, -1); g.bezierCurveTo(112, 9, 90, 10, 72, 6); g.lineTo(60, 5); g.closePath(); g.fillStyle = k; g.fill(); g.strokeStyle = c; g.stroke(); g.strokeStyle = k; g.lineWidth = 1.5; g.beginPath(); const a = S.time * 9; for (let i = 0; i <= 22; i++) { const r = 1 + i * .34, q = a + i * .42; g[i ? "lineTo" : "moveTo"](-7 + cos(q) * r, -7 + sin(q) * r); } g.stroke(); g.restore(); };
  const frontOf = (q, i, c) => { const a = trail[i]; if (!a.length) return null; let l = 0, h = a.length - 1; while (l < h) { const m = l + h >> 1; a[m][0] < c ? l = m + 1 : h = m; } const p = a[l], s = q.a[i * 4 + 2]; return [q.a[i * 4] + (p[1] - (i % 4 + .5) * TS) * s, q.a[i * 4 + 1] + (p[2] - (floor(i / 4) + .5) * TS) * s]; };
  const cutter = (q, i, c, s) => { const f = frontOf(q, i, c); if (!f) return; const b = S.burin; if (hypot(f[0] - b.x, f[1] - b.y) > 500 || !b.on) { b.x = f[0]; b.y = f[1]; } b.x += (f[0] - b.x) * .42; b.y += (f[1] - b.y) * .42; b.on = 2; burin(b.x, b.y, s); };
  const tick = (x, y, s, c) => { g.strokeStyle = c; g.lineWidth = max(1.6, s * .17); g.beginPath(); g.moveTo(x - s, y); g.lineTo(x - s * .25, y + s * .7); g.lineTo(x + s, y - s * .8); g.stroke(); };
  const refuse = (x, y, Q, k) => { g.save(); g.translate(x, y); g.rotate(-.16); g.scale(2 - k, 2 - k); g.globalAlpha *= cl(k * 2); const c = col(y, 2); g.strokeStyle = c; g.lineWidth = Q * .045; const s = Q * .34; g.strokeRect(-s, -s, s * 2, s * 2); g.beginPath(); g.moveTo(-s * .55, -s * .55); g.lineTo(s * .55, s * .55); g.moveTo(s * .55, -s * .55); g.lineTo(-s * .55, s * .55); g.stroke(); g.restore(); };
  const corners = (q, f) => { const h = q.s * TS / 2, x = i => q.a[i * 4], y = i => q.a[i * 4 + 1]; for (let r = 0; r <= 5; r++) for (let c = 0; c <= 4; c++) { const a = min(c, 3) + 4 * min(r, 4); f(x(a) + (c > 3 ? h : -h), y(a) + (r > 4 ? h : -h), c, r); } };

  // ---- the states of the sheet, one for each section
  const states = [
    (r, p, x) => { const q = whole(r, { gap: x.drag * 11, s: min(r.w / W, r.h / H) * (1 - x.drag * .06) }); q.over = () => { if (x.drag > .02) corners(q, (a, b) => { g.save(); g.globalAlpha *= x.drag; reg(a, b, 9, x.drag); g.restore(); }); }; return q; },
    (r, p, x) => { const s0 = min(r.w / W, r.h / H), peel = ss(.05, .42, p), k = ss(.36, .88, p), s = s0 * mix(1, x.ratio, k), q = whole(r, { s, dx: mix(0, 0, k) }); q.ghost = (1 - ss(.22, .44, p)) * .62; q.go = [26 + peel * s0 * 420, 18 - peel * 30]; q.part[5] = 1 - ss(.12, .4, p); q.quant = ss(.3, .55, p); q.lens = p < .02; q.over = () => { const w = W * s0, h = H * s0, X = r.x + (r.w - w) / 2, Y = r.y + (r.h - h) / 2; g.save(); g.globalAlpha *= ss(.3, .5, p); g.strokeStyle = col(Y, 1); g.lineWidth = 1; g.setLineDash([2, 5]); g.strokeRect(X, Y, w, h); g.setLineDash([]); g.restore(); crop(X, Y, w, h); if (k > .02) crop(r.x + r.w / 2 - W * s / 2, r.y + r.h / 2 - H * s / 2, W * s, H * s, 9, 5); }; return q; },
    (r, p, x) => { const q = grid(r, r.w > r.h * 1.3 ? 10 : 5), f = cl((p - .07) * 1.14) * N, faint = mix(1, .2, ss(0, .07, p)); q.lens = false; q.part[5] = 1; for (let i = 0; i < N; i++) { q.b[i * 4] = f - i >= 1 ? 2 : cl(f - i); q.b[i * 4 + 2] = faint; } x.filled = min(N, floor(f)); q.over = () => { for (let i = 0; i < N; i++) box(q.a[i * 4], q.a[i * 4 + 1], q.Q, i + 1, f - i >= 1, f > i && f < i + 1); const i = floor(f); if (f > 0 && i < N) cutter(q, i, f - i, min(.9, q.Q / 130)); }; return q; },
    (r, p, x) => { const f = x.bad >= 0 ? 1 : ss(.06, .74, p), q = whole(r, { gap: x.bad >= 0 ? 4 : 5 * (1 - ss(.8, .95, p)) }); const ok = i => cl((f * 1.15 - (i / N)) * 7); for (let i = 0; i < N; i++) { const k = ok(i), e = 1 - back(k); q.c[i] = p > .01 || x.bad >= 0 ? .9 * ss(0, .12, p + (x.bad >= 0 ? 1 : 0)) * (1 - ss(.9, 1, k)) : 0; q.b[i * 4 + 3] = .062 * e; if (x.bad >= 0) { q.b[i * 4 + 1] = i === x.bad ? 1 : .5; if (i === x.bad) { q.c[i] = .95; q.b[i * 4 + 3] = .05 + .016 * sin(S.time * 1.7); q.a[i * 4] += x.shake * 12 * sin(S.time * 42); q.a[i * 4 + 2] *= 1.07; } } } q.lens = p > .9 && x.bad < 0; q.over = () => { corners(q, (a, b, c, d) => { const i = min(c, 3) + 4 * min(d, 4); reg(a, b, 7, x.bad >= 0 ? 1 : .62 + .38 * back(ok(i))); }); if (x.bad >= 0) { const i = x.bad; refuse(q.a[i * 4], q.a[i * 4 + 1], TS * q.s, cl(x.badT * 5)); } }; return q; },
    (r, p, x) => { const k = ss(.02, .3, p), snap = back(ss(.2, .42, p)), tear = ss(.5, .86, p), q = whole(r); q.part = [mix(1, .46, k), mix(1, .5, k), mix(1, .5, k), mix(1, .8, k), 1, mix(1, 0, k), ss(.06, .24, p), 0]; q.key = [mix(120, 0, snap), mix(-70, 0, snap), mix(.12, 0, snap)]; q.lens = false; const dx = -back(tear) * r.w * .045; for (let i = 0; i < N; i += 4) { const a = -.05 * back(tear), y = (floor(i / 4) - 2) * TS * q.s; q.a[i * 4] += dx - 2 + sin(a) * -y; q.a[i * 4 + 1] += tear * 8; q.a[i * 4 + 3] = a; } q.over = () => { const s = q.s, X = r.x + r.w / 2 - TS * s, Y = r.y + r.h / 2 - H * s / 2, h = H * s, al = ss(.3, .45, p); g.save(); g.globalAlpha *= al; g.fillStyle = col(Y, 1); for (let i = 0; i <= 60; i++) { const y = Y + i / 60 * h; if (tear < .01) { g.beginPath(); g.arc(X, y, 1.7, 0, 7); g.fill(); } } if (tear >= .01) { const z = (x0, rot) => { g.save(); g.translate(x0, Y + h / 2); g.rotate(rot); g.strokeStyle = col(Y, 1); g.lineWidth = 1.1; g.beginPath(); for (let i = 0; i <= 60; i++) { const y = -h / 2 + i / 60 * h; g.arc(0, y, 2.6, -PI / 2, PI / 2, rot === 0); } g.stroke(); g.restore(); }; z(X + dx - 2, -.05 * back(tear)); z(X + 3, 0); } g.restore(); crop(r.x + r.w / 2 - W * s / 2 + dx * .0, Y, W * s, h); }; return q; },
    (r, p, x) => { const s = min(r.w / W, r.h / H) * x.cost, q = whole(r, { s }); q.share = shareAt(x.part); q.part[5] = .9; q.lens = x.cost > .55; q.over = () => { const X = r.x + r.w / 2 - W * s / 2, Y = r.y + r.h / 2 - H * s / 2, m = min(r.w / W, r.h / H), mx = r.x + r.w / 2 - W * m / 2, my = r.y + r.h / 2 - H * m / 2; crop(X, Y, W * s, H * s, 9, 5); crop(mx, my, W * m, H * m); g.strokeStyle = col(my, 1); g.lineWidth = 1; g.setLineDash([2, 5]); g.strokeRect(mx, my, W * m, H * m); g.setLineDash([]); const n = x.pieces; g.fillStyle = col(Y, 1); if (n > 1) for (let i = 1; i < n; i++) { g.globalAlpha = .55; g.strokeStyle = col(Y, 1); g.lineWidth = 1; const y = Y + H * s * i / n; g.setLineDash([2, 4]); g.beginPath(); g.moveTo(X, y); g.lineTo(X + W * s, y); g.stroke(); g.setLineDash([]); } }; return q; },
    (r, p, x) => { const q = whole(r); q.part[5] = 1; return q; },
    (r, p, x) => { const s = min(r.w, r.h) / 850, q = whole(r, { s, dx: -120 * s, dy: 180 * s }); q.mask[3] = 1; q.part[5] = 0; q.part[7] = 1; q.lens = true; return q; },
    (r, p, x) => { const q = whole(r, { s: max(r.w / W, r.h / H * .94) }); q.over = null; return q; }
  ];

  // ---- the film: the tiles go into a long sheet of blocks, one by one
  const film = (t, x) => {
    const Rt = { x: vw * .5 - 10, y: 64, w: 20, h: 20 }, small = vw < 800, hTop = vh * (small ? .36 : .43), Q = min(vh - hTop - 70 - x.bar - 74, small ? vw * .5 : 280), sTop = hTop / H, home = whole({ x: 0, y: small ? 66 : 70, w: vw, h: hTop }, { s: sTop, gap: 7 * ss(.5, 1.3, t) }), cyc = .52, t0 = 2, i0 = (t - t0) / cyc, pan = cl(i0 - .7, 0, N - 1), stripY = (small ? 66 : 70) + hTop + (vh - hTop - (small ? 66 : 70) - x.bar) / 2 + 8, tEnd = t0 + N * cyc + 1.1, q = blank(), start = x.home;
    const sheet = grid({ x: vw * .06, y: 80, w: vw * .88, h: vh - 110 - x.bar }, small ? 4 : 7), out = ss(tEnd, tEnd + 1, t), chk = tEnd + 1.2, fin = tEnd + 6.2, join = t - fin; const lift = ss(0, 1.1, t), done = []; q.s = sTop; q.lens = false; q.part[5] = 1;
    for (let i = 0; i < N; i++) {
      const j = i * 4, arrive = t0 + i * cyc, go = ss(arrive - .75, arrive, t), sx = vw / 2 + (i - pan) * (Q + 30), k = cl((t - arrive) / .8), arc = sin(go * PI);
      let X = mix(mix(start.a[j], home.a[j], lift), sx, go), Y = mix(mix(start.a[j + 1], home.a[j + 1], lift), stripY, go) - arc * 14, s = mix(mix(start.a[j + 2], sTop, lift), Q / TS, go), rot = arc * ((i * 13 % 7) / 7 - .4) * .5, cut = t < arrive - .4 ? 2 : k >= 1 ? 2 : k, w = 1, pr = 0, pa = 0;
      X = mix(X, sheet.a[j], out); Y = mix(Y, sheet.a[j + 1], out); s = mix(s, sheet.a[j + 2], out);
      const ct = t - chk - i * .13; // the proof goes over the tile
      if (t > chk - .2 && join < .2) { const m = cl(ct / .75); pr = ss(-.2, .1, ct) * (1 - ss(.92, 1, m)) * .95; pa = .075 * (1 - back(m)); if (i === BAD) { const b = ct - .5; if (b > 0 && b < 1.9) { pr = .95 * (1 - ss(1.75, 1.9, b)); pa = .05 + .01 * sin(t * 20) * (b < .5); X += b < .55 ? sin(t * 44) * 7 * (1 - b / .55) : 0; const off = ss(.75, 1.15, b) * (1 - ss(1.2, 1.21, b)); Y += off * vh * .5; rot += off * .5; w = b > 1.2 ? ss(1.3, 1.7, b) : 1 - .999 * ss(1, 1.15, b); if (b > 1.2) { Y -= (1 - back(ss(1.25, 1.75, b))) * 46; pa = 0; pr = 0; } } else if (b >= 1.9) { pr = 0; pa = 0; } } done[i] = i === BAD ? ct > 2.3 : m >= 1; }
      if (join > 0) { const d = (i * 7 % N) / N * .5, e = ss(d, d + .95, join); X = mix(X, start.a[j], e); Y = mix(Y, start.a[j + 1], e); s = mix(s, start.a[j + 2], e) * (1 + .05 * sin(e * PI)); rot += sin(e * PI) * ((i * 11 % 5) / 5 - .4) * .4; pr = 0; w = 1; }
      q.a.set([X, Y, s, rot], j); q.b.set([cut, w, t > arrive - .4 ? .0 : 1, pa], j); q.c[i] = pr; if (t > arrive - .4 && t < arrive) q.b[j] = 0, q.b[j + 2] = mix(1, .16, ss(arrive - .4, arrive, t)); else if (k < 1 && t >= arrive) q.b[j + 2] = .16;
    }
    q.over = () => {
      if (lift < 1 || t < t0) corners(home, (a, b) => { g.save(); g.globalAlpha = ss(.5, 1, t) * (1 - ss(t0 - .5, t0, t)); reg(a, b, 8, back(ss(.6, 1.2, t))); g.restore(); });
      if (join < .1) for (let i = 0; i < N; i++) { const j = i * 4, arrive = t0 + i * cyc, a = ss(1, 1.9, t), sx = vw / 2 + (i - pan) * (Q + 30), X = mix(sx, sheet.a[j], out), Y = mix(stripY, sheet.a[j + 1], out), Z = mix(Q, sheet.Q, out), k = (t - arrive) / .8; if (X < -Z || X > vw + Z) continue; g.save(); g.globalAlpha = a * (1 - ss(-.1, .1, join)); box(X, Y, Z, i + 1, t > chk ? done[i] : k >= 1, k > 0 && k < 1, 1 - ss(arrive - .75, arrive - .6, t) * (1 - ss(arrive - .02, arrive + .12, t)), t > arrive); if (t < chk - 1) { const h = Z / 2 + 11, sn = back(ss(arrive - .12, arrive + .16, t)); for (const [u, v] of [[-1, 1], [1, 1]]) reg(X + u * (Z / 2 + 15), Y + v * h + 4 - (1 - sn) * 12 * v, 6, .5 + .5 * sn); } g.restore(); }
      const i = floor((t - t0) / cyc); if (i >= 0 && t < tEnd - .6) { const c = min(i, N - 1), k = (t - t0 - c * cyc) / .8; if (k < 1) cutter(q, c, cl(k), Q / 190); }
      const b = t - chk - BAD * .13 - .5; if (b > .1 && b < .95) refuse(sheet.a[BAD * 4], sheet.a[BAD * 4 + 1], sheet.Q, cl((b - .1) * 6));
    };
    const n = cl(floor((t - t0) / cyc), 0, N - 1) + (t > tEnd - .8 ? 1 : 0); q.info = { n, phase: t < t0 - .8 ? 0 : n < N ? 1 : t < chk ? 2 : t < chk + BAD * .13 + .6 ? 3 : t < chk + BAD * .13 + 1.8 ? 4 : t < fin ? 5 : 6, end: t > fin + 1.6 }; return q;
  };

  // ---- draw
  const U = (u, n, ...v) => u[n] && gl["uniform" + v.length + "f"](u[n], ...v), U3 = (u, n, h) => u[n] && gl.uniform3fv(u[n], rgb(h));
  const pass = (q, o = {}) => { const u = L.u; gl.uniform4fv(u.uA, q.a); gl.uniform4fv(u.uB, q.b); gl.uniform1fv(u.uC, q.c); gl.uniform1fv(u.uPart, o.part || q.part); U(u, "uGhost", o.ghost || 0); U(u, "uGhostO", ...(o.go || [0, 0])); gl.uniform1i(u.uProof, o.proof ? 1 : 0); U(u, "uAlpha", o.alpha ?? 1); U(u, "uMask", ...q.mask); U(u, "uKey", ...q.key); U(u, "uQuant", q.quant); U(u, "uShare", q.share); gl.drawElements(gl.TRIANGLES, ib.length, gl.UNSIGNED_INT, 0); };
  let shown = null;
  const render = (list, dt, v) => {
    S.time += dt; const T = S.time; edge = v.edge; up = BANDS[v.up]; lo = BANDS[v.lo];
    S.beakV += ((S.beakTo - S.beak) * 420 - S.beakV * 26) * dt; S.beak += S.beakV * dt; S.beakTo *= exp(-dt * 11);
    if (T > S.nextBlink) { const k = (T - S.nextBlink) / .26; S.blink = k < 1 ? sin(k * PI) ** .7 : 0; if (k >= 1) S.nextBlink = T + (rnd() < .2 ? .12 : 2.4 + rnd() * 4); }
    const q0 = list[0], l = S.lens, can = q0?.lens && l.on; l.sv += ((can ? 1 : 0) - l.s) * 150 * dt - l.sv * 15 * dt; l.s = cl(l.s + l.sv * dt, 0, 1.12); if (l.s < .02 && can && !l.was) { l.x = l.tx; l.y = l.ty; l.vx = l.vy = 0; } l.was = can; l.vx += (l.tx - l.x) * 210 * dt - l.vx * 22 * dt; l.vy += (l.ty - l.y) * 210 * dt - l.vy * 22 * dt; l.x += l.vx * dt; l.y += l.vy * dt;
    if (q0) { const ex = q0.a[40] + (668 - 600) * q0.s, ey = q0.a[5] + (384 - 360) * q0.s, dx = (v.mx ?? ex + 200) - ex, dy = (v.my ?? ey + 30) - ey, d = hypot(dx, dy) || 1, k = min(1, d / 160) * 4.5; S.look[0] += (dx / d * k - S.look[0]) * min(1, dt * 7); S.look[1] += (dy / d * k * .7 - S.look[1]) * min(1, dt * 7); }
    const R = cl((q0?.s || .6) * 205, 66, 132); gl.viewport(0, 0, gl2.width, gl2.height); gl.disable(gl.BLEND);
    gl.useProgram(P.p); gl.bindVertexArray(empty); U(P.u, "uPr", pr); U(P.u, "uEdge", edge); U(P.u, "uVh", vh); U(P.u, "uScroll", v.scroll); U(P.u, "uV", vw, vh); U3(P.u, "uG1", up[0]); U3(P.u, "uG2", lo[0]); U3(P.u, "uU1", up[1]); U3(P.u, "uU2", lo[1]); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(L.p); gl.bindVertexArray(vao); const u = L.u; U(u, "uPr", pr); U(u, "uEdge", edge); U(u, "uVh", vh); U(u, "uV", vw, vh); U3(u, "uK1", up[1]); U3(u, "uK2", up[2]); U3(u, "uL1", lo[1]); U3(u, "uL2", lo[2]); U(u, "uPulse", ...S.pulse); U(u, "uT", T); U(u, "uBeak", S.beak); U(u, "uBlink", S.blink); U(u, "uLook", ...S.look); U(u, "uLife", 1); U(u, "uNeg", +(v.up === "blue"), +(v.lo === "blue")); U(u, "uLens", l.x, l.y, R, l.s);
    g.setTransform(pr, 0, 0, pr, 0, 0); g.clearRect(0, 0, vw, vh); S.burin.on = max(0, S.burin.on - 1); labels = [];
    // nothing of the drawing goes over the footer
    const floorY = min(vh, max(0, v.floor ?? vh)); g.save(); if (floorY < vh) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, Math.round((vh - floorY) * pr), gl2.width, Math.round(floorY * pr)); g.beginPath(); g.rect(0, 0, vw, floorY); g.clip(); }
    for (const q of list) { if (q.ghost > .01 && !light) pass(q, { ghost: q.ghost, go: q.go, alpha: .5 }); if (q.c.some(x => x > .01)) pass(q, { proof: 1 }); pass(q); g.save(); q.over?.(); g.restore(); }
    if (q0 && l.s > .05) numbers(q0, l, R); g.restore(); gl.disable(gl.SCISSOR_TEST); shown = q0;
  };
  // the loupe: the real integers, set along the lines they ink
  const numbers = (q, l, R) => {
    const M = 3.7, a0 = R * .8 / M, s = q.s, f = cl(6 * s * M * .84, 8, 12.5), k = l.s; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `700 ${f}px "Libre Franklin"`;
    for (let t = 0; t < N; t++) { const X = q.a[t * 4], Y = q.a[t * 4 + 1], h = TS * s / 2; if (abs(X - l.x) > h + a0 || abs(Y - l.y) > h + a0 || q.b[t * 4 + 1] < .1) continue; for (const [sx, sy, an, w, ink, part] of sites[t]) { if (!q.part[part]) continue; const px = X + (sx - (t % 4 + .5) * TS) * s - l.x, py = Y + (sy - (floor(t / 4) + .5) * TS) * s - l.y, r = hypot(px, py); if (r > a0 * 1.06 || (part < 5 && hypot(sx - 668, sy - 384) < 46)) continue; const m = mix(1, M, k), al = cl((1 - r / (a0 * 1.06)) * 3.2) * cl(k * 1.4 - .3); const x = l.x + px * m, y = l.y + py * m, A0 = an > PI / 2 ? an - PI : an < -PI / 2 ? an + PI : an; g.globalAlpha = al; g.fillStyle = ink ? (y > edge ? lo : up)[0] === PINK ? "#c93200" : col(y, 2) : col(y, 1); const c = cos(A0), n = sin(A0); g.setTransform(pr * c, pr * n, -pr * n, pr * c, pr * x, pr * y); g.fillText(w, 0, 0); } }
    g.setTransform(pr, 0, 0, pr, 0, 0); g.globalAlpha = 1;
  };
  const speak = () => { S.pulse[S.pi++ % 4] = S.time; setTimeout(() => S.beakTo = 1.5, 230); };
  const close = () => gl.getExtension("WEBGL_lose_context")?.loseContext();
  return { S, size, close, states, film, blend, render, speak, points: np, sites: sites.reduce((a, b) => a + b.length, 0), get shown() { return shown; }, get vw() { return vw; }, get vh() { return vh; } };
}
