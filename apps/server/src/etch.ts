// Quotes, payment watch, signed jobs, progress, chain reads and the gallery.
import fs from "node:fs";
import path from "node:path";
import {
  addressToScript, contentSplit, makeManifest, MAX_PIECE_BYTES, PAGE_TOKEN, parseInscriptions, PAGE_TYPE, pageTemplate, paymentState, quote, SERVICE_FEE, SPEEDS,
  type ChainSource, type Job, type Quote, type QuoteInput, type Speed, type Utxo,
} from "@etch/btc";
import { Broadcaster, FileStore, type JobReport, type PieceReport } from "@etch/btc/server";
import type { Config } from "./config";
import type { DB, EtchRow, ModelRow, QuoteRow } from "./db";
import type { FeeService } from "./fees";
import type { Models } from "./models";
import { cleanText, newId, readUntrusted, sha256, UserError, writeAtomic } from "./util";

const PIECE_TYPE = "application/octet-stream";
type Expect = { modelSha256: string; pieces: { size: number; sha256: string }[] };
type Report = JobReport & { version: 1 };
export type EtchDeps = { cfg: Config; db: DB; now: () => number; chain: ChainSource | null; fees: FeeService; models: Models; log: (s: string) => void; fetch: typeof fetch };
export type QuoteBody = { modelId?: unknown; name?: unknown; about?: unknown; prompt?: unknown; ordinalsAddress?: unknown; refundAddress?: unknown; /** One of SPEEDS. Nothing: normal. */ speed?: unknown };

/** A request with a private key is refused before anything is stored. */
export function holdsKey(v: unknown, depth = 0): boolean {
  if (!v || typeof v !== "object" || depth > 12) return false;
  if (Array.isArray(v)) return v.some((x) => holdsKey(x, depth + 1));
  return Object.entries(v).some(([k, x]) => /^(key|wif|seed|mnemonic|xprv)$|priv(ate)?_?-?key|secret/i.test(k) || (k === "format" && x === "etch-recovery") || holdsKey(x, depth + 1));
}

const S = (v: unknown): string => {
  if (typeof v !== "string") throw new Error("a text is missing");
  return v;
};
const N = (v: unknown): number => {
  if (typeof v !== "number" || !Number.isSafeInteger(v) || v < 0) throw new Error("a number is missing");
  return v;
};
const A = (v: unknown, max: number): any[] => {
  if (!Array.isArray(v) || v.length > max) throw new Error("a list is missing or too long");
  return v;
};
/** Copies the fields that we know, with the right types. Everything else in the body is dropped. */
function readJob(b: any, q: Quote): Job {
  const info = (p: any) => ({ id: S(p?.id), size: N(p.size), sha256: S(p.sha256), leafHash: S(p.leafHash), contentType: S(p.contentType), ...(p.contentEncoding === undefined ? {} : { contentEncoding: S(p.contentEncoding) }) });
  const id = (v: unknown) => {
    if (!/^[a-z][a-z0-9-]{0,40}$/.test(S(v))) throw new Error("a step id is not valid");
    return v as string;
  };
  if (b?.v !== 1) throw new Error("unknown version");
  return {
    v: 1, id: S(b.id), rev: N(b.rev), network: b.network, pubkey: S(b.pubkey), refundAddress: S(b.refundAddress), ordinalsAddress: S(b.ordinalsAddress),
    feeAddress: b.feeAddress === null ? null : S(b.feeAddress), quote: q, pieces: A(b.pieces, 100).map(info), manifest: info(b.manifest), page: b.page ? info(b.page) : null, old: [],
    steps: A(b.steps, 120).map((s) => ({
      id: id(s?.id), kind: s.kind, ...(s.index === undefined ? {} : { index: N(s.index) }), txid: S(s.txid), hex: S(s.hex), vsize: N(s.vsize), fee: N(s.fee),
      inputs: A(s.inputs, 200).map((i) => ({ txid: S(i?.txid), vout: N(i.vout), value: N(i.value) })), after: A(s.after, 120).map(id), confirmed: A(s.confirmed, 120).map(id),
    })),
  };
}

export class Etches {
  private store: FileStore;
  private bc: Broadcaster | null = null;
  private txDir: string;
  private utxoCache = new Map<string, { at: number; u: Promise<Utxo[]> }>();
  private txLoads = new Map<string, Promise<string>>();
  private ticking = false;
  private rounds = 0;
  private looked = new Map<string, number>();
  constructor(private d: EtchDeps) {
    this.store = new FileStore(path.join(d.cfg.data, "jobs"));
    this.txDir = path.join(d.cfg.data, "tx");
    fs.mkdirSync(this.txDir, { recursive: true });
    if (!d.cfg.chainOff && d.chain)
      this.bc = new Broadcaster(d.chain, this.store, { policy: { network: d.cfg.network, feeAddress: d.cfg.feeAddress, maxBytes: d.cfg.maxEtch + 1e6 }, now: d.now, log: d.log });
  }
  get running() {
    return !!this.bc;
  }
  private q = (id: string) => this.d.db.query<QuoteRow, [string]>("SELECT * FROM quotes WHERE id = ?").get(id);
  private e = (id: string) => this.d.db.query<EtchRow, [string]>("SELECT * FROM etches WHERE id = ?").get(id);
  private needChain() {
    if (!this.bc || !this.d.chain) throw new UserError(503, this.d.cfg.chainOff ?? "Etching is not open yet.", "etching_off");
    return { bc: this.bc, chain: this.d.chain };
  }

  // ---------------------------------------------------------------- quote

  /** `wallet` is a holder that the caller checked right now. It pays no service fee. */
  async quote(b: QuoteBody, wallet: string | null) {
    const { cfg, db } = this.d;
    if (cfg.quoteOff) throw new UserError(503, cfg.quoteOff, "etching_off");
    this.needChain();
    const name = cleanText(b.name, "name", 60, { required: true });
    const about = cleanText(b.about, "text about the model", 280, { lines: true });
    const prompt = cleanText(b.prompt, "prompt", 200, { lines: true });
    const address = (v: unknown, what: string) => {
      const a = typeof v === "string" ? v.trim() : "";
      try {
        if (a.length > 100) throw 0;
        addressToScript(a, cfg.network);
      } catch {
        throw new UserError(400, `The ${what} address is not a valid Bitcoin ${cfg.network} address.`, "bad_address");
      }
      return a;
    };
    const ordinalsAddress = address(b.ordinalsAddress, "ordinals");
    const refundAddress = address(b.refundAddress, "refund");
    // Only a name from the list. The rate always comes from our own fee data.
    const speed = b.speed === undefined || b.speed === null ? "normal" : SPEEDS.find((x) => x === b.speed);
    if (!speed) throw new UserError(400, "This speed is not one of our choices. Pick fast, normal or patient.", "bad_speed");
    const m = this.readyModel(b.modelId);
    const fees = await this.d.fees.get();
    if (!fees) throw new UserError(503, "We can not read the Bitcoin fee rates now. Try again in a minute.", "no_fees");

    const raw = fs.readFileSync(this.d.models.file(m.id));
    if (sha256(raw) !== m.etch_sha) throw new UserError(409, "The compressed file is damaged. Compress the model again.", "damaged");
    const pieces = contentSplit(raw, MAX_PIECE_BYTES, PIECE_TYPE);
    const report = JSON.parse(m.report ?? "{}") as { params?: number };
    const now = this.d.now();
    const input: Omit<QuoteInput, "pieces"> = {
      network: cfg.network, feeRate: fees.speeds[speed], ...(speed === "normal" ? {} : { speed }),
      meta: { name, about, prompt, ...(typeof report.params === "number" ? { params: report.params } : {}), engine: cfg.engineId },
      page: { contentType: PAGE_TYPE, template: pageTemplate(name, cfg.engineId!) },
      refundAddress, ordinalsAddress, feeAddress: cfg.feeAddress, serviceFee: { ...SERVICE_FEE, ...(wallet ? { waived: true } : {}) }, now, ttlMs: cfg.quoteMinutes * 60_000,
    };
    const full = quote({ ...input, pieces: pieces.map((p) => ({ size: p.body.length, contentType: p.contentType })) });
    const expect: Expect = { modelSha256: m.etch_sha!, pieces: pieces.map((p) => ({ size: p.body.length, sha256: sha256(p.body) })) };
    const id = newId();
    db.query("INSERT INTO quotes (id, model_id, created, expires, name, about, prompt, ordinals, refund, wallet, input, quote, expect) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)").run(
      id, m.id, now, full.expiresAt, name, about, prompt, ordinalsAddress, refundAddress, wallet, JSON.stringify(input), JSON.stringify(full), JSON.stringify(expect));
    return { ...this.quoteView(this.q(id)!, fees.btcUsd), speeds: fees.speeds };
  }
  private readyModel(id: unknown): ModelRow {
    const m = typeof id === "string" ? this.d.models.get(id) : null;
    if (!m) throw new UserError(404, "This model is not here.", "not_found");
    if (m.state !== "ready") throw new UserError(409, "This model is not compressed yet.", "not_ready");
    return m;
  }
  private quoteView(q: QuoteRow, btcUsd: number | null = null) {
    const input = JSON.parse(q.input) as Omit<QuoteInput, "pieces">;
    const x = JSON.parse(q.expect) as Expect;
    const full = JSON.parse(q.quote) as Quote;
    return {
      id: q.id, modelId: q.model_id, network: full.network, expiresAt: q.expires, waived: q.wallet !== null, feeAddress: full.serviceFee > 0 ? input.feeAddress : null,
      speed: full.speed ?? ("normal" as Speed), quote: full, totalUsd: btcUsd ? Math.round((full.total / 1e8) * btcUsd * 100) / 100 : null,
      // createRecovery({ ...input, pieces: contentSplit(file, pieceBytes, pieceType) }) gives exactly `quote`.
      input, pieceBytes: MAX_PIECE_BYTES, pieceType: PIECE_TYPE, pieces: x.pieces, modelSha256: x.modelSha256, payAddress: q.pay_address,
    };
  }
  readQuote(id: string) {
    const q = this.q(id);
    if (!q) throw new UserError(404, "This quote is not here.", "not_found");
    return this.quoteView(q);
  }
  /** The browser made the one-time key, so only it knows the payment address. One quote has one address. */
  setAddress(id: string, address: unknown) {
    this.needChain();
    const q = this.q(id);
    if (!q) throw new UserError(404, "This quote is not here.", "not_found");
    let script: Uint8Array | null = null;
    try {
      script = addressToScript(String(address), this.d.cfg.network);
    } catch {
      /* below */
    }
    if (typeof address !== "string" || address !== address.toLowerCase() || script?.length !== 34 || script[0] !== 0x51) throw new UserError(400, "The payment address is not valid.", "bad_address");
    if (q.pay_address === address) return { payAddress: address };
    if (q.pay_address) throw new UserError(409, "This quote already has another payment address.", "address_set");
    if (this.d.now() > q.expires) throw new UserError(410, "This quote is too old. Ask for a new one.", "expired");
    try {
      this.d.db.query("UPDATE quotes SET pay_address = ? WHERE id = ? AND pay_address IS NULL").run(address, id);
    } catch {
      throw new UserError(409, "This payment address belongs to another quote.", "address_used");
    }
    return { payAddress: address };
  }
  async utxos(address: string) {
    const { chain } = this.needChain();
    const q = this.d.db.query<QuoteRow, [string]>("SELECT * FROM quotes WHERE pay_address = ?").get(address);
    if (!q) throw new UserError(404, "We do not watch this address.", "not_found");
    const t = this.d.now();
    let c = this.utxoCache.get(address);
    if (!c || t - c.at > 5000) {
      if (this.utxoCache.size > 2000) this.utxoCache.clear();
      this.utxoCache.set(address, (c = { at: t, u: chain.utxos(address) }));
    }
    let utxos: Utxo[];
    try {
      utxos = await c.u;
    } catch {
      this.utxoCache.delete(address);
      throw new UserError(502, "The Bitcoin API did not answer. Your payment is safe. We try again.", "chain_down");
    }
    if (utxos.length) this.d.models.paymentSeen(q.id);
    return { address, quoteId: q.id, utxos, payment: paymentState(JSON.parse(q.quote), utxos, t) };
  }

  // ---------------------------------------------------------------- etch

  /** The largest body that a paid quote can send, or null: not known, not paid, or the chain did not answer. */
  async paidSize(id: string): Promise<number | null> {
    const q = this.q(id);
    if (!q?.pay_address || !this.bc) return null;
    if (!this.e(id) && (await this.utxos(q.pay_address).catch(() => null))?.payment.missing !== 0) return null;
    return (JSON.parse(q.expect) as Expect).pieces.reduce((s, p) => s + p.size, 0) * 2.1 + 2e6;
  }
  async submit(b: any) {
    const { bc, chain } = this.needChain();
    if (holdsKey(b)) throw new UserError(400, "This request holds a private key. We did not keep it. Send only the public job.", "private_key");
    const q = typeof b?.quoteId === "string" ? this.q(b.quoteId) : null;
    if (!q) throw new UserError(404, "This quote is not here.", "not_found");
    const full = JSON.parse(q.quote) as Quote;
    const refuse = (why: string): never => {
      throw new UserError(400, `We did not accept this job: ${why}.`, "job_rejected");
    };
    let job!: Job;
    try {
      job = readJob(b.job, full);
    } catch (e) {
      refuse((e as Error).message);
    }
    // Everything below compares the job with what WE stored, not with what the browser says.
    const x = JSON.parse(q.expect) as Expect;
    const input = JSON.parse(q.input) as QuoteInput;
    if (!Bun.deepEquals(b.job.quote, full)) refuse("the quote is not the one that we gave");
    if (job.ordinalsAddress !== q.ordinals || job.refundAddress !== q.refund) refuse("an address is not the one in the quote");
    if (job.feeAddress !== (full.serviceFee > 0 ? input.feeAddress : null)) refuse("the service fee address is wrong");
    if (q.pay_address && q.pay_address !== job.id) refuse("the payment address is not the one of this quote");
    if (job.pieces.length !== x.pieces.length || job.pieces.some((p, i) => p.size !== x.pieces[i]!.size || p.sha256 !== x.pieces[i]!.sha256 || p.contentType !== PIECE_TYPE || p.contentEncoding !== undefined)) refuse("the pieces are not the compressed model");
    const manifest = makeManifest(job.pieces, x.modelSha256, input.meta);
    if (job.manifest.sha256 !== sha256(manifest) || job.manifest.contentType !== "application/json" || job.manifest.contentEncoding !== undefined) refuse("the manifest is not the one of this quote");
    if (!job.page || job.page.sha256 !== sha256(input.page!.template.split(PAGE_TOKEN).join(manifest)) || job.page.contentType !== PAGE_TYPE || job.page.contentEncoding !== undefined) refuse("the page is not the one of this quote");

    const known = this.e(q.id);
    if (!known) {
      const other = this.d.db.query<{ id: string }, [string]>("SELECT id FROM quotes WHERE pay_address = ?").get(job.id);
      if (other && other.id !== q.id) refuse("the payment address belongs to another quote");
      // The job is large, so it is stored only when its payment is really on the network.
      const fund = job.steps.find((s) => s.kind === "fund");
      let have: Utxo[] = [];
      try {
        have = await chain.utxos(job.id);
      } catch {
        throw new UserError(502, "The Bitcoin API did not answer. Your payment is safe. Try again in a minute.", "chain_down");
      }
      if (!fund?.inputs.length || !fund.inputs.every((i) => have.some((u) => u.txid === i.txid && u.vout === i.vout && u.value === i.value)))
        throw new UserError(409, "We do not see this payment yet. Try again in a minute.", "no_payment");
    } else if (known.pay_address !== job.id) refuse("this quote already has another job");
    if (!this.d.models.hasRoom(JSON.stringify(b.job).length)) throw new UserError(507, "The server has no free space now. Your payment is safe. Try again later.", "disk_full");

    let r: JobReport;
    try {
      r = await bc.submit(job, { feeAddress: input.feeAddress, serviceFee: full.serviceFee, rule: input.serviceFee ?? SERVICE_FEE });
    } catch (e) {
      return refuse((e as Error).message.replace(/^job rejected: /, "").slice(0, 200));
    }
    this.record(q.id, job, manifest, r);
    void this.tick(q.id, job.id);
    return this.view(q.id);
  }
  private record(id: string, job: Job, manifest: string, r: JobReport) {
    const t = this.d.now();
    this.d.db.transaction(() => {
      this.d.db.query("UPDATE quotes SET pay_address = ? WHERE id = ?").run(job.id, id);
      this.d.db.query(`INSERT INTO etches (id, pay_address, status, report, manifest, created, updated) VALUES (?,?,?,?,?,?,?)
        ON CONFLICT(id) DO UPDATE SET status = excluded.status, report = excluded.report, manifest = excluded.manifest, updated = excluded.updated`).run(id, job.id, r.status, JSON.stringify(r), manifest, t, t);
      for (const s of job.steps) if (s.kind === "piece" || s.kind === "manifest" || s.kind === "page") this.d.db.query("INSERT OR IGNORE INTO txids (txid, etch_id) VALUES (?, ?)").run(s.txid, id);
    })();
  }
  /** A crash between the job file and the database leaves a job without a row. Call this once at the start. */
  async recover() {
    if (!this.bc) return;
    for (const addr of await this.store.list()) {
      if (this.d.db.query("SELECT 1 FROM etches WHERE pay_address = ?").get(addr)) continue;
      const job = await this.store.getJob(addr);
      if (!job) continue;
      const q = this.d.db.query<QuoteRow, []>("SELECT * FROM quotes WHERE id NOT IN (SELECT id FROM etches)").all().find((c) => c.pay_address === addr || (c.pay_address === null && c.quote === JSON.stringify(job.quote) && c.refund === job.refundAddress));
      if (!q) continue;
      const x = JSON.parse(q.expect) as Expect;
      this.record(q.id, job, makeManifest(job.pieces, x.modelSha256, (JSON.parse(q.input) as QuoteInput).meta), await this.bc.read(addr));
      this.d.log(`etch ${q.id}: found again after a restart`);
    }
  }
  private async tick(id: string, addr: string) {
    try {
      const r = await this.bc!.tick(addr);
      const s = JSON.stringify(r);
      this.d.db.query("UPDATE etches SET status = ?, report = ?, updated = ? WHERE id = ? AND report <> ?").run(r.status, s, this.d.now(), id, s);
    } catch (e) {
      this.d.log(`etch ${id}: ${(e as Error).message.slice(0, 200)}`);
    }
  }
  /** One round for all jobs that are not final. One job at a time, because a job file can be large. */
  async tickAll() {
    if (!this.bc || this.ticking) return;
    this.ticking = true;
    this.rounds++;
    try {
      for (const e of this.d.db.query<EtchRow, []>("SELECT * FROM etches WHERE status NOT IN ('final','cancelled') ORDER BY created").all()) {
        if (e.status !== "active" && this.rounds % 10 !== 0) continue; // done, or waits for the browser: look less often
        // Nothing new for half an hour. A low fee can wait for days, and each look asks the public APIs about every step.
        const t = this.d.now();
        if (t - e.updated > 1800_000 && t - (this.looked.get(e.id) ?? -Infinity) < 180_000) continue;
        this.looked.set(e.id, t);
        await this.tick(e.id, e.pay_address);
      }
    } finally {
      this.ticking = false;
    }
  }

  // ---------------------------------------------------------------- what the pages read

  view(id: string) {
    const q = this.q(id);
    if (!q) throw new UserError(404, "This etch is not here.", "not_found");
    const e = this.e(id);
    const full = JSON.parse(q.quote) as Quote;
    const x = JSON.parse(q.expect) as Expect;
    const r = e ? (JSON.parse(e.report) as Report) : null;
    const entry = (kind: string, size: number | null, p?: PieceReport | null) => ({
      kind, index: p?.index ?? 0, size, state: p?.state ?? "not_sent", txid: p ? p.inscriptionId.slice(0, 64) : null, inscriptionId: p?.inscriptionId ?? null, height: p?.height ?? null,
    });
    const job = r?.steps.map((s) => ({ id: s.id, kind: s.kind, state: s.state, txid: s.txid, height: s.height ?? null })) ?? [];
    return {
      id, modelId: q.model_id, network: full.network, name: q.name, about: q.about, prompt: q.prompt, status: e?.status ?? "waiting_for_payment", speed: full.speed ?? ("normal" as Speed), reason: r?.reason ?? null, stuck: r?.stuck ?? [], revision: r?.rev ?? null,
      payAddress: q.pay_address, total: full.total, minimum: full.minimum, expiresAt: q.expires, createdAt: e?.created ?? q.created, updatedAt: e?.updated ?? q.created,
      pieces: x.pieces.map((p, i) => ({ ...entry("piece", p.size, r?.pieces[i]), index: i })),
      manifest: { ...entry("manifest", e ? e.manifest.length : null, r?.manifest), json: e ? JSON.parse(e.manifest) : null },
      page: entry("page", null, r?.page),
      transactions: job,
      ...this.links(r?.page?.inscriptionId ?? null),
      explorerUrl: this.d.cfg.explorerUrl,
    };
  }
  private links = (pageId: string | null) => ({ pageUrl: pageId && `${this.d.cfg.ordUrl}/inscription/${pageId}`, runUrl: pageId && `${this.d.cfg.ordUrl}/content/${pageId}` });

  /** Raw transaction of an inscription of an etched model. The browser checks it again. */
  async txHex(txid: string): Promise<string> {
    if (!/^[0-9a-f]{64}$/.test(txid) || !this.d.db.query("SELECT 1 FROM txids WHERE txid = ?").get(txid)) throw new UserError(404, "This transaction does not belong to an etched model.", "not_found");
    const file = path.join(this.txDir, txid);
    const hit = readUntrusted(this.txDir, file, 1_000_000);
    if (hit) return hit.toString("latin1");
    const chain = this.d.chain;
    if (!chain) throw new UserError(503, "The chain is not read now.", "etching_off");
    let p = this.txLoads.get(txid);
    if (!p) {
      p = (async () => {
        let hex: string | null;
        try {
          hex = await chain.txHex(txid);
        } catch {
          throw new UserError(502, "The Bitcoin API did not answer. Try again.", "chain_down");
        }
        if (!hex) throw new UserError(404, "The network does not know this transaction yet.", "not_on_chain");
        // The ids come from the bytes, so a wrong answer can not enter the cache.
        let ok = false;
        try {
          ok = hex.length <= 900_000 && /^[0-9a-f]+$/.test(hex) && parseInscriptions(hex)[0]?.id === `${txid}i0`;
        } catch {
          /* not a transaction */
        }
        if (!ok) throw new UserError(502, "The Bitcoin API gave a wrong transaction. Try again.", "chain_wrong");
        if (this.d.models.hasRoom(hex.length)) writeAtomic(file, hex);
        return hex;
      })().finally(() => this.txLoads.delete(txid));
      this.txLoads.set(txid, p);
    }
    return p;
  }

  private item(e: EtchRow) {
    const q = this.q(e.id)!;
    const m = this.d.models.get(q.model_id);
    const rep = JSON.parse(m?.report ?? "{}") as Record<string, number | string | null>;
    const r = JSON.parse(e.report) as Report;
    const all = [...r.pieces, r.manifest, ...(r.page ? [r.page] : [])];
    const heights = all.flatMap((p) => (p.height === undefined ? [] : [p.height]));
    return {
      id: e.id, name: q.name, about: q.about, prompt: q.prompt, network: r && (JSON.parse(q.quote) as Quote).network, repo: m?.repo ?? null, createdAt: e.created, pieces: r.pieces.length,
      bytesBefore: rep.bytes_before ?? null, bytes: m?.etch_size ?? null, params: rep.params ?? null,
      bitsPerParameter: m?.etch_size && typeof rep.params === "number" && rep.params > 0 ? Math.round((m.etch_size * 8000) / rep.params) / 1000 : null,
      lossRise: rep.loss_rise ?? null, heights: { first: heights.length ? Math.min(...heights) : null, last: heights.length ? Math.max(...heights) : null },
      pageId: r.page?.inscriptionId ?? null, manifestId: r.manifest.inscriptionId, ...this.links(r.page?.inscriptionId ?? null),
    };
  }
  gallery(limit: number, before: number) {
    const rows = this.d.db.query<EtchRow, [number, number]>("SELECT * FROM etches WHERE hidden = 0 AND status IN ('done','final') AND created < ? ORDER BY created DESC LIMIT ?").all(before, limit);
    return { items: rows.map((e) => this.item(e)), next: rows.length === limit ? rows.at(-1)!.created : null };
  }
  /** A finished etch that is not hidden, or null. */
  finished(id: string) {
    const e = this.e(id);
    return e && !e.hidden && (e.status === "done" || e.status === "final") ? { ...this.item(e), manifest: JSON.parse(e.manifest) as unknown } : null;
  }
  hide = (id: string, hidden: boolean) => this.d.db.query("UPDATE etches SET hidden = ? WHERE id = ?").run(hidden ? 1 : 0, id).changes > 0;
}
