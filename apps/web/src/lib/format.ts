const en = (o?: Intl.NumberFormatOptions) => new Intl.NumberFormat("en-US", o);
export const int = (n: number) => en({ maximumFractionDigits: 0 }).format(n);
export const sats = (n: number) => `${int(n)} ${Math.abs(n) === 1 ? "sat" : "sats"}`;
export const usd = (satoshis: number, btcUsd: number | null | undefined) => (btcUsd ? en({ style: "currency", currency: "USD" }).format((satoshis / 1e8) * btcUsd) : "");
export const bytes = (n: number) => `${int(n)} bytes`;
export const kb = (n: number) => int(Math.round(n / 1000));
export const size = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : n >= 1000 ? `${kb(n)} KB` : bytes(n));
export const percent = (x: number) => `${Math.round(x * 100)}%`;
export const rate = (r: number) => `${en({ maximumFractionDigits: 2 }).format(r)} sat/vB`;
/** Exact BTC text for a payment link and for wallets that ask for BTC. No floating point. */
export function btc(satoshis: number): string {
  if (!Number.isSafeInteger(satoshis) || satoshis < 0) throw new Error("bad amount");
  const s = String(satoshis).padStart(9, "0");
  return `${s.slice(0, -8)}.${s.slice(-8)}`;
}
export const bip21 = (address: string, satoshis: number) => `bitcoin:${address}?amount=${btc(satoshis)}`;
export const clock = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
export const day = (t: number) => new Date(t).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
export const short = (s: string, n = 8) => (s.length > n * 2 + 3 ? `${s.slice(0, n)}...${s.slice(-n)}` : s);
/** Fills {NAMES} in a copy line. */
export const fill = (t: string, v: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));
