// The price of the home page model, without @etch/btc. `scripts/build.ts` takes the sizes from the real quote().
export type Sizes = { vsizes: number[]; postage: number };
export type Price = { miner: number; service: number; postage: number; buffer: number; total: number };
export function priceOf(s: Sizes, rate: number): Price {
  const miner = s.vsizes.reduce((n, v) => n + Math.ceil(v * rate - 1e-9), 0);
  const service = Math.max(3000, Math.ceil((miner * 15) / 100));
  const buffer = Math.max(1000, Math.ceil((miner * 10) / 100));
  return { miner, service, postage: s.postage, buffer, total: miner + service + s.postage + buffer };
}
