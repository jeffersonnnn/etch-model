// The bird, as one signed distance field. The side outline is drawn by hand (top line, belly line, half width along the axis),
// then softened. Model space: +x is the beak, +y is up, +z is the bird's left side. The belly rests on y = 0.
export const BOX = { min: [-1.34, -0.06, -0.62], max: [1.12, 1.42, 0.62] };
const spline = pts => { // monotone cubic through [x, v] points
  const n = pts.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  m.push(d[0]); for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])); m.push(d[n - 2]);
  return x => { if (x <= pts[0][0]) return pts[0][1]; if (x >= pts[n - 1][0]) return pts[n - 1][1]; let i = 0; while (x > pts[i + 1][0]) i++; const h = pts[i + 1][0] - pts[i][0], t = (x - pts[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return pts[i][1] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t) + pts[i + 1][1] * (3 * t2 - 2 * t3) + m[i + 1] * h * (t3 - t2); };
};
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * h * k / 6; };
// Body: a loft along a curved axis. s runs from the tail tip (0) to the breast (1).
const AX = [[-1.2, .93], [-.86, .76], [-.5, .605], [-.15, .505], [.18, .492]]; // axis points in x, y
const ax = spline(AX), rad = spline([[-1.22, .03], [-1.05, .062], [-.8, .11], [-.55, .225], [-.25, .395], [.0, .472], [.18, .484]]);
const wid = spline([[-1.22, .12], [-1.0, .15], [-.78, .16], [-.5, .25], [-.2, .4], [.02, .442], [.18, .448]]);
const seg = (x, y, z, a, b, r1, r2) => { const px = x - a[0], py = y - a[1], pz = z - a[2], bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], h = cl((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (r1 + (r2 - r1) * h); };
const ell = (x, y, z, c, r) => { const px = x - c[0], py = y - c[1], pz = z - c[2], k0 = Math.hypot(px / r[0], py / r[1], pz / r[2]), k1 = Math.hypot(px / r[0] ** 2, py / r[1] ** 2, pz / r[2] ** 2); return k0 < 1e-4 ? -Math.min(...r) : k0 * (k0 - 1) / k1; };
export const EYE = [.655, 1.085, .262], EYER = .043;
export const HEAD = [.5, 1.03, 0];
export function bird(x, y, z) {
  const az = Math.abs(z);
  const bx = cl(x, -1.2, .18), r = rad(bx), w = wid(bx), cy = ax(bx), L = x > 0 ? .53 : .1, dx = (x - bx) / L; // both ends close as half an ellipsoid
  const q = Math.hypot((y - cy) / r, z / w, dx), g = Math.hypot((y - cy) / (r * r), z / (w * w), dx / L) || 1;
  let d = (q < 1e-3 ? -Math.min(r, w) : q * (q - 1) / g) * .88;
  const head = ell(x, y, z, HEAD, [.318, .292, .288]);
  d = smin(d, head, .4);
  // wing: a long leaf laid on the flank, lifted from the body by one soft step
  const c = Math.cos(.4), s = Math.sin(.4), wx = (x + .3) * c + (y - .6) * s, wy = -(x + .3) * s + (y - .6) * c - .05 * Math.sin((wx + .7) * 2.2), t = cl((wx + .66) / 1.14);
  const hh = cl((wx - .2) / -.86), hw = .25 - .215 * Math.pow(hh, 1.25), l2 = Math.hypot(wx - .2 + .86 * hh, wy) - hw;
  const side = ss(.06, .24, az), groove = .011 * Math.pow(Math.abs(Math.cos((wy / (hw + .02)) * 3.6 + .3)), 8) * ss(.66, .3, t) * ss(.05, .2, t) * ss(0, -.05, l2);
  d -= (.04 * ss(.03, -.075, l2) - groove) * side;
  // beak: short, with a slight hook
  const bk = seg(x, y - .0 + .35 * Math.max(0, x - .86) ** 2, z * 1.12, [.74, 1.035, 0], [.985, 1.0, 0], .092, .012); d = smin(d, bk, .07);
  const gape = Math.hypot(Math.max(0, .8 - x), y - 1.012 + .1 * (x - .8)); d += .008 * Math.exp(-gape * gape / .00012) * ss(.79, .84, x) * ss(0.0, .02, az);
  // a shallow socket holds the eye
  const e = Math.hypot(x - EYE[0], y - EYE[1], az - EYE[2]); d += .012 * Math.exp(-((e - .05) ** 2) / .00035);
  // flat foot of the cast, so the bird sits on the stone
  const foot = .005 - y, kf = .05, h = Math.max(kf - Math.abs(d - foot), 0) / kf; return Math.max(d, foot) + h * h * h * kf / 6;
}
// Eight clean cuts: each piece is the set of points nearest to one seed.
export const SEEDS = [[.72, 1.12, .05], [.3, .98, -.05], [.5, .48, .2], [.42, .5, -.25], [.02, .3, .05], [-.12, .72, .22], [-.2, .68, -.24], [-.82, .78, 0]];
export const N = SEEDS.length;
