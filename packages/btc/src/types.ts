import type { ContentSpec, PieceRef } from "./envelope";
import type { Speed } from "./fees";
import type { Network } from "./network";

export type Sats = number;
export type Utxo = { txid: string; vout: number; value: Sats; confirmed: boolean };

/** What happens to an outpoint in the best chain or the mempool. */
export type Spend = { spent: false } | { spent: true; txid: string; confirmed: false } | { spent: true; txid: string; confirmed: true; height: number; blockHash: string };
export interface ChainSource {
  tipHeight(): Promise<number>;
  /** An outpoint that nobody knows is `{ spent: false }`. */
  outspend(txid: string, vout: number): Promise<Spend>;
  /** Unspent outputs, the mempool included. */
  utxos(address: string): Promise<Utxo[]>;
  txHex(txid: string): Promise<string | null>;
  broadcast(hex: string): Promise<string>;
  /** sat/vB that a replacement must add for its own size. Core 30+ asks for 0.1, older nodes for 1. */
  incrementalRate?(): Promise<number>;
  /** True when payments came to this address and every one of them is spent, as one API sees it. */
  emptied?(address: string): Promise<boolean>;
}

export type Line = { vsize: number; fee: Sats };
export type Quote = {
  network: Network;
  feeRate: number;
  /** What the user picked. Not there: "normal". */
  speed?: Speed;
  lines: { fund: Line; pieces: Line[]; commit: Line; manifest: Line; page: Line | null };
  minerFee: Sats;
  /** Sats that stay on the user's inscriptions. */
  postage: Sats;
  postagePerInscription: Sats;
  serviceFee: Sats;
  /** Returned to the refund address when it is not used. */
  buffer: Sats;
  /** What the user pays. */
  total: Sats;
  /** The smallest payment that still finishes the job (total without the buffer). */
  minimum: Sats;
  createdAt: number;
  expiresAt: number;
};

export type StepKind = "fund" | "piece" | "split" | "commit" | "manifest" | "page";
export type StepInput = { txid: string; vout: number; value: Sats };
export type Step = {
  id: string;
  kind: StepKind;
  /** Piece number, for `piece` steps. */
  index?: number;
  txid: string;
  hex: string;
  vsize: number;
  fee: Sats;
  inputs: StepInput[];
  /** Steps that must be known to the network (mempool or block) before this one is sent. */
  after: string[];
  /** Steps that must be in a block before this one is sent. */
  confirmed: string[];
};
/** A transaction that a later revision replaced. Witness data is removed. */
export type OldTx = Pick<Step, "id" | "kind" | "index" | "txid" | "vsize" | "fee" | "inputs"> & { stripped: string };

export type PieceInfo = ContentSpec & PieceRef & { leafHash: string };
export type Manifest = { p: "etch-model"; v: 1; size: number; sha256: string; pieces: PieceRef[]; meta?: unknown };

/** Everything the server needs. It holds no key. */
export type Job = {
  v: 1;
  /** The payment address is also the job id. */
  id: string;
  rev: number;
  network: Network;
  /** One-time public key, x-only hex. */
  pubkey: string;
  refundAddress: string;
  ordinalsAddress: string;
  feeAddress: string | null;
  quote: Quote;
  pieces: PieceInfo[];
  manifest: PieceInfo;
  page: PieceInfo | null;
  /** The broadcast plan, in order. */
  steps: Step[];
  old: OldTx[];
};

/** `template` must hold PAGE_TOKEN once or more. Each one becomes the manifest JSON. */
export type PageTemplate = { contentType: string; template: string };
export type RecoveryFile = {
  format: "etch-recovery";
  v: 1;
  warning: string;
  network: Network;
  /** ONE-TIME PRIVATE KEY (hex). It controls all sats that are not used yet. */
  key: string;
  payAddress: string;
  refundAddress: string;
  ordinalsAddress: string;
  feeAddress: string | null;
  quote: Quote;
  pieces: (ContentSpec & { sha256: string; leafHash: string })[];
  modelSha256: string;
  meta?: unknown;
  page: PageTemplate | null;
  createdAt: number;
  /** Leaf hashes of replaced manifest and page commits, so a refund can still find those outputs. */
  oldLeaves?: string[];
  /** Null until the payment is seen and `build` signs the job. */
  job: Job | null;
};
