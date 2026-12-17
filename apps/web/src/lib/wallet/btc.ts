// Bitcoin wallets, through the APIs that they inject. Each one only gives two addresses and sends a normal payment.
// Docs, read on 2026-12-17: docs.xverse.app/sats-connect, docs.unisat.io, docs.leather.io. sats-connect is not used:
// it adds a validation library and a wallet picker to three calls.
import type { Network } from "../types";

export type WalletId = "xverse" | "unisat" | "leather";
export type Connected = { ordinals: string; payment: string };
export interface BtcWallet {
  id: WalletId; name: string; url: string;
  installed(): boolean;
  connect(n: Network): Promise<Connected>;
  /** Returns the txid, or null when the wallet gives none (a multisig account only proposes a payment). */
  send(to: string, satoshis: number, n: Network): Promise<string | null>;
}
export class WalletError extends Error {
  constructor(public code: "rejected" | "missing" | "network" | "address" | "failed", message: string) {
    super(message);
  }
}
type Rpc = { request(method: string, params?: unknown): Promise<{ result?: any; error?: { code?: number; message?: string } }> };
type Unisat = {
  requestAccounts(): Promise<string[]>; getChain?(): Promise<{ enum: string }>; switchChain?(c: string): Promise<{ enum: string }>;
  sendBitcoin(to: string, satoshis: number, o?: object): Promise<string>;
};
const win = () => globalThis as unknown as { XverseProviders?: { BitcoinProvider?: Rpc }; unisat?: Unisat; LeatherProvider?: Rpc };

function problem(e: unknown): WalletError {
  if (e instanceof WalletError) return e;
  const x = ((e as { error?: unknown })?.error ?? e) as { code?: number; message?: string } | undefined;
  const message = typeof x?.message === "string" ? x.message.slice(0, 200) : "The wallet gave no reason.";
  // 4001 is the common code. Xverse uses -32000.
  if (x?.code === 4001 || x?.code === -32000 || /reject|cancel|denied/i.test(message)) return new WalletError("rejected", "You closed the request in the wallet. Nothing was sent.");
  return new WalletError("failed", message);
}
async function rpc(p: Rpc | undefined, method: string, params?: unknown) {
  if (!p) throw new WalletError("missing", "This wallet is not in your browser.");
  try {
    const r = await p.request(method, params);
    if (r?.error) throw r;
    return r?.result ?? null;
  } catch (e) {
    throw problem(e);
  }
}
const sameTx = (t: unknown) => (typeof t === "string" && /^[0-9a-f]{64}$/i.test(t) ? t.toLowerCase() : null);
const pick = (list: any, test: (a: any) => boolean): string => {
  const a = Array.isArray(list) ? list.find(test) : null;
  if (typeof a?.address !== "string") throw new WalletError("address", "The wallet did not give a Bitcoin address. Type your addresses instead.");
  return a.address;
};
const XVERSE: Record<Network, string> = { mainnet: "Mainnet", testnet4: "Testnet4", signet: "Signet", regtest: "Regtest" };
const UNISAT: Partial<Record<Network, string>> = { mainnet: "BITCOIN_MAINNET", testnet4: "BITCOIN_TESTNET4", signet: "BITCOIN_SIGNET" };

const xverse: BtcWallet = {
  id: "xverse", name: "Xverse", url: "https://www.xverse.app/download",
  installed: () => !!win().XverseProviders?.BitcoinProvider,
  async connect(n) {
    const p = win().XverseProviders?.BitcoinProvider;
    let r = await rpc(p, "wallet_connect", { addresses: ["ordinals", "payment"], message: "Etch a Model asks for the two addresses of this job.", network: XVERSE[n] });
    if (await xverseNetwork(p) !== XVERSE[n]) {
      await rpc(p, "wallet_changeNetwork", { name: XVERSE[n] });
      r = await rpc(p, "wallet_getAccount", null);
    }
    return { ordinals: pick(r?.addresses, (a) => a?.purpose === "ordinals"), payment: pick(r?.addresses, (a) => a?.purpose === "payment") };
  },
  async send(to, satoshis, n) {
    const p = win().XverseProviders?.BitcoinProvider;
    if (await xverseNetwork(p) !== XVERSE[n]) throw new WalletError("network", `Xverse is on another network. Change it to ${XVERSE[n]} and try again.`);
    return sameTx((await rpc(p, "sendTransfer", { recipients: [{ address: to, amount: satoshis }] }))?.txid);
  },
};
const xverseNetwork = async (p: Rpc | undefined) => (await rpc(p, "wallet_getNetwork", null))?.bitcoin?.name as string | undefined;

async function unisatOn(n: Network): Promise<Unisat> {
  const u = win().unisat;
  if (!u) throw new WalletError("missing", "This wallet is not in your browser.");
  const want = UNISAT[n];
  if (!want || !u.getChain || !u.switchChain) throw new WalletError("network", "This version of UniSat does not know this network. Update it, or type your addresses.");
  if ((await u.getChain()).enum !== want && (await u.switchChain(want)).enum !== want) throw new WalletError("network", "UniSat is on another network.");
  return u;
}
const unisat: BtcWallet = {
  id: "unisat", name: "UniSat", url: "https://unisat.io/download",
  installed: () => !!win().unisat,
  async connect(n) {
    try {
      const u = win().unisat;
      if (!u) throw new WalletError("missing", "This wallet is not in your browser.");
      await u.requestAccounts();
      const [a] = await (await unisatOn(n)).requestAccounts(); // the address changes with the chain
      const address = pick([{ address: a }], () => true);
      return { ordinals: address, payment: address };
    } catch (e) {
      throw problem(e);
    }
  },
  async send(to, satoshis, n) {
    try {
      return sameTx(await (await unisatOn(n)).sendBitcoin(to, satoshis));
    } catch (e) {
      throw problem(e);
    }
  },
};
const leather: BtcWallet = {
  id: "leather", name: "Leather", url: "https://leather.io/wallet",
  installed: () => !!win().LeatherProvider,
  async connect(n) {
    const r = await rpc(win().LeatherProvider, "getAddresses", { chains: ["bitcoin"], network: n });
    return { ordinals: pick(r?.addresses, (a) => a?.symbol === "BTC" && a?.type === "p2tr"), payment: pick(r?.addresses, (a) => a?.symbol === "BTC" && a?.type === "p2wpkh") };
  },
  async send(to, satoshis, n) {
    return sameTx((await rpc(win().LeatherProvider, "sendTransfer", { recipients: [{ address: to, amount: String(satoshis) }], network: n }))?.txid);
  },
};
export const btcWallets: BtcWallet[] = [xverse, unisat, leather];
