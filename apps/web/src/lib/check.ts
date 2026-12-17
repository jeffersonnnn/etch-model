// The server makes the quote, and this file does not trust it. The same price is calculated here again, and the
// rules that we promise on the site (15%, 3,000 sats, 546 on each inscription) are fixed in the browser.
import { addressToScript, contentSplit, createRecovery, importRecovery, MAX_PIECE_BYTES, PAGE_TYPE, pageTemplate, quote, type Content, type Network, type Quote, type RecoveryFile } from "@etch/btc";
import { PINS, type Pins } from "./pins";
import type { QuoteAsk, QuoteView } from "./types";

export class Mismatch extends Error {
  constructor(public what: string) {
    super(`The server's answer does not match what your browser calculated (${what}).`);
  }
}
export const RULES = { percent: 15, minFee: 3000, postage: 546, bufferPercent: 10, minBuffer: 1000, maxRate: 5 };

const stable = (v: unknown): string => JSON.stringify(v, (_, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
export const same = (a: unknown, b: unknown) => stable(a) === stable(b);
/** The server removes control characters and outer spaces from a text. Nothing else may change. */
const plain = (s: unknown) => (typeof s === "string" ? s.normalize("NFC").replace(/[\s\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2060-\u2069\ufeff]+/g, "") : null);

export function validAddress(address: string, network: Network): boolean {
  try {
    return address.length <= 100 && addressToScript(address, network).length > 0;
  } catch {
    return false;
  }
}

/** Throws Mismatch. Returns the pieces, and the quote that was calculated here. */
export function checkQuote(ask: QuoteAsk, q: QuoteView, file: Uint8Array, network: Network, pins: Pins = PINS): { pieces: Content[]; quote: Quote } {
  const no = (what: string): never => { throw new Mismatch(what); };
  const i = q.input;
  const m = i?.meta as { name?: unknown; about?: unknown; prompt?: unknown; engine?: unknown } | undefined;
  const pin = pins[network];
  if (!pin && network === "mainnet") no("this site was built without the fee address and the engine of mainnet");
  if (q.modelId !== ask.modelId) no("another model");
  if (q.network !== network || i.network !== network) no("another network");
  if ((i.speed ?? "normal") !== (ask.speed ?? "normal") || (q.speed ?? "normal") !== (ask.speed ?? "normal")) no("another speed");
  if (i.ordinalsAddress !== ask.ordinalsAddress) no("the address for the inscriptions");
  if (i.refundAddress !== ask.refundAddress) no("the refund address");
  if (!m || plain(m.name) !== plain(ask.name) || plain(m.about) !== plain(ask.about) || plain(m.prompt) !== plain(ask.prompt)) no("the name or the text");
  const fee = i.serviceFee;
  if (fee && !fee.waived && !(fee.percent <= RULES.percent && fee.min <= RULES.minFee)) no("the service fee");
  if (q.waived !== !!fee?.waived || (!q.waived && q.feeAddress !== i.feeAddress)) no("the service fee address");
  if (pin && i.feeAddress !== pin.feeAddress) no("the service fee address");
  if (pin && m!.engine !== pin.engine) no("the engine");
  if ((i.postage ?? RULES.postage) > RULES.postage || (i.bufferPercent ?? 0) > RULES.bufferPercent || (i.minBuffer ?? 0) > RULES.minBuffer) no("the amounts");
  // The page is code that stays on the chain, so every byte of it must be ours.
  if (i.page?.contentType !== PAGE_TYPE || i.page.template !== pageTemplate(String(m!.name), String(m!.engine))) no("the page");
  if (q.pieceBytes !== MAX_PIECE_BYTES) no("the size of a piece");
  const pieces = contentSplit(file, q.pieceBytes, q.pieceType);
  let local: Quote;
  try {
    local = quote({ ...i, pieces: pieces.map((p) => ({ size: p.body.length, contentType: p.contentType })) });
  } catch (e) {
    return no((e as Error).message);
  }
  if (!same(local, q.quote)) no("the price");
  if (q.expiresAt !== local.expiresAt) no("the end time of the price");
  return { pieces, quote: local };
}
/** One broken fee source must not set the price. Up to 2 sat/vB is always fine: public sources go down to 0.1. `open` is the rate that this browser read by itself. */
export function checkRate(rate: number, open: number | null, disagree: boolean): void {
  if (open === null ? disagree : rate > RULES.maxRate * Math.max(0.4, open))
    throw new Error(open === null ? "The fee sources do not agree now, and your browser can not check the rate. Nothing was paid. Try again in a few minutes."
      : `The price uses ${rate} sat/vB, but a public source says ${open}. Nothing was paid. Ask for a new price in a few minutes.`);
}
/** Makes the one-time key. Every check runs again on the file that will hold the money. */
export function makeRecovery(ask: QuoteAsk, q: QuoteView, file: Uint8Array, network: Network): RecoveryFile {
  const { pieces } = checkQuote(ask, q, file, network);
  const f = createRecovery({ ...q.input, pieces });
  if (!same(f.quote, q.quote)) throw new Mismatch("the price");
  if (f.modelSha256 !== q.modelSha256 || f.pieces.length !== q.pieces.length || f.pieces.some((p, n) => p.sha256 !== q.pieces[n]!.sha256 || p.size !== q.pieces[n]!.size)) throw new Mismatch("the model file");
  return f;
}
/** Is this the file that we gave? A wrong or cut file is found here, before the payment. */
export function fileMatches(text: string, stored: RecoveryFile): boolean {
  try {
    const f = importRecovery(text);
    return f.key === stored.key && f.payAddress === stored.payAddress && f.refundAddress === stored.refundAddress && f.modelSha256 === stored.modelSha256;
  } catch {
    return false;
  }
}
