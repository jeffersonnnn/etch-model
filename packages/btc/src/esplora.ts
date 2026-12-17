import type { Network } from "./network";
import type { ChainSource, Spend, Utxo } from "./types";
import { parseTx, txidOf } from "./tx";

/** Public Esplora APIs. Put your own first. All of them send `access-control-allow-origin: *`. */
export const ESPLORA: Record<Exclude<Network, "regtest">, string[]> = {
  mainnet: ["https://mempool.space/api", "https://blockstream.info/api"],
  testnet4: ["https://mempool.space/testnet4/api", "https://blockstream.info/testnet4/api", "https://mempool.emzy.de/testnet4/api"],
  signet: ["https://mempool.space/signet/api", "https://blockstream.info/signet/api", "https://mempool.emzy.de/signet/api"],
};

type Status = { confirmed: boolean; block_height?: number; block_hash?: string };
export class EsploraSource implements ChainSource {
  private down = new Map<string, number>();
  constructor(public bases: string[], private o: { timeoutMs?: number; downMs?: number; fetch?: typeof fetch } = {}) {
    if (!bases.length) throw new Error("no Esplora URL");
  }
  /** A base that failed goes to the end of the line for a minute. */
  private order() {
    const now = Date.now();
    return [...this.bases].sort((a, b) => Number((this.down.get(a) ?? 0) > now) - Number((this.down.get(b) ?? 0) > now));
  }
  private async call(base: string, path: string, init: RequestInit = {}): Promise<{ status: number; text: string }> {
    try {
      const r = await (this.o.fetch ?? fetch)(base + path, { ...init, signal: AbortSignal.timeout(this.o.timeoutMs ?? 10_000) });
      const text = (await r.text()).trim();
      if (r.status === 429 || r.status >= 500) throw new Error(`${r.status} ${text.slice(0, 200)}`);
      return { status: r.status, text };
    } catch (e) {
      this.down.set(base, Date.now() + (this.o.downMs ?? 60_000));
      throw e;
    }
  }
  private async get(path: string): Promise<string | null> {
    let last: unknown = null;
    let missing = false;
    for (const base of this.order())
      try {
        const r = await this.call(base, path);
        if (r.status === 200) return r.text;
        if (r.status === 404) missing = true;
        else last = new Error(`GET ${base}${path}: ${r.status} ${r.text.slice(0, 200)}`);
      } catch (e) {
        last = e;
      }
    if (missing) return null;
    throw last;
  }
  async tipHeight() {
    return Number(await this.get("/blocks/tip/height"));
  }
  async outspend(txid: string, vout: number): Promise<Spend> {
    const t = await this.get(`/tx/${txid}/outspend/${vout}`);
    const s = t ? (JSON.parse(t) as { spent: boolean; txid?: string; status?: Status }) : null;
    if (!s?.spent || !s.txid) return { spent: false };
    if (s.status?.confirmed) return { spent: true, txid: s.txid, confirmed: true, height: s.status.block_height!, blockHash: s.status.block_hash! };
    return { spent: true, txid: s.txid, confirmed: false };
  }
  async utxos(address: string): Promise<Utxo[]> {
    const t = await this.get(`/address/${address}/utxo`);
    return (t ? (JSON.parse(t) as { txid: string; vout: number; value: number; status: Status }[]) : []).map((u) => ({ txid: u.txid, vout: u.vout, value: u.value, confirmed: u.status.confirmed }));
  }
  txHex(txid: string) {
    return this.get(`/tx/${txid}/hex`);
  }
  /** Sends to every base until one accepts. When all refuse, the error holds the node's reason. */
  async broadcast(hex: string): Promise<string> {
    const errors: string[] = [];
    for (const base of this.order())
      try {
        const r = await this.call(base, "/tx", { method: "POST", body: hex });
        if (r.status === 200) return txidOf(parseTx(hex));
        errors.push(r.text.slice(0, 400));
      } catch (e) {
        errors.push(`network: ${(e as Error).message}`);
      }
    // A node's definite answer counts more than a timeout at another API.
    const answers = errors.filter((e) => !e.startsWith("network:"));
    throw new Error((answers.length ? answers : errors).join(" | "));
  }
}
