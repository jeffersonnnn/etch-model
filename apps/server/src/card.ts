// The share card. The complete look is in `cardSvg`, so a designer changes only that function.
import { Resvg } from "@resvg/resvg-js";
import path from "node:path";
import { escapeHtml } from "./util";

export type CardData = { name: string; about: string; bytesBefore: number | string | null; bytes: number | null; bitsPerParameter: number | null; pieces: number; heights: { first: number | null; last: number | null }; network: string };
const fonts = path.resolve(import.meta.dir, "../fonts");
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
export function cardSvg(d: CardData): string {
  const t = (x: number, y: number, s: string, px: number, font = "IBM Plex Mono", fill = "#1d1a14") => `<text x="${x}" y="${y}" font-family="${font}" font-size="${px}" fill="${fill}">${escapeHtml(s)}</text>`;
  const title = wrap(d.name, 26, 2);
  const boxes = Array.from({ length: Math.min(d.pieces, 32) }, (_, i) => `<rect x="${72 + i * 33}" y="430" width="24" height="24" rx="3" fill="#1d1a14"/>`).join("");
  const facts = [`${size(d.bytesBefore)} to ${size(d.bytes)}`, d.bitsPerParameter ? `${d.bitsPerParameter} bits per parameter` : "", d.heights.last ? `block ${d.heights.last}` : ""].filter(Boolean).join(" / ");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="#f3efe4"/>
${t(72, 92, `Etch a Model${d.network === "mainnet" ? "" : ` / ${d.network}`}`, 26, "IBM Plex Mono", "#5d5544")}
${title.map((l, i) => t(70, 205 + i * 96, l, 98, "Instrument Serif")).join("")}
${wrap(d.about, 62, 2).map((l, i) => t(72, 205 + title.length * 96 - 30 + i * 36, l, 27, "IBM Plex Mono", "#5d5544")).join("")}
${boxes}${t(72, 520, facts, 30)}${t(72, 572, "Stored in Bitcoin blocks. Runs in your browser.", 24, "IBM Plex Mono", "#5d5544")}</svg>`;
}
export const cardPng = (d: CardData): Uint8Array =>
  new Resvg(cardSvg(d), { font: { loadSystemFonts: false, fontFiles: ["InstrumentSerif-Regular.ttf", "IBMPlexMono-Regular.ttf"].map((f) => path.join(fonts, f)), defaultFontFamily: "IBM Plex Mono" }, fitTo: { mode: "original" } }).render().asPng();
