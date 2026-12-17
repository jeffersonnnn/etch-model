// The four sample notes: small engraved objects, turned on a lathe of ellipses. The weights of the model ink them too.
const { sin, cos, PI, min, max, sqrt, abs } = Math, cl = (x, a = 0, b = 1) => min(b, max(a, x));
export function art(cs, ints) {
  const mags = Array.from(ints.subarray(5000, 9000), abs).filter(Boolean).sort((a, b) => a - b), top = mags[mags.length * .86 | 0] || 1;
  const draw = () => cs.forEach((c, k) => {
    const r = c.getBoundingClientRect(), d = min(devicePixelRatio, 2); c.width = r.width * d; c.height = r.height * d; const g = c.getContext("2d"), s = min(r.width / 260, r.height / 210); g.setTransform(s * d, 0, 0, s * d, c.width / 2, c.height / 2); let at = 4000 * (k + 1); const wt = () => .62 + .75 * min(1.2, abs(ints[at++ % ints.length]) / top);
    const line = (P, ink) => { g.strokeStyle = g.fillStyle = ink ? "#ff5a1c" : "#14227f"; let w0 = wt(), w1 = wt(); for (let i = 1; i < P.length; i++) { if (i % 3 === 0) { w0 = w1; w1 = wt(); } const w = P[i][2] * (w0 + (w1 - w0) * (i % 3) / 3); if (w < .12 || P[i][3]) continue; g.lineWidth = w; g.beginPath(); g.moveTo(P[i - 1][0], P[i - 1][1]); g.lineTo(P[i][0], P[i][1]); g.stroke(); } };
    // a turned form: half width for each height, light from the upper right
    const turn = (f, y0, y1, { x = 0, gap = 2.5, flat = .2, tone = () => 1, ink = 0, clip } = {}) => { for (let y = y0; y <= y1; y += gap) { const R = f(y); if (R < .5) continue; const P = []; for (let i = 0; i <= 48; i++) { const u = i / 48 * 2 - 1, v = u * .999, z = sqrt(1 - v * v), l = cl(.5 * v + .62 * z - .12), px = x + v * R, py = y + z * R * flat; P.push([px, py, gap * cl((1.02 - l * 1.05) * tone(v, y), 0, .95) + .28, clip?.(px, py)]); } line(P, ink); } };
    const rose = (R, A, n, K, ink, w = .7) => { for (let q = 0; q < K; q++) for (const z of [1, -1]) { const P = []; for (let i = 0; i <= 720; i++) { const a = i / 720 * 2 * PI, r = R + z * A * cos(n * a + q / K * PI); P.push([cos(a) * r * 1.22, sin(a) * r, w]); } line(P, ink); } };
    const step = P => y => { for (let i = 1; i < P.length; i++) if (y <= P[i][0]) { const t = (y - P[i - 1][0]) / (P[i][0] - P[i - 1][0] || 1), e = t * t * (3 - 2 * t); return P[i - 1][1] + (P[i][1] - P[i - 1][1]) * e; } return 0; };
    const inside = (f, y0, y1, fl = .2) => (x, y) => y > y0 && y < y1 + 6 && abs(x) < f(min(y1, max(y0, y))) + 3;
    if (k === 0) { // lighthouse
      const f = step([[-58, 13], [52, 27], [60, 30]]); for (let i = -14; i <= 14; i++) if (abs(i) > 1) for (const z of [-1, 1]) line([[z * 13, -70, .3], [z * 70, -70 + i * 2.2 * 2.3, 1.1], [z * 124, -70 + i * 2.2 * 4.2, .2]], 1);
      for (let y = 66; y < 98; y += 3.4) { const P = []; for (let i = 0; i <= 80; i++) { const X = i / 80 * 240 - 120; P.push([X, y + 2 * sin(X * .09 + y * .7), (1.7 - abs(X) / 90) * (.5 + .5 * sin(X * .13 + y)) + .25]); } line(P, 0); }
      turn(f, -58, 60, { tone: (v, y) => (Math.floor((y + 58) / 24) % 2 ? 1.25 : .42) }); turn(step([[-82, 9], [-62, 9]]), -82, -62, { tone: () => .5, gap: 3 }); turn(step([[-96, .6], [-92, 5], [-82, 13]]), -96, -82, { gap: 2 }); turn(() => 17, -62, -56, { gap: 1.8, tone: () => 1.3 });
    } else if (k === 1) { // pawn
      const f = step([[-80, 1], [-76, 14], [-60, 23], [-44, 15], [-38, 11], [-37, 23], [-31, 23], [-30, 12], [4, 13], [34, 25], [44, 34], [46, 40], [58, 41], [60, 46], [72, 46]]), hit = inside(f, -82, 72); for (let y = -92; y < 96; y += 4.6) { const w = sqrt(max(0, 1 - ((y - 2) / 96) ** 2)) * 112, P = []; for (let i = 0; i <= 90; i++) { const X = -w + i / 90 * 2 * w; P.push([X, y, 1.7 * cl(1 - abs(X) / (w + 1)) + .5, hit(X, y)]); } line(P, 1); }
      turn(f, -80, 72, { gap: 2.3, flat: .17, tone: () => 1.16 });
    } else if (k === 2) { // bowl
      const f = step([[0, 78], [20, 73], [44, 52], [58, 30], [60, 26], [70, 30]]); turn(f, 4, 70, { gap: 2.7, flat: .22, tone: (v, y) => y > 16 && y < 27 ? .25 : 1.1 }); for (let q = 0; q < 9; q++) { const R = 76 - q * 7.6, P = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * 2 * PI; P.push([cos(a) * R, 2 + sin(a) * R * .22, (q ? 1.5 : 2.2) * (.6 + .5 * sin(a * 3 + q))]); } line(P, q ? 1 : 0); }
      for (let q = 0; q < 15; q++) { const X = -42 + q * 6, P = []; for (let i = 0; i <= 50; i++) { const t = i / 50; P.push([X + 13 * sin(t * 6 + q * .16) * (.3 + t), -14 - t * 78, 2 * sin(t * PI) * (.55 + .45 * sin(q * 1.3 + t * 4))]); } line(P, 0); }
    } else { // moon
      rose(80, 11, 24, 5, 1, .75); const C = [[-18, -16, 13], [14, 12, 17], [-28, 22, 8], [24, -26, 8], [-4, 38, 6], [-38, -4, 5]]; for (let y = -59; y <= 59; y += 2.6) { const R = sqrt(60 * 60 - y * y), P = []; for (let i = 0; i <= 70; i++) { const u = i / 70 * 2 - 1, X = u * R, z = sqrt(max(0, 3600 - X * X - y * y)) / 60; let t = 1.05 - cl(.72 * X / 60 - .3 * y / 60 + .55 * z) * 1.2; for (const [a, b, r] of C) { const e = Math.hypot(X - a, y - b) / r; if (e < 1.25) t += e < 1 ? .4 * (a - X) / r * -1 + .16 : -.22; } P.push([X, y + 5 * z - 2.5, 2.6 * cl(t, .06, .96)]); } line(P, 0); }
    }
  });
  draw(); let t; addEventListener("resize", () => { clearTimeout(t); t = setTimeout(draw, 200); });
}
