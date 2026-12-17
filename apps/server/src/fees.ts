import { ESPLORA, fetchFees, type FeeRates, type Speed } from "@etch/btc";
import type { Config } from "./config";

export type Fees = FeeRates & { rate: number; /** The rate of each choice. `normal` is `rate`. */ speeds: Record<Speed, number>; tier: string; raw: { mempool: unknown; blockstream: unknown }; btcUsd: number | null; at: number; stale: boolean };
export class FeeService {
  private last: Fees | null = null;
  private both: { rate: number; fast: number; at: number } | null = null;
  private tried = -Infinity;
  private running: Promise<Fees | null> | null = null;
  constructor(private cfg: Config, private f: typeof fetch, private now: () => number) {}

  /** Cached for 30 s. When both sources are down, the last answer is good for 10 minutes. */
  async get(): Promise<Fees | null> {
    if (this.now() - this.tried >= 30_000) {
      this.running ??= this.load().finally(() => (this.running = null));
      await this.running;
    }
    if (!this.last || this.now() - this.last.at > 600_000) return null;
    return { ...this.last, stale: this.now() - this.last.at > 60_000 };
  }
  private async load() {
    const raw: Fees["raw"] = { mempool: null, blockstream: null };
    // The package merges the two sources but does not return them, so we look at the answers as they pass.
    const tap = (async (url: string, init?: RequestInit) => {
      const r = await this.f(url, init);
      if (r.ok) raw[String(url).endsWith("/fee-estimates") ? "blockstream" : "mempool"] = await r.clone().json().catch(() => null);
      return r;
    }) as typeof fetch;
    const bases = this.cfg.network === "regtest" ? this.cfg.esplora : ESPLORA[this.cfg.network];
    const [m, price, live] = await Promise.all([
      fetchFees({ mempool: bases.filter((b) => !b.includes("blockstream")), blockstream: bases.filter((b) => b.includes("blockstream")) }, { fetch: tap }).catch(() => null),
      this.price(),
      this.live(bases.filter((b) => !b.includes("blockstream"))[0]),
    ]);
    this.tried = this.now();
    const near = (x: number, before: number) => x <= 5 * Math.max(before, this.cfg.minFeeRate);
    // One source alone has nothing to compare with. It must stay near the last rate that two sources gave.
    if (m?.sources.length === 2) this.both = { rate: m[this.cfg.feeTier], fast: m.fast, at: this.tried };
    else if (m && !(this.both && this.tried - this.both.at < 3600_000 && near(m[this.cfg.feeTier], this.both.rate) && near(m.fast, this.both.fast))) m.disagree = true;
    if (!m) return this.last;
    const rate = Math.max(this.cfg.minFeeRate, Math.min(m[this.cfg.feeTier], live ?? Infinity));
    // The owner's minimum is a floor for every choice, and the order never turns around.
    const speeds = { fast: Math.max(rate, m.fast), normal: rate, patient: Math.min(rate, Math.max(this.cfg.minFeeRate, m.patient)) };
    this.last = { ...m, rate, speeds, tier: this.cfg.feeTier, raw, btcUsd: price ?? this.last?.btcUsd ?? null, at: this.tried, stale: false };
    return this.last;
  }
  /** Twice the median rate of the third block from now, as the mempool looks at this moment. It can only lower the price: the estimates react slowly. */
  private async live(base?: string): Promise<number | null> {
    if (!this.cfg.liveFees || !base) return null;
    try {
      const r = await this.f(`${base}/v1/fees/mempool-blocks`, { signal: AbortSignal.timeout(6000) });
      const b = r.ok ? ((await r.json()) as { medianFee?: number }[]) : [];
      const n = Number(b[Math.min(2, b.length - 1)]?.medianFee);
      return n > 0 && Number.isFinite(n) ? Math.ceil(n * 200) / 100 : null;
    } catch {
      return null;
    }
  }
  private async price(): Promise<number | null> {
    const ask = async (url: string, pick: (j: any) => unknown) => {
      try {
        const r = await this.f(url, { signal: AbortSignal.timeout(6000) });
        const n = r.ok ? Number(pick(await r.json())) : NaN;
        return n > 0 && Number.isFinite(n) ? n : null;
      } catch {
        return null;
      }
    };
    return (await ask("https://mempool.space/api/v1/prices", (j) => j?.USD)) ?? (await ask("https://api.coinbase.com/v2/prices/BTC-USD/spot", (j) => j?.data?.amount));
  }
}
