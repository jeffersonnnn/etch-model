// The music box. One object, posed by a flat set of numbers P. The scroll and the "Show me" film both write P.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
const N = 8, RW = .6, COLS = 64, ROWS = 8, STEP = Math.PI * 2 / COLS, BX = 3.9, BZ = -2.6, HALF = 1.62, BORE = 1.22, FL = -1.78, RZ = -.95;
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const io = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * x * (x * (6 * x - 15) + 10); };
const back = x => { x = cl(x); const c = 1.4; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
const arr = f => Array.from({ length: N }, (_, i) => typeof f === "function" ? f(i) : f);
const col = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export const STAGE = {
  moss: [col("#5d6e45"), col("#33401f")], butter: [col("#efe8b6"), col("#d3c98a")], lilac: [col("#ddd3dd"), col("#b7a8b9")],
  fern: [col("#4d6a4c"), col("#233824")], rose: [col("#8a2b4b"), col("#4a1128")],
};
const base = o => ({ az: -.5, el: .36, d: 12, tx: 0, ty: 0, tz: 0, sw: 6.4, sh: 3.6, ap: 1, asm: 1, ex: 0, chain: 0, cx: 0, key: 0, kt: 0, stack: 0, q: 0, rot: 0, gx: -7, gv: 0, qx: 0, gal: 0, bad: 0, st: 0,
  seat: arr(0), etch: arr(0), sh_: arr(1), vis: arr(1), A: STAGE.moss[0], B: STAGE.moss[1], ...o });
const lerpP = (a, b, t) => { const o = {}; for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].map((v, i) => mix(v, b[k][i], t)) : mix(a[k], b[k], t); return o; };

// ---- the film: explode, roll, seat, etch, come back, measure, join
export const FILM = 19.2, T_IN = 1.25, GAP = 1.15;
const blockX = i => (i - (N - 1) / 2) * BX;
function film(t) {
  const back0 = 13, c = cl((t - T_IN - 1.5) / GAP, 0, N - 1), cur = mix(c, Math.floor(c) + io(.45, 1, c % 1), .55), wide = io(11.2, 12.5, t) * (1 - io(13, 15.2, t)), out = io(13.1, 15.3, t), trk = io(.7, 2.5, t) * (1 - out), w = ss(0, 1, cur / (N - 1)), wo = Math.max(wide, out);
  return base({
    az: mix(mix(-.42, mix(-.46, .36, w), trk), mix(-.8, -.42, out), wo), el: mix(mix(.33, .17, trk), mix(.3, .24, out), wo), d: mix(12, 19, wide), tx: blockX(cur + .12) * trk * (1 - wide) + .6 * wide, ty: mix(0, -.05, trk), tz: -1.9 * trk,
    sw: mix(mix(mix(6.4, 9.4, ss(0, 1.2, t)), 7.2, trk), 21, wide), sh: mix(mix(3.6, 4.1, trk), 6.6, wide), ap: 1 - wide * .75,
    asm: Math.max(1 - ss(0, 1, t), ss(17.6, 18.8, t)), ex: .52 * io(0, 1.2, t) * (1 - io(17.3, 18.3, t)), chain: io(.15, 1.7, t) * (1 - io(14.9, 16.4, t)),
    seat: arr(i => cl((t - T_IN - i * GAP) / 1.55) * (1 - cl((t - back0 - i * .17) / 1.6))), etch: arr(i => cl((t - T_IN - i * GAP - 1.45) / 1.1)),
    qx: trk * (blockX(cur) + 5.2 - (cur - 3.5) * 1.12), st: ss(2, 2.6, t) * (1 - ss(11.65, 12, t)), gx: mix(-5.4, 5.4, cl((t - 15.5) / 1.8)), gv: ss(15, 15.5, t) * (1 - ss(17.2, 17.6, t)),
  });
}
const themed = (p, n, o = {}) => ({ ...p, A: STAGE[n][0], B: STAGE[n][1], ...o });

export function createScene(canvas, { pins, etch, mobile, reduced }) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: mobile });
  let dpr = Math.min(devicePixelRatio || 1, 1.5);
  R.toneMapping = THREE.NeutralToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .5, 120), U = { uT: { value: 0 }, uQ: { value: 0 }, uN: { value: null } };
  { const n = 32, d = new Uint16Array(n ** 3); let k = 7; for (let i = 0; i < d.length; i++) { k = (Math.imul(k, 1664525) + 1013904223) >>> 0; d[i] = THREE.DataUtils.toHalfFloat(k / 4294967296); } const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RedFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.needsUpdate = true; U.uN.value = t; }

  // ---- studio: soft boxes and strip lights, baked to an environment map
  {
    const st = new THREE.Scene(); st.background = new THREE.Color("#23241e");
    const card = (w, h, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); st.add(m); };
    card(9, 6, -2, 9, 3, "#fff6e2", 7); card(1.4, 11, -9, 2.5, 3.5, "#ffffff", 11); card(1, 9, 9, 3, 2, "#ffe9e6", 9); card(12, 1.4, 0, 3.4, 10, "#fffbe8", 5); card(18, 8, 1, 1, 13, "#e9e6dc", 1.25);
    card(14, 5, 0, 2, -11, "#b9c79a", 1.5); card(24, 24, 0, -8, 0, "#76855a", .55); card(1.2, 5, 4, 5, 9, "#ffffff", 7);
    const g = new THREE.PMREMGenerator(R); S.environment = g.fromScene(st, .025).texture; g.dispose();
  }
  S.environmentIntensity = .78;
  const sun = new THREE.DirectionalLight("#fff1d8", 2.05); sun.castShadow = true; sun.shadow.mapSize.setScalar(mobile ? 1024 : 1536); sun.shadow.radius = 5; sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; S.add(sun, sun.target);
  const rim = new THREE.DirectionalLight("#ffd9e2", .8); S.add(rim, rim.target);

  // ---- backdrop and floor
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { A: { value: new THREE.Color() }, B: { value: new THREE.Color() }, C: { value: new THREE.Vector2(.5, .5) }, asp: { value: 1 } },
    vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}",
    fragmentShader: "varying vec2 v;uniform vec3 A,B;uniform vec2 C;uniform float asp;void main(){vec2 d=(v-C)*vec2(asp,1.25);float k=smoothstep(.05,1.15,length(d));vec3 c=mix(A,B,k);float m=min(c.r,min(c.g,c.b));c+=(m<.04?.4*sqrt(m):m+.04)-m;gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" }));
  bg.frustumCulled = false; bg.renderOrder = -10; S.add(bg);
  const floorM = new THREE.ShadowMaterial({ opacity: .42 }), floor = new THREE.Mesh(new THREE.PlaneGeometry(160, 60), floorM); floor.rotation.x = -Math.PI / 2; floor.position.y = FL; floor.receiveShadow = true; floor.renderOrder = -5; S.add(floor);
  const blobT = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), g = x.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(.45, "rgba(255,255,255,.5)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const blob = (w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: blobT, transparent: true, depthWrite: false, opacity: .5 })); m.rotation.x = -Math.PI / 2; m.position.y = FL + .006; m.renderOrder = -4; return m; };

  // ---- materials
  const NOISE = `float h1(float n){return fract(sin(n*127.1)*43758.5453);}float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
  uniform highp sampler3D uN;float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/32.).r;}`;
  const hook = (m, { vdecl = "", vert = "", fdecl = "", color = "", normal = "", rough = "", emis = "", uni = {}, key }) => {
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U, uni);
      s.vertexShader = "varying vec3 vL;varying vec3 vLN;uniform float uT,uQ;" + vdecl + "\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvL=position;vLN=normal;" + vert);
      s.fragmentShader = "varying vec3 vL;varying vec3 vLN;uniform float uT;uniform mat3 normalMatrix;\n#define nM2 normalMatrix\n" + NOISE + fdecl + "\n" + s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n" + color)
        .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\n" + rough).replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + normal).replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n" + emis);
    }; m.customProgramCacheKey = () => key; return m;
  };
  // brushed steel: "axis" says how the scratches run. 0 = round the local X axis, 1 = along local X
  const steel = (axis, c = "#c9cbc6", r = .3, amp = .16) => hook(new THREE.MeshStandardMaterial({ color: c, metalness: 1, roughness: r }), { key: "steel" + axis + amp,
    normal: axis ? `{float c=vL.z*90.+vL.y*90.;float a=1.-smoothstep(.3,1.2,fwidth(c));float k=(n1(c)-.5)+(n1(c*2.7+9.)-.5)*.6;normal=normalize(normal+normalMatrix*vec3(0.,.35,1.)*k*${amp}*a);}`
      : `{float r=length(vL.yz);float c=r*95.;float a=1.-smoothstep(.3,1.2,fwidth(c));float k=(n1(c)-.5)+(n1(c*2.3+4.)-.5)*.6;normal=normalize(normal+normalMatrix*vec3(0.,vL.yz/max(r,.01))*k*.26*a*step(.5,abs(vLN.x)));vec2 dv=normalize((normalMatrix*vec3(0.,vL.yz/max(r,.01))).xy+1e-4);float an=pow(abs(dot(dv,vec2(.5,.866))),7.)+.55*pow(abs(dot(dv,vec2(.94,-.34))),9.);diffuseColor.rgb*=mix(1.,.5+1.15*an,step(.5,abs(vLN.x))*smoothstep(.2,.3,r));}`,
    rough: "roughnessFactor*=.82+.5*n1(" + (axis ? "vL.z*40.+vL.y*40." : "length(vL.yz)*44.") + ");" });
  const gloss = (c, o) => new THREE.MeshPhysicalMaterial({ color: c, roughness: .38, clearcoat: 1, clearcoatRoughness: .06, ...o });
  const M = { s0: steel(0), s1: steel(1), dark: steel(1, "#a3a89d", .34, .07), lacquer: gloss("#1d3a29"), butter: new THREE.MeshPhysicalMaterial({ color: "#dcb469", metalness: 1, roughness: .3, clearcoat: .6, clearcoatRoughness: .1 }) };

  const inst = (g, m, n) => { const x = new THREE.InstancedMesh(g, m, n); x.castShadow = x.receiveShadow = true; x.frustumCulled = false; return x; };
  const mesh = (g, m, p) => { const x = new THREE.Mesh(g, m); x.castShadow = x.receiveShadow = true; if (p) x.position.set(...p); return x; };
  const lathe = (pts, seg, a = Math.PI * 2, s = 0) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg, s, a).rotateZ(Math.PI / 2);
  const ext = (shape, depth, bevel = .02, seg = 2, cs = 24) => new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: seg, curveSegments: cs }).translate(0, 0, bevel - depth / 2);
  const M4 = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), O = new THREE.Vector3(1, 1, 1);

  // ---- the eight rings
  const ENAMEL = new THREE.Color("#a92a4f"), GAL = ["#b4244e", "#d08a17", "#3f7f78", "#8c6bb0", "#e9e2c0", "#5d8f3e", "#d23f69", "#d23f69"].map(c => new THREE.Color(c)), DULL = new THREE.Color("#6f6a66");
  const w2 = RW / 2 - .004, b = .035, seg = mobile ? 64 : 112;
  const bandG = lathe([[.84, -w2], [1 - b, -w2], [1 - b * .3, -w2 + b * .3], [1, -w2 + b], [1, 0], [1, w2 - b], [1 - b * .3, w2 - b * .3], [1 - b, w2], [.84, w2], [.84, -w2]], seg);
  const webS = new THREE.Shape().absarc(0, 0, .85, 0, Math.PI * 2), hole = (x, y, r) => webS.holes.push(new THREE.Path().absarc(x, y, r, 0, Math.PI * 2, true));
  hole(0, 0, .125); for (let i = 0; i < 6; i++) hole(Math.cos(i * Math.PI / 3) * .53, Math.sin(i * Math.PI / 3) * .53, .175);
  const webG = ext(webS, .07, .012, 2, 40).rotateY(Math.PI / 2), hubG = lathe([[.125, -.28], [.22, -.28], [.24, -.26], [.24, .26], [.22, .28], [.125, .28], [.125, -.28]], 40);
  const pinG = new THREE.CylinderGeometry(.8, 1, 1, mobile ? 6 : 8, 1, true).translate(0, .5, 0), dome = new THREE.SphereGeometry(.8, mobile ? 6 : 8, 3, 0, 7, 0, Math.PI / 2);
  const pinMerged = (() => { const a = pinG.toNonIndexed(), d = dome.toNonIndexed(), pa = a.attributes.position, pd = d.attributes.position, pos = new Float32Array(pa.array.length + pd.array.length), nor = pos.slice(), cap = new Float32Array(pos.length / 3);
    pos.set(pa.array); pos.set(pd.array, pa.array.length); nor.set(a.attributes.normal.array); nor.set(d.attributes.normal.array, pa.array.length); cap.fill(1, pa.count);
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setAttribute("aCap", new THREE.BufferAttribute(cap, 1)); return g; })();
  const PR = .025, pinVert = `float hh=mix(aH,ceil(aH*3.)/3.,uQ);float HH=.035+.085*hh;transformed=aCap>.5?vec3(position.x,HH/${PR}+position.y,position.z):vec3(position.x,position.y*HH/${PR},position.z);transformed*=${PR};vHit=aHit;`;
  const pinM = hook(new THREE.MeshStandardMaterial({ color: "#e4e2d6", metalness: 1, roughness: .2 }), { key: "pin", vdecl: "attribute float aH,aHit,aCap;varying float vHit;", vert: pinVert, fdecl: "varying float vHit;", emis: "totalEmissiveRadiance+=vec3(1.,.86,.5)*1.6*exp(-max(0.,uT-vHit)*3.2);" });
  const pinDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); pinDepth.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = "attribute float aH,aCap;uniform float uQ;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n" + pinVert.replace("vHit=aHit;", "")); };
  const rings = [], rowPins = Array.from({ length: COLS }, () => []);
  for (let i = 0; i < N; i++) {
    const g = new THREE.Group(), spin = new THREE.Group(), uOk = { value: -9 }, uBad = { value: 0 };
    const mat = hook(gloss(ENAMEL.clone(), { roughness: .42 }), { key: "enamel", uni: { uOk, uBad }, fdecl: "uniform float uOk,uBad;",
      color: `{float e=smoothstep(0.,.075,${w2.toFixed(3)}-abs(vL.x));diffuseColor.rgb*=mix(.42,1.,e)*(.92+.16*n3(vL*3.+${i}.7));float tr=abs(fract((vL.x+.3)/.075)-.5);diffuseColor.rgb*=1.-.13*smoothstep(.47,.5,tr);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.15,.14,.13)*(.7+.6*n3(vL*9.)),uBad);}`,
      emis: "totalEmissiveRadiance+=vec3(1.,.75,.45)*.32*exp(-max(0.,uT-uOk)*3.4);" });
    const band = mesh(bandG, mat), pg = pinMerged.clone(), hs = [], ms = [];
    for (let a = 0; a < COLS; a++) for (let c = 0; c < ROWS; c++) { const v = pins[i * COLS * ROWS + a * ROWS + c]; if (!v) continue; E.set((a + .5) * STEP, 0, 0); Q.setFromEuler(E); V.set((c + .5) * .075 - .3, .995, 0); V.applyQuaternion(Q); ms.push(new THREE.Matrix4().compose(V, Q, O)); rowPins[a].push([i, hs.length, c]); hs.push(v); }
    const pm = inst(pg, pinM, hs.length); ms.forEach((m, k) => pm.setMatrixAt(k, m)); pm.customDepthMaterial = pinDepth;
    pg.setAttribute("aH", new THREE.InstancedBufferAttribute(new Float32Array(hs), 1)); const hit = new THREE.InstancedBufferAttribute(new Float32Array(hs.length).fill(-99), 1); hit.setUsage(THREE.DynamicDrawUsage); pg.setAttribute("aHit", hit);
    const w1 = mesh(webG, M.s0, [-.235, 0, 0]), w3 = mesh(webG, M.s0, [.235, 0, 0]);
    spin.add(band, pm, w1, w3, mesh(hubG, M.s0)); g.add(spin); S.add(g); rings.push({ g, spin, mat, uOk, uBad, hit, roll: 0 });
  }

  // ---- the movement: comb, bed, brackets, spindle
  const mov = new THREE.Group(); S.add(mov);
  mov.add(mesh(new RoundedBoxGeometry(6, .2, 3.5, 4, .08), M.lacquer, [0, -1.48, .65]));
  for (const x of [-2.75, 2.75]) for (const z of [-.85, 2.15]) mov.add(mesh(new THREE.CylinderGeometry(.16, .2, .18, 24), M.dark, [x, FL + .09, z]));
  { const s = new THREE.Shape(); s.moveTo(-.62, -1.38); s.lineTo(.62, -1.38); s.lineTo(.62, -1.2); s.quadraticCurveTo(.3, -1.1, .3, 0); s.absarc(0, 0, .3, 0, Math.PI); s.quadraticCurveTo(-.3, -1.1, -.62, -1.2); s.closePath(); const g = ext(s, .16, .025, 3).rotateY(Math.PI / 2); for (const x of [-2.6, 2.6]) { mov.add(mesh(g, M.dark, [x, 0, 0])); const c = mesh(new THREE.CylinderGeometry(.2, .2, .1, 32).rotateZ(Math.PI / 2), M.s0, [x + Math.sign(x) * .1, 0, 0]); mov.add(c); } }
  const spindle = mesh(new THREE.CylinderGeometry(.118, .118, 5.9, 24).rotateZ(Math.PI / 2), M.s0); S.add(spindle);
  const TEETH = N * ROWS, tipZ = 1.09, toothL = j => mix(.78, .42, j / (TEETH - 1)), toothG = new THREE.BoxGeometry(1, 1, 1, 1, 1, 12).translate(0, 0, .5);
  { const p = toothG.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), k = mix(.55, 1, Math.min(1, z * 2.4)); p.setXYZ(i, p.getX(i) * .056 * k, p.getY(i) * mix(.02, .045, z), z); } toothG.computeVertexNormals(); }
  const toothM = hook(new THREE.MeshStandardMaterial({ color: "#d3d5d0", metalness: 1, roughness: .24 }), { key: "tooth", vdecl: "attribute vec2 aP;varying float vHit;", vert: "float k=1.-position.z;float a=max(0.,uT-aP.y);transformed.y+=aP.x*k*k*(a<.05?-a*20.:exp(-a*5.5)*-cos((a-.05)*62.));vHit=aP.y;", fdecl: "varying float vHit;", emis: "totalEmissiveRadiance+=vec3(1.,.86,.5)*.35*exp(-max(0.,uT-vHit)*4.)*(1.-vL.z);" });
  const comb = inst(toothG, toothM, TEETH), aP = new THREE.InstancedBufferAttribute(new Float32Array(TEETH * 2).fill(-99), 2); toothG.setAttribute("aP", aP);
  const toothX = j => (Math.floor(j / ROWS) - (N - 1) / 2) * RW + ((j % ROWS) + .5) * .075 - .3;
  for (let j = 0; j < TEETH; j++) { aP.setX(j, 0); comb.setMatrixAt(j, M4.compose(V.set(toothX(j), 0, tipZ), Q.identity(), new THREE.Vector3(1, 1, toothL(j)))); } mov.add(comb);
  { const s = new THREE.Shape(); s.moveTo(-2.46, -(tipZ + toothL(0) - .03)); s.lineTo(2.46, -(tipZ + toothL(TEETH - 1) - .03)); s.lineTo(2.46, -2.18); s.quadraticCurveTo(2.46, -2.3, 2.34, -2.3); s.lineTo(-2.34, -2.3); s.quadraticCurveTo(-2.46, -2.3, -2.46, -2.18); s.closePath();
    mov.add(mesh(ext(s, .1, .018, 2).rotateX(-Math.PI / 2), M.s1), mesh((() => { const a = new THREE.Shape(); a.moveTo(-2.46, -1.38); a.lineTo(2.46, -1.38); a.lineTo(2.46, -.06); a.lineTo(-2.46, -.06); a.closePath(); for (const x of [-1.6, 0, 1.6]) { const h = new THREE.Path(); h.moveTo(x - .6, -1.2); h.lineTo(x - .6, -.82); h.absarc(x, -.82, .6, Math.PI, 0, true); h.lineTo(x + .6, -1.2); h.closePath(); a.holes.push(h); } return ext(a, .26, .04, 3); })(), M.lacquer, [0, 0, 2.06]));
    for (const x of [-1.9, -.65, .65, 1.9]) { mov.add(mesh(new THREE.CylinderGeometry(.115, .125, .09, 32), M.s0, [x, .085, 2.08])); const sl = mesh(new THREE.BoxGeometry(.19, .012, .035), M.dark, [x, .128, 2.08]); sl.rotation.y = x * 2; mov.add(sl); } }
  const movBlob = blob(9, 7.5); movBlob.position.z = .8; S.add(movBlob);

  // ---- winding key
  const key = new THREE.Group(); S.add(key);
  { const s = new THREE.Shape(); const L = 1.0; s.moveTo(0, .16); s.bezierCurveTo(.25, .2, .35, .72, L * .86, .7); s.bezierCurveTo(1.5, .66, 1.5, -.66, L * .86, -.7); s.bezierCurveTo(.35, -.72, .25, -.2, 0, -.16); s.bezierCurveTo(-.25, -.2, -.35, -.72, -L * .86, -.7); s.bezierCurveTo(-1.5, -.66, -1.5, .66, -L * .86, .7); s.bezierCurveTo(-.35, .72, -.25, .2, 0, .16);
    for (const x of [-.88, .88]) s.holes.push(new THREE.Path().absellipse(x, 0, .25, .33, 0, Math.PI * 2, true));
    key.add(mesh(ext(s, .2, .06, 5, 28).rotateZ(Math.PI / 2), M.butter, [-1.7, 0, 0]));
    key.add(mesh(new THREE.CylinderGeometry(.17, .17, 1.5, 32).rotateZ(Math.PI / 2), M.s0, [-.6, 0, 0]), mesh(new THREE.CylinderGeometry(.25, .25, .16, 40).rotateZ(Math.PI / 2), M.s0, [-1.05, 0, 0])); }

  // ---- the chain of stone blocks
  const NB = N + 8, chain = new THREE.Group(); S.add(chain);
  const etchT = new THREE.DataTexture(etch, 72, 40, THREE.RedFormat); etchT.needsUpdate = true; etchT.unpackAlignment = 1;
  const sq = (h, r) => { const s = new THREE.Shape(); s.moveTo(-h + r, -h); s.lineTo(h - r, -h); s.quadraticCurveTo(h, -h, h, -h + r); s.lineTo(h, h - r); s.quadraticCurveTo(h, h, h - r, h); s.lineTo(-h + r, h); s.quadraticCurveTo(-h, h, -h, h - r); s.lineTo(-h, -h + r); s.quadraticCurveTo(-h, -h, -h + r, -h); return s; };
  const face = sq(HALF, .16); face.holes.push(new THREE.Path().absarc(0, 0, BORE, 0, Math.PI * 2, true));
  const blockG = ext(face, 1.06, .05, 3, 48), aE = new THREE.InstancedBufferAttribute(new Float32Array(NB * 2), 2); blockG.setAttribute("aE", aE);
  const stoneFn = "const mat3 RM=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6);float sH(vec3 p){p=RM*p;return n3(p*31.)*AMPA+n3(p*12.)*AMPB;}", sf = (a, b) => stoneFn.replace("AMPA", a).replace("AMPB", b);
  const stoneColor = "{vec3 vR=RM*vW;float a=n3(vR*1.7),b=n3(vR*9.),c=n3(vR*38.);diffuseColor.rgb*=.8+.24*a+.12*b;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.11,.13),smoothstep(.74,.82,c)*.55);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.57,.6),smoothstep(.78,.86,n3(vR*27.+5.))*.6);}";
  const stoneN = "{vec2 e=vec2(.008,0.);float h=sH(vW);vec3 g=(vec3(sH(vW+e.xyy),sH(vW+e.yxy),sH(vW+e.yyx))-h)/e.x;normal=normalize(normal-nM2*(g-dot(g,vLN)*vLN));}";
  const stoneV = "\n#ifdef USE_INSTANCING\nvW=position+vec3(instanceMatrix[3].x*3.1,0.,0.);\n#else\nvW=position;\n#endif\n";
  const ETCH = `uniform sampler2D uW;varying vec2 vE;
  // the etch front: the cut runs clockwise round the bore. x = cut depth, y = heat, z = fresh metal
  vec3 etchAt(vec2 q){float r=length(q),ph=atan(q.y,q.x);float m=max(abs(q.x),abs(q.y))/r;float re=(${HALF}-.13)/m;float s=(r-${BORE + .07})/(re-${BORE + .07});if(s<0.||s>1.||vE.y<0.)return vec3(0.);
   float ord=fract(.25-ph/6.2831853);float cu=ord*72.,cv=s*5.;vec2 id=floor(vec2(cu,cv));float px=fwidth(q.x)+fwidth(q.y)*.5;float w=texture2D(uW,vec2((id.x+.5)/72.,(vE.y*5.+id.y+.5)/40.)).r;
   float fu=px*72./6.28/r+.03,fv=.05+px*5./(re-1.29);float gu=abs(fract(cu)-.5),gv=abs(fract(cv)-.5);float L=.12+.33*w;
   float dash=(1.-smoothstep(.26-fu*.5,.26+fu,gu))*(1.-smoothstep(L-fv,L+fv,gv))*step(.07,w);
   float ed=ord+.004*sin(s*40.);float done=smoothstep(0.,.006,vE.x*1.012-ed);float run=step(.001,vE.x)*(1.-smoothstep(.94,1.,vE.x));
   float heat=dash*done*exp(-max(0.,vE.x-ord)*17.)*run+run*exp(-abs(vE.x-ord)*170.)*.9;return vec3(dash*done,heat,dash*done);}`;
  const stoneM = hook(new THREE.MeshStandardMaterial({ color: "#85777f", roughness: .8 }), { key: "stone", uni: { uW: { value: etchT } }, vdecl: "varying vec3 vW;varying vec2 vE;attribute vec2 aE;", vert: stoneV + "vE=aE;", fdecl: "varying vec3 vW;" + sf(".005", ".011") + ETCH,
    color: stoneColor + "vec3 ec=vLN.z>.9?etchAt(vL.xy):vec3(0.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.95,.78),ec.z*.94);",
    rough: "metalnessFactor=mix(metalnessFactor,.82,ec.z);roughnessFactor=mix(roughnessFactor,.3,ec.z);",
    normal: stoneN + "if(vLN.z>.9){float e=.007;vec2 g=vec2(etchAt(vL.xy+vec2(e,0.)).x-ec.x,etchAt(vL.xy+vec2(0.,e)).x-ec.x)/e;normal=normalize(normal+nM2*vec3(g*.016,0.));}",
    emis: "totalEmissiveRadiance+=ec.z*vec3(1.,.93,.7)*.16+ec.y*mix(vec3(3.4,.75,.16),vec3(5.,3.9,2.2),smoothstep(.35,1.,ec.y));" });
  const plugM = hook(new THREE.MeshStandardMaterial({ color: "#766970", roughness: .88 }), { key: "plug", vdecl: "varying vec3 vW;", vert: stoneV, fdecl: "varying vec3 vW;" + sf(".005", ".011"), color: stoneColor, normal: stoneN });
  const blocks = inst(blockG, stoneM, NB), plugG = new THREE.CylinderGeometry(BORE + .01, BORE + .01, .2, 56).rotateX(Math.PI / 2), plugs = inst(plugG, plugM, NB), links = inst((() => { const c = new THREE.CurvePath(), a = .3, r = .2, s = new THREE.Shape(); s.moveTo(-a, r); s.lineTo(a, r); s.absarc(a, 0, r, Math.PI / 2, -Math.PI / 2, true); s.lineTo(-a, -r); s.absarc(-a, 0, r, -Math.PI / 2, Math.PI / 2, true); const p = s.getSpacedPoints(60).slice(0, -1).map(v => new THREE.Vector3(v.x, v.y, 0)); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p, true), 90, .075, 12, true); })(), M.s0, (NB - 1) * 2), bBlobs = [];
  const bi = k => k - 4;
  for (let k = 0; k < NB; k++) { const x = blockX(bi(k)), real = bi(k) >= 0 && bi(k) < N; blocks.setMatrixAt(k, M4.makeTranslation(x, 0, BZ)); plugs.setMatrixAt(k, M4.makeTranslation(x, 0, real ? BZ - .34 : BZ + .42)); aE.setXY(k, 0, real ? bi(k) : -1); if (k < NB - 1) for (const s of [0, 1]) links.setMatrixAt(k * 2 + s, M4.makeTranslation(x + BX / 2, s ? .85 : -.85, BZ + .1)); const bl = blob(5.4, 3.6); bl.position.set(x, FL + .006, BZ + .2); chain.add(bl); bBlobs.push(bl); }
  chain.add(blocks, plugs, links);
  for (const z of [RZ - .2, RZ + .2]) chain.add(mesh(new RoundedBoxGeometry(NB * BX, .1, .07, 2, .02), M.s1, [0, -1.19, z]));
  { const g = new RoundedBoxGeometry(.12, .6, .6, 2, .03), p = inst(g, M.dark, NB); for (let k = 0; k < NB; k++) p.setMatrixAt(k, M4.makeTranslation(blockX(bi(k)) + BX / 2, -1.5, RZ)); chain.add(p); }

  // ---- stylus, sparks
  const sty = new THREE.Group(); S.add(sty);
  sty.add(mesh(new THREE.ConeGeometry(.075, .42, 24).rotateX(Math.PI).translate(0, .21, 0), M.s0), mesh(new THREE.CylinderGeometry(.11, .085, .5, 28).translate(0, .67, 0), M.butter), mesh(new THREE.CylinderGeometry(.1, .1, .07, 28).translate(0, .95, 0), M.s1), mesh(new THREE.CylinderGeometry(.06, .07, .9, 24).translate(0, 1.4, 0), M.s1), mesh(lathe([[0, -.32], [.16, -.32], [.21, -.27], [.21, .27], [.16, .32], [0, .32]], 40).rotateZ(Math.PI / 2).translate(0, 2.1, 0), M.butter));
  sty.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(.32, .62, .72).normalize());
  const NS = mobile ? 140 : 320, sp = Array.from({ length: NS }, () => ({ l: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), m: 1 })); let sn = 0;
  const spG = new THREE.InstancedBufferGeometry(); spG.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); spG.setIndex([0, 1, 2, 0, 2, 3]);
  const sA = new THREE.InstancedBufferAttribute(new Float32Array(NS * 4), 4), sB = new THREE.InstancedBufferAttribute(new Float32Array(NS * 3), 3); spG.setAttribute("a", sA); spG.setAttribute("b", sB); spG.instanceCount = NS;
  const spM = new THREE.Mesh(spG, new THREE.ShaderMaterial({ transparent: true, depthWrite: true, blending: THREE.AdditiveBlending, uniforms: { asp: { value: 1 }, sz: { value: .003 } },
    vertexShader: "attribute vec4 a;attribute vec3 b;varying vec2 u;varying float l;uniform float asp,sz;void main(){u=position.xy;l=a.w;vec4 p0=projectionMatrix*viewMatrix*vec4(a.xyz,1.),p1=projectionMatrix*viewMatrix*vec4(a.xyz-b*.035,1.);vec2 d=(p1.xy/p1.w-p0.xy/p0.w)*vec2(asp,1.);vec2 n=normalize(vec2(-d.y,d.x)+1e-5)/vec2(asp,1.);vec4 p=mix(p0,p1,position.x);p.xy+=n*position.y*sz*p.w*(1.-.7*position.x);gl_Position=a.w>0.?p:vec4(2.,2.,2.,1.);}",
    fragmentShader: "varying vec2 u;varying float l;void main(){float f=(1.-u.x)*(1.-u.y*u.y);gl_FragColor=vec4(mix(vec3(3.,.7,.15),vec3(5.,4.,2.4),l)*f*smoothstep(0.,.3,l),1.);}" }));
  spM.frustumCulled = false; S.add(spM);
  const tipGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: blobT, color: "#ffb45a", blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); S.add(tipGlow);
  const tipL = new THREE.PointLight("#ff9a45", 0, 5, 1.6); S.add(tipL);

  // ---- gauge: a steel caliper with a lit inner lip
  const gauge = new THREE.Group(); S.add(gauge);
  const lipM = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.6, 1.6) });
  gauge.add(mesh(lathe([[1.28, -.1], [1.52, -.1], [1.56, -.06], [1.56, .06], [1.52, .1], [1.28, .1], [1.26, .06], [1.26, -.06], [1.28, -.1]], 96), M.s0)); const lip = new THREE.Mesh(new THREE.TorusGeometry(1.262, .014, 8, 120).rotateY(Math.PI / 2), lipM); gauge.add(lip, mesh(new THREE.CylinderGeometry(.075, .075, 5, 24), M.s1, [0, 4.3, 0]), mesh(new RoundedBoxGeometry(.5, .4, .5, 3, .08), M.butter, [0, 1.72, 0]));

  // ---- raw casting: the heavy shell that the file arrives in
  const shellG = [0, 1].map(h => { const g = lathe([[1.24, -.285], [1.66, -.285], [1.7, -.25], [1.7, .25], [1.66, .285], [1.24, .285], [1.24, -.285]], 44, Math.PI, h * Math.PI).toNonIndexed(); return g; });
  const shellCap = new THREE.BoxGeometry(.56, .012, .44), shells = [];
  const shellM = hook(new THREE.MeshStandardMaterial({ color: "#8f8589", roughness: .78, metalness: .25, side: 2 }), { key: "shell", vdecl: "varying vec3 vW;", vert: "vW=position+vec3(0.,modelMatrix[3].x,0.);", fdecl: "varying vec3 vW;" + sf(".013", ".05"), color: stoneColor, normal: stoneN });
  for (let i = 0; i < N; i++) for (const h of [0, 1]) { const g = new THREE.Group(); g.add(mesh(shellG[h], shellM), mesh(shellCap, shellM, [0, 0, 1.47]), mesh(shellCap, shellM, [0, 0, -1.47])); g.userData = { i, h }; S.add(g); shells.push(g); }
  // which half is up: the lathe starts at +Z, so test the geometry once
  shellG.forEach((g, h) => { g.computeBoundingBox(); shells.forEach(s => { if (s.userData.h === h) s.userData.up = g.boundingBox.max.y > .5 ? 1 : -1; }); });

  // ---- depth of field (12 to 22 taps, one pass)
  let rt, post; const useDof = !mobile;
  if (useDof) {
    rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4) });
    post = { s: new THREE.Scene(), c: new THREE.Camera(), m: new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: rt.texture }, z: { value: rt.depthTexture }, px: { value: new THREE.Vector2() }, f: { value: 12 }, ap: { value: 1 }, n: { value: .5 }, r: { value: 120 }, uT: U.uT },
      vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: `varying vec2 v;uniform sampler2D t,z;uniform vec2 px;uniform float f,ap,n,r,uT;
      float D(vec2 u){float d=texture2D(z,u).r;return n*r/(r-d*(r-n));}float C(float d){return clamp(abs(1./f-1./d)*ap*210.-1.1,0.,9.);}
      void main(){float d0=D(v),c0=C(d0);vec3 a=texture2D(t,v).rgb;float w=1.;float mr=clamp(c0*1.25,2.2,9.);if(ap>.02){float g=6.2831*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));for(int i=1;i<18;i++){float R=sqrt(float(i)/18.)*mr;float q=float(i)*2.39996+g;vec2 u=v+vec2(cos(q),sin(q))*R*px;float d=D(u),c=C(d);if(d>d0)c=min(c,c0*1.6);float m=smoothstep(R-.8,R+.8,c);a+=min(texture2D(t,u).rgb,vec3(6.))*m;w+=m;}}
      a/=w;gl_FragColor=vec4(a,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23))+uT)*43758.5)-.5)*.012;}` }) };
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post.m); q.frustumCulled = false; post.s.add(q);
  }

  let W = 1, H = 1; const size = () => { W = innerWidth; H = canvas.clientHeight || innerHeight; R.setPixelRatio(dpr); R.setSize(W, H, false); if (rt) { rt.setSize(Math.round(W * dpr), Math.round(H * dpr)); post.m.uniforms.px.value.set(1 / W, 1 / H); } cam.aspect = W / H; };
  size();

  // ---- poses for the eight sections. p = progress inside the section
  const alive = { cost: 8, pick: 0, bad: -1 }, live = { cost: arr(1), cx: 0, lift: arr(0), bad: arr(0) };
  const sec = [
    () => base({ d: 9.5, az: -.42, el: .3, sw: 6.5, sh: 4.75, ty: -.76, tz: .6, ap: .6 }),
    p => themed(base({ asm: 0, az: mix(-.75, -.45, p), el: .22, sw: mix(6.9, 5.7, p), sh: mix(4.5, 3.1, ss(.4, 1, p)), rot: .22, q: ss(.55, .9, p), sh_: arr(i => cl((p - .16 - ((i * 3) % N) * .055) / .34)), d: 11 }), "butter"),
    p => { const f = film(1.05 + p * 11.5); return themed(f, "fern", { sw: mobile ? mix(4.6, 13, ss(7.2, 21, f.sw)) : Math.min(21, f.sw), sh: Math.min(4.6, f.sh), ty: .05 }); },
    p => { const t = 13.8 + p * 4.2, f = film(t); return themed(f, "lilac", { asm: 0, chain: 0, az: mix(-.5, -.24, p), el: .2, d: 13, sw: mobile ? 11.6 : 10, sh: 3.5, ty: 0, tx: 0, tz: 0, ap: .8, bad: 1, ex: .52, gx: mix(-5.4, 5.4, cl((p - .22) / .62)), gv: ss(.08, .2, p) * (1 - ss(.88, 1, p)), seat: arr(i => 1 - cl((p + .35 - i * .02) / .42)), etch: arr(1) }); },
    p => themed(base({ az: mix(-1.05, -.78, p), el: .24, d: 10, tx: -1.5, ty: -.35, tz: .3, sw: 7.5, sh: 4.5, key: ss(-.1, .4, p), kt: io(.35, 1, p) * Math.PI * 3, rot: .0 }), "moss"),
    () => themed(base({ asm: 1, az: -.3, el: .34, sw: 8.7, sh: 4.4, ty: -.3, tz: .5, tx: -.75, key: 1, rot: .18 }), "butter"),
    p => themed(base({ asm: 0, ex: .5, chain: 1, seat: arr(1), etch: arr(i => i < 6 ? 1 : 0), vis: arr(i => i < 6 ? 1 : 0), gal: 1, az: mix(-.3, .22, p), el: .13, d: 15, tz: -1.9, cx: 1, sw: mobile ? 6.4 : 11.6, sh: 4, ap: .9 }), "fern"),
    p => themed(base({ asm: 0, stack: 1, az: .3 + p * .5, el: .3, d: 13, sw: 3.6, sh: 6.2, ty: .72, rot: .0 }), "rose"),
    () => themed(base({ asm: 1, key: 1, az: -.2, el: .3, d: 11, sw: 8.3, sh: 4.2, ty: -.45, tz: .6, tx: -.95 }), "moss"),
  ];

  // ---- state
  let th = 0, thV = 0, thT = 0, time = 0, filmK = 0, filmT = -1, filmOn = false, dragK = 0, dragT = 0, lastEtch = arr(0), lastGx = -9, P = sec[0](0), dirty = true, hoverK = arr(0);
  const api = {
    set scroll(v) { scr = v; }, size() { size(); dirty = true; }, alive, tip: null,
    pluck(dt = 0) { thT += STEP; const a0 = ((Math.round((Math.PI / 2 - thT) / STEP - .5) % COLS) + COLS) % COLS, L = rowPins[a0]; const t = time + .05 + dt; for (const [i, k] of L) { rings[i].hit.setX(k, t); rings[i].hit.needsUpdate = true; } for (const [i, , c] of L) aP.setXY(i * ROWS + c, .06, t - .05); aP.needsUpdate = true; return L.map(([i, , c]) => i * ROWS + c); },
    play() { filmOn = true; filmT = 0; lastEtch = arr(0); }, stopFilm() { filmOn = false; }, get filmTime() { return filmT; }, setFilm(t) { filmT = t; }, drag(v) { dragT = v; },
    frame, get P() { return P; }, get dpr() { return dpr; }, rings, R, info: () => R.info.render,
  };
  let scr = { k: 0, t: 0, p: 0, p2: 0, rectA: null, rectB: null, film: null };
  const damp = (a, b, l, dt) => mix(a, b, 1 - Math.exp(-l * dt));
  function burst(p, n, sp0) { for (let i = 0; i < n; i++) { const s = sp[sn++ % NS]; s.l = 1; s.m = .7 + Math.random() * .9; s.p.copy(p); s.v.set(Math.random() - .35, Math.random() * .9 - .1, .35 + Math.random() * .8).normalize().multiplyScalar(sp0 * (.35 + Math.random())); } }
  let slow = 0, fc = 0;
  function frame(dt, busy = true) {
    const rdt = dt; dt = Math.min(dt, .05); time += dt; U.uT.value = time;
    if (!reduced && busy && fc++ > 60) { slow = mix(slow, rdt, .04); if (slow > .026 && dpr > .75) { dpr = Math.max(.75, dpr - .25); slow = .016; fc = 0; size(); } }
    // target pose
    const a = sec[scr.k](scr.p), bb = scr.t > 0 && scr.k < 8 ? sec[scr.k + 1](scr.p2) : null; P = bb ? lerpP(a, bb, scr.t) : a; let rect = scr.rectB && bb ? lerpR(scr.rectA, scr.rectB, scr.t) : scr.rectA;
    if (filmOn) { if (!reduced) filmT += dt; if (filmT > FILM) filmOn = false; }
    filmK = reduced ? +filmOn : damp(filmK, filmOn ? 1 : 0, filmOn ? 5 : 3.2, dt); if (filmOn && filmK > .985) filmK = 1; if (filmK > .002 && filmT >= 0) { const f = filmOn ? film(filmT) : film(filmT); P = lerpP(P, f, filmK); if (scr.film) rect = lerpR(rect, scr.film, filmK); }
    dragK = damp(dragK, dragT, 7, dt); P.ex += dragK * .16;
    // rotation: a damped spring follows the last pluck
    if (P.rot) thT += P.rot * dt; { const n = 3, h = dt / n; for (let i = 0; i < n; i++) { thV += ((thT - th) * 210 - thV * 24) * h; th += thV * h; } } if (reduced) th = thT;
    U.uQ.value = P.q;

    // camera
    const tx = P.tx, y = P.ty, z = P.tz; cam.position.set(tx + P.d * Math.sin(P.az) * Math.cos(P.el), y + P.d * Math.sin(P.el), z + P.d * Math.cos(P.az) * Math.cos(P.el));
    if (!reduced) { cam.position.x += Math.sin(time * .23) * .05; cam.position.y += Math.sin(time * .31) * .03; }
    cam.lookAt(tx, y, z); const vis = 2 * P.d * Math.tan(cam.fov * Math.PI / 360); cam.zoom = Math.min(rect.w / P.sw, rect.h / P.sh) / (H / vis); cam.aspect = W / H; cam.setViewOffset(W, H, W / 2 - (rect.x + rect.w / 2), H / 2 - (rect.y + rect.h / 2), W, H); cam.updateProjectionMatrix();
    bg.material.uniforms.A.value.setRGB(...P.A); bg.material.uniforms.B.value.setRGB(...P.B); bg.material.uniforms.C.value.set((rect.x + rect.w / 2) / W, 1 - (rect.y + rect.h * .45) / H); bg.material.uniforms.asp.value = Math.min(1.6, W / H);
    floorM.color.setRGB(P.B[0] * .22, P.B[1] * .2, P.B[2] * .2); movBlob.material.color.copy(floorM.color); bBlobs.forEach(x => x.material.color.copy(floorM.color));
    sun.target.position.set(tx, 0, z); sun.position.set(tx - 4, 9, z + 6); rim.target.position.copy(sun.target.position); rim.position.set(tx + 6, 4, z - 7); const sr = Math.max(5.5, P.sw * .62), sc = sun.shadow.camera; if (Math.abs(sc.right - sr) > .05) { sc.left = -sr; sc.right = sr; sc.top = Math.min(sr, 9); sc.bottom = -Math.min(sr, 9); sc.near = 1; sc.far = 34; sc.updateProjectionMatrix(); }

    // movement
    const mS = Math.max(...P.seat), dn = (1 - P.asm); mov.position.y = -dn * 3.4; mov.position.z = dn * 1.2; mov.visible = P.asm > .01; movBlob.material.opacity = .55 * P.asm; floor.visible = true;
    const gone = Math.max(ss(0, .12, mS), P.stack); spindle.scale.x = 1 + P.ex * 1.75; spindle.position.x = -gone * 22; spindle.visible = gone < .99; spindle.rotation.x = th;
    key.position.x = -2.72 - (1 - P.key) * 7; key.visible = P.key > .01; key.rotation.x = P.kt + th; thT += 0;
    const sx = (1 - P.chain) * 46; live.cx = damp(live.cx, -blockX(alive.pick) * .86, reduced ? 99 : 5, dt); const cxo = live.cx * P.gal; chain.position.x = sx + cxo; chain.visible = P.chain > .005;

    // rings
    for (let i = 0; i < N; i++) {
      const r = rings[i]; live.cost[i] = damp(live.cost[i], i < alive.cost ? 1 : 0, reduced ? 99 : 7 - i * .2, dt); live.bad[i] = damp(live.bad[i], i === alive.bad ? 1 : 0, reduced ? 99 : 6, dt); live.lift[i] = damp(live.lift[i], i === alive.hover ? 1 : 0, reduced ? 99 : 8, dt);
      const onlyCost = scr.k === 5 ? 1 - scr.t : scr.k === 4 ? scr.t : 0, c = mix(1, live.cost[i], onlyCost * (1 - filmK)), v = P.vis[i] * c, bad = live.bad[i] * P.bad;
      let s = P.seat[i] - live.lift[i] * .2 * P.gal; const xe = P.qx + (i - (N - 1) / 2) * (RW + P.ex), xb = blockX(i) + sx + cxo, t1 = io(.27, .62, s), t2 = io(.02, .76, s), t3 = io(.74, 1, s);
      const x = mix(xe, xb, t2), zz = mix(mix(0, RZ, t1), BZ + .19, t3), yy = Math.sin(Math.PI * cl((s - .2) / .4)) * .16;
      const k = P.stack, off = Math.sin(i * 2.4) * .06; r.g.position.set(mix(x + (1 - c) * 7, off, k) + bad * .0, mix(yy + bad * .5, FL + .3 + i * RW * 1.005, k), mix(zz, Math.cos(i * 1.7) * .05, k) + bad * .25);
      r.g.rotation.set(0, t1 * Math.PI / 2 * (1 - k) + bad * .35, k * Math.PI / 2 + bad * .28); r.spin.rotation.x = th + (xb - xe) * t2 * (1 - k) + k * (i * .7 + time * (i === 7 ? .5 : 0));
      if (k > .5 && i === 7 && !reduced) r.g.position.y += (.28 + Math.sin(time * 1.3) * .1) * ss(.9, 1, k);
      r.g.scale.setScalar(Math.max(.001, v)); r.g.visible = v > .01; r.uBad.value = bad; r.mat.color.copy(ENAMEL).lerp(GAL[i], P.gal); aE.setX(i + 4, P.etch[i]);
      if (P.gv > .3 && (P.gx > xe) !== (lastGx > xe) && P.gx > lastGx && P.gx - lastGx < 3) { r.uOk.value = time; api.onMeasure?.(i); }
    } lastGx = P.gx; aE.needsUpdate = true;
    gauge.visible = P.gv > .02; gauge.position.set(P.gx, (1 - P.gv) * 5, 0); gauge.rotation.x = Math.sin(time * 2) * .02;

    // stylus and sparks
    let cur = -1; for (let i = 0; i < N; i++) if (P.etch[i] > .001 && P.etch[i] < .995) cur = i; let want = cur; if (cur < 0) for (let i = 0; i < N; i++) if (P.etch[i] >= 1) want = Math.min(N - 1, i + 1);
    if (want < 0) want = 0; const pr = cur < 0 ? 0 : P.etch[cur], ph = (.25 - pr) * Math.PI * 2, m = Math.max(Math.abs(Math.cos(ph)), Math.abs(Math.sin(ph))), re = (HALF - .13) / m, s = .5 + .46 * Math.sin(pr * Math.PI * 2 * 11), rr = BORE + .07 + (re - BORE - .07) * s;
    V.set(blockX(want) + sx + cxo + Math.cos(ph) * rr, Math.sin(ph) * rr, BZ + .53 + (cur < 0 ? .45 : 0)); if (sty.userData.i || reduced) sty.position.copy(V); else sty.position.lerp(V, 1 - Math.exp(-(cur < 0 ? 7 : 38) * dt)); sty.userData.i = 0; const sv = P.st * (P.chain > .5); sty.visible = sv > .02; sty.position.y += 0; const lift = (1 - sv) * 6; sty.children.forEach(c => c.position.set(0, lift, 0));
    const hot = cur >= 0 && sv > .5 ? 1 : 0; tipL.position.set(V.x, V.y, V.z + .35); tipL.intensity = hot * (9 + Math.random() * 5); tipGlow.visible = !!hot; tipGlow.position.set(V.x, V.y, V.z + .05); tipGlow.scale.setScalar(.55 + Math.random() * .2);
    if (hot && Math.abs(P.etch[cur] - lastEtch[cur]) > 1e-5) burst(V, mobile ? 2 : 4, 3.4); lastEtch = P.etch; api.etching = cur;
    for (let i = 0; i < NS; i++) { const q = sp[i]; if (q.l > 0) { q.l -= dt * 1.7 * q.m; q.v.y -= 9 * dt; q.p.addScaledVector(q.v, dt); if (q.p.y < FL) { q.p.y = FL; q.v.y *= -.35; q.v.x *= .6; } } sA.setXYZW(i, q.p.x, q.p.y, q.p.z, Math.max(0, q.l)); sB.setXYZ(i, q.v.x, q.v.y, q.v.z); } sA.needsUpdate = sB.needsUpdate = true; spM.material.uniforms.asp.value = W / H; spM.material.uniforms.sz.value = 2.4 / H; spM.visible = sp.some(q => q.l > 0);

    // raw casting
    for (const g of shells) { const { i, up } = g.userData, u = P.sh_[i], e = u * u, wob = Math.sin(i * 5.1 + up); g.visible = u < .995; g.position.set((i - 3.5) * (RW + P.ex) + wob * e * 1.1, up * (Math.min(u * 4, 1) * .12) + (up > 0 ? Math.sin(u * 2.4) * 1.1 * (1 - u) : 0) - e * (mobile ? 2 : 5.2), (up > 0 ? -1.5 : 1.3) * u * (mobile ? .4 : 1)); g.scale.setScalar(1 - ss(mobile ? .3 : .7, 1, u) * .98); g.rotation.set(up * u * -1.5, wob * u * .8, wob * u * 1.2); }

    if (rt) { R.setRenderTarget(rt); R.render(S, cam); R.setRenderTarget(null); post.m.uniforms.f.value = P.d; post.m.uniforms.ap.value = P.ap * cl(cam.zoom, .3, 1.4); R.render(post.s, post.c); } else R.render(S, cam);
  }
  const lerpR = (a, b, t) => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), w: mix(a.w, b.w, t), h: mix(a.h, b.h, t) });
  R.compile(S, cam);
  return api;
}
