import { copy } from "../content/copy";
import { fill, int, size } from "../lib/format";
import type { GalleryItem } from "../lib/types";
import { pageHead, problemBox, type Ctx, type View } from "./parts";
import { btn, h, link, p, reason, keptOf, paramsLine } from "./ui";

export function gallery(ctx: Ctx): View {
  const c = copy.gallery;
  const list = h("ul", { class: "gallery" });
  const foot = h("div", { class: "gallery__foot", role: "status" }, copy.common.loading);
  const item = (g: GalleryItem) => h("li", { class: "gallery__item", "data-model": g.id },
    h("a", { href: `/m/${g.id}`, "aria-label": fill(c.open, { NAME: g.name }) }, h("img", { src: ctx.api.cardUrl(g.id), alt: "", width: 1200, height: 630, loading: "lazy" }), h("strong", { class: "gallery__name" }, g.name)),
    g.about && p("gallery__about", g.about),
    g.params !== null && g.bytes !== null && p("gallery__facts", fill(c.facts, { PARAMS: paramsLine(g.params, keptOf(g)), SIZE: size(g.bytes) })),
    g.heights.first !== null && g.heights.last !== null && p("gallery__blocks", fill(g.heights.first === g.heights.last ? c.block : c.blocks, { FIRST: int(g.heights.first), LAST: int(g.heights.last) })));
  async function more(before: number | null) {
    try {
      const g = await ctx.api.gallery(before);
      list.append(...g.items.map(item));
      foot.replaceChildren(...(g.next ? [btn(c.more, () => void more(g.next), { "data-action": "more" })] : list.children.length ? [] : [p("gallery__empty", c.empty), link("/etch", copy.upload.title, { class: "btn" })]));
    } catch (e) {
      foot.replaceChildren(problemBox(fill(c.failed, { REASON: reason(e) }), btn(copy.common.retry, () => void more(before))));
    }
  }
  void more(null);
  return { el: h("div", { class: "gallery-page" }, pageHead("gallery", h("h1", { tabindex: "-1" }, c.title)), list, foot), title: c.title };
}
