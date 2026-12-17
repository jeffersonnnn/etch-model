// Routes, the frame around each page, and the test network notice. A page is a function that returns an element.
import { copy } from "./content/copy";
import { Api, ApiError } from "./lib/api";
import { fill } from "./lib/format";
import { isTest, lastNetwork, rememberNetwork } from "./lib/network";
import type { Network } from "./lib/types";
import { home } from "./pages/home";
import { lost } from "./pages/lost";
import { loadingView, problemBox, testNotice, type Ctx, type View } from "./pages/parts";
import { copyButton, emit, h, link, reason } from "./pages/ui";

type Route = { name: string; test: RegExp; load: (ctx: Ctx, id: string) => View | Promise<View> };
/** @etch/btc is only in the chunks of "etch", "job", "model" and "recover". */
const routes: Route[] = [
  { name: "home", test: /^\/$/, load: home },
  { name: "etch", test: /^\/etch\/?$/, load: async (c) => (await import("./pages/etch-new")).etchNew(c) },
  { name: "job", test: /^\/etch\/([0-9a-f]{32})\/?$/, load: async (c, id) => (await import("./pages/etch-job")).etchJob(c, id) },
  { name: "model", test: /^\/m\/([0-9a-f]{32}|[0-9a-f]{64}i\d{1,4})\/?$/, load: async (c, id) => (await import("./pages/model")).modelPage(c, id) },
  { name: "gallery", test: /^\/gallery\/?$/, load: async (c) => (await import("./pages/gallery")).gallery(c) },
  { name: "token", test: /^\/token\/?$/, load: async (c) => (await import("./pages/token")).token(c) },
  { name: "recover", test: /^\/recover\/?$/, load: async () => (await import("./pages/recover")).recover() },
];

let network: Network = lastNetwork();
let asked = false;
const listeners = new Set<(n: Network) => void>();
const ctx: Ctx = { api: new Api(), network: () => network, onNetwork: (f) => void listeners.add(f), go };

const notice = h("div", { class: "notices" });
const main = h("main", { id: "content", class: "page", tabindex: "-1" });
const nav = h("nav", { class: "nav", "aria-label": copy.nav.label }, ([["/etch", copy.nav.etch], ["/gallery", copy.nav.gallery], ["/token", copy.nav.token]] as const).map(([to, t]) => link(to, t, { class: "nav__link" })));
document.getElementById("app")!.append(
  h("a", { class: "skip", href: "#content", "data-native": true }, copy.nav.skip), notice,
  h("header", { class: "header" }, link("/", [h("img", { src: "/mark.svg", alt: "", width: 38, height: 38 }), copy.site], { class: "logo" }), nav), main,
  h("footer", { class: "footer" }, h("div", { class: "footer__in" }, h("span", { class: "footer__name" }, copy.site), link("/recover", copy.nav.recover))));

let mint: string | null = null, known = false;
const soonBar = () => h("aside", { class: "contract-bar", "aria-label": copy.token.barLabel }, h("strong", {}, copy.token.barLabel), " ", h("span", {}, copy.token.soon));
/** The contract address, at the top of every page. Only the address that our server gives, only on mainnet, and only when the token is live. */
const contractBar = (a: string) => h("aside", { class: "contract-bar", "aria-label": copy.token.barLabel }, h("strong", {}, copy.token.barLabel), " ", h("code", {}, a), " ", copyButton(a, copy.token.barCopy), " ", link(`https://pump.fun/coin/${a}`, copy.token.buy));
function showNotice() {
  notice.replaceChildren(...(isTest(network) ? [testNotice(network)] : !known ? [] : [mint ? contractBar(mint) : soonBar()]));
}
function go(path: string) {
  history.pushState(null, "", path);
  void show(true);
}
let view: View | null = null;
let turn = 0;
async function show(moved: boolean) {
  const mine = ++turn;
  view?.close?.();
  view = null;
  const path = location.pathname;
  const r = routes.find((x) => x.test.test(path));
  document.documentElement.dataset.route = r?.name ?? "lost";
  for (const a of nav.querySelectorAll("a")) a.toggleAttribute("aria-current", false), path.startsWith(a.getAttribute("href")!) && a.setAttribute("aria-current", "page");
  if (r?.name !== "home") main.replaceChildren(loadingView());
  // The recovery page must work without our server, so it does not even ask for the network.
  if (!asked && r?.name !== "recover") {
    asked = true;
    ctx.api.health().then((x) => { network = x.network; rememberNetwork(network); showNotice(); listeners.forEach((f) => f(network)); }, () => (asked = false));
    ctx.api.token().then((t) => { mint = t.live && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(t.address ?? "") ? t.address : null; known = true; showNotice(); }, () => undefined);
  }
  let next: View;
  try {
    next = r ? await r.load(ctx, r.test.exec(path)?.[1] ?? "") : lost();
  } catch (e) {
    next = { el: h("div", {}, problemBox(fill(copy.common.error, { REASON: e instanceof ApiError ? e.message : reason(e) }))), title: copy.site };
  }
  if (mine !== turn) return next.close?.();
  view = next;
  main.replaceChildren(next.el);
  document.title = next.title === copy.site ? copy.site : `${next.title} | ${copy.site}`;
  if (moved) { scrollTo(0, 0); main.focus({ preventScroll: true }); }
  emit("route", { name: r?.name ?? "lost", path });
}
document.addEventListener("click", (e) => {
  const a = (e.target as Element).closest?.("a");
  if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target || a.hasAttribute("download") || a.dataset.native !== undefined || a.origin !== location.origin) return;
  e.preventDefault();
  go(a.pathname + a.search);
});
// The second ring at the head of a page follows the pointer by a few degrees. The style sheet makes it soft.
document.addEventListener("pointermove", (e) => main.querySelector<HTMLElement>(".ring")?.style.setProperty("--turn", `${((e.clientX / innerWidth - 0.5) * 7).toFixed(2)}deg`), { passive: true });
addEventListener("popstate", () => void show(false));
showNotice();
void show(false);
