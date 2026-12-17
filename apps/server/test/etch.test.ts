import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { parseInscriptions, type Job } from "@etch/btc";
import { loadConfig } from "../src/config";
import { fillTags } from "../src/og";
import { browser, MINT, OWNER, ORD, quoteFor, readyModel, REFUND, wallet, world, type World } from "./helpers";

async function paid(w: World, size = 900, o: Record<string, unknown> = {}) {
  const q = (await quoteFor(w, await readyModel(w, size), o)).j;
  return { q, ...(await browser(w, q)) };
}
async function finish(w: World) {
  for (let i = 0; i < 5; i++) {
    await w.etches.tickAll();
    w.chain.mine();
  }
  await w.etches.tickAll();
}

test("fees: both raw rates, the chosen rate, the price, and a 30 s cache", async () => {
  const w = world();
  const { j } = await w.get("/api/fees");
  expect(j).toMatchObject({ rate: 2, tier: "medium", btcUsd: 50_000, raw: { mempool: { fastestFee: 3 }, blockstream: { "1": 2 } }, sources: ["mempool", "blockstream"], stale: false });
  const n = w.net.calls.length;
  await w.get("/api/fees");
  expect(w.net.calls.length).toBe(n);
  w.net.feesDown = true;
  w.t.offset = 120_000;
  expect((await w.get("/api/fees")).j.stale).toBe(true);
  w.t.offset = 800_000;
  expect((await w.get("/api/fees")).status).toBe(503);
});

test("from the quote to the gallery", async () => {
  const w = world();
  const id = await readyModel(w, 500_000); // two pieces
  const r = await quoteFor(w, id);
  expect(r.status).toBe(201);
  const q = r.j;
  expect(q.quote.serviceFee).toBe(Math.max(3000, Math.ceil(q.quote.minerFee * 0.15)));
  expect(q.pieces.map((p: any) => p.size)).toEqual([395_000, 105_000]);
  const { f, job } = await browser(w, q);
  expect(f.quote).toEqual(q.quote); // the browser gets the same price
  expect((await w.get(`/api/address/${f.payAddress}/utxos`)).status).toBe(404);
  expect((await w.post(`/api/quote/${q.id}/address`, { payAddress: ORD.toUpperCase() })).status).toBe(400);
  expect((await w.post(`/api/quote/${q.id}/address`, { payAddress: f.payAddress })).status).toBe(200);
  expect((await w.post(`/api/quote/${q.id}/address`, { payAddress: ORD })).status).toBe(409);
  expect((await w.get(`/api/address/${f.payAddress}/utxos`)).j.payment.state).toBe("ok");
  expect((await w.get(`/api/etch/${q.id}`)).j).toMatchObject({ status: "waiting_for_payment", pieces: [{ state: "not_sent" }, { state: "not_sent" }] });

  const s = await w.post("/api/etch", { quoteId: q.id, job });
  expect([s.status, s.j.error]).toEqual([201, undefined]);
  expect((await w.post("/api/etch", { quoteId: q.id, job })).status).toBe(201); // twice is safe
  expect((await w.get("/api/gallery")).j.items).toEqual([]);
  await finish(w);
  const e = (await w.get(`/api/etch/${q.id}`)).j;
  expect(e.status).toBe("done");
  expect(e.pieces.map((p: any) => [p.state, p.height > 100, p.inscriptionId])).toEqual(job.pieces.map((p) => ["in_block", true, p.id]));
  expect(e.manifest.json.pieces).toHaveLength(2);

  const hex = await (await w.req(`/api/chain/tx/${e.page.txid}`)).text();
  const page = new TextDecoder().decode(parseInscriptions(hex)[0]!.body);
  expect(page).toStartWith("<!doctype html><html lang=en><meta charset=utf-8>");
  expect(page).toContain(`let m={"p":"etch-model"`);
  expect(page).toContain(`(await import("/con"+"tent/${"ab".repeat(32)}i0")).mount(m)`);
  w.chain.txs.clear(); // now only the disk cache has it
  expect(await (await w.req(`/api/chain/tx/${e.page.txid}`)).text()).toBe(hex);
  expect((await w.get(`/api/chain/tx/${"11".repeat(32)}`)).status).toBe(404);

  const g = (await w.get("/api/gallery")).j.items[0];
  expect(g).toMatchObject({ id: q.id, name: "Bird", bytes: 500_000, bytesBefore: 4000, bitsPerParameter: 4000, pieces: 2, pageId: e.page.inscriptionId });
  const png = await w.req(`/api/card/${q.id}.png`);
  const b = Buffer.from(await png.arrayBuffer());
  expect([png.headers.get("content-type"), b.readUInt32BE(16), b.readUInt32BE(20)]).toEqual(["image/png", 1200, 630]);
  expect((await w.post(`/api/admin/etch/${q.id}/hide`, {}, { authorization: "Bearer no" })).status).toBe(403);
  expect((await w.post(`/api/admin/etch/${q.id}/hide`, {}, { authorization: "Bearer admin-token" })).status).toBe(200);
  expect((await w.get("/api/gallery")).j.items).toEqual([]);
  expect((await w.get(`/api/gallery/${q.id}`)).status).toBe(404);
  expect((await w.req(`/api/card/${q.id}.png`)).status).toBe(404);
});

test("a job that differs from the stored quote is refused", async () => {
  const w = world();
  const q = (await quoteFor(w, await readyModel(w))).j;
  const bad: [string, (i: any) => any][] = [
    ["no service fee", (i) => ({ ...i, feeAddress: null })],
    ["a waived fee that nobody gave", (i) => ({ ...i, serviceFee: { ...i.serviceFee, waived: true } })],
    ["a smaller fee", (i) => ({ ...i, serviceFee: { percent: 1, min: 1 } })],
    ["another fee address", (i) => ({ ...i, feeAddress: REFUND })],
    ["another model", (i) => ({ ...i, pieces: [{ ...i.pieces[0], body: i.pieces[0].body.map((x: number) => x ^ 1) }] })],
    ["another page", (i) => ({ ...i, page: { ...i.page, template: i.page.template.replace("<body>", "<body><script>alert(1)</script>") } })],
    ["another name", (i) => ({ ...i, meta: { ...i.meta, name: "x" } })],
    ["another ordinals address", (i) => ({ ...i, ordinalsAddress: REFUND })],
    ["another rate", (i) => ({ ...i, feeRate: 0.5 })],
  ];
  for (const [why, change] of bad) {
    const { job } = await browser(w, q, change);
    const r = await w.post("/api/etch", { quoteId: q.id, job });
    expect([why, r.status, r.j.code]).toEqual([why, 400, "job_rejected"]);
    // The same, but with the true quote pasted into the job. Then only the rate is free: it costs the user, not us.
    if (why === "another rate") continue;
    const r2 = await w.post("/api/etch", { quoteId: q.id, job: { ...job, quote: q.quote, feeAddress: OWNER, ordinalsAddress: ORD } });
    expect([why, r2.status]).toEqual([why, 400]);
  }
  const good = await browser(w, q);
  const step = (f: (s: any) => any): Job => ({ ...good.job, steps: good.job.steps.map(f) });
  for (const job of [step((s) => ({ ...s, hex: s.hex.replace(/.$/, "1") })), step((s) => ({ ...s, id: "__proto__" })), { ...good.job, steps: good.job.steps.slice(1) }, {}, null, 5])
    expect([400, 409]).toContain((await w.post("/api/etch", { quoteId: q.id, job })).status);
  expect(fs.readdirSync(path.join(w.cfg.data, "jobs"))).toEqual([]);
  expect((await w.post("/api/etch", { quoteId: q.id, job: good.job })).status).toBe(201);
});

test("a body with a private key is refused and not stored; a job without a payment too", async () => {
  const w = world();
  const { q, f, job } = await paid(w);
  for (const b of [{ quoteId: q.id, job: f }, { quoteId: q.id, job: { ...job, key: "00" } }, { quoteId: q.id, job, privateKey: "00" }, { quoteId: q.id, job: { ...job, x: [{ wif: "L" }] } }])
    expect(await w.post("/api/etch", b)).toMatchObject({ status: 400, j: { code: "private_key" } });
  w.chain.txs.clear();
  expect(await w.post("/api/etch", { quoteId: q.id, job })).toMatchObject({ status: 409, j: { code: "no_payment" } });
  const all = fs.readdirSync(w.cfg.data, { recursive: true }).map((x) => path.join(w.cfg.data, String(x))).filter((x) => fs.statSync(x).isFile());
  expect(all.some((x) => fs.readFileSync(x, "latin1").includes(f.key))).toBe(false);
});

test("a holder pays no service fee, and the balance is read again for each quote", async () => {
  const w = world({ TOKEN_MINT: MINT });
  const a = wallet();
  w.balances.set(a.address, 1_000_000);
  const c = (await w.post("/api/holder/challenge", { wallet: a.address })).j;
  const { holderSession } = (await w.post("/api/holder/verify", { wallet: a.address, signature: a.sign(c.message) })).j;
  const model = await readyModel(w);
  const q = (await quoteFor(w, model, { holderSession })).j;
  expect([q.waived, q.quote.serviceFee, q.feeAddress]).toEqual([true, 0, null]);
  const { job } = await browser(w, q);
  expect((await w.post("/api/etch", { quoteId: q.id, job })).status).toBe(201);
  w.balances.set(a.address, 999_999);
  expect(await quoteFor(w, model, { holderSession })).toMatchObject({ status: 403, j: { code: "not_holder" } });
  w.balances.set(a.address, 5e6);
  w.t.offset = 25 * 3600_000;
  expect(await quoteFor(w, model, { holderSession })).toMatchObject({ status: 401 });
  expect((await quoteFor(w, model, { holderSession: "guess" })).status).toBe(401);
});

test("a restart in the middle: the job goes on, also when the database row is lost", async () => {
  const w = world();
  const { q, job } = await paid(w, 500_000);
  await w.post("/api/etch", { quoteId: q.id, job });
  await Bun.sleep(50);
  expect(w.chain.sent.length).toBe(1); // the fund transaction only
  w.db.exec("DELETE FROM txids; DELETE FROM etches; UPDATE quotes SET pay_address = NULL;");
  const b = w.again();
  await b.etches.recover();
  w.chain.mine();
  await b.etches.tickAll();
  expect(w.chain.sent.length).toBe(3);
  const c = b.again();
  await finish(c);
  expect((await c.get(`/api/etch/${q.id}`)).j.status).toBe("done");
  expect(new Set(w.chain.sent).size).toBe(w.chain.sent.length); // nothing went out twice
});

test("XSS: names stay text in the page, the tags and the card", async () => {
  const w = world();
  const name = `</title><script>x()</script>"{{ETCH_MANIFEST}}`;
  const about = `"><img src=x onerror=y()> $& </script><script>z()`;
  const { q, job } = await paid(w, 900, { name, about });
  expect((await w.post("/api/etch", { quoteId: q.id, job })).status).toBe(201);
  await finish(w);
  const { page } = (await w.get(`/api/etch/${q.id}`)).j;
  const html = new TextDecoder().decode(parseInscriptions(await (await w.req(`/api/chain/tx/${page.txid}`)).text())[0]!.body);
  expect(html.match(/<script/g)).toHaveLength(1);
  expect(html.match(/<\/script>/g)).toHaveLength(1);
  expect(html.match(/<\/title>/g)).toHaveLength(1);
  expect(html).not.toContain("<img");
  expect(html.match(/etch-model/g)).toHaveLength(1); // the manifest is there one time
  const m = JSON.parse(/let m=(.*);\(await import\(.*<\/script>$/.exec(html)![1]!);
  expect(m.meta).toMatchObject({ name, about });
  const site = await (await w.req(`/m/${q.id}`)).text();
  expect(site).not.toContain("<script");
  expect(site).not.toContain("<img");
  expect(site).toContain("og:image");
  expect(site).toContain("$&#38; ");
  expect((await w.req(`/api/card/${q.id}.png`)).status).toBe(200);
  expect(fillTags("<head><title>a</title></head>", { title: "$&$1", description: "", url: "" })).toContain("<title>$&#38;$1</title>");
  const model = await readyModel(w);
  expect((await quoteFor(w, model, { name: "x".repeat(61) })).status).toBe(400);
  expect((await quoteFor(w, model, { about: "x".repeat(281) })).status).toBe(400);
  expect((await quoteFor(w, model, { prompt: "x".repeat(201) })).status).toBe(400);
  expect((await quoteFor(w, model, { name: "\u202e \u0000" })).status).toBe(400);
  expect((await quoteFor(w, model, { ordinalsAddress: "bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq" })).status).toBe(400);
});

test("mainnet is off without both settings", async () => {
  const good = "bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq";
  const on = (e: Record<string, string>) => loadConfig({ NETWORK: "mainnet", ENGINE_ID_MAINNET: `${"ab".repeat(32)}i0`, ...e });
  expect(on({}).chainOff).toBeTruthy();
  expect(on({ FEE_ADDRESS: good }).chainOff).toBeTruthy();
  expect(on({ MAINNET_ENABLE: "true", FEE_ADDRESS: good }).chainOff).toBeTruthy();
  expect(on({ MAINNET_ENABLE: "1" }).chainOff).toBeTruthy();
  expect(on({ MAINNET_ENABLE: "1", FEE_ADDRESS: ORD }).chainOff).toBeTruthy();
  expect(on({ MAINNET_ENABLE: "1", FEE_ADDRESS: good }).quoteOff).toBeNull();
  expect(loadConfig({}).network).toBe("testnet4");
  const w = world({ NETWORK: "mainnet", ENGINE_ID_MAINNET: `${"ab".repeat(32)}i0`, FEE_ADDRESS: good });
  expect(w.etches.running).toBe(false);
  expect(await quoteFor(w, await readyModel(w))).toMatchObject({ status: 503, j: { code: "etching_off" } });
  expect((await w.post("/api/etch", { quoteId: "x", job: {} })).status).toBe(503);
  expect((await w.get(`/api/address/${good}/utxos`)).status).toBe(503);
  expect((await w.get("/api/health")).j).toMatchObject({ ok: true, etching: false });
});

test("cleanup: unpaid models go away after 48 hours, models with sats stay", async () => {
  const w = world();
  const a = await readyModel(w);
  const b = await paid(w);
  await w.post(`/api/quote/${b.q.id}/address`, { payAddress: b.f.payAddress });
  await w.models.cleanup();
  expect(w.models.get(a)).not.toBeNull();
  w.t.offset = 49 * 3600_000;
  await w.models.cleanup();
  expect(w.models.get(a)).toBeNull();
  expect(fs.existsSync(w.models.file(a))).toBe(false);
  expect(w.models.get(b.q.modelId)).not.toBeNull();
  expect((await w.post("/api/etch", { quoteId: b.q.id, job: b.job })).status).toBe(201); // late, but paid
});

test("static files: fallback, headers, and no way out of the folder", async () => {
  const w = world();
  fs.writeFileSync(path.join(w.cfg.webDist, "assets/app-12345678.js"), "1");
  const r = await w.req("/gallery");
  expect([r.status, r.headers.get("x-content-type-options")]).toEqual([200, "nosniff"]);
  expect(r.headers.get("content-security-policy")).toContain("worker-src 'self' blob:");
  const js = await w.req("/assets/app-12345678.js");
  expect(js.headers.get("cache-control")).toContain("immutable");
  expect(js.headers.get("content-type")).toContain("javascript");
  for (const p of ["/..%2foutside.txt", "/%2e%2e%2foutside.txt", "/assets/..%2f..%2foutside.txt", "/.env", "/x.js"]) expect([p, (await w.req(p)).status]).toEqual([p, 404]);
  expect((await w.req("/api/nope")).status).toBe(404);
});
