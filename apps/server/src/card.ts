// The share card. The complete look is in `cardSvg`, so a designer changes only that function.
import { Resvg } from "@resvg/resvg-js";
import path from "node:path";
import { escapeHtml } from "./util";

export type CardData = { name: string; about: string; bytesBefore: number | string | null; bytes: number | null; params?: unknown; paramsKept?: number | null; pieces: number; heights: { first: number | null; last: number | null }; network: string };
const fonts = path.resolve(import.meta.dir, "../fonts");
/** "260,032 parameters, 249,856 kept". The press drops word pieces that the model never uses. */
export const paramsLine = (n: unknown, kept?: number | null) => (typeof n !== "number" ? "" : `${n.toLocaleString("en-US")} parameters${kept && kept !== n ? `, ${kept.toLocaleString("en-US")} kept` : ""}`);
const size = (n: unknown) => (typeof n !== "number" ? "?" : n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)} MB` : n >= 1e3 ? `${Math.round(n / 1e3)} KB` : `${n} bytes`);
/** Cuts a text into lines of `width` characters. */
export function wrap(text: string, width: number, max: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const w of text.split(/\s+/).flatMap((w) => [...w].reduce<string[]>((a, c, i) => (i % width ? (a[a.length - 1] += c) : a.push(c), a), []))) {
    if (line && [...line].length + [...w].length + 1 > width) {
      out.push(line);
      line = w;
    } else line = line ? `${line} ${w}` : w;
  }
  if (line) out.push(line);
  if (out.length <= max) return out;
  return [...out.slice(0, max - 1), `${[...out[max - 1]!].slice(0, width - 1).join("")}…`];
}
const INK = "#14227f", PAPER = "#f5ccd0", LIGHT = "#fff1f1", ORANGE = "#ff5a1c";
/** 32 numbers from 0 to 1 that depend only on the text, so a model always gets the same ring and squares. */
function seedOf(text: string): number[] {
  let a = 2166136261;
  for (const c of text) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return Array.from({ length: 32 }, () => { a = Math.imul(a ^ (a >>> 15), 2246822507) + 0x6d2b79f5; return ((a ^ (a >>> 13)) >>> 0) / 4294967296; });
}
const curve = (n: number, at: (t: number) => [number, number]) => `M${Array.from({ length: n }, (_, i) => at(i / (n - 1)).map((v) => v.toFixed(1)).join(" ")).join("L")}`;
/** A guilloche ring: equal waves around a circle, each one turned a little. */
function ring(cx: number, cy: number, mid: number, wide: number, petals: number, copies: number): string {
  return Array.from({ length: copies }, (_, k) => curve(281, (u) => {
    const t = u * Math.PI * 2, a = (k / copies) * Math.PI * 2;
    const r = mid + wide * Math.cos(petals * t + a) + wide * 0.16 * Math.cos(3 * petals * t - a);
    return [cx + r * Math.cos(t), cy + r * Math.sin(t)];
  })).join("");
}
/** One engraved square of `s` pixels. */
function square(x: number, y: number, s: number, seed: string): string {
  const b = seedOf(seed), n = 2 + Math.floor(b[3]! * 6), m = s / 2, rows = 11;
  const lines = Array.from({ length: rows }, (_, k) => curve(45, (u) => {
    const px = u * s, py = ((k + 0.5) * s) / rows, dx = px - m, dy = py - m;
    return [x + px, y + Math.min(s - 1, Math.max(1, py + s * 0.09 * Math.cos(n * Math.atan2(dy, dx) + b[4]! * 6) * Math.min(1, Math.hypot(dx, dy) / (s * 0.2)) ** 2 * Math.exp(-(dx * dx + dy * dy) / (s * s * 0.12))))];
  })).join("");
  return `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="${LIGHT}" stroke="${INK}" stroke-width="2"/><path d="${lines}" fill="none" stroke="${INK}" stroke-width="${(s / 32).toFixed(1)}"/><path d="${ring(x + m, y + m, s * (0.2 + b[5]! * 0.1), s * 0.1, 3 + Math.floor(b[6]! * 7), 4)}" fill="none" stroke="${ORANGE}" stroke-width="1.4"/>`;
}
export function cardSvg(d: CardData): string {
  const t = (x: number, y: number, s: string, px: number, font = "Libre Franklin", fill = INK) => `<text x="${x}" y="${y}" font-family="${font}" font-size="${px}" font-weight="${font === "Chonburi" ? 400 : 700}" fill="${fill}">${escapeHtml(s)}</text>`;
  const large = [...d.name].length <= 24 && d.name.split(/\s+/).every((w) => [...w].length <= 13);
  const px = large ? 82 : 54;
  const title = wrap(d.name, large ? 13 : 20, large ? 2 : 3);
  const b = seedOf(`${d.name} ${d.bytes}`);
  const rings = ring(985, 300, 235, 46, 8 + Math.floor(b[0]! * 8), 16) + ring(985, 300, 128, 34, 9 + Math.floor(b[1]! * 8), 14);
  const ground = Array.from({ length: 53 }, (_, i) => curve(61, (u) => [u * 1200, i * 12 + 4 * Math.sin(u * 44)])).join("");
  const shown = Math.min(d.pieces, 8);
  const top = 108 + title.length * px * 1.1;
  const about = wrap(d.about, 44, 2);
  const facts = [`${size(d.bytesBefore)} to ${size(d.bytes)}`, paramsLine(d.params, d.paramsKept), d.heights.last ? `block ${d.heights.last}` : ""].filter(Boolean).join("  /  ");
  const braid = [0, 1, 2, 3].map((k) => curve(401, (u) => [u * 1200, 545 + 5 * Math.sin(u * 300 + (k * Math.PI) / 2)])).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="${PAPER}"/>
<path d="${ground}" fill="none" stroke="#f0c1c6" stroke-width="1.2"/><path d="${rings}" fill="none" stroke="${ORANGE}" stroke-width="1.5"/>
<g transform="rotate(3 985 300)"><path d="${rings}" fill="none" stroke="${INK}" stroke-width=".8"/></g>
${t(60, 74, `Etch a Model${d.network === "mainnet" ? "" : ` / ${d.network}`}`, 26, "Chonburi")}
${title.map((l, i) => t(57, 110 + px + i * px * 1.1, l, px, "Chonburi")).join("")}
${about.map((l, i) => t(60, top + 52 + i * 34, l, 25)).join("")}
${Array.from({ length: shown }, (_, i) => square(60 + i * 72, 424, 60, `${d.name} ${d.bytes} ${i}`)).join("")}${d.pieces > shown ? t(60 + shown * 72 + 6, 464, `+${d.pieces - shown}`, 28) : ""}
<rect y="530" width="1200" height="100" fill="${INK}"/><path d="${braid}" fill="none" stroke="${PAPER}" stroke-width="1.2"/>${t(60, 594, facts, facts.length > 68 ? 23 : 27, "Libre Franklin", LIGHT)}</svg>`;
}
export const cardPng = (d: CardData): Uint8Array =>
  // Plex is the fallback for letters that the other two do not have.
  new Resvg(cardSvg(d), { font: { loadSystemFonts: false, fontFiles: ["Chonburi-Regular.ttf", "LibreFranklin-Bold.ttf", "IBMPlexMono-Regular.ttf"].map((f) => path.join(fonts, f)), defaultFontFamily: "IBM Plex Mono" }, fitTo: { mode: "original" } }).render().asPng();
