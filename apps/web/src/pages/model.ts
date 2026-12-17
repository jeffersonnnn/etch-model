// /m/:id: read every piece from the chain, check it, run it. `id` is an etch id, or the inscription id of a list.
import { ApiError, isEtchId } from "../lib/api";
import { isInscriptionId, readFromChain, ReadError, sources, type ReadBox } from "../lib/chain";
import { copy } from "../content/copy";
import { bytes, fill, int } from "../lib/format";
import { explorer } from "../lib/network";
import { Runner } from "../lib/runner";
import { modelUrl, postOnX } from "../lib/share";
import type { EtchView, GalleryItem, Network } from "../lib/types";
import { boxes, pageHead, problemBox, promptBox, type Ctx, type View } from "./parts";
import { btn, copyButton, emit, facts, h, link, p, reason, region, inscriptionLink, paramsLine } from "./ui";

type Known = { network: Network; manifestId: string; name: string; about: string; prompt: string; params: number | null; pageUrl: string | null; runUrl: string | null; heights: (number | null)[]; listed: boolean };

export function modelPage(ctx: Ctx, id: string): View {
  const c = copy.model;
  const title = h("h1", { tabindex: "-1" }, copy.common.loading);
  const about = p("model__about");
  const say = region("read", { role: "status" });
  const grid = region("boxes");
  const demo = region("demo");
  const info = region("facts");
  const share = region("share");
  const el = h("div", { class: "model", "data-state": "loading" }, pageHead(id, title, about, say.el), h("div", { class: "model__main" }, grid.el, demo.el), info.el, share.el);
  /** The hashes of the pieces, for the patterns. Only decoration: readFromChain makes the real check. */
  let shas: string[] = [];
  const stop = new AbortController();
  let runner: Runner | null = null;
  const tell = (t: string) => say.set(t, () => p("phase__text", t));

  async function know(): Promise<Known | null> {
    if (isInscriptionId(id)) return { network: ctx.network(), manifestId: id, name: "", about: "", prompt: "", params: null, pageUrl: null, runUrl: null, heights: [], listed: false };
    if (!isEtchId(id)) return null;
    const from = (g: GalleryItem): Known => ({ network: g.network, manifestId: g.manifestId, name: g.name, about: g.about, prompt: g.prompt, params: g.params, pageUrl: g.pageUrl, runUrl: g.runUrl, heights: [g.heights.first, g.heights.last], listed: true });
    try {
      return from(await ctx.api.galleryItem(id));
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 404)) throw e;
    }
    let v: EtchView;
    try { v = await ctx.api.etch(id); } catch (e) { if (e instanceof ApiError && e.status === 404) return null; throw e; }
    const all = [...v.pieces, v.manifest, v.page];
    if (all.some((b) => b.state !== "in_block") || !v.manifest.inscriptionId) {
      say.set("unfinished", () => [p("", c.unfinished), link(`/etch/${id}`, c.progress, { class: "btn" })]);
      title.textContent = v.name;
      throw null;
    }
    const hs = all.map((b) => b.height).filter((x) => x !== null);
    return { network: v.network, manifestId: v.manifest.inscriptionId, name: v.name, about: v.about, prompt: v.prompt, params: null, pageUrl: v.pageUrl, runUrl: v.runUrl, heights: [Math.min(...hs), Math.max(...hs)], listed: false };
  }

  async function run() {
    try {
      const k = await know();
      if (!k) { title.textContent = copy.lost.title; el.dataset.state = "missing"; say.set("missing", () => [p("", c.missing), link("/gallery", copy.nav.gallery)]); return; }
      const name = (t: unknown) => { const s = typeof t === "string" && t ? t : copy.gallery.title; title.textContent = s; document.title = `${s} | ${copy.site}`; return s; };
      name(k.name);
      about.textContent = k.about;
      tell(c.list);
      el.dataset.state = "reading";
      const show = (all: ReadBox[]) => {
        const done = all.filter((b) => b.state === "ok").length;
        if (all.length > 1) tell(fill(c.reading, { DONE: done, ALL: all.length }));
        emit("boxes", { read: all });
        grid.set([shas, all.map((b) => [b.state, b.source])], () => boxes(all.map((b) => ({ seed: b.kind === "piece" ? shas[b.index] : `${id} manifest`, key: b.kind === "piece" ? `piece-${b.index}` : "manifest", label: b.kind === "piece" ? fill(copy.run.piece, { N: b.index + 1 }) : copy.run.list, state: b.state, text: c[b.state] + (b.state === "ok" && b.source ? ` (${fill(c.from, { SOURCE: b.source })})` : "") })), c.pieces));
      };
      let seen: ReadBox[] = [];
      if (isEtchId(id) && !shas.length) void ctx.api.etch(id).then((v) => { shas = v.manifest.json?.pieces.map((x) => x.sha256) ?? []; if (seen.length) show(seen); }, () => undefined);
      const r = await readFromChain(k.manifestId, sources(k.network, ctx.api.base), { signal: stop.signal, onBox: (_, all) => show((seen = all)) });
      shas = r.manifest.pieces.map((x) => x.sha256);
      show(r.boxes);
      const meta = (r.manifest.meta ?? {}) as { name?: unknown; about?: unknown; prompt?: unknown; params?: unknown };
      const shown = name(k.name || meta.name);
      if (!k.about && typeof meta.about === "string") about.textContent = meta.about;
      const box = promptBox({ name: "model", label: c.promptLabel, run: c.run, stop: c.stop, prompt: String(k.prompt || meta.prompt || "Once upon a time").slice(0, 2000), max: 400 });
      demo.set("demo", () => box.el);
      runner = new Runner();
      const got = await runner.load(r.bytes, (x) => box.progress(x, c.unpack));
      box.ready(runner);
      tell(c.ready);
      el.dataset.state = "ready";
      const params = k.params ?? (typeof meta.params === "number" ? meta.params : got.params);
      const [a, b] = k.heights;
      info.set("facts", () => [h("h2", {}, c.factsTitle), facts([
        [c.params, paramsLine(params, got.params)], [c.size, bytes(r.bytes.length)], [c.bpp, ((r.bytes.length * 8) / params).toFixed(2)],
        ...(a && b ? [[c.blocks, a === b ? int(a) : `${int(a)} - ${int(b)}`] as [string, string]] : []),
        [c.pieces, h("ol", { class: "links" }, r.manifest.pieces.map((x, i) => h("li", {}, fill(copy.run.piece, { N: i + 1 }), " ", k.network === "mainnet" && [inscriptionLink(k.network, x.id), " "], link(`${explorer(k.network)}/tx/${x.id.slice(0, 64)}`, copy.run.tx))))],
        [c.listLink, inscriptionLink(k.network, k.manifestId)],
        ...(k.pageUrl ? [[c.pageLink, link(k.pageUrl, k.network === "mainnet" ? copy.run.inscription : copy.run.tx)] as [string, Node]] : []),
        [c.sum, h("code", {}, r.manifest.sha256)],
      ])]);
      share.set("share", () => {
        const url = modelUrl(location.origin, id);
        return [
          k.runUrl && h("section", { "data-section": "onchain" }, h("h2", {}, c.onchainTitle), p("", c.onchain), link(k.runUrl, c.onchainLink, { class: "btn" })),
          h("section", { "data-section": "share" }, h("h2", {}, c.share), k.listed && h("img", { class: "card", src: ctx.api.cardUrl(id), alt: fill(c.card, { NAME: shown }), width: 1200, height: 630, loading: "lazy" }),
            h("div", { class: "actions" }, h("code", { class: "share__url" }, url), copyButton(url, c.copyLink), link(postOnX(fill(c.postText, { NAME: shown }), url), c.post, { class: "btn btn--quiet" }))),
        ];
      });
    } catch (e) {
      if (e === null || stop.signal.aborted) return;
      el.dataset.state = "failed";
      const t = e instanceof ReadError ? (e.kind === "hash" ? c.hash : e.kind === "network" ? c.network : e.message) : fill(copy.common.error, { REASON: reason(e) });
      say.set([t, Math.random()], () => problemBox(t, btn(c.again, () => { demo.clear(); runner?.close(); void run(); }, { "data-action": "retry" })));
    }
  }
  void run();
  return { el, title: copy.gallery.title, close() { stop.abort(); runner?.close(); } };
}
