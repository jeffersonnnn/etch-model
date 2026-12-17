// Shared shader code. World units: the land is 40 x 20, one plot is 10 x 10.
export const common = /* glsl */`
precision highp float; precision highp sampler2D;
uniform sampler2D uH, uN, uS; uniform vec3 uL, uSun, uSkyA, uSkyH, uRose, uCam; uniform float uT, uTer, uNight, uFog;
const vec2 LAND = vec2(40., 20.);
float sat(float x){ return clamp(x, 0., 1.); }
float terr(float h, float k){ float q = h * 1.25, f = floor(q); return mix(h, (f + smoothstep(.55, 1., q - f)) / 1.25, k); }
float hL(vec2 p){ return terr(textureLod(uH, p / LAND + .5, 0.).r, uTer); }
vec3 sky(vec3 d){ float y = max(d.y, 0.); vec3 c = mix(uSkyH, uSkyA, 1. - exp(-y * 4.6)); float s = max(dot(normalize(vec3(d.x, d.y * 1.6, d.z)), normalize(vec3(uL.x, uL.y * .5, uL.z))), 0.);
  c += uSun * (.085 * pow(s, 5.) + .16 * pow(s, 40.)) * exp(-y * 2.); return c; }
float shadowAt(vec2 p, float y){ vec2 s = texture(uS, vec2((p.x + 24.) / 80., p.y / 48. + .5)).rg; float w = .05 + .022 * s.g; return smoothstep(-w, w, y - s.r); }
float hash(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
vec2 hash2(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }`;

export const contour = /* glsl */`
uniform sampler2D uC;
// contour lines of one plot. uv runs over the plot; e is the burn (0 to 1 cuts, after 1 it cools). x: cut line, y: heat
vec2 etch(vec2 uv, vec4 rect, vec2 lv, float e, float wid){ if (e <= 0. || min(min(uv.x, uv.y), min(1. - uv.x, 1. - uv.y)) < 0.) return vec2(0.);
  float c = (texture(uH, (rect.xy + uv * rect.zw) / LAND + .5).r - lv.x) * lv.y, L = floor(c + .5), g = max(length(vec2(dFdx(c), dFdy(c))), 1e-4), px = max(length(fwidth(uv)) * .7, 1e-5);
  float w = max(.62, wid / px), d = abs(c - L) / g, ln = (1. - smoothstep(w, w + 1.1, d)), halo = exp(-d * d / (w * w * 14. + 30.));
  float o = fract(atan(uv.y - .5, uv.x - .5) / 6.2831853 + .5 + L * .381966) * .94, dt = e - o; if (L < .5) return vec2(0.);
  float fr = smoothstep(.1, .9, 1.) ; float on = step(0., dt), hot = on * exp(-dt * 7.); return vec2(ln * on * fr, (ln + halo * .22) * hot); }
vec3 ember(float h){ return vec3(5.2, .95, .16) * h + vec3(4., 3.2, 1.9) * pow(h, 5.); }`;

// ---- shadow heights: below this height a place is in the shadow of the land
export const shadowF = common + /* glsl */`
varying vec2 vUv; uniform float uOn; void main(){ vec2 p = vec2(vUv.x * 80. - 24., (vUv.y - .5) * 48.), l = normalize(uL.xz); float tn = uL.y / length(uL.xz), S = -30., D = 0.;
  for (int i = 1; i < 120; i++) { float t = .02 + .0034 * float(i * i); if (t > 48.) break; vec2 q = p + l * t; if (abs(q.x) > 20. || abs(q.y) > 10.) continue; float s = hL(q) - t * tn; if (s > S) { S = s; D = t; } }
  gl_FragColor = vec4(mix(-30., S, uOn), D, 0., 1.); }`;
export const quadV = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

// ---- plots of land
export const landV = common + /* glsl */`
attribute vec4 a; uniform vec4 uR, uQ; uniform float uTh; varying vec2 vP; varying vec3 vW, vLp; varying float vTop, vHt; varying vec3 vN; varying vec2 vU;
void main(){ vU = a.xy; vP = uR.xy + a.xy * uR.zw; vHt = hL(uQ.xy + a.xy * uQ.zw); float kind = a.w; vTop = kind < .5 ? 1. : 0.; vN = kind < .5 ? vec3(0., 1., 0.) : kind < 1.5 ? vec3(-1., 0., 0.) : kind < 2.5 ? vec3(1., 0., 0.) : kind < 3.5 ? vec3(0., 0., -1.) : kind < 4.5 ? vec3(0., 0., 1.) : vec3(0., -1., 0.);
  vec3 p = vec3((a.x - .5) * uR.z, mix(vHt, -uTh, a.z), (a.y - .5) * uR.w); vLp = p; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const landF = common + contour + /* glsl */`
uniform vec4 uR, uQ, uPr; uniform vec2 uLv, uGrid; uniform float uJoin; uniform float uTh, uProj, uBad, uCut, uLines, uGlow, uNew, uTrk, uStr[6], uSelf, uGust, uShOn; uniform sampler2D uTr; uniform mat3 uM; uniform vec3 uTint;
varying vec2 vP, vU; varying vec3 vW, vLp; varying float vTop, vHt; varying vec3 vN;
vec3 strata(float i){ return i < .5 ? vec3(.085, .064, .058) : i < 1.5 ? vec3(.22, .135, .09) : i < 2.5 ? vec3(.007, .046, .058) : i < 3.5 ? vec3(.115, .031, .026) : i < 4.5 ? vec3(.36, .315, .265) : vec3(.020, .022, .025); }
vec3 rock(vec2 p, float y, float n){ float b = y * 1.9 + n * .9; vec3 c = mix(vec3(.034, .033, .036), vec3(.105, .074, .064), smoothstep(.3, .8, n + .16 * sin(b * 5.))); return mix(c, vec3(.06, .13, .135), .28 * smoothstep(.45, .75, sin(b * 1.7) * .5 + .5)); }
void main(){
  vec3 V = normalize(uCam - vW), L = uL, col; float dist = length(uCam - vW); vec2 q = uQ.xy + vU * uQ.zw; vec3 am = mix(uSkyA, uSkyH, .25);
  if (vTop > .5) {
    float e = 1. / 32.; vec2 ht = texture(uH, q / LAND + .5).rg; vec3 N = normalize(vec3(hL(q - vec2(e, 0.)) - hL(q + vec2(e, 0.)), 2. * e, hL(q - vec2(0., e)) - hL(q + vec2(0., e)))); float slope = N.y;
    vec4 n1 = texture(uN, q * .11), n2 = texture(uN, q * .63), n3 = texture(uN, vec2(q.x * .9 + q.y * .25, q.y * 2.6) * .5); vec2 rq = vec2(q.x * .8 + q.y * .9, vHt * 1.3); vec4 nr = texture(uN, rq * .42), nr2 = texture(uN, rq * 1.7); float fine = exp(-dist * .05);
    float bare = smoothstep(.60, .555, slope + (n1.r - .5) * .2 + (n2.g - .5) * .16 + (nr2.r - .5) * .16) ;
    N = normalize(N + vec3(n2.b - .5, 0., n2.a - .5) * .16 * fine + vec3(nr.b + nr2.b - 1., (nr.a - .5) * .8, nr2.a + nr.b - 1.) * bare * .95 * mix(.5, 1., fine) + vec3(n3.b - .5, 0., (n3.a - .5) * .5) * .34 * fine * (1. - bare));
    // the words, trodden into the snow
    float tr = 0.; if (uTrk > 0.) { vec2 tu = vec2((q.x - TX) / TWD + .5, (q.y - TZ) / THT + .5); float inr = step(0., tu.x) * step(tu.x, 1.) * step(0., tu.y) * step(tu.y, 1.); tu = clamp(tu, 0., 1.); tu.y = 1. - tu.y; vec2 tdx = dFdx(q / vec2(TWD, THT)), tdy = dFdy(q / vec2(TWD, THT)); { vec2 o = vec2(1.3 / 640., 0.), o2 = vec2(0., 1.3 / 960.);
      #define TR(p) dot(textureGrad(uTr, p, tdx, tdy).rg, vec2(1., uNew))
      tr = min(1., TR(tu) * 1.35) * uTrk * inr; N = normalize(N + vec3(TR(tu + o) - TR(tu - o), 0., -(TR(tu + o2) - TR(tu - o2))) * 2.2 * uTrk); } }
    N = normalize(uM * N); float nl = dot(N, L), nv = sat(dot(N, V)), sh = mix(1., shadowAt(vP, vHt), uShOn), ao = ht.g; sh *= 1. - tr * .8;
    float dif = sat(nl * .93 + .07) * sh; vec3 al = mix(vec3(.93, .935, .95), rock(q, vHt, nr.r * .6 + nr2.g * .4), bare) * uTint;
    vec3 amb = mix(uSkyH * .3 + uRose * .16, mix(uSkyA, uSkyH, .08), N.y * .5 + .5) * .92 * ao * (1. - tr * .5);
    col = al * (uSun * dif + amb * mix(.92, .75, bare));
    float snow = 1. - bare; // light that travels inside the snow: a rose edge where the shadow starts
    col += snow * uRose * (exp(-nl * nl * 30.) * .2 * mix(.35, 1., sh) + tr * .04) * (1. - uNight * .8);
    col += snow * mix(uSkyH, uSun, .3) * pow(1. - nv, 4.) * .22 * ao;
    vec3 Hh = normalize(L + V); // sparkle
    for (int k = 0; k < 2; k++) { float s = k == 0 ? 46. : 19.; vec2 g = q * s, id = floor(g), r = hash2(id + float(k) * 71.), f = fract(g) - .25 - r * .5; float px = length(fwidth(g)), lod = smoothstep(.9, .25, px); if (lod <= 0.) continue; vec3 gn = normalize(N + vec3(r.x - .5, .1, r.y - .5) * 1.5); col += snow * lod * sh * uSun * pow(sat(dot(gn, Hh)), 240.) * 9. * smoothstep(.2, .04, length(f)); }
    // drifting snow, close to the ground
    float dr = texture(uN, vec2(q.x * .16 - uT * .22, q.y * .55 + n1.g * .3)).r, rid = smoothstep(.8, 1.05, ao); col = mix(col, (uSun * .62 * sh + am * .7), sat(smoothstep(.56, .8, dr) * rid * uGust * .55 * (1. - tr)));
    // survey lines that burn across the land
    if (uCut > 0. && uCut < 1.9) { vec2 g = abs(fract(vP / 10. + .5) - .5) * 10.; float wd = max(.022, length(fwidth(vP)) * .8), prog = uCut * 46. - 23.; float lx = (1. - smoothstep(wd, wd * 1.8, g.x)), lz = (1. - smoothstep(wd, wd * 1.8, g.y)); float ex = prog - vP.y * 1.6 - abs(vP.x) * .25, ez = prog - vP.x * .9; vec2 hot = vec2(step(0., ex) * exp(-ex * .16), step(0., ez) * exp(-ez * .16)); col *= 1. - .6 * max(lx * step(0., ex), lz * step(0., ez)); col += ember(sat(lx * hot.x + lz * hot.y)) + vec3(1.6, .3, .05) * (exp(-g.x * g.x * 22.) * hot.x + exp(-g.y * g.y * 22.) * hot.y) * .3; }
    if (uLines > 0.) { vec2 c = (vP / LAND + .5) * uGrid, g = (.5 - abs(fract(c) - .5)) / uGrid * LAND; float wd = max(.07, length(fwidth(vP)) * .9); float ln = 1. - smoothstep(wd, wd * 1.7, min(g.x, g.y)); col = mix(col, vec3(.02, .1, .1), ln * uLines * .85); }
    if (uProj > 0.) { vec2 pv = vec2(vU.x, vU.y); vec2 l = etch(pv, uPr, uLv, uProj, mix(.0035, .014, uBad)); float br = mix(1., step(.35, texture(uN, pv * 1.7).g) * (.8 + .2 * sin(uT * 9.)), uBad); col = mix(col, vec3(.01, .11, .12), l.x * .95 * (1. - uBad)); col += ember(sat(l.y)) * (1. - uBad); col = mix(col, vec3(1.5, .03, .012), sat(l.x * (.25 + br) * uBad)); }
    if (uGlow > 0.) { float c = ht.r * 2.6, d = abs(fract(c) - .5) / max(fwidth(c), 1e-4); float a = fract(atan(q.y + 2., q.x) / 6.2831853 + floor(c) * .38 - uT * .03); col += ember(.2 + .8 * pow(a, 14.)) * (1. - smoothstep(.5, 1.6, d)) * uGlow * .55 * exp(-dist * .006); }
  } else {
    if (uJoin > .5 && (abs(vN.x) > .5 ? abs(vP.x) < 19.9 : abs(vN.z) > .5 ? abs(vP.y) < 9.9 : false)) discard;
    vec3 N = normalize(uM * vN); vec2 sp = abs(vN.x) > .5 ? vec2(vP.y, vLp.y) : vec2(vP.x, vLp.y); vec4 n1 = texture(uN, sp * vec2(.045, .16)), n2 = texture(uN, sp * vec2(.35, 1.4)), n3 = texture(uN, sp * vec2(2.6, .12));
    float depth = vHt - vLp.y, span = vHt * .35 + uTh, yy = (vHt * .35 - (vLp.y - vHt * .65) + (n1.r - .5) * .95 + (n2.r - .5) * .22) / span, s = 0., id = 5., edge = 9.; for (int i = 0; i < 6; i++) { if (yy > s) id = float(i); s += uStr[i]; edge = min(edge, abs(yy - s) * span); }
    vec3 al = strata(id); vec4 n4 = texture(uN, sp * vec2(.9, 1.1)), n5 = texture(uN, sp * 3.3); al *= .62 + .5 * n4.r + .34 * (n5.g - .5); al *= 1. - .3 * smoothstep(.62, .7, n2.r) * smoothstep(.3, .7, n4.g); al *= .9 + .2 * n3.r; al = mix(al, al * .35, smoothstep(.06, .015, edge));
    float cap = smoothstep(.30, .24, depth + (n2.g - .5) * .12); al = mix(al, vec3(.92, .93, .95), cap);
    N = normalize(N + (vec3(n5.b, n5.a, n4.b) - .5) * .42); float nl = sat(dot(N, L)); col = al * uTint * (uSun * nl * .95 + mix(uSkyH * .5 + uRose * .12, am, N.y * .5 + .5) * .78 * mix(1., .62, sat(-vLp.y / uTh)));
    col += cap * uRose * .12;
    if (vN.y < -.5) col *= .5;
  }
  gl_FragColor = vec4(col, 1.);
}`;

// ---- basalt blocks
export const blockV = common + /* glsl */`
attribute float ai; uniform float uRise[8], uRiseAll, uTopY, uPick; uniform mat4 uRow; varying vec3 vL, vNo, vW; varying float vI; uniform mat3 uRowN;
void main(){ vI = ai; float r = ai < 7.5 ? uRise[int(ai + .5)] : uRiseAll; vec3 p = position * vec3(10.5, 40., 10.5); p.y -= 20.; vL = p; vNo = normal; p.y += uTopY - (1. - r) * 26. * (1. + .25 * fract(ai * .37)); p.z -= ai * 13.2; vec4 w = uRow * vec4(p, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const blockF = common + contour + /* glsl */`
uniform float uEt[8], uBadB[8], uFarE, uTopY, uHover; uniform vec2 uLvs[8]; uniform mat3 uRowN; uniform float uLoad[8];
varying vec3 vL, vNo, vW; varying float vI;
void main(){ vec3 N = vNo, V = normalize(uCam - vW), L = uL; float y = -vL.y, sd = abs(N.x) > .5 ? vL.z : vL.x; int ii = int(vI + .5); float far = step(7.5, vI); vec2 sp = vec2(sd + vI * 7.3 + N.x * 3., y);
  float up = step(.5, N.y); vec4 n1 = texture(uN, sp * .06), n2 = texture(uN, sp * .45), n3 = texture(uN, sp * 1.9);
  // basalt: cooled in columns, sawn flat where the map goes
  float face = step(N.x, -.5) * (1. - up), col6 = sd * 1.1 + (n1.r - .5) * .6, cj = abs(fract(col6) - .5) * 2., pan = max(abs(sd) - 4.72, abs(y - 5.75) - 4.72), raw = mix(1., smoothstep(0., .1, pan), face) * smoothstep(.25, .6, min(y, 5.25 - abs(sd)) + n2.r * .3);
  raw *= 1. - up; float joint = smoothstep(.16, .0, 1. - cj) * raw; vec3 n = N; vec3 tan1 = abs(N.x) > .5 ? vec3(0., 0., 1.) : vec3(1., 0., 0.); n += tan1 * (fract(col6) - .5) * raw * .62 + (vec3(n3.r, n3.g, n3.b) - .5) * mix(.06, .42, raw);
  vec3 al = mix(vec3(.013, .017, .019), vec3(.027, .030, .032), n2.r * .7 + n1.g * .3); al = mix(al, al * vec3(.7, 1.15, 1.2), smoothstep(.45, .7, n1.b) * .6); al *= 1. - joint * .75; float b6 = texture(uN, vec2(floor(col6) * .37, y * .11)).r; al *= mix(1., .7 + .6 * b6, raw);
  float snow = up + (1. - up) * smoothstep(.2, .05, y + (n2.g - .5) * .3) + raw * smoothstep(.5, .75, texture(uN, sp * vec2(.31, .19) + .37).r) * .8 * smoothstep(1.5, 0., y + n2.r); snow = sat(snow); al = mix(al, vec3(.92, .93, .95), snow);
  n = normalize(uRowN * n); vec3 wn = uRowN * N; float nl = sat(dot(n, L)), nv = sat(dot(n, V)); vec3 am = mix(uSkyA, uSkyH, .3);
  float load = ii < 8 ? uLoad[ii] : 0.; float ao = up > .5 ? 1. - load * .75 : mix(1., 1. - .45 * load, exp(-y * 1.6));
  // the neighbour in front throws its shadow
  vec3 rl = transpose(uRowN) * L, o = vec3(vL.x, vL.y, vL.z); float sh = 1.; float ts = (13.2 - 5.25 - o.z) / max(rl.z, 1e-3); if (rl.z > .02) { float hx = o.x + rl.x * ts; sh = mix(1., smoothstep(5.0, 5.6, abs(hx)), step(.5, vI)); }
  vec3 col = al * (uSun * nl * sh + mix(uSkyH * .6 + uRose * .15, am, n.y * .5 + .5) * .85) * ao; vec3 R = reflect(-V, n); float fr = .04 + .5 * pow(1. - nv, 5.); col += (sky(normalize(vec3(R.x, abs(R.y), R.z))) * fr * .85 + uSun * pow(sat(dot(n, normalize(L + V))), 60.) * .35 * sh) * (1. - raw * .8) * (1. - snow) * ao;
  if (face > .5) { vec2 uv = vec2((y - 1.15) / 9.2, sd / 9.2 + .5); // the map: its near edge is the near edge of the plot above
    float fr2 = smoothstep(.06, .0, abs(pan)); col *= 1. - fr2 * .35;
    vec4 rect; vec2 lv; float e, bad = 0.; if (ii < 8) { rect = vec4(-20. + 10. * mod(vI, 4.), -10. + 10. * floor(vI / 4. + .01), 10., 10.); lv = uLvs[ii]; e = uEt[ii]; bad = uBadB[ii]; } else { float k = mod(vI, 8.); rect = vec4(-20. + 10. * mod(k + 3., 4.), -10. + 10. * floor(k / 4. + .01), 10., 10.); lv = uLvs[(ii + 3) % 8]; e = uFarE; lv.y *= .8; }
    vec2 l = etch(uv, rect, lv, e, .0042); vec3 cut = mix(vec3(.96, .74, .55), vec3(.1, .55, .52), 0.) ; col = mix(col, cut * (uSun * (.25 + nl) * .55 + am * .8 + uNight * .25), l.x * .92); col += mix(ember(sat(l.y)), vec3(3., .12, .04) * l.x, bad); col += vec3(1.2, .25, .05) * .25 * exp(-max(pan, 0.) * 1.) * sat(e) * step(e, 1.) * .25; if (uNight > 0.) col += ember(.35) * l.x * uNight * .6; }
  gl_FragColor = vec4(col, 1.); }`;

// ---- the map as a sheet of light: it leaves the stone, folds over the plot and settles on the relief
export const sheetV = common + /* glsl */`uniform mat4 uRow; uniform float uI, uFold, uTopY, uPh; varying vec2 vU; void main(){ vU = uv; float a = smoothstep(.25, .8, uFold) * 1.5707963, up = smoothstep(0., .35, uFold), dn = smoothstep(.8, 1., uFold); float r = uv.x * 10.;
  float py = uTopY + mix(-1.15, uPh + 1.6, up) - dn * 1.5, px = -5.32 - up * .3 * (1. - dn); vec3 p = vec3(px + sin(a) * r, py - cos(a) * r, (uv.y - .5) * 10. - uI * 13.2); p.y += sin(a * 2.) * r * .0; gl_Position = projectionMatrix * viewMatrix * uRow * vec4(p, 1.); }`;
export const sheetF = common + contour + /* glsl */`uniform vec4 uRc; uniform vec2 uLv; uniform float uA, uBad; varying vec2 vU; void main(){ vec2 l = etch(vU, uRc, uLv, 3., .0035); vec2 e = min(vU, 1. - vU); float fr = 1. - smoothstep(.0, .012, min(e.x, e.y)); vec3 c = mix(vec3(1.9, .62, .2), vec3(2.6, .12, .04), uBad); if (l.x + fr < .05) discard; gl_FragColor = vec4(c * (l.x * .9 + fr * .25 + .035) * uA, 0.); }`;

// ---- embers, wind and snow thrown up by a landing
export const emberV = common + /* glsl */`attribute vec4 a; attribute float s; uniform mat4 uRow; uniform float uEt[8], uTopY, uDpr; varying float vA; void main(){ int i = int(a.w + .5); float e = uEt[i], t = (e - a.z * .94) * 2.6, life = .5 + s * .9, k = t / life; vA = step(0., t) * step(k, 1.) * (1. - k);
  vec3 p = vec3(-5.3 - t * (.5 + s * 1.5), uTopY - 1.15 - a.x * 9.2 + t * (1.9 * fract(s * 7.) + .3) - t * t * 1.9, (a.y - .5) * 9.2 - a.w * 13.2 + t * (fract(s * 13.) - .5) * 2.2); vec4 m = viewMatrix * uRow * vec4(p, 1.); gl_Position = vA <= 0. ? vec4(2., 2., 2., 1.) : projectionMatrix * m; gl_PointSize = min(26., uDpr * (90. + 130. * fract(s * 31.)) / -m.z) * (.5 + .5 * vA); }`;
export const emberF = /* glsl */`precision highp float; varying float vA; void main(){ float d = length(gl_PointCoord - .5) * 2.; float c = exp(-d * d * 18.), g = exp(-d * 4.) * .2 * (1. - d); if (d > 1. || vA * (c + g) < .012) discard; gl_FragColor = vec4(mix(vec3(3., .35, .05), vec3(6., 2.4, .9), vA) * (c + g) * vA, 0.); }`;
export const windV = common + /* glsl */`attribute vec4 a; uniform float uFront, uGust, uMode, uLandT[8], uLandX[8]; uniform mat4 uRow; uniform float uTopY; varying vec2 vU; varying float vA; varying vec3 vC;
void main(){ vU = position.xy * 2.; float k = fract(a.z + uT * (.16 + .1 * a.w)); vec2 p0 = vec2(a.x * 44. - 22., a.y * 20. - 10.); float run = k * (5. + 5. * a.w); vec2 p = p0 + vec2(run, -run * .12 + sin(run * .9 + a.w * 20.) * .25); bool on = abs(p.x) < 20. && abs(p.y) < 10.; vec2 ht = textureLod(uH, p0 / LAND + .5, 0.).rg; float g0 = terr(ht.r, uTer), gr = on ? hL(p) : -2.; float y = max(gr + .06, g0 - k * k * .9 + .1) + k * (.35 + a.w * .8);
  float rid = smoothstep(.86, 1.08, ht.g) * smoothstep(1.6, 4.5, ht.r), fr = exp(-pow((p.x - uFront) / 5., 2.)); vA = rid * uGust * (.28 + 1.1 * fr) * smoothstep(0., .12, k) * smoothstep(1., .45, k);
  vec3 w = vec3(p.x, y, p.y); vec3 dir = normalize(vec3(1., .12, -.12)), cr = normalize(cross(dir, uCam - w)); float ln = .5 + a.w * .9 + k * .8, wd = .10 + k * .34; vec3 q = w + dir * position.x * 2. * ln + cr * position.y * 2. * wd; float sh = shadowAt(clamp(p, vec2(-23., -23.), vec2(55., 23.)), y); vC = uSun * .62 * mix(.18, 1., sh) + mix(uSkyA, uSkyH, .4) * .55; gl_Position = vA < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(q, 1.); }`;
export const windF = common + /* glsl */`varying vec2 vU; varying float vA; varying vec3 vC; void main(){ float d = exp(-vU.x * vU.x * 2.6 - vU.y * vU.y * 3.6) * (1. - smoothstep(.7, 1., max(abs(vU.x), abs(vU.y)))); float n = texture(uN, vU * .13 + vC.xy + uT * .05).r; float al = d * vA * (.25 + n * .6) * .42; gl_FragColor = vec4(vC * al, al); }`;
export const puffV = common + /* glsl */`attribute vec4 a; uniform float uLandT[8], uTopY; uniform mat4 uRow; varying vec2 vU; varying float vA; varying vec3 vC; void main(){ vU = position.xy * 2.; int i = int(a.w + .5); float t = uLandT[i], life = 1.1 + a.z; float k = t / life; vA = step(0., t) * step(k, 1.) * (1. - k) * (1. - k) * .55; float e = a.x * 4., s = fract(e) - .5; vec2 c = e < 1. ? vec2(s, -.5) : e < 2. ? vec2(.5, s) : e < 3. ? vec2(-s, .5) : vec2(-.5, -s), o = normalize(c); float r = (1. - exp(-t * 2.2)) * (1. + 2.6 * a.y); vec3 p = vec3(c.x * 10.3 + o.x * r, uTopY + .12 + (1. - exp(-t * 3.)) * a.z * 1.1 - t * t * .5, c.y * 10.3 + o.y * r - a.w * 13.2);
  vec4 m = viewMatrix * uRow * vec4(p, 1.); m.xy += position.xy * 2. * (.35 + k * 1.3 + a.y * .3); vC = uSun * .6 + uSkyH * .4; gl_Position = vA <= 0. ? vec4(2., 2., 2., 1.) : projectionMatrix * m; }`;

// ---- sky, distance, the sea of low cloud and the final grade
export const finalF = common + /* glsl */`
varying vec2 vUv; uniform sampler2D tC, tD; uniform mat4 uIP, uIV, uRow; uniform float uHaze, uTopY, uRiseAll, uGrain, uStill; uniform mat3 uRowN; uniform vec4 uSlab; uniform float uDip;
float bil(vec2 p, float w){ vec2 d = vec2(uT * .0016, uT * .0005); return ((texture(uN, p * .0052 + d).r - .5) * 5.2 + (texture(uN, p * .017 - d * 2.).g - .5) * 2.3 + (texture(uN, p * .058 + d * 5.).r - .5) * .75 * w - uDip * 3.2 * exp(-dot((p - vec2(1., 9.)) / vec2(8.5, 8.), (p - vec2(1., 9.)) / vec2(8.5, 8.)))); }
float rowSh(vec3 p){ if (uRiseAll < .02) return 1.; vec3 q = transpose(uRowN) * (p - uRow[3].xyz), l = transpose(uRowN) * uL; float s = (-q.x) / l.x; if (s < 0.) return 1.; float z = -(q.z + l.z * s) / 13.2, y = q.y + l.y * s, so = .02 + s * .0016; float f = abs(fract(z + .5) - .5); float in1 = (1. - smoothstep(.395 - so, .395 + so, f)) * step(-.5, z) * step(z, 31.5) * smoothstep(1., -1., y - (uTopY - (1. - uRiseAll) * 30.) - 1.5); return 1. - in1 * .8; }
void main(){ float z = texture(tD, vUv).r; vec4 v = uIP * vec4(vUv * 2. - 1., z * 2. - 1., 1.); v.xyz /= v.w; vec3 dir = normalize((uIV * vec4(v.xyz, 0.)).xyz); bool bg = z > .99999; float dist = bg ? 900. : length(v.xyz); vec3 sk = sky(dir), col; vec4 tc = texture(tC, vUv);
  vec3 hz = sky(normalize(vec3(dir.x, .035, dir.z)));
  col = sk; if (tc.a < .998) { float az = atan(dir.x, -dir.z); // far ranges, drawn by the same noise
    for (int i = 0; i < 3; i++) { float fi = float(i); float rg = texture(uN, vec2(az * (.33 + .2 * fi) + fi * .31, .1 + fi * .23)).r * .6 + texture(uN, vec2(az * (1.3 + .5 * fi), .6 + fi * .1)).g * .24 + texture(uN, vec2(az * 5., .2 + fi * .3)).r * .05; float hgt = (.135 - .034 * fi) * rg - .012; float m = smoothstep(.0012, -.0012, dir.y - hgt); vec3 rc = mix(hz, mix(uSkyA * .55, uRose, .3), .2 + .1 * fi); col = mix(col, mix(hz, rc, sat(.45 + (dir.y) * 9.)), m * .85); }
    } { float f = bg ? 0. : 1. - exp(-dist * uHaze); col = col * (1. - tc.a) + mix(tc.rgb, hz * vec3(.97, .98, 1.) * tc.a, f); }
  // low fog: a soft sea with a lit, rolling top
  float H = uCam.y - uFog; float t = dir.y < -.0008 ? H / -dir.y : 1e5; if (H > 0. && t < 2400.) { float am = exp(-t * .0042); for (int i = 0; i < 3; i++) { float b = bil(uCam.xz + dir.xz * t, 1.) * am; t = clamp((H - b) / max(-dir.y, .0008), 0., 2400.); }
    vec2 p = uCam.xz + dir.xz * t; float e = .7 + t * .012, w = 1. - smoothstep(60., 200., t), b0 = bil(p, w); vec3 n = normalize(vec3((b0 - bil(p + vec2(e, 0.), w)) / e, 1.15, (b0 - bil(p + vec2(0., e), w)) / e)); float in1 = dist - t; float a = in1 > 0. ? 1. - exp(-in1 * .55) : 0.;
    float y = uFog + b0, sh = (abs(p.x - 16.) < 39. && abs(p.y) < 23.) ? shadowAt(p, y + .4) : 1.; sh = min(sh, rowSh(vec3(p.x, y, p.y))); if (uSlab.w > 0.) { float s1 = (uSlab.z - y) / uL.y; vec2 o = abs(p + uL.xz * s1) - uSlab.xy; float so1 = .4 + s1 * .06; sh *= 1. - uSlab.w * .85 * smoothstep(so1, -so1, max(o.x, o.y)); } float lt = sat(dot(n, uL) * 1.15 + .12), dp = sat(.5 + b0 * .16); vec3 ph = uSun * .10 * pow(max(dot(dir, uL), 0.), 3.);
    vec3 fc = mix(uSkyA * .62, uSkyH * .34 + uSkyA * .3, dp) * (.7 + .3 * dp) + uSun * (lt * .44) * sh * mix(.75, 1., dp) + ph * sh + uRose * .12 * (1. - lt); fc = mix(fc, hz, 1. - exp(-t * .0027)); col = mix(col, fc, a); }
  // thin haze above it
  float hs = 2.6, dd = min(dist, 700.), od; { float y0 = max(uCam.y - uFog, 0.) / hs, k = dir.y / hs; od = .0035 * exp(-y0) * (abs(k * dd) < 1e-3 ? dd : (1. - exp(-clamp(k * dd, -12., 12.))) / k); } col = mix(col, mix(hz, uSkyA, .35), sat(1. - exp(-od)) * (bg ? .8 : 1.));
  col *= 1. - .14 * dot(vUv - .5, vUv - .5) * 2.;
  vec3 x = col * .92; col = clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); col = mix(vec3(dot(col, vec3(.3, .59, .11))), col, 1.1); col = pow(max(col, 0.), vec3(1. / 2.2));
  col += (hash(gl_FragCoord.xy + fract(uT) * 61. * uStill) - .5) * .014; gl_FragColor = vec4(col, 1.); }`;
