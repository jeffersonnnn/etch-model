// Sizes of every transaction for a file of `bytes`, from the real quote(). The page then multiplies by the live rate.
import { MAX_PIECE_BYTES, PAGE_TOKEN, quote as realQuote, type Quote } from "@etch/btc";
import type { Sizes } from "../src/lib/price";

/** Any valid P2TR address: only its length counts. This is the BIP341 example. */
export const payAddressOfTest = "bc1p2wsldez5mud2yam29q22wgfh9439spgduvct83k3pm50fcxa5dps59h4z5";
export function realFor(bytes: number, address: string, rate: number): Quote {
  const pieces = Array.from({ length: Math.ceil(bytes / MAX_PIECE_BYTES) }, (_, i) => ({ size: Math.min(MAX_PIECE_BYTES, bytes - i * MAX_PIECE_BYTES), contentType: "application/octet-stream" }));
  const id = `${"0".repeat(64)}i0`;
  return realQuote({
    network: "mainnet", feeRate: rate, pieces, ordinalsAddress: address, refundAddress: address, feeAddress: address,
    meta: { name: "Small Bird", about: "A small story model about a small bird.", prompt: "Once there was a small bird who", params: 260032, engine: id },
    // The same shape as the page of the server.
    page: { contentType: "text/html;charset=utf-8", template: `<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Small Bird</title><body><script type=module>import{mount}from"/content/${id}";mount(${PAGE_TOKEN})</script>` },
  });
}
export function quote(bytes: number, address: string): Sizes {
  const q = realFor(bytes, address, 1);
  const l = q.lines;
  return { vsizes: [l.fund, ...l.pieces, l.commit, l.manifest, ...(l.page ? [l.page] : [])].map((x) => x.vsize), postage: q.postage };
}
