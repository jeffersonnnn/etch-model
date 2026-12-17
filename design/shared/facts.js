// Shared facts for every prototype. Numbers marked provisional change when the final bird file exists.
export const facts = {
  birdName: "Small Bird", birdParams: 260032, birdBytesBefore: 1056540, birdBytes: 75000, birdKB: "75",   // provisional
  satUsd: 44972 / 1e8, feeRate: 1, serviceShare: 0.15, serviceMin: 3000, pieceMax: 395000,
};
// Sats for a file of `bytes` at `rate` sat/vB. Same shape as the real quote.
export function price(bytes, rate = facts.feeRate) {
  const n = Math.max(1, Math.ceil(bytes / facts.pieceMax));
  const vb = 154 + 43 * n + n * 113 + Math.ceil(bytes / 4 * 1.0062) + 197 + 220 + 40 * n + 250 + 40 * n;
  const miner = Math.ceil(vb * rate), service = Math.max(facts.serviceMin, Math.round(miner * facts.serviceShare)), total = miner + service + 546 * (n + 2);
  return { pieces: n, miner, service, total, usd: total * facts.satUsd, minerUsd: miner * facts.satUsd, serviceUsd: service * facts.satUsd };
}
