// /recover: only the recovery file and public Bitcoin APIs. This page makes no request to our server.
import { copy } from "../content/copy";
import { publicRate, raiseRate } from "../lib/actions";
import { fill, int, sats } from "../lib/format";
import { networkName } from "../lib/network";
import { poll } from "../lib/poll";
import { LocalJob } from "../lib/recover";
import { openStore } from "../lib/store";
import { chainFor, chooseFile, saveFile } from "./etch-job";
import { feePanel, payTo, refundPanel } from "./job-actions";
import { boxes, pageHead, problemBox, testNotice, type View } from "./parts";
import { btn, facts, h, p, reason, region } from "./ui";
import { exportRecovery } from "@etch/btc";
import { isTest } from "../lib/network";

export function recover(): View {
  const c = copy.recover;
  const stored = region("stored");
  const job = region("job");
  const state = region("state", { role: "status" });
  const work = region("work");
  const actions = region("actions");
  const el = h("div", { class: "recover" }, pageHead("recover", h("h1", { tabindex: "-1" }, c.title), p("lead", c.body)), h("div", { class: "slip" }, chooseFile("recover-file", c.choose, async (f) => open(await f.text()))), stored.el, job.el, state.el, work.el, actions.el);
  let loop: ReturnType<typeof poll> | null = null;
  let closed = false;

  void openStore().then(async ({ store }) => {
    const all = await store.list();
    stored.set(all.map((r) => [r.id, r.rev]), () => all.length > 0 && [h("h2", {}, c.here), h("ul", { class: "jobs" }, all.map((r) => h("li", { "data-job": r.id }, h("span", {}, r.name || r.payAddress), " ",
      btn(c.open, () => { try { open(r.file); } catch (e) { job.set([r.id, "bad"], () => problemBox(fill(c.bad, { REASON: reason(e) }))); } }, { "data-action": "open-stored" }), " ",
      btn(c.get, () => { try { saveFile(LocalJob.open(r.file, (f) => chainFor(f.network)).file, r.file); } catch (e) { job.set([r.id, "bad"], () => problemBox(fill(c.bad, { REASON: reason(e) }))); } }, { class: "btn btn--quiet" }))))]);
  }, () => undefined);

  function open(text: string) {
    let j: LocalJob;
    try { j = LocalJob.open(text, (f) => chainFor(f.network)); } catch (e) { throw new Error(fill(c.bad, { REASON: reason(e) })); }
    loop?.stop();
    for (const r of [state, work, actions]) r.clear();
    const f = j.file;
    job.set([f.payAddress, Math.random()], () => [isTest(f.network) && testNotice(f.network), facts([[c.network, networkName(f.network)], [c.pay, h("code", {}, f.payAddress)], [c.refundTo, h("code", {}, f.refundAddress)]])]);
    const rateNow = async () => (await publicRate(f.network)) ?? f.quote.feeRate;
    const panels = () => actions.set([j.file.job?.rev ?? -1], () => [
      !!j.file.job && feePanel({ rate: async () => raiseRate(j.file, await rateNow()), look: (r) => j.raise(r), apply: async (x) => { j.use(x.file); keep(); sending(); }, title: c.repair }),
      refundPanel({ network: f.network, address: f.refundAddress, look: async (r) => j.refund(r, await rateNow()), send: async (s) => { const t = await j.send(s); loop?.stop(); work.set("stopped", () => p("", c.stopped)); return t; }, open: !j.file.job }),
    ]);
    /** A new signature makes the old file out of date. */
    const keep = () => { saveFile(j.file, exportRecovery(j.file)); state.set(["newer", j.file.job?.rev], () => p("notice", c.newer)); panels(); };

    const sending = () => {
      loop?.stop();
      loop = poll(async () => {
        const r = await j.tick();
        if (closed) return;
        const all = [...r.pieces.map((x) => ({ ...x, key: `piece-${x.index}`, label: fill(copy.run.piece, { N: x.index + 1 }) })), { ...r.manifest, key: "manifest", label: copy.run.list }, ...(r.page ? [{ ...r.page, key: "page", label: copy.run.page }] : [])];
        work.set(r, () => [p("", r.status === "cancelled" ? c.stopped : r.status === "done" || r.status === "final" ? c.finished : c.finishing), r.status !== "cancelled" && r.reason && p("notice notice--bad", fill(copy.run.reason, { REASON: r.reason })),
          boxes(all.map((b, i) => ({ seed: f.pieces[i]?.sha256 ?? `${f.payAddress} ${b.key}`, key: b.key, label: b.label, state: b.state, text: b.state === "in_block" ? fill(copy.run.in_block, { HEIGHT: int(b.height ?? 0) }) : r.status === "cancelled" ? copy.run.stopped : copy.run[b.state] })), copy.run.boxes)]);
        if (r.status === "final" || r.status === "cancelled") loop?.stop();
      }, 30_000);
    };
    const begin = () => work.set(["begin", j.file.job?.rev], () => [h("h2", {}, c.finishTitle), btn(c.finish, () => sending(), { class: "btn btn--main", "data-action": "finish" })]);

    panels();
    if (j.file.job) return begin();
    loop = poll(async () => {
      const pay = await j.payment();
      if (closed) return;
      // The job was signed in another file, so the sats here are only the rest. Never ask for a payment then.
      if (pay.started) { work.clear(); state.set("started", () => p("notice notice--bad", c.started)); return; }
      state.set(pay, () => p("", pay.state === "none" ? (pay.used ? c.used : c.unpaid) : pay.state === "under" ? fill(c.under, { RECEIVED: sats(pay.received), MISSING: sats(pay.missing) }) : c.unsigned));
      if (pay.state === "none") return work.clear();
      work.set(["unsigned", pay.state, pay.missing], () => pay.state === "under" ? payTo(f.payAddress, pay.missing) : chooseFile("recover-model", c.unsignedChoose, async (file) => {
        const r = await j.sign(new Uint8Array(await file.arrayBuffer())).catch((e: Error) => { throw /match/.test(e.message) ? new Error(c.wrongModel) : e; });
        if (r.kind === "funds") throw new Error(fill(copy.pay.need, { MISSING: sats(r.missing) }));
        loop?.stop();
        keep();
        begin();
      }, "", ".etch"));
    }, 20_000);
  }
  return { el, title: c.title, close() { closed = true; loop?.stop(); } };
}
