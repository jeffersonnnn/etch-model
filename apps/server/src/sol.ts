// Pay with SOL. A swap provider (NEAR Intents 1Click) takes SOL from the user's own wallet and sends native BTC to the user's one-time address.
// This server holds no coins and no key. It asks for the quote, checks it, stores it and reads the state. See docs/PAY-WITH-SOL.md.
// Off, unless NETWORK=mainnet and SOL_PAY_ENABLE=1.
import { ed25519 } from "@noble/curves/ed25519.js";
import { base58 } from "@scure/base";
import type { Context, Hono } from "hono";
import type { Config } from "./config";
import type { DB } from "./db";
import type { Etches } from "./etch";
import { isWallet } from "./holders";
import { UserError } from "./util";

export const ONE_CLICK = "https://1click.chaindefuser.com";
const SOL = "nep141:sol.omft.near";
const BTC = "nep141:btc.omft.near";
const MINUTE = 60_000;
/** The user signs in this time. A late deposit can be lost, so the time after it is long. */
const SIGN_MS = 5 * MINUTE;
/** The provider starts the refund after this time. */
const DEADLINE_MS = 20 * MINUTE;
/** From the last moment to sign to the refund time: the swap needs about 8 minutes. */
const SWAP_MS = 11 * MINUTE;
/** 1%. It is on the SOL side only: the BTC amount is exact. */
const SLIPPAGE = 100;
const MAX_SWAPS = 20;

type Status = "PENDING_DEPOSIT" | "KNOWN_DEPOSIT_TX" | "INCOMPLETE_DEPOSIT" | "PROCESSING" | "SUCCESS" | "REFUNDED" | "FAILED";
const STATE = { PENDING_DEPOSIT: "waiting", KNOWN_DEPOSIT_TX: "seen", INCOMPLETE_DEPOSIT: "short", PROCESSING: "swapping", SUCCESS: "sent", REFUNDED: "refunded", FAILED: "failed" } as const;
type Row = {
  deposit: string; quote_id: string; wallet: string; pay_address: string; lamports: number; min_lamports: number; btc_out: number; usd_in: number; usd_out: number; refund_fee: number; seconds: number;
  created: number; pay_by: number; deadline: number; raw: string; status: Status; detail: string; checked: number;
};
type Detail = { refunded?: number; reason?: string; btcTxid?: string };
export type SolDeps = {
  cfg: Config; db: DB; now: () => number; fetch: typeof fetch; etches: Pick<Etches, "readQuote" | "utxos">; log: (s: string) => void;
  body: (c: Context<any>, max?: number) => Promise<any>; take: (c: Context<any>, group: string, max: number, ms?: number) => void; id: (c: Context<any>) => string;
};

// ---------------------------------------------------------------- the one transaction that we accept

/** An unsigned legacy transaction with one System Program transfer. The web builds the same bytes in lib/sol.ts. */
export function transferBytes(from: string, to: string, lamports: number, blockhash: Uint8Array): Uint8Array {
  const b = Buffer.alloc(215);
  b[0] = 1; // one signature, empty
  b.set([1, 0, 1, 3], 65);
  b.set(base58.decode(from), 69);
  b.set(base58.decode(to), 101); // then 32 zero bytes: the System Program
  b.set(blockhash, 165);
  b.set([1, 2, 2, 0, 1, 12, 2, 0, 0, 0], 197);
  b.writeBigUInt64LE(BigInt(lamports), 207);
  return new Uint8Array(b);
}
const HASH_AT = 165;

const int = (v: unknown): number => {
  const n = typeof v === "string" && /^\d{1,16}$/.test(v) ? Number(v) : NaN;
  if (!Number.isSafeInteger(n)) throw new Error("an amount is not valid");
  return n;
};
const solText = (l: number) => `${Math.floor(l / 1e9)}.${String(l % 1e9).padStart(9, "0")}`;
const short = (a: string) => `${a.slice(0, 4)}...${a.slice(-4)}`;

export class SolPay {
  private busy = new Map<string, Promise<unknown>>();
  /** Null: it is on. */
  readonly off: string | null;
  constructor(private d: SolDeps) {
    this.off = !d.cfg.solPay ? "Pay with SOL is not open." : (d.cfg.chainOff ?? (d.cfg.solanaRpc ? null : "Pay with SOL is not open. The Solana connection is not set."));
    if (!this.off)
      // No link to `quotes`: an unpaid quote goes away after 48 hours, and the proof of a swap must stay.
      d.db.exec(`CREATE TABLE IF NOT EXISTS sol_swaps (
        deposit TEXT PRIMARY KEY, quote_id TEXT NOT NULL, wallet TEXT NOT NULL, pay_address TEXT NOT NULL, lamports INTEGER NOT NULL, min_lamports INTEGER NOT NULL, btc_out INTEGER NOT NULL,
        usd_in REAL NOT NULL, usd_out REAL NOT NULL, refund_fee INTEGER NOT NULL, seconds INTEGER NOT NULL, created INTEGER NOT NULL, pay_by INTEGER NOT NULL, deadline INTEGER NOT NULL,
        raw TEXT NOT NULL, status TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '{}', checked INTEGER NOT NULL);
        CREATE INDEX IF NOT EXISTS sol_swaps_quote ON sol_swaps(quote_id);`);
  }
  private need() {
    if (this.off) throw new UserError(404, this.off, "sol_off");
  }
  /** One request at a time for one etch, so two clicks never give two deposit addresses. */
  private async locked<T>(id: string, fn: () => Promise<T>): Promise<T> {
    const p = (this.busy.get(id) ?? Promise.resolve()).catch(() => undefined).then(fn);
    this.busy.set(id, p);
    try {
      return await p;
    } finally {
      if (this.busy.get(id) === p) this.busy.delete(id);
    }
  }
  private rows = (id: string) => this.d.db.query<Row, [string]>("SELECT * FROM sol_swaps WHERE quote_id = ? ORDER BY created DESC, rowid DESC").all(id);

  private async call(path: string, init?: RequestInit): Promise<{ status: number; j: any }> {
    try {
      const r = await this.d.fetch(ONE_CLICK + path, { ...init, signal: AbortSignal.timeout(20_000) });
      if (r.status >= 500 || r.status === 429 || r.status === 401) throw new Error(`HTTP ${r.status}`);
      return { status: r.status, j: await r.json() };
    } catch (e) {
      this.d.log(`sol: the provider did not answer: ${(e as Error).message.slice(0, 120)}`);
      throw new UserError(502, "The swap service does not answer now. Nothing was charged. Try again later, or pay with Bitcoin.", "sol_down");
    }
  }

  quote = (id: string, wallet: unknown) => (this.need(), this.locked(id, () => this.makeQuote(id, wallet)));
  private async makeQuote(id: string, wallet: unknown) {
    const { cfg, etches, now } = this.d;
    const q = etches.readQuote(id);
    if (!q.payAddress) throw new UserError(409, "Save and check your recovery file first.", "no_address");
    let onCurve = false;
    try {
      onCurve = isWallet(wallet) && !!ed25519.Point.fromBytes(base58.decode(wallet));
    } catch {
      /* a program address has no key, so a refund there could be lost */
    }
    if (!onCurve) throw new UserError(400, "This is not a Solana wallet address.", "bad_wallet");
    const w = wallet as string;

    // An old swap first: never two payments for one etch.
    for (const r of this.rows(id)) {
      const s = await this.refresh(r, true);
      if (["KNOWN_DEPOSIT_TX", "PROCESSING", "SUCCESS"].includes(s.status) || (s.status === "INCOMPLETE_DEPOSIT" && s.wallet === w)) throw new UserError(409, "A SOL payment for this etch is on its way. Do not pay again.", "sol_running");
      if (s.status === "PENDING_DEPOSIT" && s.wallet === w && now() < s.pay_by - MINUTE) return this.view(s, true);
    }
    if (this.rows(id).length >= MAX_SWAPS) throw new UserError(429, "There are too many SOL quotes for this etch. Pay with Bitcoin, or make a new price.", "rate_limited");

    const { payment } = await etches.utxos(q.payAddress);
    if (payment.state === "ok" || payment.state === "over") throw new UserError(409, "This etch is already paid.", "paid");
    const t = now();
    const deadline = Math.min(t + DEADLINE_MS, q.expiresAt);
    if (deadline - t < SIGN_MS + SWAP_MS) throw new UserError(410, "This price ends too soon for a SOL payment. Ask for a new price.", "expired");
    const sats = Math.max(q.quote.total - payment.received, payment.missing);
    const ask = {
      dry: false, swapType: "EXACT_OUTPUT", slippageTolerance: SLIPPAGE, originAsset: SOL, depositType: "ORIGIN_CHAIN", destinationAsset: BTC, amount: String(sats),
      refundTo: w, refundType: "ORIGIN_CHAIN", recipient: q.payAddress, recipientType: "DESTINATION_CHAIN", deadline: new Date(deadline).toISOString(), quoteWaitingTimeMs: 3000,
    };
    const { status, j } = await this.call("/v0/quote", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(ask) });
    if (status !== 200 && status !== 201) {
      const why = typeof j?.message === "string" ? j.message.slice(0, 200) : `HTTP ${status}`;
      this.d.log(`sol ${id}: no quote: ${why}`);
      if (/too low|minimum/i.test(why)) throw new UserError(409, "This amount is too small for a SOL payment. Pay with Bitcoin.", "sol_small");
      throw new UserError(409, "The swap service gives no price for this payment now. Pay with Bitcoin, or try again later.", "sol_no_quote");
    }
    const row = this.accept(id, j, ask, sats, t, deadline);
    this.d.db.query(`INSERT INTO sol_swaps (deposit, quote_id, wallet, pay_address, lamports, min_lamports, btc_out, usd_in, usd_out, refund_fee, seconds, created, pay_by, deadline, raw, status, checked)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(row.deposit, id, w, q.payAddress, row.lamports, row.min_lamports, row.btc_out, row.usd_in, row.usd_out, row.refund_fee, row.seconds, t, row.pay_by, row.deadline, row.raw, row.status, t);
    return this.view(row, true);
  }
  /** Nothing from the provider is shown before it agrees with what we asked. */
  private accept(id: string, j: any, ask: Record<string, unknown>, sats: number, t: number, deadline: number): Row {
    const refuse = (why: string): never => {
      this.d.log(`sol ${id}: the quote was refused: ${why}`);
      throw new UserError(502, "The swap service gave a wrong quote. Nothing was charged. Pay with Bitcoin, or try again later.", "sol_bad_quote");
    };
    // The whole answer is stored with its signature. The signature is not checked: on 2026-12-17 the provider's own SDK refused its live dry quotes.
    const { quote: x, quoteRequest: r } = j ?? {};
    if (!x || !r) return refuse("it is empty");
    for (const k of Object.keys(ask)) if (k === "deadline" ? Date.parse(r[k]) !== deadline : r[k] !== ask[k]) refuse(`${k} is not what we asked`);
    if (r.appFees?.length || x.depositMemo) refuse("an extra fee or a memo");
    if (!isWallet(x.depositAddress) || x.depositAddress === ask.refundTo || /^1+$/.test(x.depositAddress)) refuse("the deposit address");
    const time = (v: unknown) => (v === undefined ? deadline : Date.parse(String(v)));
    let row!: Row;
    try {
      row = {
        deposit: x.depositAddress, quote_id: id, wallet: String(ask.refundTo), pay_address: String(ask.recipient), lamports: int(x.amountIn), min_lamports: int(x.minAmountIn), btc_out: int(x.minAmountOut),
        usd_in: Number(x.amountInUsd), usd_out: Number(x.amountOutUsd), refund_fee: int(x.refundFee ?? "0"), seconds: Number(x.timeEstimate) || 0,
        created: t, pay_by: Math.min(t + SIGN_MS, time(x.timeWhenInactive) - SWAP_MS, time(x.deadline) - SWAP_MS), deadline, raw: JSON.stringify(j), status: "PENDING_DEPOSIT", detail: "{}", checked: t,
      };
    } catch (e) {
      refuse((e as Error).message);
    }
    if (row.btc_out < sats || int(x.amountOut) < sats) refuse("the output does not cover the total");
    if (row.lamports < row.min_lamports || row.min_lamports <= row.refund_fee) refuse("the SOL amount");
    if (!(row.pay_by > t + MINUTE)) refuse("the time is too short");
    if (!(row.usd_out > 0 && row.usd_in <= row.usd_out * 1.1 + 2)) refuse(`the cost is too high: ${row.usd_in} for ${row.usd_out}`);
    if (row.seconds * 1000 > SWAP_MS) refuse("the swap takes too long");
    return row;
  }

  /** Reads the state from the provider. `must`: no answer is an error. If not, the last known state stays. */
  private async refresh(r: Row, must = false): Promise<Row & { stale?: boolean }> {
    if (r.status === "SUCCESS" || r.status === "REFUNDED" || (!must && this.d.now() - r.checked < 5000)) return r;
    try {
      const { status, j } = await this.call(`/v0/status?depositAddress=${encodeURIComponent(r.deposit)}`);
      if (status !== 200 || !Object.hasOwn(STATE, j?.status)) throw new UserError(502, "The swap service gave a wrong answer. Try again.", "sol_down");
      const s = j.swapDetails ?? {};
      const d: Detail = {};
      if (/^\d{1,16}$/.test(s.refundedAmount ?? "") && Number(s.refundedAmount) > 0) d.refunded = Number(s.refundedAmount);
      if (typeof s.refundReason === "string") d.reason = s.refundReason.slice(0, 80);
      const tx = s.destinationChainTxHashes?.[0]?.hash;
      if (typeof tx === "string" && /^[0-9a-f]{64}$/i.test(tx)) d.btcTxid = tx.toLowerCase();
      const next = { ...r, status: j.status as Status, detail: JSON.stringify(d), checked: this.d.now() };
      this.d.db.query("UPDATE sol_swaps SET status = ?, detail = ?, checked = ? WHERE deposit = ?").run(next.status, next.detail, next.checked, r.deposit);
      return next;
    } catch (e) {
      if (must) throw e;
      return { ...r, stale: true };
    }
  }
  async status(id: string, deposit?: string) {
    this.need();
    const all = this.rows(id);
    const r = deposit ? all.find((x) => x.deposit === deposit) : (all.find((x) => x.status !== "PENDING_DEPOSIT") ?? all[0]);
    if (!r) throw new UserError(404, "There is no SOL payment for this etch.", "no_swap");
    return this.view(await this.refresh(r), false);
  }
  private view(r: Row & { stale?: boolean }, owner: boolean) {
    const t = this.d.now();
    const d = JSON.parse(r.detail) as Detail;
    const state = r.status === "PENDING_DEPOSIT" && t > r.deadline ? ("expired" as const) : STATE[r.status];
    return {
      id: r.quote_id, state, deposit: r.deposit, lamports: r.lamports, sol: solText(r.lamports), minLamports: r.min_lamports, btcOut: r.btc_out, payAddress: r.pay_address,
      // The etch link is public, so only the caller who gave the wallet gets it back in full.
      refundTo: owner ? r.wallet : short(r.wallet), refundFee: r.refund_fee, usdIn: r.usd_in, usdOut: r.usd_out, seconds: r.seconds, payBy: r.pay_by, deadline: r.deadline,
      refundDue: t > r.deadline && ["seen", "short", "swapping", "failed"].includes(state), refundedLamports: d.refunded ?? null, refundReason: d.reason ?? null, btcTxid: d.btcTxid ?? null,
      stale: !!r.stale, checkedAt: r.checked,
    };
  }

  /** Simulates the user's transaction before the wallet opens. It accepts only the stored transfer, so it is no open RPC. */
  async check(id: string, deposit: unknown, tx: unknown) {
    this.need();
    let r = this.rows(id).find((x) => x.deposit === deposit);
    if (!r) throw new UserError(404, "There is no SOL payment for this etch.", "no_swap");
    if (this.d.now() >= r.pay_by) throw new UserError(410, "This SOL quote is too old. Ask for a new one.", "expired");
    const b = typeof tx === "string" && tx.length < 400 ? new Uint8Array(Buffer.from(tx, "base64")) : new Uint8Array();
    if (b.length !== 215 || !Buffer.from(b).equals(Buffer.from(transferBytes(r.wallet, r.deposit, r.lamports, b.slice(HASH_AT, HASH_AT + 32))))) throw new UserError(400, "This is not the transfer of this quote.", "bad_tx");
    r = await this.refresh(r, true);
    if (r.status !== "PENDING_DEPOSIT") throw new UserError(409, "A SOL payment for this etch is on its way. Do not pay again.", "sol_running");
    const { payment } = await this.d.etches.utxos(r.pay_address);
    if (payment.state === "ok" || payment.state === "over") throw new UserError(409, "This etch is already paid.", "paid");
    let v: any;
    try {
      const a = await this.d.fetch(this.d.cfg.solanaRpc!, {
        method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(15_000),
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "simulateTransaction", params: [Buffer.from(b).toString("base64"), { encoding: "base64", sigVerify: false, replaceRecentBlockhash: true, commitment: "confirmed" }] }),
      });
      v = ((await a.json()) as any)?.result?.value;
      if (!v || !("err" in v)) throw new Error("no result");
    } catch {
      throw new UserError(502, "We can not test the transaction now. Nothing was sent. Try again.", "sol_rpc");
    }
    if (v.err !== null) {
      const e = JSON.stringify(v.err);
      if (/AccountNotFound|InsufficientFunds|"Custom":1\b/.test(e)) throw new UserError(409, `This wallet does not have enough SOL. It needs ${solText(r.lamports)} SOL and a small network fee.`, "sol_funds");
      this.d.log(`sol ${id}: the test failed: ${e.slice(0, 200)}`);
      throw new UserError(409, "The test of the transaction failed. Nothing was sent.", "sol_test");
    }
    const hash = v.replacementBlockhash?.blockhash;
    if (!isWallet(hash)) throw new UserError(502, "We can not test the transaction now. Nothing was sent. Try again.", "sol_rpc");
    return { ok: true, blockhash: hash };
  }
}

export function solRoutes(app: Hono<any>, d: SolDeps) {
  const s = new SolPay(d);
  app.post("/api/sol/quote", async (c) => {
    d.take(c, "sol", 20);
    const b = await d.body(c);
    return c.json(await s.quote(typeof b.id === "string" ? b.id : "", b.wallet), 201);
  });
  app.post("/api/sol/check", async (c) => {
    d.take(c, "solcheck", 60);
    const b = await d.body(c);
    return c.json(await s.check(typeof b.id === "string" ? b.id : "", b.deposit, b.tx));
  });
  app.get("/api/sol/status/:id", async (c) => (d.take(c, "solstatus", 1200), c.json(await s.status(d.id(c), c.req.query("deposit")))));
}
