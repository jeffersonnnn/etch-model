// Finish or refund a job with the recovery file and public APIs only. Our server is not used here.
import { importRecovery, paymentState, publicJob, startedBy, type ChainSource, type PaymentState, type RecoveryFile } from "@etch/btc";
import { Broadcaster, MemoryStore, type JobReport } from "@etch/btc/broadcaster";
import { plan, planContinue, planRefund, type Plan } from "./actions";

export type LocalState = { file: RecoveryFile; payment: PaymentState | null; report: JobReport | null };
export class LocalJob {
  private b: Broadcaster;
  private started = -1;
  constructor(public file: RecoveryFile, private chain: ChainSource) {
    this.b = new Broadcaster(chain, new MemoryStore(), { policy: { network: file.network, feeAddress: file.feeAddress, serviceFee: file.feeAddress ? file.quote.serviceFee : 0 } });
  }
  static open = (text: string, chain: (f: RecoveryFile) => ChainSource) => { const f = importRecovery(text); return new LocalJob(f, chain(f)); };
  /** `started`: this job was signed before, and the sats here are the rest of it. Do not ask for a payment then. */
  async payment(): Promise<PaymentState & { started: boolean }> {
    const u = await this.chain.utxos(this.file.payAddress);
    return { ...paymentState(this.file.quote, u), started: !this.file.job && (await startedBy(this.file, this.chain, u)) !== null };
  }
  /** Signs a job that was paid and never signed. `model` is the .etch file. */
  async sign(model: Uint8Array): Promise<Plan> {
    const u = await this.chain.utxos(this.file.payAddress);
    if (await startedBy(this.file, this.chain, u)) throw new Error("This job is signed already. Use the newer recovery file, or the browser where you started it. Do not pay again.");
    const p = await plan(this.file, model, u);
    if (p.kind === "signed") this.file = p.file;
    return p;
  }
  async raise(rate: number): Promise<Plan> {
    return planContinue(this.file, this.chain, rate);
  }
  use(file: RecoveryFile) {
    this.file = file;
  }
  /** One round: read the chain, then send what can go out. Call it each 30 seconds while the page is open. */
  async tick(): Promise<JobReport> {
    const job = publicJob(this.file);
    if (this.started !== job.rev) await this.b.submit(job), (this.started = job.rev);
    return this.b.tick(this.file.payAddress);
  }
  refund = (rate: number) => planRefund(this.file, this.chain, rate);
  send = (hex: string) => this.chain.broadcast(hex);
}
