// Minimal segwit transaction codec, sizes and the BIP341 signature hash.
// No node-only module is used here: this file runs in a browser.
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, concatBytes, hexToBytes } from "@noble/hashes/utils.js";

export { bytesToHex, concatBytes, hexToBytes, sha256 };
export type Outpoint = { txid: string; vout: number };
export type TxIn = Outpoint & { sequence: number; witness: Uint8Array[]; scriptSig?: Uint8Array };
export type TxOut = { script: Uint8Array; value: number };
export type Tx = { version: number; inputs: TxIn[]; outputs: TxOut[]; locktime: number };

/** Every tx signals RBF. */
export const SEQUENCE = 0xfffffffd;

const te = new TextEncoder();
export const utf8 = (s: string) => te.encode(s);
export const sha256hex = (b: Uint8Array) => bytesToHex(sha256(b));
export const sha256d = (b: Uint8Array) => sha256(sha256(b));
const reverseHex = (h: string) => bytesToHex(hexToBytes(h).reverse());

export const varintLen = (n: number) => (n < 0xfd ? 1 : n <= 0xffff ? 3 : 5);
export function varint(n: number): Uint8Array {
  if (n < 0xfd) return Uint8Array.of(n);
  if (n <= 0xffff) return Uint8Array.of(0xfd, n & 255, n >> 8);
  return concatBytes(Uint8Array.of(0xfe), u32(n));
}
function u32(n: number): Uint8Array {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setUint32(0, n >>> 0, true);
  return b;
}
function u64(n: number): Uint8Array {
  if (!Number.isSafeInteger(n) || n < 0) throw new Error(`bad amount ${n}`);
  const b = new Uint8Array(8);
  new DataView(b.buffer).setBigUint64(0, BigInt(n), true);
  return b;
}
const outpointBytes = (o: Outpoint) => concatBytes(hexToBytes(o.txid).reverse(), u32(o.vout));
const outBytes = (o: TxOut) => concatBytes(u64(o.value), varint(o.script.length), o.script);

export function serialize(tx: Tx, withWitness = true): Uint8Array {
  const wit = withWitness && tx.inputs.some((i) => i.witness.length > 0);
  const p: Uint8Array[] = [u32(tx.version)];
  if (wit) p.push(Uint8Array.of(0, 1));
  p.push(varint(tx.inputs.length));
  for (const i of tx.inputs) {
    const sig = i.scriptSig ?? new Uint8Array();
    p.push(outpointBytes(i), varint(sig.length), sig, u32(i.sequence));
  }
  p.push(varint(tx.outputs.length), ...tx.outputs.map(outBytes));
  if (wit)
    for (const i of tx.inputs) {
      p.push(varint(i.witness.length));
      for (const w of i.witness) p.push(varint(w.length), w);
    }
  p.push(u32(tx.locktime));
  return concatBytes(...p);
}

export function parseTx(raw: string | Uint8Array): Tx {
  const b = typeof raw === "string" ? hexToBytes(raw.trim()) : raw;
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let o = 0;
  const take = (n: number) => {
    if (n < 0 || o + n > b.length) throw new Error("transaction is cut short");
    return b.subarray(o, (o += n));
  };
  const r32 = () => {
    take(4);
    return dv.getUint32(o - 4, true);
  };
  const vi = (): number => {
    const x = take(1)[0]!;
    if (x < 0xfd) return x;
    if (x === 0xfd) return (take(2), dv.getUint16(o - 2, true));
    if (x === 0xfe) return r32();
    throw new Error("varint is too large");
  };
  const version = r32();
  const segwit = b[o] === 0 && b[o + 1] === 1;
  if (segwit) o += 2;
  const inputs: TxIn[] = [];
  for (let n = vi(); n > 0; n--) {
    const txid = bytesToHex(take(32).slice().reverse());
    const vout = r32();
    const scriptSig = take(vi());
    inputs.push({ txid, vout, scriptSig, sequence: r32(), witness: [] });
  }
  const outputs: TxOut[] = [];
  for (let n = vi(); n > 0; n--) {
    take(8);
    const value = Number(dv.getBigUint64(o - 8, true));
    outputs.push({ value, script: take(vi()) });
  }
  if (segwit)
    for (const i of inputs) for (let n = vi(); n > 0; n--) i.witness.push(take(vi()));
  const locktime = r32();
  if (o !== b.length) throw new Error("extra bytes after the transaction");
  return { version, inputs, outputs, locktime };
}

export const txidOf = (tx: Tx) => bytesToHex(sha256d(serialize(tx, false)).reverse());
export const toHex = (tx: Tx) => bytesToHex(serialize(tx));

/** Weight from lengths only: the witness item lengths per input, the script length per output. */
export function weightOf(ins: number[][], outs: number[]): number {
  const base =
    4 + varintLen(ins.length) + 41 * ins.length + varintLen(outs.length) + outs.reduce((s, l) => s + 8 + varintLen(l) + l, 0) + 4;
  const wit = 2 + ins.reduce((s, w) => s + varintLen(w.length) + w.reduce((t, l) => t + varintLen(l) + l, 0), 0);
  return base * 4 + wit;
}
export const vsizeOf = (ins: number[][], outs: number[]) => Math.ceil(weightOf(ins, outs) / 4);
export const txWeight = (tx: Tx) => serialize(tx, false).length * 3 + serialize(tx).length;
export const txVsize = (tx: Tx) => Math.ceil(txWeight(tx) / 4);

export function taggedHash(tag: string, ...msg: Uint8Array[]): Uint8Array {
  const t = sha256(utf8(tag));
  return sha256(concatBytes(t, t, ...msg));
}
export const leafHash = (script: Uint8Array) => taggedHash("TapLeaf", Uint8Array.of(0xc0), varint(script.length), script);

/** BIP341 signature hash, SIGHASH_DEFAULT. `prevouts` has one entry for each input, in order. */
export function sighash(tx: Tx, index: number, prevouts: TxOut[], leaf?: Uint8Array): Uint8Array {
  if (prevouts.length !== tx.inputs.length) throw new Error("one prevout for each input is necessary");
  const parts = [
    Uint8Array.of(0, 0), // epoch, SIGHASH_DEFAULT
    u32(tx.version),
    u32(tx.locktime),
    sha256(concatBytes(...tx.inputs.map(outpointBytes))),
    sha256(concatBytes(...prevouts.map((p) => u64(p.value)))),
    sha256(concatBytes(...prevouts.map((p) => concatBytes(varint(p.script.length), p.script)))),
    sha256(concatBytes(...tx.inputs.map((i) => u32(i.sequence)))),
    sha256(concatBytes(...tx.outputs.map(outBytes))),
    Uint8Array.of(leaf ? 2 : 0),
    u32(index),
  ];
  if (leaf) parts.push(leaf, Uint8Array.of(0), u32(0xffffffff));
  return taggedHash("TapSighash", ...parts);
}
