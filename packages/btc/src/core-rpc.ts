// ChainSource on your own Bitcoin Core 31+ with -txindex and -txospenderindex. Used for regtest.
import { scriptToAddress, type Network } from "./network";
import { parseTx, txidOf } from "./tx";
import type { ChainSource, Spend, Utxo } from "./types";

export class CoreSource implements ChainSource {
  constructor(private url: string, private auth: string, private network: Network) {}
  async rpc<T>(method: string, ...params: unknown[]): Promise<T> {
    const r = await fetch(this.url, {
      method: "POST",
      headers: { authorization: `Basic ${btoa(this.auth)}`, "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "1.0", id: 1, method, params }),
      signal: AbortSignal.timeout(60_000),
    }).catch((e) => {
      throw new Error(`network: ${e.message}`);
    });
    const j = (await r.json()) as { result: T; error: { message: string } | null };
    if (j.error) throw new Error(j.error.message);
    return j.result;
  }
  tipHeight = () => this.rpc<number>("getblockcount");
  async outspend(txid: string, vout: number): Promise<Spend> {
    const [s] = await this.rpc<{ spendingtxid?: string; blockhash?: string }[]>("gettxspendingprevout", [{ txid, vout }]);
    if (!s?.spendingtxid) return { spent: false };
    if (!s.blockhash) return { spent: true, txid: s.spendingtxid, confirmed: false };
    const h = await this.rpc<{ height: number; confirmations: number }>("getblockheader", s.blockhash);
    return h.confirmations < 0 ? { spent: false } : { spent: true, txid: s.spendingtxid, confirmed: true, height: h.height, blockHash: s.blockhash };
  }
  /** Core runs one scantxoutset at a time. */
  private scans: Promise<unknown> = Promise.resolve();
  utxos(address: string): Promise<Utxo[]> {
    const next = this.scans.then(() => this.scan(address), () => this.scan(address));
    this.scans = next;
    return next;
  }
  private async scan(address: string): Promise<Utxo[]> {
    const scan = await this.rpc<{ unspents: { txid: string; vout: number; amount: number }[] }>("scantxoutset", "start", [`addr(${address})`]);
    const found: Utxo[] = scan.unspents.map((u) => ({ txid: u.txid, vout: u.vout, value: Math.round(u.amount * 1e8), confirmed: true }));
    for (const id of await this.rpc<string[]>("getrawmempool")) {
      const tx = parseTx(await this.rpc<string>("getrawtransaction", id));
      tx.outputs.forEach((o, vout) => {
        if (o.script[0] === 0x51 && scriptToAddress(o.script, this.network) === address) found.push({ txid: id, vout, value: o.value, confirmed: false });
      });
    }
    if (!found.length) return [];
    const spent = await this.rpc<{ spendingtxid?: string }[]>("gettxspendingprevout", found.map(({ txid, vout }) => ({ txid, vout })));
    return found.filter((_, i) => !spent[i]!.spendingtxid);
  }
  incrementalRate = async () => Math.round((await this.rpc<{ incrementalfee: number }>("getnetworkinfo")).incrementalfee * 1e8) / 1000;
  txHex = (txid: string) => this.rpc<string>("getrawtransaction", txid).catch(() => null);
  async broadcast(hex: string): Promise<string> {
    await this.rpc("sendrawtransaction", hex, 0);
    return txidOf(parseTx(hex));
  }
  accept = (hexes: string[]) => this.rpc<{ txid: string; allowed?: boolean; vsize?: number; "reject-reason"?: string }[]>("testmempoolaccept", hexes, 0);
}
