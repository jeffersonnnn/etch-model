// Finish or refund a job with the recovery file and public APIs only. Our server is not used here.
import { importRecovery, paymentState, publicJob, type ChainSource, type PaymentState, type RecoveryFile } from "@etch/btc";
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
  async payment(): Promise<PaymentState> {
    return paymentState(this.file.quote, await this.chain.utxos(this.file.payAddress));
  }
  /** Signs a job that was paid and never signed. `model` is the .etch file. */
  async sign(model: Uint8Array): Promise<Plan> {
    const p = await plan(this.file, model, await this.chain.utxos(this.file.payAddress));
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
