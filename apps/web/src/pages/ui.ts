// Small helpers. Text always goes in as a text node, so a name from a stranger or the chain can not become HTML.
import { encode } from "uqr";
import { copy } from "../content/copy";
import { fill, int } from "../lib/format";
import { explorer, webLink } from "../lib/network";
import type { Network } from "../lib/types";

export type Child = Node | string | number | null | undefined | false | Child[];
type Props = Record<string, unknown>;
const put = (e: Element, c: Child): void => {
  if (Array.isArray(c)) c.forEach((x) => put(e, x));
  else if (c !== null && c !== undefined && c !== false) e.append(c instanceof Node ? c : String(c));
};
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v as EventListener);
    else if (k === "value") (e as unknown as HTMLInputElement).value = String(v);
    else e.setAttribute(k, v === true ? "" : String(v));
  }
  kids.forEach((c) => put(e, c));
  return e;
}
export const p = (cls: string, ...kids: Child[]) => h("p", { class: cls }, ...kids);
export const btn = (text: string, onclick: (e: MouseEvent) => unknown, props: Props = {}) => h("button", { type: "button", class: "btn", onclick, ...props }, text);
/** Only web links get an href. Another site opens in a new tab. */
export function link(href: string | null, text: Child, props: Props = {}): HTMLElement {
  if (!href) return h("span", {}, text);
  if (href.startsWith("/")) return h("a", { href, ...props }, text);
  const safe = webLink(href);
  return safe ? h("a", { href: safe, target: "_blank", rel: "noopener noreferrer", ...props }, text, h("span", { class: "sr-only" }, ` (${copy.common.newTab})`)) : h("span", {}, text);
}
/** A person looks at an inscription on ordinals.com. The test networks have no such site, so the reveal transaction is the link there. */
export const inscriptionUrl = (n: Network, id: string) => (n === "mainnet" ? `https://ordinals.com/inscription/${id}` : `${explorer(n)}/tx/${id.slice(0, 64)}`);
export const inscriptionLink = (n: Network, id: string) => link(inscriptionUrl(n, id), n === "mainnet" ? copy.run.inscription : copy.run.tx);
/** "260,032 parameters, 249,856 kept". The press drops the word pieces that a model never uses. */
export const paramsLine = (n: number, kept?: number | null) => fill(kept && kept !== n ? copy.common.paramsKept : copy.common.params, { N: int(n), KEPT: int(kept ?? n) });
/** The server adds this number to each gallery item. */
export const keptOf = (g: object): number | null => (g as { paramsKept?: number | null }).paramsKept ?? null;
export const status = (cls = "status") => h("p", { class: cls, role: "status", "aria-live": "polite" });
/** A browser says "Failed to fetch" or "Load failed" when a request got no answer. */
export const reason = (e: unknown) => (e instanceof TypeError && /fetch|load failed/i.test(e.message) ? copy.common.noAnswer : e instanceof Error ? e.message : String(e));

/** A part of a page that draws again only when its data changed, so a focus or a half typed text stays. */
export function region(name: string, props: Props = {}) {
  const el = h("div", { class: `region region--${name}`, "data-region": name, hidden: true, ...props });
  let key: string | null = null;
  return {
    el,
    set(k: unknown, draw: () => Child) {
      const next = JSON.stringify(k);
      if (next === key) return;
      key = next;
      el.replaceChildren();
      const c = draw();
      put(el, c);
      el.hidden = !el.childNodes.length;
    },
    clear() { key = null; el.replaceChildren(); el.hidden = true; },
  };
}
/** The design layer listens to these on `document`. */
export const emit = (name: "route" | "model" | "text" | "boxes" | "phase", detail: unknown) => document.dispatchEvent(new CustomEvent(`etch:${name}`, { detail }));

export function copyButton(text: string, label: string): HTMLElement {
  const b = btn(label, async () => {
    try { await navigator.clipboard.writeText(text); b.textContent = copy.pay.copied; } catch { getSelection()?.selectAllChildren(b.previousElementSibling ?? b); }
    setTimeout(() => (b.textContent = label), 1600);
  }, { class: "btn btn--quiet", "data-action": "copy" });
  return b;
}
export function download(name: string, data: string | Uint8Array, type: string) {
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type }));
  const a = h("a", { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
export function qr(text: string, label: string): SVGSVGElement {
  const { data, size } = encode(text, { ecc: "M", border: 2 });
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  for (const [k, v] of Object.entries({ viewBox: `0 0 ${size} ${size}`, role: "img", "aria-label": label, class: "qr", "shape-rendering": "crispEdges" })) svg.setAttribute(k, v);
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", data.flatMap((row, y) => row.flatMap((on, x) => (on ? [`M${x} ${y}h1v1h-1z`] : []))).join(""));
  svg.append(path);
  return svg;
}
export type FieldProps = { name: string; label: string; hint?: string; value?: string; max?: number; lines?: number; type?: string; required?: boolean };
/** A label, a hint and an error that belong together. `error(text)` marks the input. */
export function field(f: FieldProps) {
  const id = `f-${f.name}`;
  const shared = { id, name: f.name, class: "field__input", "aria-describedby": `${id}-hint ${id}-error`, value: f.value ?? "", required: f.required, autocomplete: "off", spellcheck: f.lines ? "true" : "false" };
  const input = f.lines ? h("textarea", { ...shared, rows: f.lines }) : h("input", { ...shared, type: f.type ?? "text", ...(f.type === "number" ? { step: "any", min: "0.1", inputmode: "decimal" } : {}) });
  const err = h("p", { class: "field__error", id: `${id}-error`, role: "alert" });
  const el = h("div", { class: "field", "data-field": f.name }, h("label", { class: "field__label", for: id }, f.label), input, h("p", { class: "field__hint", id: `${id}-hint` }, f.hint ?? ""), err);
  const error = (t: string | null) => { err.textContent = t ?? ""; input.setAttribute("aria-invalid", String(!!t)); return !t; };
  const check = () => { const over = [...input.value].length - (f.max ?? Infinity); return error(over > 0 ? fill(copy.form.tooLong, { N: over }) : null); };
  input.addEventListener("input", check);
  return { el, input, error, check, get value() { return input.value.trim(); }, set value(v: string) { input.value = v; check(); } };
}
export const facts = (rows: [string, Child][]) => h("dl", { class: "facts" }, rows.map(([k, v]) => h("div", { class: "facts__row" }, h("dt", {}, k), h("dd", {}, v))));
