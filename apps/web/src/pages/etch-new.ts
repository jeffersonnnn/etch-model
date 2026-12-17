// /etch: upload, press, compare, name and addresses, full price. "Accept" makes the key and goes to /etch/:id.
import { copy } from "../content/copy";
import { checkQuote, Mismatch, validAddress } from "../lib/check";
import { startEtch } from "../lib/etch";
import { EsploraSource, ESPLORA, SPEEDS, type Speed } from "@etch/btc";
import { bytes, clock, fill, int, rate, sats, size, usd } from "../lib/format";
import { checkHolder, forgetHolder, holderSession } from "../lib/holder";
import { networkName } from "../lib/network";
import { poll } from "../lib/poll";
import { Preview } from "../lib/preview";
import { Runner } from "../lib/runner";
import { choices } from "../lib/speed";
import { samplePrompt, steps } from "../lib/stages";
import { openStore } from "../lib/store";
import type { Fees, Health, ModelView, QuoteAsk, QuoteView } from "../lib/types";
import { btcWallets } from "../lib/wallet/btc";
import { solWallets } from "../lib/wallet/solana";
import { ApiError } from "../lib/api";
import { square } from "./engrave";
import { pageHead, problemBox, promptBox, uploadBox, type Ctx, type View } from "./parts";
import { btn, emit, field, h, link, p, reason, region, status, paramsLine } from "./ui";

export function etchNew(ctx: Ctx): View {
  const id = new URLSearchParams(location.search).get("model") ?? "";
  const el = h("div", { class: "etch-new" });
  if (!/^[0-9a-f]{32}$/.test(id)) {
    const up = uploadBox(ctx, (m) => ctx.go(`/etch?model=${m}`));
    const mine = region("mine");
    el.append(pageHead("etch", h("h1", { tabindex: "-1" }, copy.nav.etch)), up.el, mine.el);
    void openStore().then(({ store }) => store.list()).then((l) => mine.set(l.map((r) => r.id), () => l.length > 0 && [
      h("h2", {}, copy.recover.here),
      h("ul", { class: "jobs" }, l.sort((a, b) => b.createdAt - a.createdAt).map((r) => h("li", {}, link(`/etch/${r.id}`, r.name || r.id)))),
    ]), () => undefined);
    return { el, title: copy.nav.etch, close: up.close };
  }

  const press = region("press", { role: "status" });
  const compare = region("compare");
  const form = region("form");
  const price = region("price");
  el.append(pageHead(id, h("h1", { tabindex: "-1" }, copy.press.title), press.el), compare.el, form.el, price.el);
  let runner: Runner | null = null;
  let file: Uint8Array | null = null;
  const preview = new Preview(() => (runner ??= new Runner()));
  let closed = false;

  const p1 = poll(async () => {
    let m: ModelView;
    try {
      m = await ctx.api.model(id);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) { p1.stop(); press.set("gone", () => problemBox(e.message, link("/etch", copy.press.again, { class: "btn" }))); return; }
      throw e;
    }
    if (closed) return;
    const list = steps(m);
    emit("phase", { page: "press", state: m.state, model: m });
    press.set([m.state, list, m.reason], () => [
      h("ol", { class: "steps", "data-state": m.state }, list.map((s) => h("li", { class: "steps__item", "data-step": s.id, "data-state": s.state }, s.text))),
      m.state === "refused" || m.state === "failed"
        ? problemBox(`${m.state === "refused" ? copy.press.refused : copy.press.failed}. ${m.reason ?? ""}`, link("/etch", copy.press.again, { class: "btn" }))
        : m.state !== "ready" && p("hint", copy.press.leave),
    ]);
    if (["ready", "refused", "failed"].includes(m.state)) p1.stop();
    if (m.state === "ready") void ready(m);
  }, 2000);

  async function ready(m: ModelView) {
    const r = m.report!;
    const c = copy.compare;
    const box = promptBox({ name: "small", label: c.promptLabel, run: c.run, stop: c.stop, prompt: samplePrompt(m) });
    compare.set(m.id, () => [
      h("h2", {}, c.title),
      // Two areas at true scale: the side of a square is the root of its size.
      h("div", { class: "compare__top" }, h("div", { class: "sizes", "data-before": r.bytes_before, "data-after": r.bytes, style: `--side:${Math.min(1, Math.sqrt(r.bytes / r.bytes_before)).toFixed(4)}` },
        h("div", { class: "sizes__item sizes__item--before" }, h("span", { class: "sizes__area", "aria-hidden": "true" }), h("span", {}, c.before), h("strong", {}, bytes(r.bytes_before))),
        h("div", { class: "sizes__item sizes__item--after" }, h("span", { class: "sizes__area", "aria-hidden": "true" }, square(m.file!.sha256)), h("span", {}, c.after), h("strong", {}, bytes(r.bytes)))),
      h("div", { class: "compare__facts" }, p("compare__line", fill(c.sizes, { BEFORE: size(r.bytes_before), AFTER: size(r.bytes), TIMES: (r.bytes_before / r.bytes).toFixed(1) })),
      p("", fill(c.facts, { PARAMS: paramsLine(r.params, r.params_kept), BPP: ((r.bytes * 8) / r.params).toFixed(2) })),
      typeof r.loss_rise === "number" && p("", r.loss_rise > 0.0005 ? fill(c.loss, { LOSS: `${(r.loss_rise * 100).toFixed(1)}%` }) : c.lossNone))),
      r.sample_before && r.sample_after && [
        p("", fill(c.same, { PROMPT: samplePrompt(m) })),
        h("div", { class: "samples" },
          h("figure", { class: "sample sample--before" }, h("figcaption", {}, c.original), h("blockquote", {}, r.sample_before)),
          h("figure", { class: "sample sample--after" }, h("figcaption", {}, c.small), h("blockquote", {}, r.sample_after))),
      ],
      h("section", { class: "try" }, h("h3", {}, c.tryTitle), p("", c.tryNote), box.el,
        link(m.file!.url, c.get, { class: "btn btn--quiet", download: `${m.id}.etch`, "data-native": true })),
    ]);
    try {
      file = await ctx.api.file(m.id);
      if (closed) return;
      await preview.check(file, (x) => box.progress(x, copy.home.loading));
      if (runner) box.ready(runner);
    } catch (e) {
      if (!closed) box.failed(fill(copy.home.failed, { REASON: reason(e) }));
    }
    if (!closed) await details(m);
  }

  async function details(m: ModelView) {
    let health: Health;
    try { health = await ctx.api.health(); } catch (e) { form.set("off", () => [problemBox(reason(e), btn(copy.common.retry, () => void details(m)))]); return; }
    if (!health.etching) { form.set("closed", () => p("notice", fill(copy.form.off, { REASON: health.etchingOff ?? "" }))); return; }
    const c = copy.form;
    const n = health.network;
    const name = field({ name: "name", label: c.name, hint: c.nameHint, max: 60, required: true, value: m.repo?.split("/")[1]?.slice(0, 60) ?? "" });
    const about = field({ name: "about", label: c.about, hint: c.aboutHint, max: 280, lines: 3 });
    const prompt = field({ name: "prompt", label: c.prompt, hint: c.promptHint, max: 200, value: samplePrompt(m) });
    const ord = field({ name: "ordinals", label: c.ordinals, hint: c.ordinalsHint, required: true });
    const refund = field({ name: "refund", label: c.refund, hint: c.refundHint, required: true });
    const bad = fill(c.badAddress, { NETWORK: networkName(n) });
    const goodAddress = (f: typeof ord) => f.error(validAddress(f.value, n) ? null : bad);
    for (const f of [ord, refund]) f.input.addEventListener("change", () => f.value && goodAddress(f));
    const say = status("status wallets__status");
    const wallets = h("div", { class: "wallets", role: "group", "aria-label": c.walletTitle }, btcWallets.map((w) => (w.installed()
      ? btn(fill(c.connect, { WALLET: w.name }), async () => {
          say.textContent = "";
          try {
            const a = await w.connect(n);
            if (!validAddress(a.ordinals, n) || !validAddress(a.payment, n)) throw new Error(bad);
            ord.value = a.ordinals; refund.value = a.payment;
            goodAddress(ord); goodAddress(refund);
            say.textContent = fill(c.connected, { WALLET: w.name });
          } catch (e) { say.textContent = reason(e); }
        }, { "data-wallet": w.id })
      : link(w.url, fill(c.install, { WALLET: w.name }), { class: "btn btn--quiet", "data-wallet": w.id }))));
    const holder = h("div", { class: "holder" });
    const drawHolder = (why?: string) => {
      const s = holderSession();
      holder.replaceChildren(...(s ? [p("hint", c.holderOn)] : [h("details", { open: !!why }, h("summary", {}, c.holder), p("hint", fill(c.holderNote, { MIN: int(1_000_000) })),
        ...(solWallets().length ? solWallets().map((w) => btn(fill(copy.token.checkWith, { WALLET: w.name }), async () => { try { await checkHolder(ctx.api, w); drawHolder(); } catch (e) { drawHolder(reason(e)); } }, { "data-action": "holder" })) : [p("hint", c.noSol)]),
        ...(why ? [p("field__error", why)] : []))]));
    };
    if (health.token) drawHolder();
    const err = h("div", { class: "form__error" });
    const submit = h("button", { class: "btn btn--main", type: "submit", "data-action": "price" }, c.submit);
    const ask = (): QuoteAsk | null => {
      const ok = [name.check() && name.error(name.value ? null : c.needName), about.check(), prompt.check(), goodAddress(ord), goodAddress(refund)];
      if (ok.includes(false)) { el.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(); return null; }
      const s = holderSession();
      return { modelId: id, name: name.value, about: about.value, prompt: prompt.value, ordinalsAddress: ord.value, refundAddress: refund.value, ...(s ? { holderSession: s.holderSession } : {}) };
    };
    const f = h("form", { class: "etch-form", novalidate: true, onsubmit: async (e: Event) => {
      e.preventDefault();
      const a = ask();
      if (!a) return;
      err.replaceChildren();
      submit.disabled = true;
      try {
        await showPrice(a, n);
      } catch (x) {
        if (x instanceof ApiError && (x.code === "session_ended" || x.code === "not_holder")) { forgetHolder(); drawHolder(x.message); }
        err.replaceChildren(problemBox(reason(x)));
      }
      submit.disabled = false;
    } }, name.el, about.el, prompt.el, h("fieldset", { class: "addresses" }, h("legend", {}, c.walletTitle), wallets, say, ord.el, refund.el), holder, submit, err);
    form.set("form", () => [h("h2", {}, c.title), f]);
  }

  let speed: Speed = "normal";
  let turn = 0; // only the newest request may draw
  /** One price from the server, checked here. Throws Mismatch when it is not the price that this browser calculates. */
  async function getPrice(ask: QuoteAsk, n: Health["network"]): Promise<Priced> {
    file ??= await ctx.api.file(id);
    const [q, fees] = [await ctx.api.quote(ask), await ctx.api.fees().catch(() => null)];
    checkQuote(ask, q, file, n);
    if (!preview.previewReady(q)) await preview.check(file); // no "Accept" before these exact bytes ran here
    return { ask, q, fees };
  }
  async function showPrice(details: QuoteAsk, n: Health["network"]) {
    const c = copy.price;
    const mine = ++turn;
    price.clear(); // the old price belongs to the old details, also when the new one does not come
    const askFor = (s: Speed): QuoteAsk => ({ ...details, ...(s === "normal" ? {} : { speed: s }) });
    const stopped = (e: Mismatch) => { price.set([turn, "bad"], () => problemBox(fill(c.mismatch, { REASON: reason(e) }))); price.el.scrollIntoView({ block: "start" }); };
    let now: Priced;
    try { now = await getPrice(askFor(speed), n); } catch (e) {
      if (!(e instanceof Mismatch)) throw e;
      if (mine === turn) stopped(e);
      return;
    }
    if (mine !== turn || closed) return;
    const err = h("div", {});
    const say = status();
    const receipt = h("div", { class: "receipt" });
    const until = p("hint");
    const warn = h("div", {});
    let timer: ReturnType<typeof setTimeout> | undefined;
    const accept = btn(c.accept, async () => {
      const { ask, q } = now; // exactly the price on the screen
      lock(true);
      picker.lock(true);
      try {
        if (Date.now() > q.expiresAt) throw new Error(c.old);
        const { store } = await openStore();
        await startEtch({ api: ctx.api, store, chain: (x) => new EsploraSource(x === "regtest" ? [] : ESPLORA[x]) }, ask, q, file!, n, preview);
        ctx.go(`/etch/${q.id}`);
      } catch (x) { err.replaceChildren(problemBox(reason(x))); lock(false); picker.lock(false); }
    }, { class: "btn btn--main", "data-action": "make-key" });
    const lock = (on: boolean) => { accept.disabled = on; receipt.setAttribute("aria-busy", String(on)); };
    const picker = speedPicker((s) => {
      // From this moment the price on the screen is not the choice, so nobody can accept it.
      const t = ++turn;
      lock(true);
      err.replaceChildren();
      say.textContent = c.working;
      clearTimeout(timer);
      timer = setTimeout(async () => { // arrow keys pass over a choice on the way to the next one
        try {
          const x = await getPrice(askFor(s), n);
          if (t !== turn || closed) return;
          now = x;
          speed = s;
          draw();
          say.textContent = fill(c.newTotal, { SPEED: c.speeds[s].name, TOTAL: sats(x.q.quote.total) });
        } catch (e) {
          if (t !== turn || closed) return;
          if (e instanceof Mismatch) return stopped(e);
          say.textContent = "";
          picker.draw(now.q, now.fees); // back to the choice of the price that is still on the screen
          err.replaceChildren(problemBox(reason(e)));
        }
        lock(false);
      }, 250);
    });
    const draw = () => {
      picker.draw(now.q, now.fees);
      receipt.replaceChildren(priceTable(now.q, now.fees));
      until.textContent = fill(c.until, { TIME: clock(now.q.expiresAt) });
      warn.replaceChildren(...(now.fees?.disagree ? [p("notice", c.disagree)] : []));
    };
    draw();
    price.set([turn, now.q.id], () => [h("h2", { tabindex: "-1" }, c.title), picker.el, say, receipt, warn, p("hint", c.checked), until, err,
      h("div", { class: "actions" }, accept,
        btn(c.change, () => { turn++; clearTimeout(timer); price.clear(); form.el.querySelector<HTMLElement>("input")?.focus(); }, { class: "btn btn--quiet" }))]);
    price.el.querySelector<HTMLElement>("h2")?.focus();
  }
  return { el, title: copy.press.title, close() { closed = true; turn++; p1.stop(); runner?.close(); } };
}

type Priced = { ask: QuoteAsk; q: QuoteView; fees: Fees | null };
/** Three radio buttons. They stay in the page while the numbers change, so the keyboard focus stays too. */
function speedPicker(pick: (s: Speed) => void) {
  const c = copy.price;
  const rows = SPEEDS.map((speed) => {
    const id = `speed-${speed}`;
    const input = h("input", { type: "radio", name: "speed", id, value: speed, "aria-describedby": `${id}-cost ${id}-note` });
    input.addEventListener("change", () => input.checked && pick(speed));
    const cost = h("span", { class: "speed__cost", id: `${id}-cost` });
    const el = h("div", { class: "speed", "data-speed": speed }, input, h("label", { class: "speed__name", for: id }, c.speeds[speed].name), cost, h("span", { class: "speed__note", id: `${id}-note` }, c.speeds[speed].note));
    return { speed, input, cost, el };
  });
  const el = h("fieldset", { class: "speeds" }, h("legend", {}, c.speedTitle), rows.map((r) => r.el));
  return {
    el,
    lock(on: boolean) { el.disabled = on; },
    draw(q: QuoteView, fees: Fees | null) {
      const all = choices(q);
      el.hidden = !all.length;
      for (const r of rows) {
        const x = all.find((a) => a.speed === r.speed);
        r.el.hidden = !x;
        r.input.checked = r.speed === (q.speed ?? "normal");
        if (!x) continue;
        r.el.dataset.total = String(x.total);
        const money = usd(x.total, fees?.btcUsd);
        // The commas and spaces are for screen readers, which read this as one line.
        r.cost.replaceChildren(h("strong", {}, sats(x.total)), h("span", { class: "sr-only" }, ", "), ...(money ? [h("span", {}, money), h("span", { class: "sr-only" }, ", ")] : []), h("small", {}, rate(x.rate)));
      }
    },
  };
}

export function priceTable(q: QuoteView, fees: Fees | null) {
  const c = copy.price;
  const x = q.quote;
  const count = x.lines.pieces.length + 1 + (x.lines.page ? 1 : 0);
  const usdOf = (n: number) => usd(n, fees?.btcUsd);
  const row = (id: string, label: string, hint: string, n: number) => h("tr", { "data-line": id, "data-sats": n }, h("th", { scope: "row" }, label, h("small", {}, hint)), h("td", {}, sats(n)), h("td", {}, usdOf(n)));
  return h("table", { class: "price" }, h("thead", {}, h("tr", {}, [c.item, c.sats, c.usd].map((t) => h("th", { scope: "col" }, t)))),
    h("tbody", {},
      row("miner", c.miner, fill(c.minerHint, { N: count + 2, RATE: rate(x.feeRate) }), x.minerFee),
      row("service", c.service, q.waived ? c.serviceWaived : c.serviceHint, x.serviceFee),
      row("postage", c.postage, fill(c.postageHint, { EACH: sats(x.postagePerInscription), N: count }), x.postage),
      row("buffer", c.buffer, c.bufferHint, x.buffer)),
    h("tfoot", {}, row("total", c.total, "", x.total)));
}
