// "Take my coins back": the smallest fee that the network accepts, what comes back, and whether it is better to wait.
import { addressToScript, parseTx, refundCoins, signRefund, type ChainSource, type RecoveryFile, type Step, type Sweep } from "@etch/btc";

export type RefundLook = {
  /** Signed and ready to send. Null: there is nothing to send, or it costs more than it gives back (`tooDear`). */
  sweep: Sweep | null;
  tooDear: boolean;
  /** The lowest rate that is good now. Put it in the field. */
  rate: number;
  /** Sats that come to the refund address when the job goes on to its end. */
  finishBack: number;
  /** Pieces of the job are sent already, so most fees are spent: to let the job finish is the default advice. */
  advice: "finish" | null;
  /** The job gives back the same or more than the refund, and the user gets the model too. */
  finishIsCheaper: boolean;
};
const up = (x: number) => Math.ceil(x * 100 - 1e-6) / 100;

/** `rate` null: the lowest good rate. `market` is the rate for a tx that replaces nothing. */
export async function lookRefund(f: RecoveryFile, chain: ChainSource, rate: number | null, market: number): Promise<RefundLook> {
  if (rate !== null && !(rate >= 0.1 && Number.isFinite(rate))) throw new Error("The lowest fee rate is 0.1 sat/vB.");
  const c = await refundCoins(f, chain, { cancel: !!f.job });
  const base = Math.min(2000, Math.max(0.1, market));
  // A refund that replaces txs must pay their fees too, so its own rate can be far above the market.
  const need = c.replaces ? signRefund(f, c, { feeRate: 0.1 }) : null;
  const least = need ? up(need.fee / need.vsize) : 0;
  const good = Math.max(up(base), least);
  const want = rate ?? good;
  if (want > Math.max(2000, least * 2)) throw new Error(`${want} sat/vB is too high. ${good} sat/vB is enough now.`);
  const sweep = !c.replaces ? signRefund(f, c, { feeRate: want }) : want <= least ? need : signRefund(f, c, { feeRate: 0.1, minFee: want * need!.vsize });
  const open = (f.job?.steps ?? []).filter((x) => !c.live.get(x.txid)); // not in a block yet
  const finishBack = back(f, open);
  const sent = open.length > 0 && f.job!.steps.some((x) => x.kind === "piece" && c.live.has(x.txid));
  return { sweep, tooDear: !sweep && c.found.length > 0, rate: good, finishBack, advice: sent ? "finish" : null, finishIsCheaper: sent && finishBack >= (sweep?.value ?? 0) };
}
/** The outputs of these txs that go to the refund address. */
function back(f: RecoveryFile, steps: Step[]): number {
  const to = addressToScript(f.refundAddress, f.network).join();
  return steps.filter((s) => s.kind === "commit" || s.kind === "split").flatMap((s) => parseTx(s.hex).outputs).filter((o) => o.script.join() === to).reduce((n, o) => n + o.value, 0);
}

/** A refund that the network did not take, in plain words. `rate` is the next good rate, when a higher fee helps. */
export class RefundRefused extends Error {
  constructor(message: string, public rate: number | null) {
    super(message);
  }
}
const sat = (btc: string) => Math.round(Number(btc) * 1e8);
export function refused(message: string, s: Pick<Sweep, "fee" | "vsize">): RefundRefused {
  const m = message.toLowerCase();
  const n = (r: RegExp) => r.exec(m)?.slice(1) ?? null;
  // Each API has its own node, so take the highest fee that one of them asks for.
  let fee = 0;
  for (const [, , old] of m.matchAll(/less fees than conflicting txs; ([\d.]+) < ([\d.]+)/g)) fee = Math.max(fee, sat(old!) + s.vsize);
  for (const [, has, need] of m.matchAll(/not enough additional fees to relay; ([\d.]+) < ([\d.]+)/g)) fee = Math.max(fee, s.fee + sat(need!) - sat(has!));
  const least = n(/(?:min relay fee|mempool min fee) not met,? (?:\d+) < (\d+)/);
  if (least) fee = Math.max(fee, Number(least[0]));
  const low = /insufficient fee|fee not met|mempool full|replacement-failed|feerate diagram|does not improve/.test(m);
  if (!fee && low) fee = s.fee * 1.25 + s.vsize;
  if (fee) return new RefundRefused("The network did not take this refund, because its fee is too low. Nothing was sent. We put the next good rate in the field.", up(Math.max(fee, s.fee + 1) / s.vsize));
  if (/missingorspent|missing inputs|missing-inputs|mempool-conflict|spends-conflicting/.test(m))
    return new RefundRefused("The job moved on while you looked: some of these coins are in a block now or were spent. Nothing was sent. Look again at what comes back.", null);
  if (/adds-unconfirmed|too-long-mempool-chain|cluster|too many potential/.test(m)) return new RefundRefused("The network can not take this refund before the next block. Nothing was sent. Try again after a block.", null);
  if (/network:|timed? ?out|failed to fetch|fetch failed|429|\b50\d\b/.test(m)) return new RefundRefused("No Bitcoin API answered, so we do not know if the refund was sent. Look again in a minute.", null);
  return new RefundRefused("The network did not take this refund. Your coins did not move. Look again in a minute.", null);
}
export async function sendRefund(chain: ChainSource, s: Sweep): Promise<string> {
  try {
    return await chain.broadcast(s.hex);
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e);
    if (/already (in|known)|already-in-mempool|already-known|already in utxo/i.test(m)) return s.txid;
    throw refused(m, s);
  }
}
