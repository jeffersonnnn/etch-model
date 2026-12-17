import { Database } from "bun:sqlite";
import fs from "node:fs";
import path from "node:path";

export type ModelState = "receiving" | "fetching" | "queued" | "pressing" | "ready" | "refused" | "failed";
export type ModelRow = {
  id: string; seq: number; state: ModelState; source: "upload" | "huggingface"; repo: string | null; created: number; updated: number;
  stages: string; rev: string | null; report: string | null; reason: string | null; etch_size: number | null; etch_sha: string | null;
};
export type QuoteRow = {
  id: string; model_id: string; created: number; expires: number; name: string; about: string; prompt: string; ordinals: string; refund: string;
  wallet: string | null; input: string; quote: string; expect: string; pay_address: string | null; /** The last time that sats were at the payment address. */ seen: number | null;
};
export type EtchRow = { id: string; pay_address: string; status: string; report: string; manifest: string; created: number; updated: number; hidden: number };
export type RoundRow = { id: string; title: string; opened: number; closes: number; closed: number | null; result: string | null };
export type VoteRow = { round_id: string; wallet: string; choice: string; balance: number; at: number; final: number | null };

export type DB = Database;
export function openDb(dir: string): DB {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const db = new Database(path.join(dir, "etch.sqlite"), { create: true, strict: true });
  db.exec(`
    PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS models (
      seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE NOT NULL, state TEXT NOT NULL, source TEXT NOT NULL, repo TEXT,
      created INTEGER NOT NULL, updated INTEGER NOT NULL, stages TEXT NOT NULL DEFAULT '[]', report TEXT, reason TEXT, etch_size INTEGER, etch_sha TEXT);
    CREATE INDEX IF NOT EXISTS models_state ON models(state);
    CREATE TABLE IF NOT EXISTS quotes (
      id TEXT PRIMARY KEY, model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE, created INTEGER NOT NULL, expires INTEGER NOT NULL,
      name TEXT NOT NULL, about TEXT NOT NULL, prompt TEXT NOT NULL, ordinals TEXT NOT NULL, refund TEXT NOT NULL, wallet TEXT,
      input TEXT NOT NULL, quote TEXT NOT NULL, expect TEXT NOT NULL, pay_address TEXT UNIQUE);
    CREATE INDEX IF NOT EXISTS quotes_model ON quotes(model_id);
    CREATE TABLE IF NOT EXISTS etches (
      id TEXT PRIMARY KEY REFERENCES quotes(id), pay_address TEXT UNIQUE NOT NULL, status TEXT NOT NULL, report TEXT NOT NULL, manifest TEXT NOT NULL,
      created INTEGER NOT NULL, updated INTEGER NOT NULL, hidden INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS txids (txid TEXT PRIMARY KEY, etch_id TEXT NOT NULL REFERENCES etches(id));
    CREATE TABLE IF NOT EXISTS nonces (nonce TEXT PRIMARY KEY, wallet TEXT NOT NULL, purpose TEXT NOT NULL, message TEXT NOT NULL, expires INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, wallet TEXT NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS rounds (id TEXT PRIMARY KEY, title TEXT NOT NULL, opened INTEGER NOT NULL, closes INTEGER NOT NULL, closed INTEGER, result TEXT);
    CREATE TABLE IF NOT EXISTS candidates (round_id TEXT NOT NULL REFERENCES rounds(id), pos INTEGER NOT NULL, repo TEXT NOT NULL, PRIMARY KEY (round_id, repo));
    CREATE TABLE IF NOT EXISTS votes (
      round_id TEXT NOT NULL, wallet TEXT NOT NULL, choice TEXT NOT NULL, balance INTEGER NOT NULL, at INTEGER NOT NULL, final INTEGER,
      PRIMARY KEY (round_id, wallet), FOREIGN KEY (round_id, choice) REFERENCES candidates(round_id, repo));
  `);
  // rev = repo, file versions and press version. The same rev always gives the same result.
  if (!db.query("SELECT 1 FROM pragma_table_info('models') WHERE name = 'rev'").get()) db.exec("ALTER TABLE models ADD COLUMN rev TEXT");
  if (!db.query("SELECT 1 FROM pragma_table_info('quotes') WHERE name = 'seen'").get()) db.exec("ALTER TABLE quotes ADD COLUMN seen INTEGER");
  db.exec("CREATE INDEX IF NOT EXISTS models_rev ON models(rev)");
  return db;
}
