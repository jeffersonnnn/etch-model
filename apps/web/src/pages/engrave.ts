// Engraved patterns, drawn from bytes. The same hash always gives the same square, and another hash gives another square.
const NS = "http://www.w3.org/2000/svg";
const TAU = Math.PI * 2;
function el(tag: string, props: Record<string, string | number>, kids: Element[] = []): SVGElement {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(props)) e.setAttribute(k, String(v));
  e.append(...kids);
  return e;
}
/** 32 numbers from 0 to 1. A SHA-256 is used as it is. Another text is spread first. */
export function seedOf(text: string): number[] {
  if (/^[0-9a-f]{64}$/.test(text)) return Array.from({ length: 32 }, (_, i) => parseInt(text.slice(i * 2, i * 2 + 2), 16) / 255);
  let a = 2166136261;
  for (const c of text) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return Array.from({ length: 32 }, () => { a = Math.imul(a ^ (a >>> 15), 2246822507) + 0x6d2b79f5; return ((a ^ (a >>> 13)) >>> 0) / 4294967296; });
}
const line = (pts: [number, number][], close = false) => `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}${close ? "z" : ""}`;

/** The square of one piece: ground lines bent by a relief, and a rosette in the second ink. Each line has its own place in the cut. */
export function square(seed: string): SVGElement {
  const b = seedOf(seed);
  const [cx, cy] = [60 + (b[1]! - 0.5) * 34, 60 + (b[2]! - 0.5) * 34];
  const n = 2 + Math.floor(b[3]! * 7);
  const twist = (b[4]! - 0.5) * 0.22;
  const amp = 5 + b[5]! * 8;
  const soft = 26 + b[6]! * 26;
  const turn = Math.floor(b[7]! * 4) * 45 + (b[8]! - 0.5) * 24;
  const rows = 19;
  const ground = Array.from({ length: rows }, (_, i) => {
    const y0 = -22 + (i * 164) / (rows - 1);
    const pts = Array.from({ length: 64 }, (_, k): [number, number] => {
      const x = -25 + (k * 170) / 63;
      const [dx, dy] = [x - cx, y0 - cy];
      const r = Math.hypot(dx, dy);
      const f = Math.cos(n * Math.atan2(dy, dx) + r * twist + b[9]! * TAU) * Math.exp(-((r / soft) ** 2)) * Math.min(1, r / 20) ** 2;
      return [x, y0 + amp * f + Math.sin(x / (7 + b[10]! * 16) + b[11]! * TAU) * b[12]! * 2.4];
    });
    return el("path", { d: line(pts), pathLength: 1, "stroke-width": (1.5 + 1.5 * Math.sin((i / rows) * Math.PI * (1 + Math.floor(b[13]! * 3)) + b[14]! * 3) ** 2).toFixed(2), style: `--l:${i}` });
  });
  const petals = 3 + Math.floor(b[15]! * 10);
  const mid = 17 + b[16]! * 15;
  const wide = 5 + b[17]! * (mid - 9);
  const copies = 4 + Math.floor(b[18]! * 4);
  const rosette = Array.from({ length: copies }, (_, k) => el("path", {
    d: line(Array.from({ length: 121 }, (_, i): [number, number] => {
      const t = (i / 120) * TAU;
      const r = mid + wide * Math.cos(petals * t + (k / copies) * TAU);
      return [cx + r * Math.cos(t + b[19]!), cy + r * Math.sin(t + b[19]!)];
    }), true), pathLength: 1, style: `--l:${rows + k}`,
  }));
  return el("svg", { viewBox: "0 0 120 120", class: "cut", "aria-hidden": "true", focusable: "false" }, [
    el("g", { class: "cut__ground", transform: `rotate(${turn.toFixed(1)} 60 60)` }, ground), el("g", { class: "cut__rosette" }, rosette)]);
}

/** The guilloche ring at the head of a page. Two equal rings lie over each other, so a small turn makes a moire. */
export function ring(seed: string): HTMLElement {
  const b = seedOf(seed);
  const [petals, copies] = [7 + Math.floor(b[0]! * 8), 15];
  const inner = 11 + Math.floor(b[1]! * 9);
  const band = (mid: number, wide: number, p: number) => Array.from({ length: copies }, (_, k) => line(Array.from({ length: 301 }, (_, i): [number, number] => {
    const t = (i / 300) * TAU;
    const a = (k / copies) * TAU;
    const r = mid + wide * Math.cos(p * t + a) + 7 * Math.cos(3 * p * t - a);
    return [300 + r * Math.cos(t), 300 + r * Math.sin(t)];
  }), true)).join("");
  const d = band(230, 44, petals) + band(128, 30, inner);
  const box = document.createElement("div");
  box.className = "ring";
  box.setAttribute("aria-hidden", "true");
  box.append(...["ring__under", "ring__over"].map((c) => el("svg", { viewBox: "0 0 600 600", class: c, focusable: "false" }, [el("path", { d })])));
  return box;
}
