import { Hono, type Context } from "hono";
import fs from "node:fs";
import path from "node:path";
import { EsploraSource, type ChainSource } from "@etch/btc";
import { cardPng } from "./card";
import type { Config } from "./config";
import { openDb } from "./db";
import { Etches } from "./etch";
import { FeeService } from "./fees";
import { Holders } from "./holders";
import { clientIp, RateLimiter } from "./limits";
import { Models } from "./models";
import { fillTags, pageMeta, type PageMeta } from "./og";
import { solRoutes } from "./sol";
import { isId, sameSecret, sha256, UserError } from "./util";

export type Deps = { chain?: ChainSource | null; fetch?: typeof fetch; now?: () => number; log?: (s: string) => void };
type Env = { Bindings: { ip: string }; Variables: { ip: string } };
const HOUR = 3600_000;

/** Reads a JSON body with a size limit, also when the client gives no length. */
const body = async (c: Context<Env>, max?: number): Promise<any> => parse(await read(c, max));
async function read(c: Context<Env>, max = 20_000): Promise<Buffer> {
  const r = c.req.raw;
  if (!/^application\/json\b/i.test(r.headers.get("content-type") ?? "")) throw new UserError(415, "Send JSON.", "bad_request");
  const big = () => new UserError(413, "The request is too large.", "too_large");
  if (Number(r.headers.get("content-length") ?? 0) > max) throw big();
  const parts: Uint8Array[] = [];
  let n = 0;
  if (r.body)
    for await (const p of r.body as unknown as AsyncIterable<Uint8Array>) {
      if ((n += p.byteLength) > max) throw big();
      parts.push(p);
    }
  return Buffer.concat(parts);
}
function parse(raw: Buffer): any {
  let j: unknown;
  try {
    j = JSON.parse(raw.toString("utf8"));
  } catch {
    throw new UserError(400, "The request is not valid JSON.", "bad_request");
  }
  if (!j || typeof j !== "object" || Array.isArray(j)) throw new UserError(400, "The request is not valid.", "bad_request");
  return j;
}

export function createApp(cfg: Config, deps: Deps = {}) {
  const now = deps.now ?? Date.now;
  const log = deps.log ?? (() => undefined);
  const f = deps.fetch ?? fetch;
  const chain = deps.chain !== undefined ? deps.chain : cfg.esplora.length ? new EsploraSource(cfg.esplora) : null;
  const db = openDb(cfg.data);
  const models = new Models({ cfg, db, now, fetch: f, chain, log });
  const fees = new FeeService(cfg, f, now);
  const etches = new Etches({ cfg, db, now, chain, fees, models, log, fetch: f });
  const holders = new Holders({ cfg, db, now, fetch: f, log });
  const limit = new RateLimiter(now);
  const ipOf = clientIp(cfg.trustedProxies);
  const cards = new Map<string, Uint8Array>();
  const take = (c: Context<Env>, group: string, max: number, ms = HOUR) => limit.take(group, c.var.ip, max, ms);

  const api = [...new Set(cfg.esplora.flatMap((u) => { try { return [new URL(u).origin]; } catch { return []; } }))];
  const CSP = [
    "default-src 'self'", "script-src 'self'", "worker-src 'self' blob:", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self' data:", "media-src 'self' blob:",
    `connect-src ${["'self'", ...api].join(" ")}`, "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
  ].join("; ");

  const app = new Hono<Env>();
  app.use("*", async (c, next) => {
    c.set("ip", ipOf(c.env?.ip ?? "", c.req.header("x-forwarded-for")));
    // Bun 1.3.1 can loop forever on a large chunked body, so a body must say its length. Browsers always do.
    if (c.req.header("transfer-encoding")) c.res = c.json({ error: "The request must give its length.", code: "no_length" }, 411, { connection: "close" });
    else await next();
    const h = c.res.headers;
    h.set("content-security-policy", CSP);
    h.set("x-content-type-options", "nosniff");
    h.set("referrer-policy", "strict-origin-when-cross-origin");
    h.set("x-frame-options", "DENY");
    h.set("cross-origin-opener-policy", "same-origin-allow-popups");
    h.set("permissions-policy", "camera=(), microphone=(), geolocation=(), payment=()");
    if (cfg.publicUrl.startsWith("https:")) h.set("strict-transport-security", "max-age=31536000");
    if (c.req.path.startsWith("/api/") && !h.has("cache-control")) h.set("cache-control", "no-store");
  });
  app.onError((e, c) => {
    if (e instanceof UserError) return c.json({ error: e.message, code: e.code }, e.status);
    log(`${c.req.method} ${c.req.path}: ${(e as Error).stack?.slice(0, 600) ?? e}`);
    return c.json({ error: "Something went wrong. Try again.", code: "internal" }, 500);
  });
  app.use("/api/*", async (c, next) => {
    take(c, "all", 600, 60_000);
    await next();
  });
  const id = (c: Context<Env>) => {
    const v = c.req.param("id") ?? "";
    if (!isId(v)) throw new UserError(404, "There is nothing here.", "not_found");
    return v;
  };
  /** Cheap polling: the same answer gives 304 and no body. */
  const polled = (c: Context<Env>, data: unknown) => {
    const text = JSON.stringify(data);
    const tag = `"${sha256(text).slice(0, 24)}"`;
    const h = { etag: tag, "cache-control": "no-cache" };
    return c.req.header("if-none-match") === tag ? c.body(null, 304, h) : c.body(text, 200, { ...h, "content-type": "application/json" });
  };

  app.get("/api/health", (c) => {
    const w = models.worker();
    const ok = db.query("SELECT 1").get() !== null;
    return c.json({ ok, network: cfg.network, etching: !cfg.quoteOff, etchingOff: cfg.quoteOff, worker: w.alive, queue: models.busy(), diskUsedMb: Math.round(models.used() / 1e6), diskLimitMb: cfg.diskLimit / 1e6, token: holders.live });
  });

  /** Puts the links of this network, and the parameters that the press kept, into an answer about an etch. */
  const full = <T extends object>(v: T): T & { paramsKept?: number | null } => {
    const x = v as T & { pageUrl?: string | null; pieces?: unknown; id?: string; params?: unknown };
    const page = /\/([0-9a-f]{64}i\d+)$/.exec(x.pageUrl ?? "")?.[1];
    return { ...v, ...(page ? { pageUrl: cfg.inscriptionUrl(page) } : {}), ...("params" in v ? { paramsKept: kept(x.id!) } : {}) };
  };
  const kept = (etchId: string): number | null => {
    const r = db.query<{ report: string | null }, [string]>("SELECT m.report FROM quotes q JOIN models m ON m.id = q.model_id WHERE q.id = ?").get(etchId);
    const n = (JSON.parse(r?.report ?? "{}") as { params_kept?: unknown }).params_kept;
    return typeof n === "number" && n > 0 ? n : null;
  };

  // ---- models
  app.post("/api/models", async (c) => {
    const multi = /^multipart\/form-data\b/i.test(c.req.header("content-type") ?? "");
    take(c, "models", cfg.uploadsPerHour);
    const made = multi ? await models.upload(c.req.raw, c.var.ip) : models.fromHub((await body(c)).hf);
    return c.json(models.view(made), 201);
  });
  app.get("/api/models/:id", (c) => polled(c, models.view(id(c))));
  app.get("/api/models/:id/file", (c) => {
    const m = models.get(id(c));
    if (!m) throw new UserError(404, "This model is not here.", "not_found");
    if (m.state !== "ready") throw new UserError(409, "This model is not compressed yet.", "not_ready");
    return new Response(Bun.file(models.file(m.id)), {
      headers: { "content-type": "application/octet-stream", "content-disposition": `attachment; filename="${m.id}.etch"`, "x-content-sha256": m.etch_sha!, etag: `"${m.etch_sha}"`, "cache-control": "private, max-age=31536000, immutable" },
    });
  });

  // ---- price, payment, etch
  app.get("/api/fees", async (c) => {
    const x = await fees.get();
    if (!x) throw new UserError(503, "We can not read the Bitcoin fee rates now. Try again in a minute.", "no_fees");
    return c.json({ network: cfg.network, ...x });
  });
  app.post("/api/quote", async (c) => {
    take(c, "quote", 120); // each speed that the user looks at is one quote
    const b = await body(c);
    if (cfg.quoteOff) throw new UserError(503, cfg.quoteOff, "etching_off");
    return c.json(await etches.quote(b, await holders.holderOf(b.holderSession)), 201);
  });
  app.get("/api/quote/:id", (c) => c.json(etches.readQuote(id(c))));
  app.post("/api/quote/:id/address", async (c) => {
    take(c, "address", 120);
    return c.json(etches.setAddress(id(c), (await body(c)).payAddress));
  });
  app.get("/api/address/:addr/utxos", async (c) => c.json(await etches.utxos(c.req.param("addr"))));
  // Signed jobs are large: check one at a time. The upload is not in the line, so a slow client stops nobody else.
  // ?quote=<id> of a paid quote has its own places, so strangers can not fill them. Without it there are 5 places.
  let line: Promise<unknown> = Promise.resolve();
  const sending = new Map<string, number>();
  let strangers = 0;
  app.post("/api/etch", async (c) => {
    const quoteId = c.req.query("quote") ?? "";
    const size = isId(quoteId) ? await etches.paidSize(quoteId) : null;
    const key = size ? `quote:${quoteId}` : c.var.ip;
    if (size) limit.take("paid", quoteId, 400, HOUR);
    else take(c, "etch", 60);
    const n = sending.get(key) ?? 0;
    if (n >= (size ? 3 : 1) || (!size && strangers >= 5)) throw new UserError(503, "Many jobs arrive now. Your payment is safe. Try again in a minute.", "busy");
    sending.set(key, n + 1);
    if (!size) strangers++;
    try {
      const raw = await Promise.race([read(c, size ?? cfg.maxEtch * 2.1 + 2e6), Bun.sleep(size ? 600_000 : 120_000).then(() => { throw new UserError(400, "The request took too long. Try again.", "timeout"); })]);
      const run = line.then(() => etches.submit(parse(raw)));
      line = run.catch(() => undefined);
      return c.json(full((await run) as object), 201);
    } finally {
      if (!size) strangers--;
      const left = sending.get(key)! - 1;
      if (left) sending.set(key, left);
      else sending.delete(key);
    }
  });
  app.get("/api/etch/:id", (c) => polled(c, full(etches.view(id(c)))));
  app.get("/api/chain/tx/:txid", async (c) => c.body(await etches.txHex(c.req.param("txid")), 200, { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=31536000, immutable" }));

  // ---- gallery
  app.get("/api/gallery", (c) => {
    const n = Math.min(60, Math.max(1, Math.floor(Number(c.req.query("limit")) || 24)));
    const g = etches.gallery(n, Number(c.req.query("before")) || Number.MAX_SAFE_INTEGER);
    return c.json({ ...g, items: g.items.map(full) });
  });
  const shown = (v: string) => {
    const g = isId(v) ? etches.finished(v) : null;
    if (!g) throw new UserError(404, "This model is not in the gallery.", "not_found");
    return full(g);
  };
  app.get("/api/gallery/:id", (c) => c.json(shown(id(c))));
  app.get("/api/card/:file", (c) => {
    const m = /^([0-9a-f]{32})\.png$/.exec(c.req.param("file"));
    const g = shown(m?.[1] ?? "");
    const key = `${g.id}:${g.heights.last}`;
    let png = cards.get(key);
    if (!png) {
      take(c, "card", 60, 60_000);
      if (cards.size >= 100) cards.delete(cards.keys().next().value!);
      cards.set(key, (png = cardPng(g)));
    }
    return c.body(new Uint8Array(png), 200, { "content-type": "image/png", "cache-control": "public, max-age=3600" });
  });
  app.post("/api/admin/etch/:id/hide", async (c) => {
    take(c, "admin", 30);
    const t = c.req.header("authorization")?.replace(/^Bearer /, "") ?? "";
    if (!cfg.adminToken || !sameSecret(t, cfg.adminToken)) throw new UserError(403, "You can not do this.", "forbidden");
    const hidden = (await body(c)).hidden !== false;
    if (!etches.hide(id(c), hidden)) throw new UserError(404, "This etch is not here.", "not_found");
    return c.json({ id: id(c), hidden });
  });

  // ---- token
  app.get("/api/token", (c) => c.json(holders.token()));
  app.post("/api/holder/challenge", async (c) => (take(c, "sign", 60), c.json(holders.challenge((await body(c)).wallet))));
  app.post("/api/holder/verify", async (c) => (take(c, "sign", 60), c.json(await holders.verify(await body(c)))));
  app.get("/api/votes", (c) => c.json(holders.votes()));
  app.post("/api/votes/challenge", async (c) => (take(c, "sign", 60), c.json(holders.voteChallenge(await body(c)))));
  app.post("/api/votes", async (c) => (take(c, "sign", 60), c.json(await holders.vote(await body(c)))));
  solRoutes(app, { cfg, db, now, fetch: f, etches, log, body, take, id });
  app.all("/api/*", () => {
    throw new UserError(404, "There is nothing here.", "not_found");
  });

  // ---- the site
  const index = (c: Context<Env>, meta: PageMeta | null, code: 200 | 404 = 200) => {
    const file = path.join(cfg.webDist, "index.html");
    if (!fs.existsSync(file)) return c.text("The site is not built yet.", 503);
    const html = fs.readFileSync(file, "utf8");
    return c.html(meta ? fillTags(html, meta) : html, code, { "cache-control": "no-cache" });
  };
  const site = (url: string): PageMeta => ({ ...pageMeta("/", cfg.publicUrl)!, url: `${cfg.publicUrl}${url}` });
  /** A page for a job or a model that the server never had is a 404 too. The browser still shows the page. */
  const has = (v: string) => db.query("SELECT 1 FROM quotes WHERE id = ?").get(v) !== null;
  app.on("GET", ["/etch/:id", "/etch/:id/"], (c) => { const v = c.req.param("id") ?? ""; return index(c, site(`/etch/${encodeURIComponent(v)}`), isId(v) && has(v) ? 200 : 404); });
  app.on("GET", ["/m/:id", "/m/:id/"], (c) => {
    const v = c.req.param("id");
    const g = isId(v) ? etches.finished(v) : null;
    return index(c, g ? { title: `${g.name} on Bitcoin`, description: g.about || "A small AI model in Bitcoin blocks. Run it in your browser.", url: `${cfg.publicUrl}/m/${v}`, image: `${cfg.publicUrl}/api/card/${v}.png` } : site(`/m/${encodeURIComponent(v)}`), g || (isId(v) && has(v)) || /^[0-9a-f]{64}i\d{1,4}$/.test(v) ? 200 : 404);
  });
  app.get("*", (c) => {
    let p: string;
    try {
      p = decodeURIComponent(new URL(c.req.url).pathname);
    } catch {
      return c.text("Not found", 404);
    }
    const file = path.join(cfg.webDist, path.normalize(p));
    if (p.includes("\0") || p.split("/").some((s) => s.startsWith(".")) || !file.startsWith(cfg.webDist + path.sep)) return p === "/" ? index(c, pageMeta("/", cfg.publicUrl)) : c.text("Not found", 404);
    const st = fs.statSync(file, { throwIfNoEntry: false });
    if (st?.isFile() && path.basename(file) !== "index.html") {
      const b = Bun.file(file);
      const fixed = /[.-][A-Za-z0-9_-]{8,}\.\w+$/.test(file) && p.startsWith("/assets/");
      return new Response(b, { headers: { "content-type": b.type, "cache-control": fixed ? "public, max-age=31536000, immutable" : "public, max-age=300" } });
    }
    if (path.extname(p) && !p.endsWith(".html")) return c.text("Not found", 404);
    const meta = pageMeta(p, cfg.publicUrl);
    return index(c, meta, meta ? 200 : 404);
  });

  // ---- timers
  const timers: Timer[] = [];
  const start = async () => {
    await etches.recover().catch((e) => log(`recover: ${(e as Error).message}`));
    const every = (ms: number, fn: () => unknown) => timers.push(setInterval(() => void Promise.resolve().then(fn).catch((e) => log(`timer: ${(e as Error).message}`)), ms));
    every(1000, () => models.poll());
    every(cfg.tickMs, () => etches.tickAll());
    every(60_000, () => holders.closeDue());
    every(600_000, () => models.cleanup());
    void etches.tickAll();
  };
  const stop = () => {
    timers.splice(0).forEach(clearInterval);
    db.close();
  };
  return { app, db, models, etches, holders, fees, start, stop };
}
