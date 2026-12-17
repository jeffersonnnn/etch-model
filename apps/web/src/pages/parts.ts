// Pieces that more than one page uses.
import { copy } from "../content/copy";
import { fill, int, percent, usd, sats } from "../lib/format";
import { hubRepo, sortFiles } from "../lib/files";
import { networkName } from "../lib/network";
import type { Runner } from "../lib/runner";
import type { Api } from "../lib/api";
import type { Network } from "../lib/types";
import { ring, square } from "./engrave";
import { btn, emit, h, p, reason, status, type Child } from "./ui";

export type Ctx = { api: Api; network: () => Network; onNetwork(fn: (n: Network) => void): void; go: (path: string) => void };
export type View = { el: HTMLElement; title: string; close?: () => void };

export const testNotice = (n: Network) => h("aside", { class: "test-notice", "data-network": n, "aria-label": copy.test.title }, h("strong", {}, copy.test.title), " ", h("span", {}, fill(copy.test.body, { NETWORK: networkName(n) })));

/** The top of a page: the words, and a guilloche ring from a seed behind them. */
export const pageHead = (seed: string, ...kids: Child[]) => h("div", { class: "head" }, ring(seed), h("div", { class: "head__text" }, kids));

/** Prompt, button, output. `ready(runner)` turns it on. The text arrives token by token. */
export function promptBox(o: { name: string; label: string; run: string; stop: string; prompt: string; max?: number }) {
  const input = h("textarea", { class: "prompt__input", id: `prompt-${o.name}`, rows: 2, maxlength: 2000, value: o.prompt });
  const go = h("button", { class: "btn prompt__run", type: "submit", disabled: true, "data-action": "run" }, o.run);
  const asked = h("span", { class: "prompt__asked" });
  const text = h("span", { class: "prompt__text" });
  const note = status("status prompt__status");
  // The output is not a live region: a screen reader would read each token. The status line tells the end.
  const out = h("output", { class: "prompt__out", for: `prompt-${o.name}` }, asked, text);
  const el = h("form", { class: "prompt", "data-prompt": o.name, "data-state": "loading", onsubmit: (e: Event) => { e.preventDefault(); void start(); } },
    h("label", { class: "prompt__label", for: `prompt-${o.name}` }, o.label), input, go, note, out);
  let runner: Runner | null = null;
  const state = (s: "loading" | "ready" | "running" | "failed") => { el.dataset.state = s; go.disabled = s === "loading" || s === "failed"; go.textContent = s === "running" ? o.stop : o.run; };
  async function start() {
    if (!runner) return;
    if (el.dataset.state === "running") return runner.stop();
    const q = input.value;
    asked.textContent = q;
    text.textContent = "";
    note.textContent = "";
    state("running");
    try {
      const r = await runner.run(q, { max: o.max ?? 256, onText: (t) => { text.append(h("span", { class: "prompt__new" }, t)); emit("text", { box: o.name, text: t }); } });
      note.textContent = r.tokens ? fill(copy.common.speed, { N: int(r.tokens), RATE: int(r.tokens / Math.max(r.ms / 1000, 0.001)) }) : "";
      state("ready");
    } catch (e) {
      note.textContent = reason(e);
      state("ready");
    }
  }
  return {
    el, note, input,
    ready(r: Runner, run = false) { runner = r; note.textContent = ""; state("ready"); if (run) void start(); },
    failed(t: string) { note.textContent = t; state("failed"); },
    progress: (share: number, t: string) => { note.textContent = fill(t, { PERCENT: percent(share) }); el.style.setProperty("--progress", String(share)); emit("model", { box: o.name, share }); },
  };
}

/** Drop area, file picker and Hugging Face link. `done(modelId)` runs when the server took the model. */
export function uploadBox(ctx: Ctx, done: (id: string) => void) {
  const c = copy.upload;
  const say = status("status upload__status");
  const bar = h("progress", { class: "upload__bar", max: 1, value: 0, hidden: true, "aria-label": c.title });
  const pick = h("input", { type: "file", id: "upload-files", class: "sr-only", multiple: true, accept: ".safetensors,.bin,.json" });
  const hub = h("input", { type: "text", id: "upload-hub", class: "field__input", placeholder: c.hubHint, autocomplete: "off", spellcheck: "false" });
  let stop: AbortController | null = null;
  const cancel = btn(c.stop, () => stop?.abort(), { class: "btn btn--quiet", hidden: true, "data-action": "stop-upload" });
  const busy = (on: boolean) => { el.dataset.state = on ? "busy" : "idle"; bar.hidden = cancel.hidden = !on; pick.disabled = hub.disabled = on; for (const b of el.querySelectorAll<HTMLButtonElement>("[data-action=fetch]")) b.disabled = on; };
  const problem = (t: string) => { say.textContent = t; el.dataset.state = "error"; };
  async function send(list: File[]) {
    if (!list.length || el.dataset.state === "busy") return;
    const s = sortFiles(list);
    if ("problem" in s) return problem(fill(c.problems[s.problem], { NAME: s.name ?? "" }));
    stop = new AbortController();
    busy(true);
    try {
      const m = await ctx.api.upload(s.files, (x) => { bar.value = x; say.textContent = x < 1 ? fill(c.sending, { PERCENT: percent(x) }) : c.checking; el.style.setProperty("--progress", String(x)); }, stop.signal);
      busy(false);
      done(m.id);
    } catch (e) {
      busy(false);
      problem(reason(e));
    } finally {
      pick.value = "";
    }
  }
  pick.addEventListener("change", () => void send([...(pick.files ?? [])]));
  const drop = h("label", { class: "upload__drop", for: "upload-files" }, h("span", { class: "upload__main" }, c.drop), h("span", { class: "btn upload__choose", "aria-hidden": "true" }, c.choose));
  const el = h("section", { class: "upload", "data-state": "idle", "aria-labelledby": "upload-title" },
    h("h2", { id: "upload-title" }, c.title), pick, drop, p("upload__types", c.types), p("upload__more", c.more),
    h("form", { class: "upload__hub", onsubmit: async (e: Event) => {
      e.preventDefault();
      const repo = hubRepo(hub.value);
      if (!repo) return problem(c.problems.hub);
      busy(true); bar.hidden = cancel.hidden = true; say.textContent = copy.press.fetching;
      try { const m = await ctx.api.fromHub(repo); busy(false); done(m.id); } catch (x) { busy(false); problem(reason(x)); }
    } }, h("label", { for: "upload-hub" }, c.hubLabel), hub, h("button", { class: "btn", type: "submit", "data-action": "fetch" }, c.hubSend)),
    h("p", { class: "upload__try" }, c.tryLabel, c.tryOnes.map((r) => h("button", { type: "button", class: "upload__one", "data-action": "fetch", onclick: () => { hub.value = r; el.querySelector("form")!.requestSubmit(); } }, r))),
    bar, say, cancel);
  let depth = 0;
  const over = (on: boolean) => { depth = Math.max(0, depth + (on ? 1 : -1)); el.toggleAttribute("data-over", depth > 0); };
  el.addEventListener("dragenter", (e) => { e.preventDefault(); over(true); });
  el.addEventListener("dragleave", () => over(false));
  el.addEventListener("dragover", (e) => e.preventDefault());
  el.addEventListener("drop", (e) => { e.preventDefault(); depth = 0; el.removeAttribute("data-over"); void send([...(e.dataTransfer?.files ?? [])]); });
  return { el, close: () => stop?.abort() };
}

/** `seed` is the SHA-256 of the piece. Without one, the box has no pattern yet. */
export type BoxView = { key: string; label: string; state: string; text: string; links?: Child; seed?: string | null };
const lastState = new Map<string, string>();
const inked = (s: string) => s === "in_block" || s === "ok";
/** One numbered square for each piece, plus the list and the page. The state is in text too, not only in colour. A square is cut line by line once, when it gets its ink. */
export function boxes(list: BoxView[], label: string): HTMLElement {
  let fresh = 0;
  return h("ol", { class: "boxes", "aria-label": label, style: `--n:${list.length}` }, list.map((b, i) => {
    const id = `${b.key} ${b.seed ?? ""}`;
    const cut = !!b.seed && inked(b.state) && lastState.get(id) !== b.state;
    lastState.set(id, b.state);
    return h("li", { class: "box", "data-state": b.state, "data-box": b.key, "data-cut": cut, style: `--i:${cut ? Math.min(fresh++, 12) : 0}` },
      h("span", { class: "box__label" }, b.label),
      h("span", { class: "box__fill", "aria-hidden": "true" }, b.seed && b.state !== "not_sent" && b.state !== "waiting" && square(b.seed)),
      h("span", { class: "box__state" }, b.text), b.links ? h("span", { class: "box__links" }, b.links) : null);
  }));
}
export const money = (n: number, btcUsd: number | null | undefined) => (btcUsd ? `${sats(n)} (${usd(n, btcUsd)})` : sats(n));
export const problemBox = (text: string, ...more: Child[]) => h("div", { class: "notice notice--bad", role: "alert" }, h("p", {}, text), ...more);
export const loadingView = () => p("status", copy.common.loading);
