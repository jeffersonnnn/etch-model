// Reads a model from the chain. The public APIs come first and our own server comes last. None of them is trusted:
// checkPiece computes the txid and the SHA-256 from the bytes.
import { checkPiece, ESPLORA, parseInscriptions, type Manifest, type Network, type PieceRef } from "@etch/btc";
import type { Fetch } from "./api";

export type Source = { name: string; url: (txid: string) => string };
export type ReadState = "waiting" | "loading" | "ok" | "failed";
export type ReadBox = { kind: "manifest" | "piece"; index: number; size: number | null; id: string; state: ReadState; source: string | null };
export class ReadError extends Error {
  constructor(public kind: "hash" | "network" | "manifest", public box: number | null, message: string) {
    super(message);
  }
}
export function sources(network: Network, apiBase = ""): Source[] {
  const pub = network === "regtest" ? [] : ESPLORA[network].map((b) => ({ name: new URL(b).host, url: (t: string) => `${b}/tx/${t}/hex` }));
  return [...pub, { name: "our copy", url: (t) => `${apiBase}/api/chain/tx/${t}` }];
}
export const isInscriptionId = (s: string) => /^[0-9a-f]{64}i\d{1,4}$/.test(s);

type Options = { fetch?: Fetch; timeoutMs?: number; parallel?: number; signal?: AbortSignal; onBox?: (b: ReadBox, all: ReadBox[]) => void };
const hex = async (b: Uint8Array) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b as BufferSource))].map((x) => x.toString(16).padStart(2, "0")).join("");

export async function readFromChain(manifestId: string, from: Source[], o: Options = {}): Promise<{ manifest: Manifest; bytes: Uint8Array; boxes: ReadBox[] }> {
  if (!isInscriptionId(manifestId)) throw new ReadError("manifest", null, "This is not an inscription id.");
  const f = o.fetch ?? ((i, x) => fetch(i, x));
  const slow = new Set<Source>();
  const boxes: ReadBox[] = [{ kind: "manifest", index: 0, size: null, id: manifestId, state: "waiting", source: null }];
  const set = (b: ReadBox, p: Partial<ReadBox>) => { Object.assign(b, p); o.onBox?.(b, boxes); };

  async function one<T>(b: ReadBox, at: number | null, use: (raw: string) => T): Promise<T> {
    set(b, { state: "loading" });
    let wrong = false;
    const txid = b.id.slice(0, 64);
    for (const s of [...from].sort((x, y) => Number(slow.has(x)) - Number(slow.has(y)))) {
      let raw: string;
      try {
        const limit = AbortSignal.timeout(o.timeoutMs ?? 12_000);
        const r = await f(s.url(txid), { signal: o.signal ? AbortSignal.any([limit, o.signal]) : limit });
        if (!r.ok) { if (r.status !== 404) slow.add(s); continue; }
        raw = (await r.text()).trim();
      } catch {
        if (o.signal?.aborted) throw new ReadError("network", at, "stopped");
        slow.add(s);
        continue;
      }
      try {
        const v = use(raw);
        set(b, { state: "ok", source: s.name });
        return v;
      } catch {
        wrong = true; // wrong bytes from one API: ask the next one
      }
    }
    set(b, { state: "failed" });
    throw new ReadError(wrong ? "hash" : "network", at, wrong ? "The bytes do not match the hash." : "No API has this transaction now.");
  }

  const manifest = await one(boxes[0]!, null, (raw) => {
    const i = parseInscriptions(raw).find((x) => x.id === manifestId);
    if (!i) throw new Error("wrong transaction");
    return i.body;
  }).then((body) => {
    let m: Manifest | null = null;
    try { m = JSON.parse(new TextDecoder().decode(body)) as Manifest; } catch { /* below */ }
    const ok = m?.p === "etch-model" && m.v === 1 && Array.isArray(m.pieces) && m.pieces.length > 0 && m.pieces.length <= 100 && m.size <= 40e6 && m.pieces.every((p: PieceRef) => isInscriptionId(p?.id) && Number.isSafeInteger(p.size) && /^[0-9a-f]{64}$/.test(p.sha256));
    if (!ok) throw new ReadError("manifest", null, "This inscription is not the list of an etched model.");
    return m!;
  });
  boxes.push(...manifest.pieces.map((p, index): ReadBox => ({ kind: "piece", index, size: p.size, id: p.id, state: "waiting", source: null })));
  o.onBox?.(boxes[0]!, boxes);

  const parts: Uint8Array[] = new Array(manifest.pieces.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(o.parallel ?? 3, parts.length) }, async () => {
    for (let i; (i = next++) < parts.length; ) parts[i] = await one(boxes[i + 1]!, i, (raw) => checkPiece(raw, manifest.pieces[i!]!).body);
  }));
  const bytes = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let at = 0;
  for (const p of parts) bytes.set(p, at), (at += p.length);
  if (bytes.length !== manifest.size || (await hex(bytes)) !== manifest.sha256) throw new ReadError("hash", null, "The complete model does not match the list.");
  return { manifest, bytes, boxes };
}
