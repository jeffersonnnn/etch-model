// The guilloche of a note in the gallery. The id of the model sets its shape, and the weights of the bird ink it.
export function rosette(c: HTMLCanvasElement, id: string, ints: Int16Array | null, ink: string) {
  const r = c.getBoundingClientRect();
  if (!r.width) return;
  const d = Math.min(devicePixelRatio, 2), g = c.getContext("2d")!;
  c.width = r.width * d; c.height = r.height * d;
  g.setTransform(d, 0, 0, d, c.width / 2, c.height / 2);
  g.strokeStyle = ink;
  let seed = 7; for (const ch of id) seed = (seed * 31 + ch.charCodeAt(0)) % 2147483647;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const R = Math.min(r.width / 2.5, r.height / 2) * 0.92, rings = [0.78, 0.44].map((at) => ({ at, n: 8 + Math.floor(rnd() * 20), a: 0.1 + rnd() * 0.12 }));
  let at = Math.floor(rnd() * 5000);
  for (const ring of rings) for (let q = 0; q < 6; q++) for (const z of [1, -1]) {
    let x0 = 0, y0 = 0;
    for (let i = 0; i <= 540; i++) {
      const a = (i / 540) * 2 * Math.PI, rad = R * (ring.at + z * ring.a * Math.cos(ring.n * a + (q / 6) * Math.PI)), x = Math.cos(a) * rad * 1.2, y = Math.sin(a) * rad;
      if (i) { if (i % 9 === 1) g.lineWidth = 0.45 + 0.09 * Math.min(8, Math.abs(ints ? ints[at++ % ints.length]! : 3)); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x, y); g.stroke(); }
      x0 = x; y0 = y;
    }
  }
}
