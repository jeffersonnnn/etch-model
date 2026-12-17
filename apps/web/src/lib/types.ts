// What the server sends. Every text in here comes from a stranger or the chain: show it with textContent only.
import type { Manifest, Network, Quote, QuoteInput, PaymentState, Speed, Utxo } from "@etch/btc";
export type { Manifest, Network, Quote, PaymentState, Speed, Utxo };

export type Health = { ok: boolean; network: Network; etching: boolean; etchingOff: string | null; worker: boolean; queue: number; token: boolean };
export type Fees = { network: Network; rate: number; /** The rate of each choice. */ speeds?: Record<Speed, number>; tier: string; fast: number; medium: number; slow: number; economy: number; btcUsd: number | null; stale: boolean; /** The sources are far apart, or only one answered. Show a warning. */ disagree: boolean };

export type Stage = { stage: string; t?: number; [k: string]: unknown };
export type PressReport = {
  bytes_before: number; bytes: number; params: number; params_kept?: number; bpp?: number; text?: string; prompt?: string; loss_rise?: number; sample_before?: string; sample_after?: string;
};
export type ModelState = "receiving" | "fetching" | "queued" | "pressing" | "ready" | "refused" | "failed";
export type ModelView = {
  id: string; state: ModelState; position?: number; repo: string | null; stages: Stage[]; report: PressReport | null; reason: string | null;
  file: { size: number; sha256: string; url: string } | null;
};

export type QuoteAsk = { modelId: string; name: string; about: string; prompt: string; ordinalsAddress: string; refundAddress: string; /** Not there: normal. */ speed?: Speed; holderSession?: string };
export type QuoteView = {
  id: string; modelId: string; network: Network; expiresAt: number; waived: boolean; feeAddress: string | null; quote: Quote; speed?: Speed; /** Only in the answer to a new quote: the rate of each choice at that moment. */ speeds?: Record<Speed, number>; totalUsd: number | null;
  input: Omit<QuoteInput, "pieces">; pieceBytes: number; pieceType: string; pieces: { size: number; sha256: string }[]; modelSha256: string; payAddress: string | null;
};

export type BoxState = "not_sent" | "sent" | "in_block";
export type Box = { kind: "piece" | "manifest" | "page"; index: number; size: number | null; state: BoxState; txid: string | null; inscriptionId: string | null; height: number | null };
export type EtchStatus = "waiting_for_payment" | "active" | "done" | "final" | "needs_browser" | "rejected" | "cancelled";
export type EtchView = {
  id: string; modelId: string; network: Network; name: string; about: string; prompt: string; status: EtchStatus; speed?: Speed; reason: string | null; stuck: string[]; revision: number | null;
  payAddress: string | null; total: number; minimum: number; expiresAt: number; createdAt: number; updatedAt: number;
  pieces: Box[]; manifest: Box & { json: Manifest | null }; page: Box;
  transactions: { id: string; kind: string; state: string; txid: string; height: number | null }[];
  pageUrl: string | null; runUrl: string | null; explorerUrl: string;
};

export type GalleryItem = {
  id: string; name: string; about: string; prompt: string; network: Network; repo: string | null; createdAt: number; pieces: number; bytesBefore: number | null; bytes: number | null;
  params: number | null; bitsPerParameter: number | null; heights: { first: number | null; last: number | null }; pageId: string | null; manifestId: string; pageUrl: string | null; runUrl: string | null;
};
export type Gallery = { items: GalleryItem[]; next: number | null };
export type Token = { live: boolean; address: string | null; message: string; ticker: string; holderMin: number };
export type Candidate = { model: string; url: string; votes: number; weight: number };
export type Votes = {
  tokenLive: boolean; holderMin: number;
  round: { id: string; title: string; closesAt: number; open: boolean; candidates: Candidate[] } | null;
  last: { id: string; title: string; closedAt: number; candidates: Candidate[] } | null;
};
export type Challenge = { message: string; nonce: string; expiresAt: number };
export type HolderSession = { holderSession: string; wallet: string; balance: number; expiresAt: number };
