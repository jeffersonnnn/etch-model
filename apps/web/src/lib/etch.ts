// One etch, from the recovery file to the last block. Every call to refresh() looks at the store, the server and
// the chain again, so a reload or a closed browser changes nothing. The order is always: save, then send.
import { addressToScript, exportRecovery, importRecovery, paymentState, publicJob, startedBy, type ChainSource, type Network, type PaymentState, type RecoveryFile, type Speed, type Sweep, type Utxo } from "@etch/btc";
import { fees, plan, planContinue, publicRate, raiseRate, type Funds, type Plan, type Signed } from "./actions";
import { ApiError, type Api } from "./api";
import { checkRate, fileMatches, makeRecovery, Mismatch } from "./check";
import type { PreviewState } from "./preview";
import { rateFor } from "./speed";
import { lookRefund, sendRefund, type RefundLook } from "./refund";
import { jobBytes, type Rec, type RecStore } from "./store";
import type { EtchView, QuoteAsk, QuoteView } from "./types";

export type Phase =
  | "missing" // nobody knows this id
  | "offline" // no server and no file here
  | "no_key" // not paid, and the key is not in this browser
  | "check_file" // the visitor must show the downloaded file
  | "pay" | "under" | "expired"
  | "need_funds" // a payment is here, but the job needs more sats
  | "price_rose" // paid after the end time, and the rate went up
  | "sending" // signed, and the server does not have it yet
  | "writing" | "stuck"
  | "needs_file" // the server needs the recovery file, and it is not in this browser
  | "repair" // continueJob must run
  | "rejected" | "done" | "final" | "refunded" | "cancelled"
  | "mismatch"; // the server says another address than our file: stop
/** The job costs more than the price and its buffer. Show `extra`, and call acceptCost(ask) only after a yes. */
export type Ask = { fees: number; extra: number; rate: number };
export type State = {
  phase: Phase;
  view: EtchView | null;
  rec: Rec | null;
  payment: PaymentState | null;
  funds: Funds | null;
  ask: Ask | null;
  /** Sats that came after the job was signed. planRefund() sends them back when the job is done. */
  leftover: number;
  /** The last problem, as a sentence for the visitor. */
  problem: string | null;
};
export type Deps = { api: Api; store: RecStore; chain: (n: Network) => ChainSource; now?: () => number; /** The fee rate from a public API, not from our server. */ publicRate?: (n: Network, speed?: Speed) => Promise<number | null> };
const openRate = (d: Deps, n: Network, speed?: Speed) => (d.publicRate ? d.publicRate(n, speed) : publicRate(n, undefined, speed));

const text = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** After the price is accepted: check everything that can stop a payment, make the key, store it, and only then go on. */
export async function startEtch(d: Deps, ask: QuoteAsk, q: QuoteView, file: Uint8Array, network: Network, preview: PreviewState): Promise<Rec> {
  const f = makeRecovery(ask, q, file, network);
  if (!preview.previewReady(q)) throw new Error("The compressed model did not run in your browser yet, so there is no payment. Try the model first.");
  const [open, server] = await Promise.all([openRate(d, network, ask.speed).catch(() => null), d.api.fees().catch(() => null)]);
  checkRate(q.quote.feeRate, open, server?.disagree ?? true);
  await d.store.probe(jobBytes(file.length));
  return d.store.update(q.id, (old) => {
    if (old) throw new Error("this price already has a key in this browser");
    return { id: q.id, modelId: q.modelId, network, name: ask.name, createdAt: (d.now ?? Date.now)(), payAddress: f.payAddress, file: exportRecovery(f), rev: -1, savedRev: -1, checked: false, etch: file };
  });
}

export class Etch {
  state: State = { phase: "offline", view: null, rec: null, payment: null, funds: null, ask: null, leftover: 0, problem: null };
  private probed = false;
  private paid = false;
  private used: boolean | null = null;
  private parsed: { text: string; f: RecoveryFile } | null = null;
  private repaired = new Set<number>();
  private line: Promise<unknown> = Promise.resolve();
  constructor(private d: Deps, public id: string) {}
  private now = () => (this.d.now ?? Date.now)();

  /** One thing at a time in this tab, and between tabs when the browser has locks. */
  private locked<T>(fn: () => Promise<T>): Promise<T> {
    const run = () => (typeof navigator !== "undefined" && navigator.locks ? (navigator.locks.request(`etch:${this.id}`, fn) as Promise<T>) : fn());
    const p = this.line.then(run, run);
    this.line = p.catch(() => undefined);
    return p;
  }
  private fileOf(r: Rec): RecoveryFile {
    if (this.parsed?.text !== r.file) this.parsed = { text: r.file, f: importRecovery(r.file) };
    return this.parsed!.f;
  }
  /** The recovery file in this browser, for the download and for the amounts on the page. */
  async file(): Promise<RecoveryFile | null> {
    const r = await this.d.store.get(this.id);
    return r ? this.fileOf(r) : null;
  }

  refresh = () => this.locked(() => this.look());
  private async look(): Promise<State> {
    const rec = (await this.d.store.get(this.id)) ?? null;
    let view: EtchView | null = null;
    let problem: string | null = null;
    let unknown = false;
    try {
      view = await this.d.api.etch(this.id);
    } catch (e) {
      problem = text(e);
      unknown = e instanceof ApiError && e.status === 404;
    }
    const s = (phase: Phase, more: Partial<State> = {}): State => (this.state = { phase, view, rec, funds: null, ask: null, leftover: 0, problem, ...more, payment: more.payment ?? (["sending", "writing", "stuck", "done", "final"].includes(phase) ? overpaid(more.rec ?? rec) : null) });
    /** More than the price came before the first signature. After a raise the extra sats can be the fee. */
    const overpaid = (r: Rec | null): PaymentState | null => {
      if (!r || r.rev !== 0) return null;
      const f = this.fileOf(r);
      const received = f.job!.steps.find((x) => x.kind === "fund")!.inputs.reduce((n, x) => n + x.value, 0);
      return received > f.quote.total ? { state: "over", received, missing: 0, expired: false } : null;
    };
    if (!view && !rec) return s(unknown ? "missing" : "offline");
    if (rec?.refund && !rec.refund.rest) return s("refunded");
    if (rec && view?.payAddress && view.payAddress !== rec.payAddress) return s("mismatch");
    const st = view?.status ?? "waiting_for_payment";

    if (st === "waiting_for_payment") {
      if (!rec) return s("no_key");
      if (rec.rev >= 0) return view ? this.send(s, rec) : s(unknown ? "missing" : "offline");
      if (!rec.checked) return s("check_file");
      return this.pay(s, rec, !!view);
    }
    // Saved, but the server did not get it: a closed tab between the two steps.
    if (rec && rec.rev > (view!.revision ?? -1)) return this.send(s, rec);
    if (st === "needs_browser") {
      if (!rec || rec.rev < 0 || rec.rev < (view!.revision ?? 0)) return s("needs_file");
      return this.repair(s, rec);
    }
    const leftover = rec ? await this.leftover(rec).catch(() => 0) : 0;
    if (st === "active") return s(view!.stuck.length ? "stuck" : "writing", { leftover });
    if (!leftover || (st !== "done" && st !== "final")) return s(st, { leftover });
    return s(st, {
      leftover, payment: { state: "ok", received: leftover, missing: 0, expired: false },
      problem: `Another ${leftover.toLocaleString("en")} sats arrived after the job was signed. They are yours. Keep your recovery file, and take them back with "Take my coins back" here or on the /recover page.`,
    });
  }
  /** Coins at the payment address that are not from this job. Dust does not count. */
  private async leftover(rec: Rec): Promise<number> {
    const job = this.fileOf(rec).job;
    if (!job) return 0;
    const own = new Set([...job.steps, ...job.old].map((x) => x.txid));
    return (await this.coins(rec)).filter((u) => !own.has(u.txid) && u.value > 1000).reduce((n, u) => n + u.value, 0);
  }
  /** The most miner fee that the visitor agreed to: the price with its buffer, or a later yes. */
  private async allowed(rec: Rec, f: RecoveryFile, utxos: () => Promise<Utxo[]>): Promise<number> {
    const base = Math.max(f.quote.minerFee + f.quote.buffer, rec.okFees ?? 0);
    const o = rec.offer;
    if (!o) return base;
    const u = await utxos();
    if (!u.some((x) => x.value === o.missing) || u.reduce((n, x) => n + x.value, 0) < o.before + o.missing) return base;
    await this.patch({ okFees: Math.max(base, o.okFees), offer: undefined });
    return Math.max(base, o.okFees);
  }
  /** Remembers what the page asks for, so the exact top-up is the yes. */
  private offer(f: RecoveryFile, allow: number, utxos: Utxo[], missing: number) {
    const before = utxos.reduce((n, x) => n + x.value, 0);
    return this.patch({ offer: { missing, before, okFees: Math.max(allow, before - f.quote.serviceFee - f.quote.postage) + missing } });
  }
  private costs(file: RecoveryFile, allow: number, rate: number): { ask: Ask; problem: string } {
    const ask = { fees: fees(file), extra: fees(file) - allow, rate };
    return { ask, problem: `At ${rate} sat/vB the miner fee is ${ask.extra.toLocaleString("en")} sats more than the price and its buffer. Your browser signs nothing at that cost before you agree.` };
  }

  private async coins(rec: Rec): Promise<Utxo[]> {
    try {
      return (await this.d.api.utxos(rec.payAddress)).utxos;
    } catch {
      return this.d.chain(rec.network).utxos(rec.payAddress);
    }
  }
  private async pay(s: (p: Phase, m?: Partial<State>) => State, rec: Rec, online: boolean): Promise<State> {
    const f = this.fileOf(rec);
    if (!rec.addressSet && this.now() <= f.quote.expiresAt)
      try {
        await this.probe(f);
        await this.d.api.setAddress(this.id, rec.payAddress);
        rec = await this.patch({ addressSet: true });
      } catch (e) {
        return s("check_file", { problem: text(e) }); // no payment before the server watches the address
      }
    let utxos: Utxo[];
    try {
      utxos = await this.coins(rec);
    } catch (e) {
      return s("pay", { rec, problem: text(e) });
    }
    const payment = paymentState(f.quote, utxos, this.now());
    if (payment.state !== "none") this.paid = true;
    else if (await this.usedBefore(rec)) return s("cancelled", { rec, problem: "The payment of this job was sent back or used already. Do not pay this address again. Get a new price to start a new job." });
    if (payment.state === "none" && !payment.expired)
      try {
        await this.probe(f);
      } catch (e) {
        return s("check_file", { rec, problem: text(e) });
      }
    if (payment.state !== "none" && !(online && rec.network === "regtest")) // regtest has no public API
      try {
        if (await startedBy(f, this.d.chain(rec.network), utxos)) return s("needs_file", { rec, problem: "This job was signed in another browser. Use the newer recovery file from there. Do not pay again." });
      } catch (e) {
        // Our server has no job for this payment, so only a job without our server is possible. Without the server, be sure.
        if (!online) return s("pay", { rec, payment, problem: text(e) }); // the page shows no address while a payment is here
      }
    if (payment.state === "none") return s(payment.expired ? "expired" : "pay", { rec, payment });
    if (payment.state === "under") return s("under", { rec, payment, funds: { kind: "funds", missing: payment.missing, address: rec.payAddress, waiting: false } });
    return this.sign(s, rec, f, utxos, payment);
  }
  /** A refund from /recover or from another browser leaves an empty address. Then this page must not ask for money. */
  private async usedBefore(rec: Rec): Promise<boolean> {
    if (this.used !== false || this.paid)
      try {
        this.used = !!(await this.d.chain(rec.network).emptied?.(rec.payAddress));
        this.paid = false;
      } catch { /* ask again in the next round */ }
    return this.used === true;
  }
  private async probe(f: RecoveryFile) {
    if (this.probed) return;
    await this.d.store.probe(jobBytes(f.pieces.reduce((n, p) => n + p.size, 0)));
    this.probed = true;
  }
  private async sign(s: (p: Phase, m?: Partial<State>) => State, rec: Rec, f: RecoveryFile, utxos: Utxo[], payment: PaymentState, oldRate = false): Promise<State> {
    try {
      const model = rec.etch ?? (await this.d.api.file(rec.modelId));
      let rate: number | undefined;
      if (payment.expired && !oldRate) {
        const now = rateFor(await this.d.api.fees(), f.quote.speed); // the same speed, at today's rate
        if (now > f.quote.feeRate) rate = now;
      }
      const p = await plan(f, model, utxos, rate);
      const allow = await this.allowed(rec, f, async () => utxos);
      if (p.kind === "funds") return s(rate ? "price_rose" : "need_funds", { rec: await this.offer(f, allow, utxos, p.missing), payment, funds: p });
      if (p.kind === "same") return s("pay", { rec, payment });
      if (fees(p.file) > allow) return s("price_rose", { rec, payment, ...this.costs(p.file, allow, p.rate) });
      return await this.keepAndSend(s, p.file);
    } catch (e) {
      return s("need_funds", { rec, payment, problem: text(e) });
    }
  }
  private patch = (p: Partial<Rec>) => this.d.store.update(this.id, (old) => { if (!old) throw new Error("the recovery file is gone from this browser"); return { ...old, ...p }; });
  private async keepAndSend(s: (p: Phase, m?: Partial<State>) => State, f: RecoveryFile): Promise<State> {
    const rec = await this.d.store.update(this.id, (old) => { const { etch: _, ...r } = old!; return { ...r, file: exportRecovery(f), rev: f.job!.rev }; });
    return this.send(s, rec);
  }
  private async send(s: (p: Phase, m?: Partial<State>) => State, rec: Rec): Promise<State> {
    try {
      const view = await this.d.api.submit(this.id, publicJob(this.fileOf(rec)));
      return s(view.status === "active" ? "writing" : view.status === "needs_browser" ? "repair" : view.status === "waiting_for_payment" ? "sending" : view.status, { rec, view, problem: null });
    } catch (e) {
      const rejected = e instanceof ApiError && e.code === "job_rejected";
      // The server looked at the payment and it is not there: the wallet replaced it, or an API is late.
      if (e instanceof ApiError && e.code === "no_payment") {
        const f = this.fileOf(rec);
        const fund = f.job!.steps.find((x) => x.kind === "fund")!;
        const have = await this.coins(rec).catch(() => null);
        if (have?.length && !fund.inputs.every((i) => have.some((u) => u.txid === i.txid && u.vout === i.vout))) return this.repair(s, rec);
      }
      return s(rejected ? "rejected" : "sending", { rec, problem: text(e) });
    }
  }
  private async repair(s: (p: Phase, m?: Partial<State>) => State, rec: Rec): Promise<State> {
    if (this.repaired.has(rec.rev)) return s("repair", { rec });
    try {
      const f = this.fileOf(rec);
      const chain = this.d.chain(rec.network);
      const coins = () => this.coins(rec);
      const allow = Math.max(await this.allowed(rec, f, coins), fees(f));
      const rate = await this.rateNow(f, f.quote.speed);
      let p = await planContinue(f, chain, rate);
      // A higher rate than the price needs a yes. The rate of the price does not, so try that one first.
      if (rate > f.quote.feeRate && (p.kind === "funds" || (p.kind === "signed" && fees(p.file) > allow))) {
        const old = await planContinue(f, chain, f.quote.feeRate);
        if (old.kind === "funds" || (old.kind === "signed" && fees(old.file) <= allow)) p = old;
      }
      if (p.kind === "funds") {
        const have = await coins();
        return s("need_funds", { rec: await this.offer(f, allow, have, p.missing), funds: { ...p, gone: !have.length } });
      }
      if (p.kind === "signed" && fees(p.file) > allow) return s("repair", { rec, ...this.costs(p.file, allow, p.rate) });
      if (p.kind === "same") return this.repaired.add(rec.rev), s("repair", { rec });
      return await this.keepAndSend(s, p.file);
    } catch (e) {
      return s("repair", { rec, problem: text(e) });
    }
  }
  /** Without a speed: the normal rate, for example for a refund. The user does not want to wait days for that. */
  private rateNow = async (f: RecoveryFile, speed?: Speed) => {
    const x = await this.d.api.fees().catch(() => null);
    return x ? rateFor(x, speed) : f.quote.feeRate;
  };

  // ---- what the visitor can do

  /** Step before the payment: the downloaded file comes back and must be the same. */
  confirmFile = (content: string) =>
    this.locked(async () => {
      const r = await this.d.store.get(this.id);
      if (!r || !fileMatches(content, this.fileOf(r))) return false;
      const rev = (JSON.parse(content) as RecoveryFile).job?.rev ?? -1;
      await this.patch({ checked: true, savedRev: Math.max(rev, r.savedRev) });
      return true;
    });
  downloaded = (rev: number) => this.patch({ savedRev: rev });
  walletSent = (txid: string, value: number) => this.locked(async () => { const r = await this.d.store.get(this.id); await this.patch({ sent: [...(r?.sent ?? []), { txid, value, at: this.now() }] }); });
  /** The visitor said yes to the cost in state.ask. A higher cost than that asks again. */
  acceptCost = async (ask: Ask): Promise<State> => {
    await this.locked(() => this.patch({ okFees: ask.fees }));
    return this.refresh();
  };
  /** Paid late and the rate rose: sign with the rate that was paid. It can take longer. */
  signAtOldRate = () =>
    this.locked(async () => {
      const rec = (await this.d.store.get(this.id))!;
      const f = this.fileOf(rec);
      const utxos = await this.coins(rec);
      const view = this.state.view;
      const s = (phase: Phase, more: Partial<State> = {}): State => (this.state = { phase, view, rec, payment: null, funds: null, ask: null, leftover: 0, problem: null, ...more });
      return this.sign(s, rec, f, utxos, paymentState(f.quote, utxos, this.now()), true);
    });
  /** The cost of a higher fee. Nothing is stored or sent. */
  planRaise = async (rate: number): Promise<Plan> => {
    const f = await this.need();
    return planContinue(f, this.d.chain(f.network), rate);
  };
  applyRaise = (p: Signed) =>
    this.locked(async () => {
      const rec = (await this.d.store.get(this.id))!;
      if (p.file.job!.rev <= rec.rev) throw new Error("The job changed. Look at the cost again.");
      const s = (phase: Phase, more: Partial<State> = {}): State => (this.state = { ...this.state, phase, problem: null, ...more });
      await this.patch({ okFees: Math.max(rec.okFees ?? 0, fees(p.file)) }); // the page showed this cost
      return this.keepAndSend(s, p.file);
    });
  /** `rate` null: the lowest rate that the network takes. */
  planRefund = async (rate: number | null): Promise<RefundLook> => {
    const f = await this.need();
    return lookRefund(f, this.d.chain(f.network), rate, await this.rateNow(f));
  };
  /** The first value of the "raise the fee" field. */
  raiseRate = async (): Promise<number> => {
    const f = await this.need();
    const x = await this.d.api.fees().catch(() => null);
    return raiseRate(f, x ? Math.max(x.rate, x.medium) : (await openRate(this.d, f.network)) ?? 0);
  };
  applyRefund = (s: Sweep) =>
    this.locked(async () => {
      const f = await this.need();
      const txid = await sendRefund(this.d.chain(f.network), s);
      await this.patch({ refund: { txid, value: s.value, at: this.now(), ...(["done", "final"].includes(this.state.phase) ? { rest: true } : {}) } });
      return txid;
    });
  private async need() {
    const f = await this.file();
    if (!f) throw new Error("Choose your recovery file first.");
    return f;
  }
  /** A recovery file from the disk goes into this browser. It must belong to this etch. */
  importFile = (content: string) =>
    this.locked(async () => {
      const f = importRecovery(content);
      const view = this.state.view;
      if (view?.payAddress && view.payAddress !== f.payAddress) throw new Error("This recovery file belongs to another etch.");
      if (view && !view.payAddress) throw new Error("Nothing was paid for this etch, so it needs no recovery file.");
      const name = view?.name ?? "";
      await this.d.store.update(this.id, (old) => ({
        ...(old ?? { id: this.id, modelId: view?.modelId ?? "", network: f.network, name, createdAt: f.createdAt, payAddress: f.payAddress, checked: true, addressSet: true }),
        payAddress: f.payAddress, file: content, rev: f.job?.rev ?? -1, savedRev: f.job?.rev ?? -1, checked: true,
      }));
    });
}
export { addressToScript, Mismatch };
