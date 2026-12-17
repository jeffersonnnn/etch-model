// A small in-memory chain: first-seen spends, blocks, reorgs. It checks signatures' txids, not policy.
import { scriptToAddress, type Network } from "../src/network";
import { parseTx, sha256hex, txidOf, utf8, type Tx } from "../src/tx";
import type { ChainSource, Spend, Utxo } from "../src/types";

export class FakeChain implements ChainSource {
  txs = new Map<string, { tx: Tx; hex: string; height: number | null }>();
  height = 100;
  sent: string[] = [];
  fail: ((txid: string) => string | null) | null = null;
  constructor(public network: Network = "regtest") {}
  pay(script: Uint8Array, value: number, confirmed = true): Utxo {
    const tx: Tx = { version: 2, locktime: 0, inputs: [{ txid: sha256hex(utf8(`${Math.random()}`)), vout: 0, sequence: 0, witness: [] }], outputs: [{ script, value }] };
    const txid = txidOf(tx);
    this.txs.set(txid, { tx, hex: "", height: confirmed ? this.height : null });
    return { txid, vout: 0, value, confirmed };
  }
  mine(only?: string[]) {
    this.height++;
    for (const [id, t] of this.txs) if (t.height === null && (!only || only.includes(id))) t.height = this.height;
  }
  reorg(depth: number) {
    for (const t of this.txs.values()) if (t.height !== null && t.height > this.height - depth) t.height = null;
    this.height -= depth;
  }
  drop = (txid: string) => void this.txs.delete(txid);
  private spender(txid: string, vout: number) {
    for (const [id, t] of this.txs) if (t.tx.inputs.some((i) => i.txid === txid && i.vout === vout)) return { id, t };
    return null;
  }
  tipHeight = async () => this.height;
  outspend = async (txid: string, vout: number): Promise<Spend> => {
    const s = this.spender(txid, vout);
    if (!s) return { spent: false };
    return s.t.height === null ? { spent: true, txid: s.id, confirmed: false } : { spent: true, txid: s.id, confirmed: true, height: s.t.height, blockHash: `h${s.t.height}` };
  };
  utxos = async (address: string): Promise<Utxo[]> =>
    [...this.txs].flatMap(([txid, t]) =>
      t.tx.outputs.flatMap((o, vout) => (scriptToAddress(o.script, this.network) === address && !this.spender(txid, vout) ? [{ txid, vout, value: o.value, confirmed: t.height !== null }] : [])),
    );
  txHex = async (txid: string) => this.txs.get(txid)?.hex ?? null;
  broadcast = async (hex: string) => {
    const tx = parseTx(hex);
    const id = txidOf(tx);
    const f = this.fail?.(id);
    if (f) throw new Error(f);
    if (this.txs.has(id)) throw new Error("txn-already-in-mempool");
    for (const i of tx.inputs) {
      if (!this.txs.get(i.txid)?.tx.outputs[i.vout]) throw new Error("bad-txns-inputs-missingorspent");
      const s = this.spender(i.txid, i.vout);
      if (s?.t.height != null) throw new Error("bad-txns-inputs-missingorspent");
      if (s) this.evict(s.id);
    }
    this.txs.set(id, { tx, hex, height: null });
    this.sent.push(id);
    return id;
  };
  private evict(id: string) {
    this.txs.delete(id);
    for (const [k, t] of [...this.txs]) if (t.tx.inputs.some((i) => i.txid === id)) this.evict(k);
  }
}
