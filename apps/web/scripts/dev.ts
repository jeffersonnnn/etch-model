// Local server: serves dist/ and sends /api to the live backend (or API=http://...). Same CSP as the real server.
import fs from "node:fs";
import path from "node:path";
import { buildSite } from "./build";

const LIVE = process.env.API ?? "https://etch.2-24-46-80.sslip.io";
const dist = path.resolve(import.meta.dir, "../dist");
const CSP = "default-src 'self'; script-src 'self'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob:; connect-src 'self' https://mempool.space https://blockstream.info https://mempool.emzy.de; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";

export function serve(port = Number(process.env.PORT ?? 4173), api = LIVE) {
  const API = api.replace(/\/$/, "");
  return Bun.serve({
    port, hostname: "127.0.0.1", idleTimeout: 250, maxRequestBodySize: 140e6,
    async fetch(req) {
      const u = new URL(req.url);
      if (u.pathname.startsWith("/api/")) {
        const headers = new Headers();
        for (const k of ["content-type", "if-none-match", "accept"]) if (req.headers.has(k)) headers.set(k, req.headers.get(k)!);
        try {
          const r = await fetch(API + u.pathname + u.search, { method: req.method, headers, ...(req.method === "POST" ? { body: await req.arrayBuffer() } : {}) });
          const out = new Headers(r.headers);
          for (const k of ["content-encoding", "content-length", "transfer-encoding", "strict-transport-security"]) out.delete(k);
          return new Response(r.status === 304 ? null : await r.arrayBuffer(), { status: r.status, headers: out });
        } catch {
          return Response.json({ error: "The backend did not answer.", code: "offline" }, { status: 502 });
        }
      }
      const file = path.join(dist, path.normalize(decodeURIComponent(u.pathname)));
      const hit = file.startsWith(dist + path.sep) && fs.statSync(file, { throwIfNoEntry: false })?.isFile();
      if (!hit && path.extname(u.pathname)) return new Response("Not found", { status: 404 });
      return new Response(Bun.file(hit ? file : path.join(dist, "index.html")), { headers: { "content-security-policy": CSP, "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin", "cross-origin-opener-policy": "same-origin-allow-popups", "cache-control": "no-cache" } });
    },
  });
}
if (import.meta.main) {
  await buildSite();
  const s = serve();
  console.log(`http://127.0.0.1:${s.port}  /api goes to ${LIVE}`);
}
