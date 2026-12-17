// Token holders: a signed message, the balance on Solana, sessions and votes.
import { ed25519 } from "@noble/curves/ed25519.js";
import { base58 } from "@scure/base";
import { randomBytes } from "node:crypto";
import type { Config } from "./config";
import type { DB, RoundRow, VoteRow } from "./db";
import { newId, sha256, UserError } from "./util";

const CHALLENGE_MS = 10 * 60_000;
const SESSION_MS = 24 * 3600_000;
const PROGRAMS = ["TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"];
export const isWallet = (s: unknown): s is string => {
  try {
    return typeof s === "string" && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s) && base58.decode(s).length === 32;
  } catch {
    return false;
  }
};
function signatureBytes(s: unknown): Uint8Array | null {
  if (typeof s !== "string" || s.length > 200) return null;
  try {
    const b = base58.decode(s);
    if (b.length === 64) return b;
  } catch {
    /* maybe base64 */
  }
  const b = Buffer.from(s, "base64");
  return b.length === 64 ? b : null;
}
const iso = (t: number) => new Date(t).toISOString();

export class Holders {
  constructor(private d: { cfg: Config; db: DB; now: () => number; fetch: typeof fetch; log: (s: string) => void }) {}
  private closing = false;
  get live() {
    return !!this.d.cfg.tokenMint;
  }
  token() {
    const { tokenMint, holderMin } = this.d.cfg;
    return { live: this.live, address: tokenMint, message: tokenMint ? `Contract address: ${tokenMint}` : "Contract address: not live yet", ticker: "$ETCH", holderMin };
  }
  private need(wallet?: unknown) {
    if (!this.live) throw new UserError(409, "The token is not live yet.", "token_not_live");
    if (!this.d.cfg.solanaRpc) throw new UserError(503, "We can not read token balances now.", "no_rpc");
    if (wallet !== undefined && !isWallet(wallet)) throw new UserError(400, "This is not a Solana wallet address.", "bad_wallet");
  }

  /** Whole tokens in this wallet. The filter is the mint, so the RPC reads the token program that owns the mint: Token or Token-2022. */
  async balance(wallet: string): Promise<number> {
    const fail = () => new UserError(502, "We can not read your token balance now. Try again.", "rpc_down");
    let j: any;
    try {
      const r = await this.d.fetch(this.d.cfg.solanaRpc!, {
        method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(10_000),
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getTokenAccountsByOwner", params: [wallet, { mint: this.d.cfg.tokenMint }, { encoding: "jsonParsed", commitment: "confirmed" }] }),
      });
      j = await r.json();
    } catch {
      throw fail();
    }
    if (!Array.isArray(j?.result?.value)) throw fail();
    let raw = 0n;
    let decimals = 0;
    for (const a of j.result.value) {
      const info = a?.account?.data?.parsed?.info;
      if (!PROGRAMS.includes(a?.account?.owner) || info?.mint !== this.d.cfg.tokenMint || info?.owner !== wallet) continue;
      if (!/^\d+$/.test(info.tokenAmount?.amount ?? "")) throw fail();
      raw += BigInt(info.tokenAmount.amount);
      decimals = info.tokenAmount.decimals;
    }
    return Number(raw / 10n ** BigInt(decimals));
  }
  private async enough(wallet: string): Promise<number> {
    const b = await this.balance(wallet);
    if (b < this.d.cfg.holderMin) throw new UserError(403, `This wallet holds ${b.toLocaleString("en")} $ETCH. You need ${this.d.cfg.holderMin.toLocaleString("en")}.`, "not_holder");
    return b;
  }

  // ---- signed messages

  private ask(wallet: string, purpose: string, lines: string[]) {
    const now = this.d.now();
    const nonce = randomBytes(16).toString("hex");
    const expires = now + CHALLENGE_MS;
    const message = [`${new URL(this.d.cfg.publicUrl).host} asks you to sign this message.`, "", ...lines, "", `Wallet: ${wallet}`, `Nonce: ${nonce}`, `Issued: ${iso(now)}`, `Expires: ${iso(expires)}`, "", "This is not a transaction. It costs nothing."].join("\n");
    this.d.db.query("INSERT INTO nonces (nonce, wallet, purpose, message, expires) VALUES (?,?,?,?,?)").run(nonce, wallet, purpose, message, expires);
    return { message, nonce, expiresAt: expires };
  }
  /** Finds the challenge that this signature signs, and uses it up. It works one time. */
  private use(wallet: string, purpose: string, signature: unknown, nonce: unknown) {
    const sig = signatureBytes(signature);
    if (!sig) throw new UserError(400, "The signature is not valid.", "bad_signature");
    const open = this.d.db.query<{ nonce: string; message: string }, [string, string, number, string | null]>(
      "SELECT nonce, message FROM nonces WHERE wallet = ?1 AND purpose = ?2 AND used = 0 AND expires > ?3 AND (?4 IS NULL OR nonce = ?4) ORDER BY expires DESC LIMIT 10",
    ).all(wallet, purpose, this.d.now(), typeof nonce === "string" ? nonce : null);
    const key = base58.decode(wallet);
    const hit = open.find((n) => {
      try {
        return ed25519.verify(sig, new TextEncoder().encode(n.message), key, { zip215: false });
      } catch {
        return false;
      }
    });
    if (!hit) throw new UserError(401, "The signature does not match an open request. Ask for a new message and sign it.", "bad_signature");
    if (this.d.db.query("UPDATE nonces SET used = 1 WHERE nonce = ? AND used = 0").run(hit.nonce).changes !== 1) throw new UserError(401, "This signature was used before.", "replay");
  }

  // ---- holder session

  challenge(wallet: unknown) {
    this.need(wallet);
    return this.ask(wallet as string, "holder", ["Purpose: show that this wallet holds $ETCH."]);
  }
  async verify(b: { wallet?: unknown; signature?: unknown; nonce?: unknown }) {
    this.need(b.wallet);
    const wallet = b.wallet as string;
    this.use(wallet, "holder", b.signature, b.nonce);
    const balance = await this.enough(wallet);
    const session = randomBytes(32).toString("hex");
    const expiresAt = this.d.now() + SESSION_MS;
    this.d.db.query("INSERT INTO sessions (hash, wallet, expires) VALUES (?,?,?)").run(sha256(session), wallet, expiresAt);
    return { holderSession: session, wallet, balance, expiresAt, waived: true };
  }
  /** The wallet of a session, after a new look at its balance. Null: no session was sent. */
  async holderOf(session: unknown): Promise<string | null> {
    if (session === undefined || session === null || session === "") return null;
    this.need();
    const s = typeof session === "string" ? this.d.db.query<{ wallet: string }, [string, number]>("SELECT wallet FROM sessions WHERE hash = ? AND expires > ?").get(sha256(session), this.d.now()) : null;
    if (!s) throw new UserError(401, "Your holder session ended. Connect your wallet again.", "session_ended");
    await this.enough(s.wallet);
    return s.wallet;
  }

  // ---- votes

  private round = () => this.d.db.query<RoundRow, []>("SELECT * FROM rounds WHERE closed IS NULL ORDER BY opened DESC LIMIT 1").get();
  private candidates = (id: string) => this.d.db.query<{ repo: string }, [string]>("SELECT repo FROM candidates WHERE round_id = ? ORDER BY pos").all(id).map((c) => c.repo);
  private tally(id: string, field: "balance" | "final") {
    const t = this.d.db.query<{ choice: string; votes: number; weight: number }, [string]>(`SELECT choice, count(*) votes, coalesce(sum(${field}), 0) weight FROM votes WHERE round_id = ? ${field === "final" ? "AND final > 0" : ""} GROUP BY choice`).all(id);
    return this.candidates(id).map((repo) => ({ model: repo, url: `https://huggingface.co/${repo}`, votes: t.find((x) => x.choice === repo)?.votes ?? 0, weight: t.find((x) => x.choice === repo)?.weight ?? 0 }));
  }
  votes() {
    const r = this.round();
    const last = this.d.db.query<RoundRow, []>("SELECT * FROM rounds WHERE closed IS NOT NULL ORDER BY closed DESC LIMIT 1").get();
    return {
      tokenLive: this.live, holderMin: this.d.cfg.holderMin,
      round: r ? { id: r.id, title: r.title, openedAt: r.opened, closesAt: r.closes, open: this.d.now() < r.closes, candidates: this.tally(r.id, "balance") } : null,
      last: last ? { id: last.id, title: last.title, closedAt: last.closed, candidates: JSON.parse(last.result ?? "[]") } : null,
    };
  }
  private openRound(id: unknown, choice: unknown) {
    const r = this.round();
    if (!r || r.id !== id || this.d.now() >= r.closes) throw new UserError(409, "This vote is not open.", "round_closed");
    if (typeof choice !== "string" || !this.candidates(r.id).includes(choice)) throw new UserError(400, "This model is not in the vote.", "bad_choice");
    return { r, choice };
  }
  voteChallenge(b: { wallet?: unknown; round?: unknown; choice?: unknown }) {
    this.need(b.wallet);
    const { r, choice } = this.openRound(b.round, b.choice);
    return this.ask(b.wallet as string, `vote:${r.id}:${choice}`, [`Vote round: ${r.title} (${r.id})`, `My choice: ${choice}`]);
  }
  async vote(b: { wallet?: unknown; round?: unknown; choice?: unknown; signature?: unknown; nonce?: unknown }) {
    this.need(b.wallet);
    const wallet = b.wallet as string;
    const { r, choice } = this.openRound(b.round, b.choice);
    this.use(wallet, `vote:${r.id}:${choice}`, b.signature, b.nonce);
    const balance = await this.enough(wallet);
    this.openRound(r.id, choice); // the round can close while we read the balance
    this.d.db.query("INSERT INTO votes (round_id, wallet, choice, balance, at) VALUES (?,?,?,?,?) ON CONFLICT(round_id, wallet) DO UPDATE SET choice = excluded.choice, balance = excluded.balance, at = excluded.at").run(r.id, wallet, choice, balance, this.d.now());
    return { voted: choice, weight: balance, ...this.votes() };
  }
  open(title: string, days: number, repos: string[]) {
    if (this.round()) throw new Error("a round is open already");
    if (!(days > 0 && days <= 60) || repos.length < 2 || new Set(repos).size !== repos.length) throw new Error("give 2 or more different models and 1 to 60 days");
    const id = newId().slice(0, 12);
    const t = this.d.now();
    this.d.db.transaction(() => {
      this.d.db.query("INSERT INTO rounds (id, title, opened, closes) VALUES (?,?,?,?)").run(id, title, t, t + days * 86400_000);
      repos.forEach((x, i) => this.d.db.query("INSERT INTO candidates (round_id, pos, repo) VALUES (?,?,?)").run(id, i, x));
    })();
    return id;
  }
  endNow = () => this.d.db.query("UPDATE rounds SET closes = min(closes, ?) WHERE closed IS NULL").run(this.d.now()).changes;
  /** At the end every balance is read again, and the new balance is the final weight. Below the limit the vote counts zero. It continues after a restart. */
  async closeDue() {
    const r = this.round();
    if (this.closing || !r || this.d.now() < r.closes) return;
    this.closing = true;
    try {
      const votes = this.d.db.query<VoteRow, [string]>("SELECT * FROM votes WHERE round_id = ? AND final IS NULL").all(r.id);
      if (votes.length) this.need();
      for (const v of votes) {
        const b = await this.balance(v.wallet);
        this.d.db.query("UPDATE votes SET final = ? WHERE round_id = ? AND wallet = ?").run(b >= this.d.cfg.holderMin ? b : 0, r.id, v.wallet);
      }
      this.d.db.query("UPDATE rounds SET closed = ?, result = ? WHERE id = ?").run(this.d.now(), JSON.stringify(this.tally(r.id, "final")), r.id);
      this.d.log(`round ${r.id}: closed`);
    } catch (e) {
      this.d.log(`round ${r.id}: ${(e as Error).message} The close starts again later.`);
    } finally {
      this.closing = false;
    }
  }
}
