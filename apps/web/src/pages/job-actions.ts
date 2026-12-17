// "Raise the fee" and "Take my coins back". /etch/:id and /recover use the same two panels.
import { copy } from "../content/copy";
import type { Plan, Signed } from "../lib/actions";
import { fill, rate as rateText, sats } from "../lib/format";
import { explorer } from "../lib/network";
import type { Network } from "../lib/types";
import type { Sweep } from "@etch/btc";
import { RefundRefused, type RefundLook } from "../lib/refund";
import { problemBox } from "./parts";
import { btn, copyButton, field, h, link, p, qr, reason } from "./ui";
import { bip21 } from "../lib/format";

const busy = async (b: HTMLButtonElement, out: HTMLElement, fn: () => Promise<Node[]>) => {
  b.disabled = true;
  try { out.replaceChildren(...(await fn())); } catch (e) { out.replaceChildren(problemBox(reason(e))); }
  b.disabled = false;
};
export const payTo = (address: string, amount: number) => h("div", { class: "pay-to" },
  h("a", { href: bip21(address, amount), class: "pay-to__qr", "aria-label": copy.pay.qr }, qr(bip21(address, amount), copy.pay.qr)),
  h("dl", { class: "pay-to__facts" },
    h("div", {}, h("dt", {}, copy.pay.amount), h("dd", {}, h("output", { class: "pay-to__amount", "data-sats": amount }, sats(amount)), copyButton(String(amount), copy.pay.copyAmount))),
    h("div", {}, h("dt", {}, copy.pay.to), h("dd", {}, h("code", { class: "pay-to__address" }, (address.match(/.{1,4}/g) ?? []).map((x) => h("span", {}, x))), copyButton(address, copy.pay.copyAddress)))));

export function feePanel(o: { rate: () => Promise<number>; look: (r: number) => Promise<Plan>; apply: (p: Signed) => Promise<unknown>; title?: string }) {
  const c = copy.fee;
  const r = field({ name: "fee-rate", label: c.rate, type: "number" });
  const out = h("div", { class: "panel__result", "aria-live": "polite" });
  void o.rate().then((x) => { if (!r.value) r.value = String(x); }, () => undefined);
  const look = btn(c.look, () => void busy(look, out, async () => {
    const plan = await o.look(Number(r.value));
    if (plan.kind === "same") return [p("", c.same)];
    if (plan.kind === "funds") return plan.waiting ? [p("", copy.pay.waitBlock)] : [p("", fill(c.funds, { MISSING: sats(plan.missing) })), payTo(plan.address, plan.missing)];
    const go = btn(c.go, () => void busy(go, out, async () => { await o.apply(plan); return []; }), { class: "btn btn--main", "data-action": "raise-go" });
    return [p("", fill(c.cost, { SATS: sats(plan.extra), RATE: rateText(plan.rate) })), go];
  }), { "data-action": "raise-look" });
  return h("details", { class: "panel panel--fee", "data-panel": "fee" }, h("summary", {}, o.title ?? c.title), p("", c.body), r.el, look, out);
}
export function refundPanel(o: { network: Network; address: string; look: (r: number | null) => Promise<RefundLook>; send: (s: Sweep) => Promise<string>; open?: boolean; /** The job is complete, and only late sats go back. */ leftover?: boolean }) {
  const c = copy.refund;
  const r = field({ name: "refund-rate", label: copy.recover.rate, type: "number" });
  const out = h("div", { class: "panel__result", "aria-live": "polite" });
  // An empty field means the lowest rate that the network takes. The answer fills it in.
  const show = async (): Promise<Node[]> => {
    const x = await o.look(r.value ? Number(r.value) : null);
    const s = x.sweep;
    if (!r.value || (s?.replaces && Number(r.value) < x.rate)) r.value = String(x.rate);
    if (!s) return [p("", x.tooDear ? c.tooDear : c.none)];
    const both = { FINISH: sats(x.finishBack), VALUE: sats(s.value) };
    const go = btn(o.leftover ? c.leftoverGo : c.go, () => void busy(go, out, async () => {
      try {
        const t = await o.send(s);
        return [p("", c.sent), link(`${explorer(o.network)}/tx/${t}`, t)];
      } catch (e) {
        if (!(e instanceof RefundRefused) || !e.rate) throw e;
        r.value = String(e.rate);
        return [problemBox(e.message), ...(await show())];
      }
    }), { class: "btn btn--danger", "data-action": "refund-go" });
    return [p("", fill(c.back, { VALUE: sats(s.value), ADDRESS: o.address, FEE: sats(s.fee) })),
      ...(s.replaces ? [p("hint", fill(c.replaces, { OLD: sats(s.replacedFees), N: s.replaces }))] : []),
      ...(x.advice ? [p("notice", x.finishIsCheaper ? fill(c.cheaper, both) : `${c.advice} ${fill(c.finishBack, both)}`)] : []), go];
  };
  const look = btn(c.look, () => void busy(look, out, show), { "data-action": "refund-look" });
  const el = h("details", { class: "panel panel--refund", "data-panel": "refund", open: o.open }, h("summary", {}, c.title), p("", o.leftover ? c.leftover : c.body), r.el, look, out);
  // What comes back is there as soon as the panel opens.
  const first = () => { if (el.open && !r.value && !out.childNodes.length) void busy(look, out, show); };
  el.addEventListener("toggle", first);
  return el;
}
