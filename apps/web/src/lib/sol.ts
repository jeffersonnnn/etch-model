// Pay with SOL: the visitor's own wallet sends a plain SOL transfer to a swap service, and the service sends native BTC
// to the one-time address of this etch. Off by default. See docs/PAY-WITH-SOL.md.
// The order is always: check the quote, simulate, save, then open the wallet.
import { ApiError, type Fetch } from "./api";

export type SolState = "waiting" | "seen" | "short" | "swapping" | "sent" | "refunded" | "failed" | "expired";
export type SolView = {
  id: string; state: SolState; deposit: string;
  /** `sol` is the exact amount as text, with 9 decimals. */
  lamports: number; sol: string; minLamports: number; btcOut: number; payAddress: string; refundTo: string; refundFee: number; usdIn: number; usdOut: number; seconds: number;
  payBy: number; deadline: number; refundDue: boolean; refundedLamports: number | null; refundReason: string | null; btcTxid: string | null; stale: boolean; checkedAt: number;
};
/** What this browser knows about its own payment. `asked`: the wallet was opened, so a payment can exist. */
export type SolRec = { view: SolView; wallet: string; asked?: number; signature?: string };
export type SolSender = { name: string; connect(): Promise<{ address: string; send(tx: Uint8Array): Promise<string> }> };
export class SolError extends Error {
  constructor(public code: "rejected" | "unknown" | "late" | "mismatch" | "asked" | "storage" | "wallet", message: string) {
    super(message);
  }
}

// ---------------------------------------------------------------- base58 and the transaction

const ABC = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export function base58(b: Uint8Array): string {
  let n = 0n, s = "";
  for (const x of b) n = n * 256n + BigInt(x);
  for (; n > 0n; n /= 58n) s = ABC[Number(n % 58n)] + s;
  for (const x of b) { if (x) break; s = `1${s}`; }
  return s;
}
/** 32 bytes: an address or a blockhash. */
export function key32(s: string): Uint8Array {
  let n = 0n;
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s)) throw new Error("a Solana address is not valid");
  for (const c of s) n = n * 58n + BigInt(ABC.indexOf(c));
  const b = new Uint8Array(32);
  for (let i = 31; i >= 0; i--, n >>= 8n) b[i] = Number(n & 255n);
  if (n || base58(b) !== s) throw new Error("a Solana address is not valid");
  return b;
}
/** An unsigned legacy transaction with one System Program transfer, and nothing else. */
export function transfer(from: string, to: string, lamports: number, blockhash: string): Uint8Array {
  if (!Number.isSafeInteger(lamports) || lamports <= 0 || from === to) throw new Error("the transfer is not valid");
  const b = new Uint8Array(215);
  b[0] = 1; // one signature, empty
  b.set([1, 0, 1, 3], 65);
  b.set(key32(from), 69);
  b.set(key32(to), 101); // then 32 zero bytes: the System Program
  b.set(key32(blockhash), 165);
  b.set([1, 2, 2, 0, 1, 12, 2, 0, 0, 0], 197);
  new DataView(b.buffer).setBigUint64(207, BigInt(lamports), true);
  return b;
}
const EMPTY = "1".repeat(32);
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));

// ---------------------------------------------------------------- wallets

type Account = { address: string; chains?: readonly string[] };
type Standard = { name: string; chains?: readonly string[]; accounts: readonly Account[]; features: Record<string, any> };
const SEND = "solana:signAndSendTransaction";
const CHAIN = "solana:mainnet";
const found = new Map<string, Standard>();
let listening = false;
/** Wallets that can send a transaction (Wallet Standard). Call it once early: a wallet can register late. */
export function solSenders(): SolSender[] {
  if (!listening && typeof window !== "undefined") {
    listening = true;
    const register = (...w: Standard[]) => {
      for (const x of w) if (x?.features?.[SEND] && x.features["standard:connect"] && (x.chains ?? [CHAIN]).includes(CHAIN)) found.set(x.name, x);
      return () => undefined;
    };
    window.addEventListener("wallet-standard:register-wallet", (e) => (e as CustomEvent<(api: { register: typeof register }) => void>).detail?.({ register }));
    window.dispatchEvent(new CustomEvent("wallet-standard:app-ready", { detail: { register } }));
  }
  return [...found.values()].map((w) => ({
    name: w.name.slice(0, 40),
    async connect() {
      const r = (await w.features["standard:connect"].connect()) as { accounts?: Account[] };
      const account = r?.accounts?.[0] ?? w.accounts[0];
      if (!account) throw new SolError("wallet", "The wallet gave no account.");
      return {
        address: account.address,
        async send(transaction) {
          const [s] = (await w.features[SEND].signAndSendTransaction({ account, transaction, chain: CHAIN })) as { signature: Uint8Array }[];
          return base58(s!.signature);
        },
      };
    },
  }));
}

// ---------------------------------------------------------------- one payment

export type Keep = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const refused = (e: unknown) => {
  const x = e as { code?: unknown; message?: unknown } | null;
  return x?.code === 4001 || /user (rejected|denied|cancell?ed)|rejected the request/i.test(String(x?.message ?? ""));
};

export class SolPay {
  /** `expect` comes from the recovery file in this browser, not from the server. `sats`: what the address still needs. */
  constructor(private d: { id: string; expect: { payAddress: string; sats: number }; fetch?: Fetch; base?: string; keep?: Keep; now?: () => number }) {}
  private now = () => (this.d.now ?? Date.now)();
  private get keep() { return this.d.keep ?? localStorage; }
  private get name() { return `etch:sol:${this.d.id}`; }
  private paying = false;

  rec(): SolRec | null {
    try { return JSON.parse(this.keep.getItem(this.name) ?? "null") as SolRec | null; } catch { return null; }
  }
  private save(r: SolRec) {
    try { this.keep.setItem(this.name, JSON.stringify(r)); } catch { throw new SolError("storage", "This browser does not keep data, so a SOL payment is not safe here. Pay with Bitcoin."); }
    return r;
  }
  private async call<T>(path: string, body?: unknown): Promise<T> {
    let r: Response;
    try {
      r = await (this.d.fetch ?? ((i, o) => fetch(i, o)))((this.d.base ?? "") + path, {
        ...(body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(45_000),
      });
    } catch {
      throw new ApiError("The server did not answer. Check your connection and try again.", "offline", 0);
    }
    const j = (await r.json().catch(() => null)) as any;
    if (r.ok && j) return j as T;
    throw new ApiError(typeof j?.error === "string" ? j.error : "The server gave an error. Try again.", typeof j?.code === "string" ? j.code : "http", r.status);
  }

  /** False: the feature is off, so show no button. */
  async available(): Promise<boolean> {
    try {
      await this.call(`/api/sol/status/${this.d.id}`);
      return true;
    } catch (e) {
      return e instanceof ApiError && e.code === "no_swap";
    }
  }
  /** Asks for a quote. The refund goes to `wallet`, which is the wallet that pays. */
  async quote(wallet: string): Promise<SolView> {
    const old = this.rec();
    if (old?.asked && !["refunded", "expired"].includes(old.view.state)) throw new SolError("asked", "You already opened your wallet for this payment. Check the state first. Do not pay again.");
    const v = await this.call<SolView>("/api/sol/quote", { id: this.d.id, wallet });
    this.verify(v, wallet);
    this.save({ view: v, wallet });
    return v;
  }
  private verify(v: SolView, wallet: string) {
    const bad = (why: string): never => { throw new SolError("mismatch", `The SOL quote is wrong: ${why}. Nothing was sent.`); };
    if (v.id !== this.d.id) bad("it belongs to another etch");
    if (v.payAddress !== this.d.expect.payAddress) bad("the Bitcoin address is not yours");
    if (v.refundTo !== wallet) bad("the refund address is not your wallet");
    if (!(v.btcOut >= this.d.expect.sats)) bad("it does not cover the price");
    if (!Number.isSafeInteger(v.lamports) || v.lamports <= 0 || v.sol !== `${Math.floor(v.lamports / 1e9)}.${String(v.lamports % 1e9).padStart(9, "0")}`) bad("the SOL amount");
    try { key32(v.deposit); } catch { bad("the deposit address"); }
  }

  /** Simulates the transfer, saves the fact that the wallet opens, then lets the wallet sign and send. */
  async pay(w: { address: string; send(tx: Uint8Array): Promise<string> }): Promise<SolRec> {
    const r = this.rec();
    if (!r) throw new SolError("late", "Ask for a SOL quote first.");
    if (this.paying || r.asked) throw new SolError("asked", "You already opened your wallet for this payment. Check the state first. Do not pay again.");
    if (w.address !== r.wallet) throw new SolError("mismatch", "Your wallet shows another account now. Ask for a new quote, because the refund goes to the account that pays.");
    this.verify(r.view, r.wallet);
    this.paying = true;
    try {
      const { id, deposit, lamports, payBy } = r.view;
      const late = () => { if (this.now() >= payBy) throw new SolError("late", "This SOL quote is too old. Ask for a new one."); };
      late();
      const { blockhash } = await this.call<{ blockhash: string }>("/api/sol/check", { id, deposit, tx: b64(transfer(r.wallet, deposit, lamports, EMPTY)) });
      const tx = transfer(r.wallet, deposit, lamports, blockhash);
      late();
      if (this.rec()?.asked) throw new SolError("asked", "Another tab opened your wallet for this payment. Do not pay again."); // another tab
      const asked = this.save({ ...r, asked: this.now() });
      let signature: string;
      try {
        signature = await w.send(tx);
      } catch (e) {
        if (refused(e)) {
          this.save(r);
          throw new SolError("rejected", "You stopped the payment in your wallet. Nothing was sent.");
        }
        throw new SolError("unknown", "The wallet gave an error, so we do not know if it sent the SOL. Look in your wallet. Do not pay again before the state here is clear.");
      }
      return this.save({ ...asked, signature });
    } finally {
      this.paying = false;
    }
  }

  /** The state now. Poll it each 10 seconds. Null: there is no SOL payment. */
  async status(): Promise<SolView | null> {
    const r = this.rec();
    try {
      const v = await this.call<SolView>(`/api/sol/status/${this.d.id}${r ? `?deposit=${r.view.deposit}` : ""}`);
      const now = this.rec();
      if (now && now.view.deposit === v.deposit) this.save({ ...now, view: { ...v, refundTo: now.wallet } });
      return v;
    } catch (e) {
      if (e instanceof ApiError && e.code === "no_swap") return null;
      throw e;
    }
  }
}

// ---------------------------------------------------------------- words for the page

const sol = (l: number) => (l / 1e9).toFixed(6);
/** One title, one text, and if the visitor may pay. Show them with textContent. `asked`: from the saved record. */
export function solText(v: SolView, asked = false, now = Date.now()): { title: string; text: string; canPay: boolean; end: boolean } {
  const wait = `If the swap does not work, the service starts a refund to ${v.refundTo} after ${new Date(v.deadline).toLocaleTimeString()}.`;
  const t = (title: string, text: string, end = false, canPay = false) => ({ title, text, canPay, end });
  switch (v.state) {
    case "waiting":
      if (asked) return t("Waiting for your SOL", `The swap service does not see your payment yet. Do not pay again. ${wait}`);
      if (now >= v.payBy) return t("This SOL quote is too old", "Do not send SOL to this address now. Ask for a new quote.");
      return t(`Send exactly ${v.sol} SOL`, `Your wallet sends it to ${v.deposit}. The service sends ${v.btcOut} sats to your one-time address. SOL that the swap does not need goes back to your wallet, less a small fee.`, false, true);
    case "expired":
      return asked ? t("No SOL arrived in time", "Look in your wallet. If it sent the SOL, keep this page and the deposit address, and do not pay again. If it did not, ask for a new quote.") : t("This SOL quote is too old", "Do not send SOL to this address now. Ask for a new quote.");
    case "seen": return t("Your SOL arrived", v.refundDue ? `The swap is late. ${wait}` : "The swap starts now.");
    case "swapping": return t("The swap is running", v.refundDue ? `The swap is late. ${wait}` : `It takes about ${Math.ceil(v.seconds / 60)} minutes. Keep this page.`);
    case "short": return t("Too little SOL arrived", `The service needs ${sol(v.minLamports)} SOL or more. ${wait} Do not send the rest.`);
    case "sent": return t("The bitcoin is on its way", v.refundedLamports ? `${sol(v.refundedLamports)} SOL that the swap did not need went back to your wallet.` : "This page goes on when the payment shows at your one-time address.", true);
    case "refunded": return t("Your SOL came back", `The swap did not work. The service sent ${v.refundedLamports ? `${sol(v.refundedLamports)} SOL` : "your SOL, less a small fee,"} to ${v.refundTo}. You can try again, or pay with Bitcoin.`, true);
    case "failed": return t("The swap failed", `The service did not confirm a refund yet. ${wait} Keep this deposit address: ${v.deposit}. Give it to the support of NEAR Intents if no SOL comes back.`);
  }
}
