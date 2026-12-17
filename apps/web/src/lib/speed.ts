// The three speeds of the price step. The server gives the rates. The browser calculates every total itself.
import { quote, SPEEDS, type Speed } from "@etch/btc";
import type { Fees, QuoteView } from "./types";

export type Choice = { speed: Speed; rate: number; total: number };
/**
 * What each speed costs for this file. The speed of the quote always has the numbers of the quote.
 * A choice with the same rate as "normal" is left out: it gives the user nothing.
 */
export function choices(q: QuoteView): Choice[] {
  const now = q.speed ?? "normal";
  const rates = q.speeds;
  if (!rates) return [];
  const normal = now === "normal" ? q.quote.feeRate : rates.normal;
  const all = SPEEDS.flatMap((speed): Choice[] => {
    if (speed === now) return [{ speed, rate: q.quote.feeRate, total: q.quote.total }];
    const rate = rates[speed];
    if (!(rate >= 0.1 && rate <= 2000) || (speed !== "normal" && rate === normal)) return [];
    return [{ speed, rate, total: quote({ ...q.input, feeRate: rate, pieces: q.pieces.map((p) => ({ size: p.size, contentType: q.pieceType })) }).total }];
  });
  return all.length > 1 ? all : [];
}
/** The rate that a job with this speed has to pay today. A patient job must never be measured with the normal rate. */
export const rateFor = (x: Pick<Fees, "rate" | "speeds">, speed: Speed | undefined): number => (speed && speed !== "normal" ? x.speeds?.[speed] : undefined) ?? x.rate;
