/** What the user picks. A client sends only this name, never a rate. No name is "normal". */
export const SPEEDS = ["fast", "normal", "patient"] as const;
export type Speed = (typeof SPEEDS)[number];

export type FeeRates = {
  /** sat/vB for the next block, about 3 blocks, about 6 blocks, about a day. */
  fast: number; medium: number; slow: number; economy: number;
  /** The lowest rate that we sell. See patientRate. */
  patient: number;
  sources: string[];
  /** The sources are more than 3 times apart for `fast` or `medium`, or more than 5 times for another tier. Show a warning. */
  disagree: boolean;
};
export type MempoolFees = { fastestFee: number; halfHourFee: number; hourFee: number; economyFee?: number; minimumFee?: number };
export type BlockstreamFees = Record<string, number>;
type Tiers = [number, number, number, number];

const MIN = 0.1;
const MAX = 500;
const good = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x) && x > 0;

/**
 * The patient rate: cheap, but with a real chance of a block. It is the highest of three values, and never more than `medium`.
 *  - 0.2 sat/vB. The relay minimum is 0.1 for Bitcoin Core 30+ and for the nodes of both broadcasters. Twice that
 *    leaves room for the first rise of a full mempool.
 *  - Twice the purge rate (`minimumFee` of mempool.space). A node drops everything below the purge rate, and a
 *    job of many pieces waits for several blocks in a row, so it must live through a rise. /fees/recommended rounds
 *    up to 1, so 1 means "1 or less" there: then it does not count when blockstream sees txs confirm below 1.
 *  - 1.3 times `economy`, the rate for about 144 blocks. `economy` alone is the bare minimum: mempool.space defines it
 *    as twice the purge rate, and wallets crowd at that number. On 2026-12-17 (economy 0.2) 4.3 MvB stood in line at
 *    0.2 or more, and 3.4 MvB at 0.26 or more, so 30% more sats is about one block less to wait behind.
 * Nobody can promise a block at this rate. The fee bump is the way out.
 */
function patientRate(medium: number, economy: number, purge: number | undefined, below1: boolean): number {
  const p = good(purge) && !(purge === 1 && below1) ? purge : 0;
  return Math.min(medium, Math.ceil(Math.max(0.2, 2 * p, 1.3 * economy) * 1000 - 1e-6) / 1000);
}

/**
 * Merges both sources. One source down: use the other one. Both down: null.
 * Both up: use the higher rate, but never more than 3 times the lower one, so one broken source cannot
 * set the price. (Too low is repaired by a fee bump. Too high cannot be given back.)
 * /fees/recommended rounds up to 1 sat/vB, so its value 1 means "1 or less": then blockstream decides.
 */
export function mergeFees(mempool: MempoolFees | null, blockstream: BlockstreamFees | null): FeeRates | null {
  const m = mempool && [mempool.fastestFee, mempool.halfHourFee, mempool.hourFee, mempool.economyFee ?? mempool.hourFee];
  const b = blockstream && [blockstream["1"] ?? blockstream["2"], blockstream["3"], blockstream["6"], blockstream["144"]];
  const a = m?.every(good) ? (m as Tiers) : null;
  const c = b?.every(good) ? (b as Tiers) : null;
  if (!a && !c) return null;
  let disagree = false;
  const rates = [0, 1, 2, 3].map((i) => {
    if (!a || !c) return (a ?? c)![i]!;
    if (a[i] === 1 && c[i]! < 1) return c[i]!;
    const lo = Math.min(a[i]!, c[i]!);
    const hi = Math.max(a[i]!, c[i]!);
    if (hi > (i < 2 ? 3 : 5) * lo) disagree = true;
    return Math.min(hi, 3 * lo);
  });
  for (let i = 2; i >= 0; i--) rates[i] = Math.max(rates[i]!, rates[i + 1]!); // a faster tier never costs less
  const [fast, medium, slow, economy] = rates.map((r) => Math.round(Math.min(MAX, Math.max(MIN, r)) * 1000) / 1000) as Tiers;
  const patient = patientRate(medium, economy, a ? mempool!.minimumFee : undefined, !!c && c[3] < 1);
  return { fast, medium, slow, economy, patient, sources: [...(a ? ["mempool"] : []), ...(c ? ["blockstream"] : [])], disagree };
}

export type FeeSources = { mempool: string[]; blockstream: string[] };
export const MAINNET_FEE_SOURCES: FeeSources = { mempool: ["https://mempool.space/api"], blockstream: ["https://blockstream.info/api"] };
export async function fetchFees(src: FeeSources = MAINNET_FEE_SOURCES, o: { timeoutMs?: number; fetch?: typeof fetch } = {}): Promise<FeeRates | null> {
  const f = o.fetch ?? fetch;
  const first = async <T>(urls: string[]): Promise<T | null> => {
    for (const url of urls)
      try {
        const r = await f(url, { signal: AbortSignal.timeout(o.timeoutMs ?? 6_000) });
        if (r.ok) return (await r.json()) as T;
      } catch {
        /* try the next one */
      }
    return null;
  };
  const [m, b] = await Promise.all([
    first<MempoolFees>(src.mempool.flatMap((u) => [`${u}/v1/fees/precise`, `${u}/v1/fees/recommended`])),
    first<BlockstreamFees>(src.blockstream.map((u) => `${u}/fee-estimates`)),
  ]);
  return mergeFees(m, b);
}
