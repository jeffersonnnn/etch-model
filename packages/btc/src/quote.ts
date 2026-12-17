import { envelopeScriptLen, MAX_PIECE_BYTES, type ContentSpec } from "./envelope";
import type { Speed } from "./fees";
import { addressToScript, dustLimit, type Network } from "./network";
import { utf8, vsizeOf, weightOf } from "./tx";
import type { Line, Manifest, PageTemplate, PieceInfo, Quote, Sats } from "./types";

export const PAGE_TOKEN = "{{ETCH_MANIFEST}}";
export const MANIFEST_TYPE = "application/json";
export const MAX_TX_WEIGHT = 400_000;
export const KEY_SPEND = [64];
export const P2TR_LEN = 34;
/** Witness item lengths of an envelope spend. */
export const leafSpend = (scriptLen: number) => [64, scriptLen, 33];
export const feeFor = (vsize: number, rate: number): Sats => Math.ceil(vsize * rate - 1e-9);

export type ServiceFeeRule = { percent: number; min: Sats; waived?: boolean };
export const SERVICE_FEE: ServiceFeeRule = { percent: 15, min: 3_000 };
export const serviceFeeFor = (minerFee: Sats, r: ServiceFeeRule = SERVICE_FEE): Sats =>
  r.waived ? 0 : Math.max(r.min, Math.ceil((minerFee * r.percent) / 100));

/** JSON with `<` escaped, so it is safe inside a <script> element. */
export const manifestJson = (m: Manifest) => JSON.stringify(m).replaceAll("<", "\\u003c");
export function makeManifest(pieces: Pick<PieceInfo, "id" | "size" | "sha256">[], modelSha256: string, meta?: unknown): string {
  return manifestJson({
    p: "etch-model",
    v: 1,
    size: pieces.reduce((s, p) => s + p.size, 0),
    sha256: modelSha256,
    pieces: pieces.map(({ id, size, sha256 }) => ({ id, size, sha256 })),
    ...(meta === undefined ? {} : { meta }),
  });
}
export function renderPage(t: PageTemplate, manifest: string): Uint8Array {
  if (!t.template.includes(PAGE_TOKEN)) throw new Error(`the page template must hold ${PAGE_TOKEN}`);
  return utf8(t.template.split(PAGE_TOKEN).join(manifest));
}

export type QuoteInput = {
  network: Network;
  /** sat/vB. Decimals are fine. */
  feeRate: number;
  /** The choice that gave `feeRate`. It does not change the price. Left out for "normal", so old quotes and files stay the same. */
  speed?: Speed;
  pieces: ContentSpec[];
  /** Goes in the manifest: model name, engine id and so on. */
  meta?: unknown;
  page?: PageTemplate | null;
  refundAddress: string;
  ordinalsAddress: string;
  /** Null or a waived rule: no service fee output. */
  feeAddress: string | null;
  serviceFee?: ServiceFeeRule;
  postage?: Sats;
  bufferPercent?: number;
  minBuffer?: Sats;
  now?: number;
  ttlMs?: number;
};

/** Exact price. Sizes come from the same layout that `build` signs (one payment input). */
export function quote(q: QuoteInput): Quote {
  const dummy = "0".repeat(64);
  const manifest = makeManifest(q.pieces.map((p) => ({ size: p.size, id: `${dummy}i0`, sha256: dummy })), dummy, q.meta);
  return quoteSizes({
    ...q,
    manifest: { size: utf8(manifest).length, contentType: MANIFEST_TYPE },
    page: q.page ? { size: renderPage(q.page, manifest).length, contentType: q.page.contentType } : null,
  });
}

/** The same as `quote`, for a caller that knows only the sizes (the server check). */
export function quoteSizes(q: Omit<QuoteInput, "page" | "meta"> & { manifest: ContentSpec; page: ContentSpec | null }): Quote {
  const { network, feeRate } = q;
  if (!(feeRate >= 0.1 && feeRate <= 2000)) throw new Error(`fee rate ${feeRate} is out of range (0.1 to 2000 sat/vB)`);
  if (!q.pieces.length) throw new Error("there are no pieces");
  for (const p of q.pieces) if (!(p.size > 0 && p.size <= MAX_PIECE_BYTES)) throw new Error(`piece size ${p.size} is not 1 to ${MAX_PIECE_BYTES}`);
  const ordLen = addressToScript(q.ordinalsAddress, network).length;
  const refundLen = addressToScript(q.refundAddress, network).length;
  const postage = q.postage ?? 546;
  const dust = dustLimit(addressToScript(q.ordinalsAddress, network));
  if (postage < dust) throw new Error(`postage ${postage} is below the dust limit ${dust} of the ordinals address`);

  const line = (vsize: number): Line => ({ vsize, fee: feeFor(vsize, feeRate) });
  const reveal = (c: ContentSpec): Line => {
    const ins = [leafSpend(envelopeScriptLen(c))];
    if (weightOf(ins, [ordLen]) > MAX_TX_WEIGHT) throw new Error(`content of ${c.size} bytes is over the standard weight limit`);
    return line(vsizeOf(ins, [ordLen]));
  };
  const rule = q.serviceFee ?? SERVICE_FEE;
  const hasFee = !!q.feeAddress && !rule.waived;
  const feeLen = hasFee ? [addressToScript(q.feeAddress!, network).length] : [];
  const lines = {
    fund: line(vsizeOf([KEY_SPEND], [...q.pieces.map(() => P2TR_LEN), ...feeLen, P2TR_LEN])),
    pieces: q.pieces.map(reveal),
    commit: line(vsizeOf([KEY_SPEND], [P2TR_LEN, ...(q.page ? [P2TR_LEN] : []), refundLen])),
    manifest: reveal(q.manifest),
    page: q.page ? reveal(q.page) : null,
  };
  const minerFee = [lines.fund, ...lines.pieces, lines.commit, lines.manifest, ...(lines.page ? [lines.page] : [])].reduce((s, l) => s + l.fee, 0);
  const totalPostage = postage * (q.pieces.length + 1 + (q.page ? 1 : 0));
  const serviceFee = hasFee ? serviceFeeFor(minerFee, rule) : 0;
  const buffer = Math.max(q.minBuffer ?? 1_000, Math.ceil((minerFee * (q.bufferPercent ?? 10)) / 100));
  const minimum = minerFee + totalPostage + serviceFee;
  const createdAt = q.now ?? Date.now();
  return {
    network, feeRate, ...(q.speed ? { speed: q.speed } : {}), lines, minerFee, postage: totalPostage, postagePerInscription: postage, serviceFee, buffer,
    total: minimum + buffer, minimum, createdAt, expiresAt: createdAt + (q.ttlMs ?? 30 * 60_000),
  };
}
