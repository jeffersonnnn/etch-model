// /etch/:id: recovery file, payment and progress. Everything on it comes from Etch.refresh(), so a reload is safe.
import { EsploraSource, ESPLORA, type ChainSource, type RecoveryFile } from "@etch/btc";
import { copy } from "../content/copy";
import { Etch, type State } from "../lib/etch";
import { clock, fill, int, rate, sats } from "../lib/format";
import { explorer } from "../lib/network";
import { poll } from "../lib/poll";
import { openStore } from "../lib/store";
import type { Box, Network } from "../lib/types";
import { btcWallets } from "../lib/wallet/btc";
import { feePanel, payTo, refundPanel } from "./job-actions";
import { boxes, pageHead, problemBox, type BoxView, type Ctx, type View } from "./parts";
import { btn, download, emit, h, link, p, reason, region, status, inscriptionLink } from "./ui";

export const chainFor = (n: Network): ChainSource => n === "regtest" ? Object.assign(new EsploraSource(["http://127.0.0.1:1"]), { emptied: undefined }) : new EsploraSource(ESPLORA[n]); // regtest has no public API
export const fileName = (f: RecoveryFile) => `etch-${f.payAddress.slice(-8)}${f.job ? `-v${f.job.rev + 1}` : ""}.recovery.json`;
export const saveFile = (f: RecoveryFile, text: string) => download(fileName(f), text, "application/json");
/** A file button. The text goes to `use`, and an error becomes a sentence under it. */
export function chooseFile(id: string, label: string, use: (f: File) => Promise<void>, hint = "", accept = ".json,application/json") {
  const say = status("field__error");
  const input = h("input", { type: "file", id, accept, "data-action": "choose-file" });
  input.addEventListener("change", async () => {
    const f = input.files?.[0];
    if (!f) return;
    say.textContent = "";
    try { await use(f); } catch (e) { say.textContent = reason(e); }
    input.value = "";
  });
  return h("div", { class: "choose-file" }, h("label", { for: id }, label), input, hint ? p("field__hint", hint) : null, say);
}

export function etchJob(ctx: Ctx, id: string): View {
  const c = copy.run;
  const title = h("h1", { tabindex: "-1" }, copy.common.loading);
  const say = region("phase", { role: "status" });
  const step = region("step");
  const progress = region("boxes");
  const newer = region("newer");
  const actions = region("actions");
  const el = h("div", { class: "etch-job", "data-phase": "loading" }, pageHead(id, title), say.el, step.el, newer.el, progress.el, actions.el);
  let etch: Etch;
  let volatile = false;
  const ready = openStore().then(({ store, kind }) => { volatile = kind === "memory"; etch = new Etch({ api: ctx.api, store, chain: chainFor }, id); });
  const loop = poll(async () => { await ready; draw(await etch.refresh(), await etch.file()); if (["final", "missing"].includes(etch.state.phase)) loop.stop(); }, 10_000);

  function words(s: State, f: RecoveryFile | null): (string | false | null)[] {
    const why = s.problem && !["missing", "offline"].includes(s.phase) ? fill(c.reason, { REASON: s.problem }) : null;
    // After a raise the open transactions pay more than the patient rate, so hours or days is not true any more.
    const patient = (f?.quote.speed ?? s.view?.speed) === "patient" && !(f?.job?.steps.some((x) => x.fee / x.vsize > f.quote.feeRate * 1.25));
    const t: Partial<Record<State["phase"], string>> = {
      missing: c.missing, offline: c.offline, no_key: c.noKey, sending: c.sending, writing: patient ? c.writingPatient : c.writing, stuck: c.stuck, repair: s.ask ? undefined : c.repair, needs_file: c.needsFile, rejected: c.rejected, done: c.done, final: c.done, cancelled: c.cancelled, mismatch: c.mismatch,
      refunded: fill(c.refunded, { VALUE: sats(s.rec?.refund?.value ?? 0) }),
    };
    const over = f && s.payment?.state === "over" ? fill(copy.pay.over, { EXTRA: sats(s.payment.received - f.quote.total) }) : null;
    return [t[s.phase] ?? null, over, why, s.view?.reason && ["needs_file", "repair", "rejected"].includes(s.phase) ? fill(c.reason, { REASON: s.view.reason }) : null];
  }

  function draw(s: State, f: RecoveryFile | null) {
    const n = s.view?.network ?? s.rec?.network ?? ctx.network();
    const name = s.view?.name || s.rec?.name || copy.nav.etch;
    title.textContent = name;
    document.title = `${name} | ${copy.site}`;
    if (el.dataset.phase !== s.phase) { el.dataset.phase = s.phase; emit("phase", { page: "etch", phase: s.phase, view: s.view }); }
    const lines = words(s, f).filter(Boolean);
    say.set(lines, () => lines.map((t) => p(s.phase === "mismatch" || s.phase === "rejected" ? "notice notice--bad" : "phase__text", t)));
    if (s.view) emit("boxes", { view: s.view });
    drawStep(s, f, n);
    drawBoxes(s, f, n);
    drawActions(s, f, n);
    // The file from before the payment can refund. The signed one can also finish the job.
    newer.set([s.rec?.rev, s.rec?.savedRev, s.phase === "refunded"], () => s.rec && f?.job && s.rec.rev > s.rec.savedRev && s.phase !== "refunded" && s.phase !== "final" && [
      p("", copy.file.newer), btn(copy.file.newerGet, async () => { saveFile(f, s.rec!.file); await etch.downloaded(s.rec!.rev); loop.now(); }, { "data-action": "download-newer" }),
    ]);
  }

  function drawStep(s: State, f: RecoveryFile | null, n: Network) {
    const pay = copy.pay;
    if (s.phase === "check_file" && s.rec && f) {
      const x = copy.file;
      step.set(["file", s.problem], () => {
        const check = h("div", { hidden: true }, chooseFile("recovery-check", x.check, async (file) => {
          if (!(await etch.confirmFile(await file.text()))) throw new Error(fill(x.wrong, { NAME: fileName(f) }));
          loop.now();
        }, x.checkHint));
        return h("section", { class: "file-step", "data-step": "file" }, h("h2", {}, x.title), p("", x.body), p("", h("strong", {}, x.secret)), volatile && p("notice notice--bad", x.volatile),
          btn(x.download, (e) => { saveFile(f, s.rec!.file); check.hidden = false; (e.currentTarget as HTMLElement).textContent = x.again; }, { class: "btn btn--main", "data-action": "download-recovery" }), check, !volatile && p("hint", x.copyNote));
      });
      return;
    }
    if (s.ask && (s.phase === "price_rose" || s.phase === "repair")) {
      const ask = s.ask;
      step.set(["ask", s.phase, ask], () => {
        const note = h("div", { "aria-live": "polite" });
        const run = (fn: () => Promise<State>) => async (e: MouseEvent) => {
          const b = e.currentTarget as HTMLButtonElement;
          b.disabled = true;
          note.replaceChildren();
          try { draw(await fn(), await etch.file()); } catch (x) { note.replaceChildren(problemBox(reason(x))); }
          b.disabled = false;
        };
        return h("section", { class: "pay-step", "data-step": "ask" }, h("h2", {}, pay.askTitle),
          h("dl", { class: "pay-to__facts ask" }, h("div", {}, h("dt", {}, pay.askExtra), h("dd", { class: "pay-to__amount", "data-sats": ask.extra }, sats(ask.extra))), h("div", {}, h("dt", {}, pay.askRate), h("dd", { class: "pay-to__amount" }, rate(ask.rate)))),
          p("", pay.ask), note,
          h("div", { class: "actions" }, btn(pay.askYes, run(() => etch.acceptCost(ask)), { class: "btn btn--main", "data-action": "accept-cost" }), s.phase === "price_rose" && btn(pay.oldRate, run(() => etch.signAtOldRate()), { "data-action": "old-rate" })));
      });
      return;
    }
    if (f && s.rec && (s.phase === "pay" || s.phase === "under" || s.phase === "need_funds" || s.phase === "price_rose") && !(s.phase === "pay" && s.payment?.received)) {
      const due = s.phase === "pay" ? f.quote.total : s.funds?.missing ?? 0;
      const sent = s.rec.sent?.at(-1);
      step.set([s.phase, due, s.funds?.waiting, s.funds?.gone, sent?.txid, s.payment?.expired, s.ask], () => {
        const miss = { MISSING: sats(due), RECEIVED: sats(s.payment?.received ?? 0) };
        const text = s.phase === "pay" ? pay.who : s.funds?.waiting ? pay.waitBlock : s.funds?.gone ? fill(pay.gone, miss) : fill(s.phase === "under" ? pay.under : s.phase === "price_rose" ? pay.rose : pay.need, miss);
        const note = status();
        const address = s.rec!.payAddress;
        return h("section", { class: "pay-step", "data-step": "pay" }, h("h2", {}, pay.title), p("", text),
          s.phase === "pay" && f.quote.speed === "patient" && p("notice", fill(pay.patient, { RATE: rate(f.quote.feeRate) })),
          sent && s.phase === "pay" && p("notice", pay.sent, " ", link(`${explorer(n)}/tx/${sent.txid}`, c.tx)),
          due > 0 && !s.funds?.waiting && [
            sent && p("hint", pay.sentTwice),
            h("div", { class: "wallets", role: "group", "aria-label": pay.title }, btcWallets.filter((w) => w.installed()).map((w) => btn(fill(pay.with, { WALLET: w.name }), async (e) => {
              const b = e.currentTarget as HTMLButtonElement;
              b.disabled = true;
              note.textContent = "";
              try {
                // The address and the amount come from the recovery file in this browser, not from the server.
                const txid = await w.send(f.payAddress, due, n);
                if (txid) await etch.walletSent(txid, due);
                note.textContent = txid ? pay.waiting : pay.proposed;
                loop.now();
              } catch (x) { note.textContent = reason(x); b.disabled = false; }
            }, { class: "btn btn--main", "data-wallet": w.id, "data-action": "pay" }))),
            // "Pay with SOL" goes in here later. Until then it shows nothing.
            h("div", { "data-slot": "pay-sol", hidden: true }),
            note, h("h3", {}, pay.other), payTo(address, due),
          ],
          s.phase === "price_rose" && btn(pay.oldRate, async () => { draw(await etch.signAtOldRate(), await etch.file()); }, { "data-action": "old-rate" }),
          s.phase === "pay" && [p("status", pay.waiting), p("hint", fill(pay.until, { TIME: clock(f.quote.expiresAt) }))]);
      });
      return;
    }
    if (s.phase === "expired" && f && s.rec) {
      step.set("expired", () => h("section", { "data-step": "expired" }, p("notice", fill(pay.expired, { TIME: clock(f.quote.expiresAt) })), p("hint", pay.expiredPaid), link(`/etch?model=${s.rec!.modelId}`, copy.price.refresh, { class: "btn btn--main", "data-action": "new-price" })));
      return;
    }
    if (["no_key", "needs_file", "missing"].includes(s.phase)) {
      step.set(["import", s.phase], () => h("section", { "data-step": "import" },
        s.phase === "missing" ? link("/recover", copy.recover.title, { class: "btn btn--main" }) : chooseFile("recovery-import", c.choose, async (file) => { await etch.importFile(await file.text()); loop.now(); }, copy.file.checkHint),
        s.phase === "no_key" && link(`/etch?model=${s.view!.modelId}`, c.startAgain)));
      return;
    }
    if (s.phase === "done" || s.phase === "final") return step.set("done", () => link(`/m/${id}`, c.view, { class: "btn btn--main", "data-action": "open-model" }));
    if (s.phase === "refunded" && s.rec?.refund) return step.set(s.rec.refund.txid, () => link(`${explorer(n)}/tx/${s.rec!.refund!.txid}`, c.tx));
    step.clear();
  }

  function drawBoxes(s: State, f: RecoveryFile | null, n: Network) {
    if (!s.view || (s.view.status === "waiting_for_payment" && s.phase !== "sending")) return progress.clear();
    const v = s.view;
    const all = [...v.pieces, v.manifest, v.page];
    const stopped = s.phase === "refunded" || s.phase === "cancelled";
    progress.set([stopped, f?.modelSha256, all.map((b) => [b.state, b.height, b.txid])], () => {
      // A piece has its own hash. The list and the page get their hash late, so their squares come from the hash of the model.
      const seed = (b: Box) => (b.kind === "piece" ? v.manifest.json?.pieces[b.index]?.sha256 ?? f?.pieces[b.index]?.sha256 : null) ?? `${id} ${b.kind === "piece" ? b.index : b.kind}`;
      const one = (b: Box): BoxView => ({
        seed: seed(b),
        key: b.kind === "piece" ? `piece-${b.index}` : b.kind, label: b.kind === "piece" ? fill(c.piece, { N: b.index + 1 }) : b.kind === "manifest" ? c.list : c.page, state: stopped && b.state !== "in_block" ? "not_sent" : b.state,
        text: b.state === "in_block" ? (b.height === null ? c.inBlockPlain : fill(c.in_block, { HEIGHT: int(b.height) })) : stopped ? c.stopped : c[b.state],
        links: b.txid && b.state !== "not_sent" && !(stopped && b.state !== "in_block") ? [link(`${explorer(n)}/tx/${b.txid}`, c.tx), " ", n === "mainnet" && b.state === "in_block" && b.inscriptionId ? inscriptionLink(n, b.inscriptionId) : null] : null,
      });
      return [h("h2", {}, c.boxes), p("count", fill(c.count, { DONE: all.filter((b) => b.state === "in_block").length, ALL: all.length })), boxes(all.map(one), c.boxes)];
    });
  }

  function drawActions(s: State, f: RecoveryFile | null, n: Network) {
    const running = ["writing", "stuck", "repair", "rejected", "need_funds", "sending"].includes(s.phase);
    const raise = !!f?.job && ["writing", "stuck", "repair", "rejected"].includes(s.phase);
    const leftover = s.leftover > 0 && ["done", "final"].includes(s.phase);
    const refund = !!f && (running || leftover || ["needs_file", "under", "price_rose", "refunded", "cancelled", "offline", "missing", "mismatch", "expired"].includes(s.phase));
    actions.set([raise, refund, s.leftover > 0, leftover, s.phase === "stuck", s.rec?.rev], () => [
      raise && feePanel({ rate: etch.raiseRate, look: etch.planRaise, apply: async (x) => { await etch.applyRaise(x); loop.now(); } }),
      refund && refundPanel({ leftover, network: n, address: f!.refundAddress, look: etch.planRefund, send: async (x) => { const t = await etch.applyRefund(x); loop.now(); return t; } }),
    ]);
  }
  return { el, title: copy.nav.etch, close: () => loop.stop() };
}
