import { bird } from "../content/bird";
import { copy } from "../content/copy";
import { bytes, fill, int, kb, sats, usd } from "../lib/format";
import { priceOf } from "../lib/price";
import { Runner } from "../lib/runner";
import { promptBox, uploadBox, type Ctx, type View } from "./parts";
import { h, link, p, reason, region } from "./ui";

export function home(ctx: Ctx): View {
  const c = copy.home;
  const b = bird();
  const box = promptBox({ name: "home", label: c.promptLabel, run: c.run, stop: c.stop, prompt: c.prompt });
  const up = uploadBox(ctx, (id) => ctx.go(`/etch?model=${id}`));
  const price = region("price", { role: "status" });
  const token = region("contract");
  const gallery = region("gallery");
  const fillIn = { PARAMS: int(b.params), KB: kb(b.bytes), BEFORE: bytes(b.bytesBefore), AFTER: int(b.bytes) };
  const section = (id: string, title: string, ...kids: (Node | string)[]) => h("section", { class: `copy copy--${id}`, "data-section": id, "aria-labelledby": `s-${id}` }, h("h2", { id: `s-${id}` }, title), ...kids);

  const el = h("div", { class: "home" },
    h("section", { class: "hero", "data-section": "hero" }, h("h1", {}, c.h1), p("hero__sub", c.sub)),
    h("section", { class: "demo", "data-section": "demo", "aria-label": c.promptLabel }, p("demo__note", fill(c.birdNote, fillIn)), box.el, price.el),
    up.el,
    section("shrink", c.shrinkTitle, p("", c.shrink1), p("", c.shrink2), p("", fill(c.shrink3, fillIn))),
    section("boxes", c.boxesTitle, p("", c.boxes)),
    section("check", c.checkTitle, p("", c.check)),
    section("key", c.keyTitle, p("", c.key)),
    section("cost", c.costTitle, p("", c.cost)),
    section("gallery", c.galleryTitle, gallery.el, p("", link("/gallery", copy.nav.gallery))),
    section("token", c.tokenTitle, p("", c.token), token.el),
    section("end", c.end, p("", link("/etch", copy.upload.title, { class: "btn" }))),
  );

  let runner: Runner | null = null;
  void (async () => {
    try {
      runner = new Runner();
      const r = await fetch("/bird.etch");
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      await runner.load(new Uint8Array(await r.arrayBuffer()), (x) => box.progress(x, c.loading));
      box.ready(runner, true);
    } catch (e) {
      if (runner) box.failed(fill(c.failed, { REASON: reason(e) }));
    }
  })();
  ctx.api.fees().then((f) => {
    const x = priceOf(b.sizes, f.rate);
    price.set(x, () => [
      p("price-line", f.btcUsd ? fill(c.price, { USD: usd(x.total, f.btcUsd) }) : fill(c.priceSats, { SATS: sats(x.total) })),
      p("price-split", fill(c.split, Object.fromEntries(Object.entries({ MINER: x.miner, SERVICE: x.service, REST: x.postage + x.buffer }).map(([k, v]) => [k, f.btcUsd ? usd(v, f.btcUsd) : sats(v)])))),
    ]);
  }, () => price.set("none", () => p("price-line", c.noPrice)));
  ctx.api.token().then((t) => token.set(t, () => p("contract", t.live && t.address ? fill(copy.token.address, { ADDRESS: t.address }) : copy.token.notLive)), () => token.set("none", () => p("contract", copy.token.notLive)));
  ctx.api.gallery().then((g) => gallery.set(g.items.map((i) => i.id), () => (g.items.length ? h("ul", { class: "gallery" }, g.items.slice(0, 6).map((i) => h("li", { class: "gallery__item" }, link(`/m/${i.id}`, i.name)))) : p("", c.galleryNone))), () => undefined);
  return { el, title: copy.site, close: () => { const r = runner; runner = null; r?.close(); up.close(); } };
}
