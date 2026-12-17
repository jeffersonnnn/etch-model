// What a holder of the recovery file can do. No server is necessary for any of this.
import { build, continueJob, contentSplit, ESPLORA, NeedFunds, type ChainSource, type Network, type RecoveryFile, type Speed, type Utxo } from "@etch/btc";
import type { Fetch } from "./api";

export type Funds = { kind: "funds"; missing: number; address: string; /** A payment is on its way but not in a block. */ waiting: boolean; /** The job was paid, and no payment is there now. */ gone?: boolean };
export type Signed = { kind: "signed"; file: RecoveryFile; /** Miner fee that this adds. It comes from the sats that are already paid. */ extra: number; rate: number };
export type Plan = Signed | Funds | { kind: "same" };

/** All miner fees of the signed job. */
export const fees = (f: RecoveryFile) => (f.job?.steps ?? []).reduce((s, x) => s + x.fee, 0);
async function orFunds(run: () => Plan | Promise<Plan>, utxos: () => Promise<Utxo[]>): Promise<Plan> {
  try {
    return await run();
  } catch (e) {
    if (!(e instanceof NeedFunds)) throw e;
    const u = await utxos().catch(() => [] as Utxo[]);
    return { kind: "funds", missing: e.missing, address: e.address, waiting: u.some((x) => !x.confirmed) };
  }
}
/** First signature, after the payment. `model` is the compressed file. */
export function plan(f: RecoveryFile, model: Uint8Array, utxos: Utxo[], rate?: number): Promise<Plan> {
  const first = f.pieces[0]!;
  return orFunds(() => {
    const file = build(f, contentSplit(model, first.size, first.contentType, first.contentEncoding), utxos, rate ? { feeRate: rate } : {});
    return { kind: "signed", file, extra: 0, rate: rate ?? f.quote.feeRate };
  }, async () => utxos).then((p) => (p.kind === "funds" ? { ...p, waiting: false } : p)); // build() takes unconfirmed sats too
}
/** Raise the fee, use a top-up, or repair a job. Signs again only what must change. */
export const planContinue = (f: RecoveryFile, chain: ChainSource, rate: number): Promise<Plan> =>
  orFunds(async () => {
    const file = await continueJob(f, chain, { feeRate: rate });
    return file === f || file.job!.rev === f.job!.rev ? { kind: "same" } : { kind: "signed", file, extra: Math.max(0, fees(file) - fees(f)), rate };
  }, () => chain.utxos(f.payAddress));
/** A rate for "raise the fee" that is really higher: the market, or a quarter more than the lowest open tx pays. */
export function raiseRate(f: RecoveryFile | null, market: number): number {
  const now = Math.min(...(f?.job?.steps ?? []).map((x) => x.fee / x.vsize));
  const next = Number.isFinite(now) ? now + Math.max(0.1, now / 4) : 0;
  return Math.ceil(Math.max(market, next) * 100 - 1e-6) / 100;
}

/** Fee rate from public APIs only, to compare our own rate with. "fast" reads the next block, the others about 3 blocks. Null when none of them answers. */
export async function publicRate(network: Network, f: Fetch = (i, o) => fetch(i, o), speed: Speed = "normal"): Promise<number | null> {
  if (network === "regtest") return 1;
  const [key, target] = speed === "fast" ? ["fastestFee", "1"] : ["halfHourFee", "3"];
  for (const base of ESPLORA[network])
    for (const [path, read] of [["/v1/fees/precise", key], ["/v1/fees/recommended", key], ["/fee-estimates", target]] as const) {
      if (path.startsWith("/v1") === base.includes("blockstream")) continue;
      try {
        const r = await f(base + path, { signal: AbortSignal.timeout(8000) });
        const v = Number(((await r.json()) as Record<string, unknown>)[read]);
        if (r.ok && v > 0 && v < 2000) return Math.max(0.1, v);
      } catch { /* next */ }
    }
  return null;
}
