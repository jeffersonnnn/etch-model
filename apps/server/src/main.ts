import { createApp } from "./app";
import { loadConfig } from "./config";

const cfg = loadConfig();
const log = (s: string) => console.log(`${new Date().toISOString()} ${s}`);
const s = createApp(cfg, { log });
await s.start();
const server = Bun.serve({
  port: cfg.port,
  hostname: cfg.host,
  idleTimeout: 60,
  maxRequestBodySize: cfg.maxUpload * 2, // the routes have their own limits and give a clear message
  fetch: (req, srv) => s.app.fetch(req, { ip: srv.requestIP(req)?.address ?? "" }),
});
log(`Etch a Model on ${server.hostname}:${server.port}, network ${cfg.network}. ${cfg.quoteOff ?? "Etching is on."}`);
for (const sig of ["SIGTERM", "SIGINT"] as const)
  process.on(sig, () => {
    void server.stop();
    setTimeout(() => (s.stop(), process.exit(0)), 1000);
  });
