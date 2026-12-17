import css from "../home.css" with { type: "text" };
import { bird, ETCHED } from "../content/bird";
import { copy } from "../content/copy";
import { bytes, fill, int, kb, percent, sats, size, usd } from "../lib/format";
import { priceOf } from "../lib/price";
import { Runner } from "../lib/runner";
import type { Fees, GalleryItem } from "../lib/types";
import { rosette } from "./home/rosette";
import type { Stage } from "./home/stage";
import { text } from "./home/text";
import { uploadBox, type Ctx, type View } from "./parts";
import { btn, emit, h, keptOf, link, p, paramsLine, reason, region } from "./ui";

const TILES = 20, WRONG = 12;
const hex = async (b: Uint8Array) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b as BufferSource))].map((x) => x.toString(16).padStart(2, "0")).join("");
const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
/** A line of copy with one part in the display type. */
const strong = (t: string, name: string, value: string) => { const [a, b] = t.split(`{${name}}`); return [a, h("b", {}, value), b]; };

let sheet: CSSStyleSheet | null = null;

export function home(ctx: Ctx): View {
  const c = copy.home;
  const end = new AbortController();
  const b = { ...bird() };
  if (!sheet) { sheet = new CSSStyleSheet(); sheet.replaceSync(css); }
  document.adoptedStyleSheets = [...document.adoptedStyleSheets.filter((s) => s !== sheet), sheet];

  // ---- the parts of the page
  const up = uploadBox(ctx, (id) => ctx.go(`/etch?model=${id}`));
  const price = region("price", { role: "status" });
  const proof = region("proof", { role: "status" });
  const token = region("contract");
  const input = h("input", { type: "text", id: "prompt-home", class: "prompt__input", value: c.prompt, maxlength: 200, autocomplete: "off" });
  const run = h("button", { class: "btn prompt__run", type: "submit", disabled: true, "data-action": "run" }, c.run);
  const asked = h("span", { class: "prompt__asked" }, c.prompt), said = h("span", { class: "prompt__text" }), out = h("output", { class: "say", for: "prompt-home" }, asked, said), view = h("div", { class: "view" }, out);
  const note = h("p", { class: "prompt__status", role: "status" });
  const form = h("form", { class: "run", "data-prompt": "home", "data-state": "loading", onsubmit: (e: Event) => { e.preventDefault(); if (form.dataset.state === "running") halt(); else void write(); } },
    h("div", { class: "row" }, h("label", { class: "prompt__label", for: "prompt-home" }, c.promptLabel), input, run), note, view);
  const about = h("p", { class: "about", "data-wait": true }), after = h("small", {});
  const facts = () => { const v = { PARAMS: paramsLine(b.params, b.kept), KB: kb(b.bytes), BEFORE: bytes(b.bytesBefore), AFTER: bytes(b.bytes) }; about.textContent = fill(c.birdNote, v); after.textContent = fill(c.shrink3, v); };
  facts();
  // The count of parameters comes from the file, so this line shows when the file is open.
  const counted = () => { facts(); drawDemo(); cost(); delete about.dataset.wait; };
  const touch = matchMedia("(hover:none)").matches;
  const show = btn(text.show, () => stage?.play(), { "data-action": "show", hidden: true });
  const sizeNow = h("div", { class: "big", "aria-hidden": "true" }, bytes(b.bytes));
  const count = p("cnt", fill(text.boxes, { N: TILES, X: TILES }));
  const t1 = h("dd"), t2 = h("dd"), t3 = h("dd"), change = btn(text.check.change, () => tamper([5, 6, 9, 10, 13][Math.floor(Math.random() * 5)]!), { class: "btn btn--line", disabled: true });
  const range = h("input", { type: "range", id: "cost-range", min: 0, max: 100, value: "78" });
  const costLabel = h("label", { for: "cost-range" }), roll = h("div", { class: "roll", "aria-hidden": "true" });
  const cell = { miner: h("td"), us: h("td"), keep: h("td"), buffer: h("td"), pieces: h("td") };
  const row = (cls: string, name: string, td: HTMLElement) => h("tr", { class: cls }, h("th", { scope: "row" }, cls && h("i", { "aria-hidden": "true" }), name), td);
  const costs = h("div", { class: "costs", hidden: true }, roll, h("table", { class: "table" }, h("tbody", {}, row("m", text.cost.miners, cell.miner), row("o", text.cost.us, cell.us), row("n", text.cost.keep, cell.keep), row("n", text.cost.buffer, cell.buffer), row("", text.cost.pieces, cell.pieces))));
  const noCost = p("nocost", c.noPrice); noCost.hidden = true;
  const demo = h("small", {});
  const notes = h("ul", { class: "notes" }, h("li", { class: "note note--demo" }, h("span", { class: "tag" }, text.gallery.demo), h("div", { class: "stage" }), h("b", {}, "Small Bird"), demo));
  const drawDemo = () => demo.replaceChildren(h("span", {}, paramsLine(b.params, b.kept)), h("span", {}, size(b.bytes)));
  drawDemo();
  const lastWords = p("last");
  const sec = (bg: string, id: string, cls: string, ...kids: Node[]) => h("section", { class: `sec ${cls}`, "data-bg": bg, "data-section": id, "aria-labelledby": `s-${id}` }, h("div", { class: "pin" }, ...kids));
  const h2 = (id: string, t: string, cls = "") => h("h2", { id: `s-${id}`, class: cls }, t);
  const st = () => h("div", { class: "stage" });
  const tx = (...k: (Node | string)[]) => h("div", { class: "tx" }, ...k);

  const el = h("div", { class: "home" },
    h("section", { class: "hero", "data-bg": "paper", "data-section": "hero" },
      h("div", { class: "stage" }, h("img", { class: "poster", src: "/robin.webp", alt: "", width: 960, height: 1200, decoding: "async" }), p("hint", touch ? text.hintTouch : text.hint)),
      h("div", { class: "col" }, h("h1", { tabindex: "-1" }, c.h1), p("sub", c.sub), h("div", { class: "rule", "aria-hidden": "true" }), about, proof.el, form,
        h("div", { class: "pay" }, up.el, h("div", { class: "cost" }, price.el, show)))),
    sec("paper", "shrink", "", st(), tx(h2("shrink", c.shrinkTitle), p("", c.shrink1), p("", c.shrink2), h("div", { class: "size" }, sizeNow, after))),
    sec("blue", "boxes", "wide", tx(h2("boxes", c.boxesTitle), p("", c.boxes), count), st()),
    sec("paper", "check", "", tx(h2("check", c.checkTitle), p("", c.check), h("dl", { class: "hash", "aria-live": "polite" }, h("dt", {}, text.check.list), t1, h("dt", {}, text.check.got), t2, h("dt", {}, text.check.result), t3), change), st()),
    sec("orange", "key", "", st(), tx(h2("key", c.keyTitle), p("", c.key))),
    sec("paper", "cost", "", tx(h2("cost", c.costTitle), p("", c.cost), h("div", {}, costLabel, range), costs, noCost), st()),
    sec("paper", "gallery", "gal short", h("div", { class: "gal__title" }, h2("gallery", c.galleryTitle), link("/gallery", copy.nav.gallery)), notes),
    sec("orange", "token", "short", st(), tx(h2("token", c.tokenTitle), p("", c.token), token.el)),
    sec("blue", "end", "end", tx(h2("end", c.end), lastWords, btn(copy.upload.title, () => { scrollTo({ top: 0, behavior: calm() ? "instant" : "smooth" }); el.querySelector<HTMLElement>("#upload-hub")?.focus({ preventScroll: true }); })), st()),
    h("div", { class: "bar" }, h("div", { "aria-live": "polite" }, h("h3"), p("", fill(text.film.note, { N: TILES }))), btn(text.stop, () => stage?.stop())),
  );

  // ---- the story. A word leaves the eye of the bird, and prints when it gets to the beak.
  let stage: Stage | null = null, runner: Runner | null = null, turn = 0, queue = "", done = true, timer = 0, idle = 0;
  const state = (s: "loading" | "ready" | "running" | "failed") => { form.dataset.state = s; run.disabled = s === "loading" || s === "failed"; run.textContent = s === "running" ? c.stop : c.run; };
  const fit = () => {
    const lh = parseFloat(getComputedStyle(out).lineHeight);
    view.style.maxHeight = "none"; view.style.maxHeight = `${Math.max(2, Math.floor((view.clientHeight + 0.5) / lh)) * lh}px`;
    const over = Math.round((out.offsetHeight - view.clientHeight) / lh);
    out.style.transform = over > 0 ? `translateY(${-over * lh}px)` : "";
  };
  const print = (...n: (Node | string)[]) => { said.append(...n); fit(); lastWords.textContent = ((asked.textContent ?? "") + (said.textContent ?? "")).split(/(?<=[.!?]"?)\s+/).slice(-2).join(" "); };
  function halt() { turn++; clearTimeout(timer); clearTimeout(idle); timer = 0; queue = ""; done = true; runner?.stop(); state("ready"); }
  async function write() {
    if (!runner) return;
    halt();
    const id = turn, prompt = input.value.trim() || c.prompt;
    asked.textContent = prompt; said.textContent = ""; note.textContent = ""; fit();
    done = false; state("running");
    let words = 0, over = false;
    try {
      await runner.run(prompt, { max: 150, temp: 0.35, onText: (t) => {
        if (id !== turn || over) return;
        // The small model sometimes loses its way. The story ends there, or at the end of a sentence.
        if (/[^\x20-\x7e\n‘’“”]|[<>\[\]_|{}~^\\]/.test(t)) { over = true; runner?.stop(); return; }
        queue += t; words += +/^\s/.test(t);
        emit("text", { box: "home", text: t });
        if (words > 38 && /[.!?]"?$/.test(t.trimEnd())) { over = true; runner?.stop(); }
        if (!timer) tick(id);
      } });
    } catch (e) { if (id === turn) note.textContent = reason(e); }
    if (id !== turn) return;
    done = true;
    if (!timer) tick(id);
  }
  function tick(id: number) {
    timer = 0;
    if (id !== turn || end.signal.aborted) return;
    const again = (ms: number) => { timer = window.setTimeout(() => tick(id), ms); };
    if (document.hidden || stage?.busy) return again(350);
    if (calm()) { if (!done) return again(100); print(queue); queue = ""; return state("ready"); }
    const m = /^\s*\S+(?=\s)/.exec(queue)?.[0] ?? (done && queue.trim() ? queue : null);
    if (!m) {
      if (!done) return again(60);
      state("ready");
      idle = window.setTimeout(() => { if (id === turn && document.activeElement !== input) void write(); }, 7000);
      return;
    }
    queue = queue.slice(m.length);
    stage?.speak();
    const w = m.trim();
    again(/[.!?]"?$/.test(w) ? 760 : /,$/.test(w) ? 520 : 330);
    setTimeout(() => { if (id === turn) print(/^\s/.test(m) || !said.textContent ? " " : "", h("span", { class: "w" }, w)); }, stage ? 330 : 0);
  }

  // ---- the hashes are real: 20 slices of the file that this page loaded
  let file: Uint8Array | null = null, bad = -1, hashes: string[] = [];
  const slice = (i: number) => file!.slice(Math.floor((file!.length * i) / TILES), Math.floor((file!.length * (i + 1)) / TILES));
  const good = () => { t1.textContent = t2.textContent = hashes[WRONG]?.slice(0, 24) ?? ""; t2.className = t3.className = ""; t3.textContent = text.check.good; change.textContent = text.check.change; };
  async function tamper(i: number) {
    if (!hashes.length) return;
    if (bad >= 0) { bad = -1; good(); return stage?.tamper(-1); }
    bad = i;
    stage?.tamper(i);
    const s = slice(i); s[s.length >> 1]! ^= 1;
    const wrong = await hex(s);
    if (bad !== i) return;
    t1.textContent = hashes[i]!.slice(0, 24); t2.textContent = wrong.slice(0, 24); t2.className = t3.className = "no";
    t3.textContent = fill(text.check.bad, { I: i + 1 }); change.textContent = text.check.back;
  }

  // ---- what it costs: the real quote for the size, times the live fee
  let fees: Fees | null = null, sizesFor: ((n: number) => typeof b.sizes) | null = null;
  function cost() {
    const v = Number(range.value) / 100, n = v ? Math.round((b.params * (30e6 / b.params) ** v) / 1e4) * 1e4 : b.params;
    costLabel.textContent = fill(text.cost.label, { N: int(n) });
    if (!fees || !sizesFor) return;
    const s = v ? sizesFor((n * b.bytes) / b.params) : b.sizes, x = priceOf(s, fees.rate), money = (k: number) => (fees!.btcUsd ? usd(k, fees!.btcUsd) : sats(k)), pieces = s.vsizes.length - 4;
    cell.miner.textContent = money(x.miner); cell.us.textContent = money(x.service); cell.keep.textContent = money(x.postage); cell.buffer.textContent = money(x.buffer); cell.pieces.textContent = int(pieces);
    const t = money(x.total); range.setAttribute("aria-valuetext", `${int(n)} parameters, ${t}`);
    const shape = t.replace(/\d/g, "0");
    if (roll.dataset.shape !== shape) { roll.dataset.shape = shape; roll.replaceChildren(...[...t].map((ch) => (/\d/.test(ch) ? h("i", { class: "d" }, h("b", {}, Array.from({ length: 10 }, (_, i) => h("span", {}, i)))) : h("i", { class: "p" }, ch)))); }
    [...t].forEach((ch, i) => { if (/\d/.test(ch)) (roll.children[i]!.firstChild as HTMLElement).style.transform = `translateY(${-Number(ch) * 1.1}em)`; });
    costs.hidden = false;
    stage?.cost(Math.max(0.2, Math.sqrt(n / 30e6)), x.service / (x.service + x.miner), pieces);
  }
  range.addEventListener("input", cost);
  cost();
  const near = new IntersectionObserver((e) => { if (!e.some((i) => i.isIntersecting)) return; near.disconnect(); import("./home/cost").then((m) => { sizesFor = m.sizesFor; cost(); }, () => (noCost.hidden = false)); }, { rootMargin: "150% 0px" });
  near.observe(range);

  // ---- the gallery: real entries, or blank notes
  let ints: Int16Array | null = null;
  const arts: [HTMLCanvasElement, string][] = [];
  const art = (id: string) => { const cv = h("canvas", { "aria-hidden": "true" }); arts.push([cv, id]); return h("div", { class: "art" }, cv); };
  const drawArts = () => { const s = getComputedStyle(document.documentElement), ink = s.getPropertyValue("--ink-2").trim() || "#ff5a1c"; arts.forEach(([cv, id]) => rosette(cv, id, ints, ink)); };
  const entry = (i: GalleryItem) => h("li", { class: "note" }, h("span", { class: "tag" }, i.pieces === 1 ? "1 piece" : `${int(i.pieces)} pieces`), art(i.id), h("b", {}, link(`/m/${i.id}`, i.name)), h("small", {}, h("span", {}, i.params ? paramsLine(i.params, keptOf(i)) : ""), h("span", {}, i.bytes ? size(i.bytes) : "")));
  const blank = (...k: Node[]) => h("li", { class: "note note--blank" }, ...k);
  ctx.api.gallery().then((g) => {
    notes.append(...(g.items.length ? g.items.slice(0, 4).map(entry) : [blank(p("", c.galleryNone), link("/etch", copy.upload.title, { class: "btn" })), h("li", { class: "note", "aria-hidden": "true" }, art("blank one")), h("li", { class: "note", "aria-hidden": "true" }, art("blank two"))]));
    notes.dataset.count = String(g.items.length ? Math.min(4, g.items.length) : 0);
    drawArts();
  }, () => { notes.append(blank(link("/gallery", copy.nav.gallery, { class: "btn" }))); notes.dataset.count = "1"; });
  let wait = 0;
  addEventListener("resize", () => { fit(); clearTimeout(wait); wait = window.setTimeout(drawArts, 200); }, { signal: end.signal });
  void document.fonts?.ready.then(() => { if (!end.signal.aborted) fit(); });

  // ---- a file over the window opens the tiles, and the upload keeps them open. The upload box sends it.
  let depth = 0;
  const open = () => { document.body.classList.toggle("home-over", depth > 0); stage?.drag(depth > 0 || up.el.dataset.state === "busy"); };
  const on = (name: string, f: (e: DragEvent) => void) => addEventListener(name, (e) => { if ((e as DragEvent).dataTransfer?.types.includes("Files")) f(e as DragEvent); }, { signal: end.signal });
  on("dragenter", (e) => { e.preventDefault(); depth++; open(); });
  on("dragover", (e) => e.preventDefault());
  on("dragleave", () => { depth = Math.max(0, depth - 1); open(); });
  on("drop", (e) => {
    const taken = e.defaultPrevented; // the upload box took it
    e.preventDefault(); depth = 0; open();
    const pick = el.querySelector<HTMLInputElement>("#upload-files");
    if (taken || !pick || !e.dataTransfer?.files.length) return;
    scrollTo({ top: 0, behavior: "instant" });
    pick.files = e.dataTransfer.files; pick.dispatchEvent(new Event("change"));
  });
  const state2 = new MutationObserver(open); state2.observe(up.el, { attributes: true, attributeFilter: ["data-state"] });

  // ---- the proof: the bytes that run here, read again from Bitcoin by this browser. Without an answer, the page claims nothing.
  async function prove(mine: Uint8Array) {
    try {
      const { network, etchId } = ETCHED;
      const item = await ctx.api.galleryItem(etchId);
      if (item.network !== network || !item.manifestId || !item.heights.first) return;
      const { readFromChain, sources } = await import("../lib/chain");
      proof.set("busy", () => p("proof", c.chainChecking));
      const r = await readFromChain(item.manifestId, sources(network, ctx.api.base), { signal: end.signal });
      if (r.bytes.length !== mine.length || r.bytes.some((x, i) => x !== mine[i])) return proof.clear();
      proof.set("same", () => p("proof", fill(c.chainSame, { BLOCK: int(item.heights.first ?? 0) }), " ", link(`/m/${etchId}`, c.chainLink)));
    } catch { proof.clear(); }
  }

  // ---- the model, then the drawing. The text is on the screen before this starts.
  let sizeText = "", boxText = "";
  void (async () => {
    try {
      const r = await fetch("/bird.etch", { signal: end.signal });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      file = new Uint8Array(await r.arrayBuffer());
      const bird2 = file;
      void (async () => {
        try {
          hashes = await Promise.all(Array.from({ length: TILES }, (_, i) => hex(slice(i)))); good(); change.disabled = false;
          const [{ readWeights }, { startStage }] = await Promise.all([import("./home/weights"), import("./home/stage")]);
          ints = await readWeights(bird2, end.signal);
          stage = await startStage({ root: el, ints, ratio: Math.sqrt(b.bytes / b.bytesBefore), signal: end.signal, pick: (i) => void tamper(i), filmEnd: () => undefined,
            size: (k) => { const s = bytes(b.bytesBefore * (b.bytes / b.bytesBefore) ** k); if (s !== sizeText) sizeNow.textContent = sizeText = s; },
            boxes: (n) => { const s = fill(text.boxes, { N: TILES, X: n }); if (s !== boxText) count.textContent = boxText = s; } });
          show.hidden = false; drawArts(); cost(); open(); fit();
        } catch (e) { if (!end.signal.aborted) console.warn("The drawing did not start:", reason(e)); }
      })();
      const mine = (runner = new Runner());
      const l = await mine.load(file, (x) => { note.textContent = fill(c.loading, { PERCENT: percent(x) }); emit("model", { box: "home", share: x }); });
      b.kept = l.params; b.bytes = l.bytes; counted();
      note.textContent = ""; state("ready");
      void write();
      void prove(file);
    } catch (e) {
      if (end.signal.aborted) return;
      note.textContent = fill(c.failed, { REASON: reason(e) }); state("failed"); about.hidden = true;
    }
  })();
  ctx.api.fees().then((f) => {
    fees = f; cost();
    const x = priceOf(b.sizes, f.rate), money = (v: number) => (f.btcUsd ? usd(v, f.btcUsd) : sats(v));
    price.set(x, () => [p("price-line", f.btcUsd ? strong(c.price, "USD", money(x.total)) : strong(c.priceSats, "SATS", money(x.total))), p("price-split", fill(c.split, { MINER: money(x.miner), SERVICE: money(x.service), REST: money(x.postage + x.buffer) }))]);
  }, () => { price.set("none", () => p("price-line", c.noPrice)); noCost.hidden = false; });
  const contract = (t: string) => token.set(t, () => p("contract", t));
  ctx.api.token().then((t) => contract(t.live && t.address ? fill(copy.token.address, { ADDRESS: t.address }) : copy.token.notLive), () => contract(copy.token.notLive));

  return { el, title: copy.site, close: () => {
    halt(); end.abort(); near.disconnect(); state2.disconnect(); up.close();
    const r = runner; runner = null; r?.close();
    document.body.classList.remove("home-over");
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== sheet);
  } };
}
