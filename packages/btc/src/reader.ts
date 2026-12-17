// Reads a model from raw transactions, with no ord server. The bytes are checked, so the API is not trusted.
import { checkPiece, parseInscriptions, type Inscription, type PieceRef } from "./envelope";
import { sha256, bytesToHex } from "./tx";
import type { Manifest } from "./types";

export type ReadOptions = { timeoutMs?: number; fetch?: typeof fetch; onPiece?: (index: number, total: number) => void; parallel?: number };

async function fromAny<T>(bases: string[], path: string, use: (hex: string) => T, o: ReadOptions): Promise<T> {
  const errors: string[] = [];
  for (const base of bases)
    try {
      const r = await (o.fetch ?? fetch)(base + path, { signal: AbortSignal.timeout(o.timeoutMs ?? 30_000) });
      if (!r.ok) throw new Error(`${r.status}`);
      return use(await r.text()); // a wrong answer from one API falls through to the next one
    } catch (e) {
      errors.push(`${base}: ${(e as Error).message}`);
    }
  throw new Error(`cannot read ${path}: ${errors.join(" | ")}`);
}
/** Reads one inscription by id (`<txid>i<n>`). With `ref`, checks the size and SHA-256 too. */
export function readInscription(id: string, bases: string[], o: ReadOptions & { ref?: PieceRef } = {}): Promise<Inscription> {
  const m = /^([0-9a-f]{64})i(\d+)$/.exec(id);
  if (!m) throw new Error(`${id} is not an inscription id`);
  return fromAny(bases, `/tx/${m[1]}/hex`, (hex) => {
    if (o.ref) return checkPiece(hex, o.ref);
    const found = parseInscriptions(hex).find((i) => i.id === id);
    if (!found) throw new Error("the transaction does not hold this inscription");
    return found;
  }, o);
}
/** Reads the manifest and every piece, checks each hash and the hash of the complete model. */
export async function readModel(manifestId: string, bases: string[], o: ReadOptions = {}): Promise<{ manifest: Manifest; bytes: Uint8Array }> {
  const manifest = JSON.parse(new TextDecoder().decode((await readInscription(manifestId, bases, o)).body)) as Manifest;
  if (manifest?.p !== "etch-model" || manifest.v !== 1 || !Array.isArray(manifest.pieces)) throw new Error("this inscription is not an Etch a Model manifest");
  const parts: Uint8Array[] = new Array(manifest.pieces.length);
  let next = 0;
  let done = 0;
  await Promise.all(Array.from({ length: Math.min(o.parallel ?? 3, parts.length) }, async () => {
    while (next < parts.length) {
      const i = next++;
      parts[i] = (await readInscription(manifest.pieces[i]!.id, bases, { ...o, ref: manifest.pieces[i]! })).body;
      o.onPiece?.(++done, parts.length);
    }
  }));
  const bytes = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let at = 0;
  for (const p of parts) bytes.set(p, at), (at += p.length);
  if (bytes.length !== manifest.size || bytesToHex(sha256(bytes)) !== manifest.sha256) throw new Error("the complete model does not match the manifest");
  return { manifest, bytes };
}
