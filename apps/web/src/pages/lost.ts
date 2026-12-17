import { copy } from "../content/copy";
import type { View } from "./parts";
import { square } from "./engrave";
import { h, link, p } from "./ui";
export const lost = (): View => ({ el: h("div", { class: "lost" },
  h("div", {}, h("h1", { tabindex: "-1" }, copy.lost.title), p("lead", copy.lost.body), link("/", copy.lost.home, { class: "btn btn--main" })),
  // A sheet of squares, and one that was never printed.
  h("div", { class: "lost__sheet", "aria-hidden": "true" }, Array.from({ length: 12 }, (_, i) => h("span", { class: "box__fill", "data-empty": i === 6 }, i !== 6 && square(`lost ${i}`))))), title: copy.lost.title });
