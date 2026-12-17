// One etch, from the recovery file to the last block. Every call to refresh() looks at the store, the server and
// the chain again, so a reload or a closed browser changes nothing. The order is always: save, then send.
import { addressToScript, exportRecovery, importRecovery, paymentState, publicJob, type ChainSource, type Network, type PaymentState, type RecoveryFile, type Sweep, type Utxo } from "@etch/btc";
import { plan, planContinue, planRefund, type Funds, type Plan, type Signed } from "./actions";
import { ApiError, type Api } from "./api";
import { fileMatches, makeRecovery, Mismatch } from "./check";
import type { Rec, RecStore } from "./store";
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
export type State = {
  phase: Phase;
  view: EtchView | null;
  rec: Rec | null;
  payment: PaymentState | null;
  funds: Funds | null;
  /** The last problem, as a sentence for the visitor. */
  problem: string | null;
};
export type Deps = { api: Api; store: RecStore; chain: (n: Network) => ChainSource; now?: () => number };

const text = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** After the price is accepted: make the key, store it, and only then go on. */
export async function startEtch(d: Deps, ask: QuoteAsk, q: QuoteView, file: Uint8Array, network: Network): Promise<Rec> {
  const f = makeRecovery(ask, q, file, network);
  return d.store.update(q.id, (old) => {
    if (old) throw new Error("this price already has a key in this browser");
    return { id: q.id, modelId: q.modelId, network, name: ask.name, createdAt: (d.now ?? Date.now)(), payAddress: f.payAddress, file: exportRecovery(f), rev: -1, savedRev: -1, checked: false, etch: file };
  });
}

export class Etch {
  state: State = { phase: "offline", view: null, rec: null, payment: null, funds: null, problem: null };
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
    const s = (phase: Phase, more: Partial<State> = {}): State => (this.state = { phase, view, rec, payment: null, funds: null, problem, ...more });
    if (!view && !rec) return s(unknown ? "missing" : "offline");
    if (rec?.refund) return s("refunded");
    if (rec && view?.payAddress && view.payAddress !== rec.payAddress) return s("mismatch");
    const st = view?.status ?? "waiting_for_payment";

    if (st === "waiting_for_payment") {
      if (!rec) return s("no_key");
      if (rec.rev >= 0) return view ? this.send(s, rec) : s(unknown ? "missing" : "offline");
      if (!rec.checked) return s("check_file");
      return this.pay(s, rec);
    }
    // Saved, but the server did not get it: a closed tab between the two steps.
    if (rec && rec.rev > (view!.revision ?? -1)) return this.send(s, rec);
    if (st === "needs_browser") {
      if (!rec || rec.rev < 0 || rec.rev < (view!.revision ?? 0)) return s("needs_file");
      return this.repair(s, rec);
    }
    if (st === "active") return s(view!.stuck.length ? "stuck" : "writing");
    return s(st);
  }

  private async coins(rec: Rec): Promise<Utxo[]> {
    try {
      return (await this.d.api.utxos(rec.payAddress)).utxos;
    } catch {
      return this.d.chain(rec.network).utxos(rec.payAddress);
    }
  }
  private async pay(s: (p: Phase, m?: Partial<State>) => State, rec: Rec): Promise<State> {
    const f = this.fileOf(rec);
    if (!rec.addressSet && this.now() <= f.quote.expiresAt)
      try {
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
    if (payment.state === "none") return s(payment.expired ? "expired" : "pay", { rec, payment });
    if (payment.state === "under") return s("under", { rec, payment, funds: { kind: "funds", missing: payment.missing, address: rec.payAddress, waiting: false } });
    return this.sign(s, rec, f, utxos, payment);
  }
  private async sign(s: (p: Phase, m?: Partial<State>) => State, rec: Rec, f: RecoveryFile, utxos: Utxo[], payment: PaymentState, oldRate = false): Promise<State> {
    try {
      const model = rec.etch ?? (await this.d.api.file(rec.modelId));
      let rate: number | undefined;
      if (payment.expired && !oldRate) {
        const now = (await this.d.api.fees()).rate;
        if (now > f.quote.feeRate) rate = now;
      }
      const p = await plan(f, model, utxos, rate);
      if (p.kind === "funds") return s(rate ? "price_rose" : "need_funds", { rec, payment, funds: p });
      if (p.kind === "same") return s("pay", { rec, payment });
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
      const p = await planContinue(f, this.d.chain(rec.network), await this.rateNow(f));
      if (p.kind === "funds") return s("need_funds", { rec, funds: p });
      if (p.kind === "same") return this.repaired.add(rec.rev), s("repair", { rec });
      return await this.keepAndSend(s, p.file);
    } catch (e) {
      return s("repair", { rec, problem: text(e) });
    }
  }
  private rateNow = async (f: RecoveryFile) => (await this.d.api.fees().catch(() => null))?.rate ?? f.quote.feeRate;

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
  /** Paid late and the rate rose: sign with the rate that was paid. It can take longer. */
  signAtOldRate = () =>
    this.locked(async () => {
      const rec = (await this.d.store.get(this.id))!;
      const f = this.fileOf(rec);
      const utxos = await this.coins(rec);
      const view = this.state.view;
      const s = (phase: Phase, more: Partial<State> = {}): State => (this.state = { phase, view, rec, payment: null, funds: null, problem: null, ...more });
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
      return this.keepAndSend(s, p.file);
    });
  planRefund = async (rate: number): Promise<Sweep | null> => {
    const f = await this.need();
    return planRefund(f, this.d.chain(f.network), rate);
  };
  applyRefund = (s: Sweep) =>
    this.locked(async () => {
      const f = await this.need();
      const txid = await this.d.chain(f.network).broadcast(s.hex);
      await this.patch({ refund: { txid, value: s.value, at: this.now() } });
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
