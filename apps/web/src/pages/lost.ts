import { copy } from "../content/copy";
import type { View } from "./parts";
import { h, link, p } from "./ui";
export const lost = (): View => ({ el: h("div", { class: "lost" }, h("h1", { tabindex: "-1" }, copy.lost.title), p("", copy.lost.body), link("/", copy.lost.home, { class: "btn" })), title: copy.lost.title });
