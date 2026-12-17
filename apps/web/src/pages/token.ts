import { copy } from "../content/copy";
import { day, fill, int } from "../lib/format";
import { castVote, checkHolder, holderSession } from "../lib/holder";
import { solWallets, type SolWallet } from "../lib/wallet/solana";
import { pageHead, problemBox, type Ctx, type View } from "./parts";
import { btn, copyButton, h, link, p, reason, region } from "./ui";

export function token(ctx: Ctx): View {
  const c = copy.token;
  const facts = region("token");
  const check = region("holder");
  const vote = region("vote");
  const wallets = (label: string, use: (w: SolWallet) => Promise<void>, out: HTMLElement, action: string) => {
    const l = solWallets();
    return l.length ? l.map((w) => btn(fill(label, { WALLET: w.name }), async (e) => {
      const b = e.currentTarget as HTMLButtonElement;
      b.disabled = true;
      try { await use(w); } catch (x) { out.replaceChildren(problemBox(reason(x))); }
      b.disabled = false;
    }, { "data-action": action })) : [p("hint", copy.form.noSol)];
  };
  async function load() {
    try {
      const [t, v] = await Promise.all([ctx.api.token(), ctx.api.votes()]);
      const min = int(t.holderMin);
      facts.set(t, () => [h("ul", { class: "benefits" }, h("li", {}, fill(c.benefit1, { MIN: min })), h("li", {}, c.benefit2)),
        h("p", { class: "contract", "data-live": String(t.live) }, t.live && t.address ? [h("span", {}, fill(c.address, { ADDRESS: t.address })), copyButton(t.address, copy.pay.copyAddress), " ", link(`https://pump.fun/coin/${t.address}`, c.buy)] : c.notLive)]);
      check.set([t.live, holderSession()?.wallet], () => {
        const out = h("div", { "aria-live": "polite" });
        const s = holderSession();
        return [h("h2", {}, c.checkTitle), t.live
          ? [p("", c.check), s ? p("notice", fill(c.holds, { N: int(s.balance) })) : wallets(c.checkWith, async (w) => { await checkHolder(ctx.api, w); await load(); }, out, "holder"), out]
          : p("", c.later)];
      });
      vote.set(v, () => {
        const out = h("div", { "aria-live": "polite" });
        const r = v.round;
        const row = (x: { votes: number; weight: number }) => fill(c.weight, { VOTES: int(x.votes), WEIGHT: int(x.weight) });
        const top = v.last && [...v.last.candidates].sort((a, b) => b.weight - a.weight)[0];
        return [h("h2", {}, c.voteTitle), !r ? p("", c.noVote) : h("form", { class: "vote", onsubmit: (e: Event) => e.preventDefault() },
          h("h3", {}, r.title), p("hint", fill(c.closes, { DAY: day(r.closesAt) })),
          h("fieldset", {}, h("legend", {}, c.choose), r.candidates.map((x, i) => h("div", { class: "vote__row" }, h("input", { type: "radio", name: "choice", id: `choice-${i}`, value: x.model, disabled: !r.open || !t.live }), h("label", { for: `choice-${i}` }, x.model), " ", h("small", {}, row(x)), " ", link(x.url, "Hugging Face")))),
          t.live && r.open && wallets(c.voteWith, async (w) => {
            const choice = vote.el.querySelector<HTMLInputElement>("input[name=choice]:checked")?.value;
            if (!choice) throw new Error(`${c.choose}.`);
            const done = await castVote(ctx.api, w, r.id, choice);
            await load();
            vote.el.append(p("notice", fill(c.voted, { MODEL: done.voted })));
          }, out, "vote"), out), top && top.weight > 0 && p("hint", fill(c.last, { MODEL: top.model }))];
      });
    } catch (e) {
      facts.set(["error", Math.random()], () => problemBox(reason(e), btn(copy.common.retry, () => void load())));
    }
  }
  void load();
  return { el: h("div", { class: "token-page" }, pageHead("token", h("h1", { tabindex: "-1" }, c.title), facts.el), check.el, vote.el), title: c.title };
}
