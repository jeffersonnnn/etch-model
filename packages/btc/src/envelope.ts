// The ord envelope: build the tapscript, and read inscriptions back from a raw transaction.
import { concatBytes, parseTx, sha256hex, txidOf, utf8, type Tx } from "./tx";

export const MAX_PIECE_BYTES = 395_000;
const CHUNK = 520;
const ORD = utf8("ord");
const TAG_CONTENT_TYPE = 1;
const TAG_CONTENT_ENCODING = 9;

export type ContentSpec = { size: number; contentType: string; contentEncoding?: string };
export type Content = { body: Uint8Array; contentType: string; contentEncoding?: string };
export type Inscription = { id: string; contentType: string | null; contentEncoding: string | null; body: Uint8Array; input: number };

function push(data: Uint8Array): Uint8Array {
  const n = data.length;
  if (n > CHUNK) throw new Error("a push is more than 520 bytes");
  if (n === 0) return Uint8Array.of(0);
  if (n <= 75) return concatBytes(Uint8Array.of(n), data);
  if (n <= 255) return concatBytes(Uint8Array.of(0x4c, n), data);
  return concatBytes(Uint8Array.of(0x4d, n & 255, n >> 8), data);
}
const pushLen = (n: number) => n + (n <= 75 ? 1 : n <= 255 ? 2 : 3);

/** `<key> OP_CHECKSIG OP_FALSE OP_IF "ord" 1 <type> [9 <encoding>] 0 <body...> OP_ENDIF` */
export function envelopeScript(xonly: Uint8Array, c: Content): Uint8Array {
  if (xonly.length !== 32) throw new Error("x-only key must be 32 bytes");
  const p = [push(xonly), Uint8Array.of(0xac, 0x00, 0x63), push(ORD), push(Uint8Array.of(TAG_CONTENT_TYPE)), push(utf8(c.contentType))];
  if (c.contentEncoding) p.push(push(Uint8Array.of(TAG_CONTENT_ENCODING)), push(utf8(c.contentEncoding)));
  p.push(Uint8Array.of(0));
  for (let i = 0; i < c.body.length; i += CHUNK) p.push(push(c.body.subarray(i, i + CHUNK)));
  p.push(Uint8Array.of(0x68));
  return concatBytes(...p);
}
/** Length of `envelopeScript` without the body, so a server can quote from sizes only. */
export function envelopeScriptLen(c: ContentSpec): number {
  const full = Math.floor(c.size / CHUNK);
  const rest = c.size % CHUNK;
  return (
    33 + 3 + 4 + 2 + pushLen(utf8(c.contentType).length) + (c.contentEncoding ? 2 + pushLen(utf8(c.contentEncoding).length) : 0) +
    1 + full * pushLen(CHUNK) + (rest ? pushLen(rest) : 0) + 1
  );
}

type Op = { code: number; data?: Uint8Array };
function decodeScript(s: Uint8Array): Op[] | null {
  const ops: Op[] = [];
  for (let o = 0; o < s.length; ) {
    const code = s[o++]!;
    let n = -1;
    if (code <= 75) n = code;
    else if (code === 0x4c) n = s[o++] ?? NaN;
    else if (code === 0x4d) (n = s[o]! | (s[o + 1]! << 8)), (o += 2);
    else if (code === 0x4e) (n = s[o]! + s[o + 1]! * 2 ** 8 + s[o + 2]! * 2 ** 16 + s[o + 3]! * 2 ** 24), (o += 4);
    if (n === -1) ops.push({ code });
    else {
      if (!(o + n <= s.length)) return null;
      ops.push({ code, data: s.subarray(o, o + n) });
      o += n;
    }
  }
  return ops;
}
const same = (a: Uint8Array | undefined, b: Uint8Array) => !!a && a.length === b.length && a.every((x, i) => x === b[i]);

/** The tapscript of a script path spend, or null. */
export function tapscriptOf(witness: Uint8Array[]): Uint8Array | null {
  const w = witness.length > 1 && witness[witness.length - 1]![0] === 0x50 ? witness.slice(0, -1) : witness;
  return w.length >= 2 ? w[w.length - 2]! : null;
}

/** All inscriptions in a raw transaction. The txid is computed from the bytes, so the ids are safe to trust. */
export function parseInscriptions(raw: string | Uint8Array | Tx): Inscription[] {
  const tx = typeof raw === "string" || raw instanceof Uint8Array ? parseTx(raw) : raw;
  const txid = txidOf(tx);
  const out: Inscription[] = [];
  tx.inputs.forEach((input, index) => {
    const script = tapscriptOf(input.witness);
    const ops = script && decodeScript(script);
    if (!ops) return;
    for (let i = 0; i + 2 < ops.length; i++) {
      if (!(ops[i]!.code === 0 && ops[i + 1]!.code === 0x63 && same(ops[i + 2]!.data, ORD))) continue;
      let j = i + 3;
      const fields = new Map<number, Uint8Array[]>();
      const body: Uint8Array[] = [];
      let inBody = false;
      let ok = false;
      for (; j < ops.length; j++) {
        const op = ops[j]!;
        if (op.code === 0x68) {
          ok = true;
          break;
        }
        const data = op.data ?? (op.code >= 0x51 && op.code <= 0x60 ? Uint8Array.of(op.code - 0x50) : null);
        if (!data) break; // another opcode: not an envelope
        if (inBody) body.push(data);
        else if (data.length === 0) inBody = true;
        else {
          const value = ops[++j]?.data;
          if (!value) break;
          const tag = data.length === 1 ? data[0]! : -1;
          fields.set(tag, [...(fields.get(tag) ?? []), value]);
        }
      }
      if (!ok) continue;
      const text = (tag: number) => (fields.has(tag) ? new TextDecoder().decode(fields.get(tag)![0]) : null);
      out.push({
        id: `${txid}i${out.length}`,
        contentType: text(TAG_CONTENT_TYPE),
        contentEncoding: text(TAG_CONTENT_ENCODING),
        body: concatBytes(...body),
        input: index,
      });
      i = j;
    }
  });
  return out;
}

/** Reads one of our tapscripts. Returns null unless it is exactly `envelopeScript(key, content)`. */
export function parseOwnScript(script: Uint8Array): { xonly: Uint8Array; content: Content } | null {
  if (script[0] !== 32 || script.length < 45) return null;
  const xonly = script.slice(1, 33);
  const fake: Tx = { version: 2, locktime: 0, outputs: [], inputs: [{ txid: "00".repeat(32), vout: 0, sequence: 0, witness: [script, new Uint8Array(33)] }] };
  const found = parseInscriptions(fake);
  const f = found[0];
  if (found.length !== 1 || !f?.contentType) return null;
  const content: Content = { body: f.body, contentType: f.contentType, ...(f.contentEncoding ? { contentEncoding: f.contentEncoding } : {}) };
  return same(envelopeScript(xonly, content), script) ? { xonly, content } : null;
}

export type PieceRef = { id: string; size: number; sha256: string };
/** Finds inscription `ref.id` in a raw tx and checks the txid, the size and the SHA-256. Throws when one is wrong. */
export function checkPiece(rawTxHex: string, ref: PieceRef): Inscription {
  const found = parseInscriptions(rawTxHex).find((i) => i.id === ref.id);
  if (!found) throw new Error(`${ref.id}: the transaction does not hold this inscription`);
  if (found.body.length !== ref.size) throw new Error(`${ref.id}: size ${found.body.length}, expected ${ref.size}`);
  if (sha256hex(found.body) !== ref.sha256) throw new Error(`${ref.id}: SHA-256 is wrong`);
  return found;
}
