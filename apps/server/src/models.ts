// Models: intake, the queue that the worker reads, the results, and the cleanup.
import fs from "node:fs";
import path from "node:path";
import type { ChainSource } from "@etch/btc";
import type { Config } from "./config";
import type { DB, ModelRow } from "./db";
import { checkSource, fetchRepo, parseRepo, receiveUpload } from "./intake";
import { dirSize, newId, readUntrusted, rm, sha256, UserError, writeAtomic } from "./util";

export type ModelDeps = { cfg: Config; db: DB; now: () => number; fetch: typeof fetch; chain: ChainSource | null; log: (s: string) => void };
/** Raise it when the press changes its results, so that old results are not used again. */
const PRESS_REV = 1;
const MAGIC = Buffer.from("ETCH\x01", "latin1");

/** Numbers, short texts and small lists only. The press read a file from a stranger, so its output is not trusted. */
export function tidy(v: unknown, depth = 0): unknown {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "boolean" || v === null) return v;
  if (typeof v === "string") return v.toWellFormed().replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, "").slice(0, 4000);
  if (depth >= 4) return null;
  if (Array.isArray(v)) return v.slice(0, 64).map((x) => tidy(x, depth + 1));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).slice(0, 64).filter(([k]) => /^[A-Za-z]\w{0,40}$/.test(k)).map(([k, x]) => [k, tidy(x, depth + 1)]));
  return null;
}

export class Models {
  private reserved = new Map<string, number>();
  private uploading = new Set<string>(); // one upload for one client at a time
  private sizeCache = { at: -Infinity, n: 0 };
  private fetching: Promise<unknown>[] = [];
  private dir: Record<"queue" | "run" | "src" | "progress" | "out" | "done", string>;
  private files: string;
  constructor(private d: ModelDeps) {
    const s = (n: string) => path.join(d.cfg.shared, n);
    this.dir = { queue: s("queue"), run: s("run"), src: s("src"), progress: s("progress"), out: s("out"), done: s("done") };
    this.files = path.join(d.cfg.data, "files");
    for (const p of [...Object.values(this.dir), this.files]) fs.mkdirSync(p, { recursive: true, mode: 0o750 });
    this.recover();
  }
  get = (id: string) => this.d.db.query<ModelRow, [string]>("SELECT * FROM models WHERE id = ?").get(id);
  file = (id: string) => path.join(this.files, `${id}.etch`);

  // ---- room on the disk and in the queue
  used() {
    const t = Date.now();
    if (t - this.sizeCache.at > 5000) this.sizeCache = { at: t, n: dirSize(this.d.cfg.data) + (this.d.cfg.shared.startsWith(this.d.cfg.data + path.sep) ? 0 : dirSize(this.d.cfg.shared)) };
    return this.sizeCache.n + [...this.reserved.values()].reduce((a, b) => a + b, 0);
  }
  hasRoom = (bytes: number) => this.used() + bytes <= this.d.cfg.diskLimit;
  busy = () => this.d.db.query<{ n: number }, []>("SELECT count(*) n FROM models WHERE state IN ('receiving','fetching','queued','pressing')").get()!.n;
  private admit(id: string, bytes: number) {
    if (this.busy() >= this.d.cfg.queueMax) throw new UserError(503, "The queue is full. Try again in some minutes.", "queue_full");
    if (this.reserved.size >= 3) throw new UserError(503, "Too many uploads run now. Try again in a minute.", "busy");
    if (!this.hasRoom(bytes)) throw new UserError(507, "The server has no free space now. Try again later.", "disk_full");
    this.reserved.set(id, bytes);
  }
  private insert(id: string, state: string, source: string, repo: string | null) {
    const t = this.d.now();
    this.d.db.query("INSERT INTO models (id, state, source, repo, created, updated) VALUES (?,?,?,?,?,?)").run(id, state, source, repo, t, t);
  }
  private set(id: string, v: Partial<ModelRow>) {
    const k = Object.keys(v);
    this.d.db.query(`UPDATE models SET ${k.map((x) => `${x} = ?`).join(", ")}, updated = ? WHERE id = ?`).run(...(Object.values(v) as (string | number | null)[]), this.d.now(), id);
  }
  private src = (id: string) => path.join(this.dir.src, id);

  async upload(req: Request, ip: string): Promise<string> {
    if (this.uploading.has(ip)) throw new UserError(429, "Your other upload still runs. Wait until it ends.", "busy");
    const id = newId();
    const length = Number(req.headers.get("content-length") ?? 0);
    if (!(length > 0)) throw new UserError(411, "The request must give its length.", "no_length");
    this.admit(id, Math.min(length, this.d.cfg.maxUpload));
    this.uploading.add(ip);
    try {
      this.insert(id, "receiving", "upload", null);
      fs.mkdirSync(this.src(id), { mode: 0o750 });
      await receiveUpload(req, this.src(id), this.d.cfg.maxUpload);
      this.enqueue(id);
      return id;
    } catch (e) {
      rm(this.src(id));
      this.d.db.query("DELETE FROM models WHERE id = ?").run(id);
      throw e;
    } finally {
      this.uploading.delete(ip);
      this.release(id);
    }
  }
  private release(id: string) {
    this.reserved.delete(id);
    this.sizeCache.at = -Infinity;
  }
  fromHub(link: unknown): string {
    const repo = parseRepo(link);
    const id = newId();
    this.admit(id, this.d.cfg.maxUpload);
    this.insert(id, "fetching", "huggingface", repo);
    this.startFetch(id, repo);
    return id;
  }
  private startFetch(id: string, repo: string) {
    this.reserved.set(id, this.d.cfg.maxUpload);
    const p = (async () => {
      try {
        rm(this.src(id));
        fs.mkdirSync(this.src(id), { mode: 0o750 });
        let same = false;
        await fetchRepo(repo, this.src(id), this.d.cfg.maxUpload, this.d.fetch, (v) => {
          const rev = `${repo}@${v}#${PRESS_REV}`;
          this.set(id, { rev });
          const m = this.d.db.query<ModelRow, [string]>("SELECT * FROM models WHERE rev = ? AND state = 'ready' ORDER BY seq DESC LIMIT 1").get(rev);
          return (same = !!m && this.copyResult(m, id));
        });
        if (same) rm(this.src(id));
        else this.enqueue(id);
      } catch (e) {
        rm(this.src(id));
        const known = e instanceof UserError;
        if (!known) this.d.log(`fetch ${id}: ${(e as Error).name}`);
        this.set(id, { state: known && e.status !== 502 ? "refused" : "failed", reason: known ? e.message : "The download from Hugging Face stopped. Try again." });
      } finally {
        this.release(id);
      }
    })();
    this.fetching.push(p);
    void p.finally(() => (this.fetching = this.fetching.filter((x) => x !== p)));
  }
  /** Gives the finished result of one public model to another job for the same files. */
  private copyResult(from: ModelRow, to: string): boolean {
    try {
      const raw = fs.readFileSync(this.file(from.id));
      if (sha256(raw) !== from.etch_sha) return false;
      writeAtomic(this.file(to), raw);
    } catch {
      return false; // the file is gone: press the model again
    }
    this.set(to, { state: "ready", stages: from.stages, report: from.report, etch_size: from.etch_size, etch_sha: from.etch_sha });
    return true;
  }
  /** Jobs in the queue for the same files do not need the press any more. */
  private shareResult(id: string) {
    const m = this.get(id)!;
    if (!m.rev) return;
    for (const q of this.d.db.query<ModelRow, [string]>("SELECT * FROM models WHERE rev = ? AND state = 'queued'").all(m.rev)) {
      try {
        fs.unlinkSync(path.join(this.dir.queue, this.jobName(q)));
      } catch {
        continue; // the worker took it
      }
      if (this.copyResult(m, q.id)) rm(this.src(q.id));
      else this.enqueue(q.id);
    }
  }
  settled = () => Promise.all(this.fetching);

  // ---- the folder that the worker shares
  private jobName = (m: ModelRow) => `${String(m.seq).padStart(10, "0")}-${m.id}.json`;
  private enqueue(id: string) {
    const s = checkSource(this.src(id));
    const m = this.get(id)!;
    this.set(id, { state: "queued" });
    writeAtomic(path.join(this.dir.queue, this.jobName(m)), JSON.stringify({ id, ...s, attempts: 0 }));
  }
  /** After a restart: a half upload goes away, a fetch starts again, and a lost queue file is written again. */
  private recover() {
    for (const m of this.d.db.query<ModelRow, []>("SELECT * FROM models WHERE state IN ('receiving','fetching','queued','pressing')").all()) {
      if (m.state === "receiving") {
        rm(this.src(m.id));
        this.d.db.query("DELETE FROM models WHERE id = ?").run(m.id);
      } else if (m.state === "fetching") this.startFetch(m.id, m.repo!);
      else {
        const n = this.jobName(m);
        if ([path.join(this.dir.queue, n), path.join(this.dir.run, n), path.join(this.dir.done, `${m.id}.json`)].some((p) => fs.existsSync(p))) continue;
        try {
          this.enqueue(m.id);
        } catch {
          this.set(m.id, { state: "failed", reason: "The model files are gone. Send the model again." });
        }
      }
    }
  }
  /** Reads what the worker wrote. Call it on a timer. */
  poll() {
    for (const m of this.d.db.query<ModelRow, []>("SELECT * FROM models WHERE state IN ('queued','pressing') ORDER BY seq").all())
      try {
        const done = readUntrusted(this.d.cfg.shared, path.join(this.dir.done, `${m.id}.json`), 300_000);
        if (done) {
          this.finish(m, JSON.parse(done.toString("utf8")));
          continue;
        }
        const p = readUntrusted(this.d.cfg.shared, path.join(this.dir.progress, `${m.id}.jsonl`), 2_000_000);
        const state = p ? "pressing" : "queued";
        const stages = p ? JSON.stringify(this.stages(p.toString("utf8"))) : "[]";
        if (state !== m.state || stages !== m.stages) this.set(m.id, { state, stages });
      } catch (e) {
        this.d.log(`model ${m.id}: ${(e as Error).message}`);
        if (e instanceof SyntaxError) this.close(m.id, { state: "failed", reason: "The press gave no readable result. Try again." });
      }
  }
  private stages(text: string) {
    const out: unknown[] = [];
    for (const line of text.split("\n").slice(0, 200)) {
      if (!line) continue;
      let j: { stage?: unknown };
      try {
        j = JSON.parse(line);
      } catch {
        continue; // the last line can be half written
      }
      if (typeof j?.stage === "string" && j.stage !== "done") out.push(tidy(j));
    }
    return out;
  }
  private finish(m: ModelRow, r: { state?: string; reason?: unknown; report?: unknown }) {
    const reason = typeof r.reason === "string" ? (tidy(r.reason) as string).slice(0, 300) : null;
    if (r.state !== "ready") return this.close(m.id, { state: r.state === "refused" ? "refused" : "failed", reason: reason || "The press stopped with an error. Try again." });
    const raw = readUntrusted(this.d.cfg.shared, path.join(this.dir.out, `${m.id}.etch`), this.d.cfg.maxEtch);
    if (!raw || !raw.subarray(0, 5).equals(MAGIC)) return this.close(m.id, { state: "failed", reason: `There is no usable result. The compressed file must be ${this.d.cfg.maxEtch / 1e6} MB or less.` });
    const report = { ...(tidy(r.report ?? {}) as Record<string, unknown>), bytes: raw.length };
    writeAtomic(this.file(m.id), raw);
    this.close(m.id, { state: "ready", report: JSON.stringify(report), etch_size: raw.length, etch_sha: sha256(raw) });
    this.shareResult(m.id);
  }
  private close(id: string, v: Partial<ModelRow>) {
    const p = readUntrusted(this.d.cfg.shared, path.join(this.dir.progress, `${id}.jsonl`), 2_000_000);
    this.set(id, { ...v, ...(p ? { stages: JSON.stringify(this.stages(p.toString("utf8"))) } : {}) });
    for (const f of [this.src(id), path.join(this.dir.out, `${id}.etch`), path.join(this.dir.out, `${id}.json`), path.join(this.dir.progress, `${id}.jsonl`), path.join(this.dir.done, `${id}.json`)]) rm(f);
    this.sizeCache.at = -Infinity;
  }
  worker(): { alive: boolean; job: boolean } {
    const b = readUntrusted(this.d.cfg.shared, path.join(this.d.cfg.shared, "worker.json"), 1000);
    try {
      const j = JSON.parse(b!.toString("utf8"));
      return { alive: Date.now() - j.t * 1000 < 60_000, job: j.job === true };
    } catch {
      return { alive: false, job: false };
    }
  }

  view(id: string) {
    const m = this.get(id);
    if (!m) throw new UserError(404, "This model is not here. Models that nobody pays for go away after two days.", "not_found");
    const ahead = m.state === "queued" ? this.d.db.query<{ n: number }, [number]>("SELECT count(*) n FROM models WHERE state IN ('queued','pressing') AND seq < ?").get(m.seq)!.n : 0;
    return {
      id: m.id, state: m.state, source: m.source, repo: m.repo, createdAt: m.created, updatedAt: m.updated,
      ...(m.state === "queued" ? { position: ahead + 1 } : {}),
      stages: JSON.parse(m.stages) as unknown[],
      report: m.report ? JSON.parse(m.report) : null,
      reason: m.reason,
      file: m.state === "ready" ? { size: m.etch_size, sha256: m.etch_sha, url: `/api/models/${m.id}/file` } : null,
    };
  }

  /** A payment with a low fee can leave every mempool and still confirm later, so one look at the address is not enough. */
  paymentSeen(quoteId: string) {
    const t = this.d.now();
    this.d.db.query("UPDATE quotes SET seen = ? WHERE id = ? AND (seen IS NULL OR seen < ?)").run(t, quoteId, t - 3600_000);
  }
  /**
   * Deletes models that nobody paid. A model with sats at one of its payment addresses stays, and so does a model whose
   * payment we saw in the last 30 days (a node forgets an unconfirmed tx after 14). A signed job stays for ever.
   */
  async cleanup() {
    const limit = this.d.now() - this.d.cfg.unpaidHours * 3600_000;
    const old = this.d.db.query<{ id: string }, [number, number]>(`
      SELECT m.id FROM models m WHERE m.state NOT IN ('receiving','fetching','queued','pressing')
      AND max(m.created, coalesce((SELECT max(q.created) FROM quotes q WHERE q.model_id = m.id), 0)) < ?
      AND NOT EXISTS (SELECT 1 FROM quotes q JOIN etches e ON e.id = q.id WHERE q.model_id = m.id)
      AND NOT EXISTS (SELECT 1 FROM quotes q WHERE q.model_id = m.id AND q.seen > ?)`).all(limit, this.d.now() - 30 * 24 * 3600_000);
    next: for (const { id } of old) {
      for (const q of this.d.db.query<{ id: string; a: string }, [string]>("SELECT id, pay_address a FROM quotes WHERE model_id = ? AND pay_address IS NOT NULL").all(id))
        try {
          if (!this.d.chain) continue next;
          if ((await this.d.chain.utxos(q.a)).length) {
            this.paymentSeen(q.id);
            continue next;
          }
        } catch {
          continue next; // no answer from the chain: look again later
        }
      // A job can arrive while we waited for the chain.
      if (this.d.db.query("SELECT 1 FROM etches e JOIN quotes q ON q.id = e.id WHERE q.model_id = ?").get(id)) continue;
      this.d.db.query("DELETE FROM models WHERE id = ?").run(id);
      rm(this.file(id));
    }
    const t = this.d.now();
    this.d.db.query("DELETE FROM nonces WHERE expires < ?").run(t);
    this.d.db.query("DELETE FROM sessions WHERE expires < ?").run(t);
  }
}
