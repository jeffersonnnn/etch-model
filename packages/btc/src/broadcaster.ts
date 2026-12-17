// Server side. It takes signed txs and the plan. It holds no key and cannot change a tx.
import { addressToScript } from "./network";
import { bytesToHex, parseTx } from "./tx";
import { verifyJob, type VerifyPolicy } from "./verify";
import type { ChainSource, Job, Step } from "./types";

export type StepState = { txid: string; state: "waiting" | "sent" | "confirmed"; height?: number; blockHash?: string; sentAt?: number; attempts: number; error?: string; /** Refusals in a row because of the fee, and the time of the next try. */ low?: number; retryAt?: number; /** Times in a row that the network did not know the inputs. */ missing?: number };
export type JobStatus = "active" | "done" | "final" | "needs_browser" | "rejected" | "cancelled";
export type JobState = { id: string; rev: number; status: JobStatus; reason?: string; stuck: string[]; steps: Record<string, StepState>; updatedAt: number };
export interface JobStore {
  getJob(id: string): Promise<Job | null>;
  putJob(job: Job): Promise<void>;
  getState(id: string): Promise<JobState | null>;
  putState(s: JobState): Promise<void>;
  list(): Promise<string[]>;
}
export class MemoryStore implements JobStore {
  jobs = new Map<string, string>();
  states = new Map<string, string>();
  private read = <T>(m: Map<string, string>, id: string) => (m.has(id) ? (JSON.parse(m.get(id)!) as T) : null);
  getJob = async (id: string) => this.read<Job>(this.jobs, id);
  putJob = async (j: Job) => void this.jobs.set(j.id, JSON.stringify(j));
  getState = async (id: string) => this.read<JobState>(this.states, id);
  putState = async (s: JobState) => void this.states.set(s.id, JSON.stringify(s));
  list = async () => [...this.states.keys()];
}

export type PieceReport = { index: number; inscriptionId: string; state: "not_sent" | "sent" | "in_block"; height?: number };
export type JobReport = {
  id: string; rev: number; status: JobStatus; reason?: string; stuck: string[];
  pieces: PieceReport[]; manifest: PieceReport; page: PieceReport | null; steps: (StepState & { id: string; kind: Step["kind"] })[];
};

export type Verdict = "known" | "missing_inputs" | "retry" | "low_fee" | "rejected";
/** What a node's refusal means for us. */
export function classify(message: string): Verdict {
  const m = message.toLowerCase();
  if (/already (in|known)|already-in-mempool|already-known|outputs already in utxo set/.test(m)) return "known";
  if (/missingorspent|missing inputs|missing-inputs|txn-mempool-conflict|spends-conflicting/.test(m)) return "missing_inputs";
  if (/too-long-mempool-chain|too-large-cluster|cluster|replacement-adds-unconfirmed|too many potential/.test(m)) return "retry";
  if (/insufficient fee|fee not met|min relay fee|mempool min fee|mempool full|replacement-failed|feerate diagram|does not improve/.test(m)) return "low_fee";
  if (/network:|timed? ?out|fetch failed|econn|socket|429|\b50\d\b|unable to connect/.test(m)) return "retry";
  return "rejected";
}

const HOUR = 3600_000;
/** How long a sent tx can wait before the page speaks of a low fee. The patient rate aims at about a day, so hours are normal there. */
const patience = (job: Job, s: Step) => (job.quote?.speed === "patient" && s.fee / s.vsize <= job.quote.feeRate * 1.25 ? 24 : 3) * HOUR;

export type BroadcasterOptions = { policy: VerifyPolicy; finalDepth?: number; stuckAfterMs?: number; now?: () => number; log?: (line: string) => void };
export class Broadcaster {
  private busy = new Map<string, Promise<unknown>>();
  constructor(private chain: ChainSource, private store: JobStore, private o: BroadcasterOptions) {}
  private now = () => (this.o.now ?? Date.now)();
  private lock<T>(id: string, fn: () => Promise<T>): Promise<T> {
    const p = (this.busy.get(id) ?? Promise.resolve()).then(fn, fn);
    const tail = p.catch(() => undefined).finally(() => this.busy.get(id) === tail && this.busy.delete(id));
    this.busy.set(id, tail);
    return p;
  }

  /**
   * Accepts a job, or a later revision of it. The same job twice is safe. Only the holder of the one-time
   * key can make a revision, because all signatures are checked. `policy` overrides the default for this
   * job (a waived fee, or the exact service fee of the quote).
   */
  submit(job: Job, policy: Partial<VerifyPolicy> = {}): Promise<JobReport> {
    return this.lock(job.id, async () => {
      const old = await this.store.getJob(job.id);
      if (old) {
        const same = old.rev === job.rev && old.steps.length === job.steps.length && old.steps.every((s, i) => s.txid === job.steps[i]!.txid);
        if (same) return this.read(job.id);
        if (job.rev <= old.rev) throw new Error(`job rejected: revision ${job.rev} is not newer than ${old.rev}`);
      }
      verifyJob(job, { ...this.o.policy, ...policy });
      const before = await this.store.getState(job.id);
      const byTxid = new Map(Object.values(before?.steps ?? {}).map((s) => [s.txid, s]));
      const steps = Object.fromEntries(job.steps.map((s): [string, StepState] => [s.id, byTxid.get(s.txid) ?? { txid: s.txid, state: "waiting", attempts: 0 }]));
      await this.store.putJob(job);
      await this.store.putState({ id: job.id, rev: job.rev, status: "active", stuck: [], steps, updatedAt: this.now() });
      return this.read(job.id);
    });
  }
  /** Stop sending. The browser then refunds what is left with `sweep`. */
  cancel(id: string): Promise<void> {
    return this.lock(id, async () => {
      const s = await this.store.getState(id);
      if (s) await this.store.putState({ ...s, status: "cancelled", updatedAt: this.now() });
    });
  }

  /** One round for one job: read the chain, then send what can go out. Safe to call at any time. */
  tick(id: string): Promise<JobReport> {
    return this.lock(id, async () => {
      const job = await this.store.getJob(id);
      const st = await this.store.getState(id);
      if (!job || !st) throw new Error(`unknown job ${id}`);
      if (st.rev !== job.rev) {
        // A crash between putJob and putState. The job file is the truth.
        st.rev = job.rev;
        st.steps = Object.fromEntries(job.steps.map((s) => [s.id, Object.values(st.steps).find((x) => x.txid === s.txid) ?? { txid: s.txid, state: "waiting", attempts: 0 }]));
      }
      if (st.status === "final" || st.status === "cancelled") return this.report(job, st);
      const tip = await this.chain.tipHeight();
      const final = this.o.finalDepth ?? 6;
      const problems: { status: JobStatus; reason: string }[] = [];
      st.stuck = [];
      for (const step of job.steps) {
        const s = st.steps[step.id]!;
        // The first input tells all: not spent, spent by this tx, or spent by another tx.
        // It is read again on every round until `finalDepth`, so a reorg needs no special code.
        if (s.state === "confirmed" && tip - s.height! + 1 >= final) continue;
        const first = step.inputs[0]!;
        const spend = await this.chain.outspend(first.txid, first.vout);
        if (spend.spent && spend.txid === step.txid) {
          delete s.error;
          s.sentAt ??= this.now();
          if (spend.confirmed) Object.assign(s, { state: "confirmed", height: spend.height, blockHash: spend.blockHash });
          else this.toSent(s);
          delete s.low, delete s.retryAt, delete s.missing;
          if (s.state === "sent" && this.now() - s.sentAt > (this.o.stuckAfterMs ?? patience(job, step))) st.stuck.push(step.id);
          continue;
        }
        // The user took the coins back. Our steps can pay more than the refund and replace it, so stop now.
        if (spend.spent && (await this.isRefund(job, spend.txid))) {
          // Nothing that is not in a block will come: do not show it as sent.
          for (const x of job.steps) {
            const t = st.steps[x.id]!;
            const own = await this.chain.outspend(x.inputs[0]!.txid, x.inputs[0]!.vout);
            if (own.spent && own.confirmed && own.txid === x.txid) Object.assign(t, { state: "confirmed", height: own.height, blockHash: own.blockHash });
            else (t.state = "waiting"), delete t.height, delete t.blockHash, delete t.error;
          }
          Object.assign(st, { status: "cancelled", reason: `transaction ${spend.txid} sent the coins back to the refund address`, stuck: [], updatedAt: this.now() });
          await this.store.putState(st);
          return this.report(job, st);
        }
        if (s.state !== "waiting") this.o.log?.(`${step.id}: not in the mempool or a block now (was ${s.state})`);
        s.state = "waiting";
        delete s.height;
        delete s.blockHash;
        if (spend.spent && spend.confirmed) {
          problems.push({ status: "needs_browser", reason: `${step.id}: transaction ${spend.txid} spent the same input` });
          continue;
        }
        const ready = step.after.every((d) => st.steps[d]!.state !== "waiting") && step.confirmed.every((d) => st.steps[d]!.state === "confirmed");
        if (ready) await this.send(step, s, st, problems);
      }
      const all = Object.values(st.steps);
      if (problems.length) Object.assign(st, problems.find((p) => p.status === "rejected") ?? problems[0]);
      else {
        delete st.reason;
        st.status = all.every((s) => s.state === "confirmed") ? (all.every((s) => tip - s.height! + 1 >= final) ? "final" : "done") : "active";
      }
      st.updatedAt = this.now();
      await this.store.putState(st);
      return this.report(job, st);
    });
  }
  /** `sweep` makes this form only: key path spends and one output to the refund address. No step has it. */
  private async isRefund(job: Job, txid: string): Promise<boolean> {
    const hex = await this.chain.txHex(txid);
    if (!hex) return false;
    const tx = parseTx(hex);
    return tx.outputs.length === 1 && bytesToHex(tx.outputs[0]!.script) === bytesToHex(addressToScript(job.refundAddress, job.network)) && tx.inputs.every((i) => i.witness.length === 1);
  }
  private toSent(s: StepState) {
    s.state = "sent";
    delete s.height;
    delete s.blockHash;
  }
  private async send(step: Step, s: StepState, st: JobState, problems: { status: JobStatus; reason: string }[]) {
    // A full mempool can refuse a low fee for days. A piece is 800 KB of hex, so do not send it on every round.
    if (s.retryAt && this.now() < s.retryAt) return void st.stuck.push(step.id);
    s.attempts++;
    try {
      await this.chain.broadcast(step.hex);
      this.o.log?.(`${step.id}: sent ${step.txid}`);
    } catch (e) {
      const message = (e as Error).message;
      const verdict = classify(message);
      if (verdict !== "known") {
        s.error = message;
        this.o.log?.(`${step.id}: ${verdict}: ${message}`);
        if (verdict === "low_fee") {
          st.stuck.push(step.id);
          s.low = (s.low ?? 0) + 1;
          if (s.low >= 3) s.retryAt = this.now() + Math.min(600_000, 30_000 * 2 ** (s.low - 3));
        } else if (verdict !== "retry") delete s.low, delete s.retryAt;
        // Only misses in a row count: a slow tx can have many attempts of other kinds behind it.
        if (verdict === "missing_inputs") s.missing = (s.missing ?? 0) + 1;
        else if (verdict === "low_fee") delete s.missing;
        if (verdict === "rejected") problems.push({ status: "rejected", reason: `${step.id}: ${message}` });
        if (verdict === "missing_inputs") {
          for (const i of step.inputs) {
            const sp = await this.chain.outspend(i.txid, i.vout);
            if (sp.spent && sp.txid !== step.txid) return void problems.push({ status: "needs_browser", reason: `${step.id}: transaction ${sp.txid} spent the same input` });
          }
          // The payment tx itself can be gone (the wallet replaced it), or only late at this API.
          if (step.kind === "fund" && s.missing! >= 5) problems.push({ status: "needs_browser", reason: "the payment transaction is gone: sign again with the new payment" });
        }
        return;
      }
    }
    delete s.error, delete s.low, delete s.retryAt, delete s.missing;
    s.sentAt ??= this.now();
    this.toSent(s);
  }

  /** One round for every job that is not finished. Call it on a timer. After a restart, just call it again. */
  async tickAll(): Promise<void> {
    for (const id of await this.store.list()) {
      const st = await this.store.getState(id);
      if (!st || st.status === "final" || st.status === "cancelled") continue;
      await this.tick(id).catch((e) => this.o.log?.(`${id}: ${(e as Error).message}`));
    }
  }
  async read(id: string): Promise<JobReport> {
    const job = await this.store.getJob(id);
    const st = await this.store.getState(id);
    if (!job || !st) throw new Error(`unknown job ${id}`);
    return this.report(job, st);
  }
  private report(job: Job, st: JobState): JobReport {
    const of = (kind: Step["kind"], index: number): PieceReport => {
      const step = job.steps.find((s) => s.kind === kind && (kind !== "piece" || s.index === index))!;
      const s = st.steps[step.id]!;
      return {
        index, inscriptionId: `${step.txid}i0`, state: s.state === "confirmed" ? "in_block" : s.state === "sent" ? "sent" : "not_sent",
        ...(s.height === undefined ? {} : { height: s.height }),
      };
    };
    return {
      id: job.id, rev: job.rev, status: st.status, ...(st.reason ? { reason: st.reason } : {}), stuck: st.stuck,
      pieces: job.pieces.map((_, i) => of("piece", i)), manifest: of("manifest", 0), page: job.page ? of("page", 0) : null,
      steps: job.steps.map((s) => ({ ...st.steps[s.id]!, id: s.id, kind: s.kind })),
    };
  }
}
