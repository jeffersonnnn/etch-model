// The fee speed: a name from the client, a rate from us.
import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { openDb } from "../src/db";
import { browser, quoteFor, readyModel, world } from "./helpers";

// Both sources agree: 5, 3, 2, and 0.4 for a day. The patient rule gives 1.3 times 0.4.
const rates = { "1": 5, "3": 3, "6": 2, "144": 0.4 };
const market = (env: Record<string, string> = { MIN_FEE_RATE: "0.1" }) => { const w = world(env); w.net.rates = rates; return w; };
const DAY = 24 * 3600_000;

test("each speed gets our rate, and the quote keeps the name", async () => {
  const w = market();
  expect((await w.get("/api/fees")).j).toMatchObject({ rate: 3, speeds: { fast: 5, normal: 3, patient: 0.52 } });
  const id = await readyModel(w, 5000);
  for (const [speed, rate] of [["fast", 5], ["normal", 3], ["patient", 0.52]] as const) {
    const { status, j } = await quoteFor(w, id, { speed });
    expect([status, j.quote.feeRate, j.input.feeRate, j.speed, j.speeds]).toEqual([201, rate, rate, speed, { fast: 5, normal: 3, patient: 0.52 }]);
    expect((await w.get(`/api/quote/${j.id}`)).j.speed).toBe(speed);
    expect((await w.get(`/api/etch/${j.id}`)).j.speed).toBe(speed);
  }
});
test("an old client without the field gets the same quote as before", async () => {
  const w = market();
  const id = await readyModel(w);
  for (const o of [{}, { speed: null }, { speed: "normal" }]) {
    const { j } = await quoteFor(w, id, o);
    expect([j.quote.feeRate, "speed" in j.quote, "speed" in j.input]).toEqual([3, false, false]);
  }
});
test("only the fixed names, and a rate from the client changes nothing", async () => {
  const w = market();
  const id = await readyModel(w);
  for (const speed of ["", "Fast", "slow", "economy", "constructor", "__proto__", 0, 0.1, true, {}, ["patient"], { speed: "patient" }, "patient "])
    expect([speed, await quoteFor(w, id, { speed })]).toMatchObject([speed, { status: 400, j: { code: "bad_speed" } }]);
  const { j } = await quoteFor(w, id, { speed: "patient", feeRate: 0.1, rate: 0.1, speeds: { patient: 0.1 }, quote: { feeRate: 0.1 }, input: { feeRate: 0.1 } });
  expect(j.quote.feeRate).toBe(0.52);
});
test("the owner's minimum is a floor, and patient is never above normal", async () => {
  expect((await market({ MIN_FEE_RATE: "1" }).get("/api/fees")).j.speeds).toEqual({ fast: 5, normal: 3, patient: 1 });
  expect((await market({ MIN_FEE_RATE: "4" }).get("/api/fees")).j.speeds).toEqual({ fast: 5, normal: 4, patient: 4 });
  expect((await market({ MIN_FEE_RATE: "0.1", FEE_TIER: "economy" }).get("/api/fees")).j.speeds).toEqual({ fast: 5, normal: 0.4, patient: 0.4 });
});
test("one source alone with a wild next-block rate is marked", async () => {
  const w = market();
  await w.get("/api/fees");
  w.net.rates = undefined;
  w.net.only = { ...rates, "1": 400 };
  w.t.offset = 31_000;
  expect((await w.get("/api/fees")).j.disagree).toBe(true);
});
test("a patient job: signed at its rate, and a job with another speed or rate is refused", async () => {
  const w = market();
  const id = await readyModel(w, 500_000);
  const q = (await quoteFor(w, id, { speed: "patient" })).j;
  for (const change of [(i: any) => ({ ...i, speed: undefined }), (i: any) => ({ ...i, speed: "fast" }), (i: any) => ({ ...i, feeRate: 0.1 })]) {
    const r = await w.post("/api/etch", { quoteId: q.id, job: (await browser(w, q, change)).job });
    expect([r.status, r.j.code]).toEqual([400, "job_rejected"]);
  }
  const { f, job } = await browser(w, q);
  expect(f.quote).toEqual(q.quote);
  for (const s of job.steps) expect(s.fee / s.vsize).toBeCloseTo(0.52, 1);
  expect((await w.post("/api/etch", { quoteId: q.id, job })).status).toBe(201);
  // Each block comes a day late. Nothing expires, nothing is deleted, nobody needs the browser.
  for (let n = 0; n < 4; n++) {
    await w.etches.tickAll();
    w.t.offset += DAY - 3600_000;
    await w.etches.tickAll();
    await w.models.cleanup();
    expect((await w.get(`/api/etch/${q.id}`)).j).toMatchObject({ status: n < 3 ? "active" : "done", stuck: [] });
    w.chain.mine();
  }
  w.t.offset += 400 * DAY;
  await w.models.cleanup();
  expect(w.models.get(id)).not.toBeNull();
});
test("a payment that left the mempools after we saw it keeps its model", async () => {
  const w = market();
  const id = await readyModel(w);
  const q = (await quoteFor(w, id, { speed: "patient" })).j;
  const { f, job } = await browser(w, q);
  await w.post(`/api/quote/${q.id}/address`, { payAddress: f.payAddress });
  await w.get(`/api/address/${f.payAddress}/utxos`);
  const gone = new Map(w.chain.txs);
  w.chain.txs.clear();
  w.t.offset = 3 * DAY;
  await w.models.cleanup();
  expect(w.models.get(id)).not.toBeNull();
  gone.forEach((t, k) => w.chain.txs.set(k, t));
  expect((await w.post("/api/etch", { quoteId: q.id, job })).status).toBe(201);
  // Without any sight of a payment the old rule holds, and 30 days later too.
  const other = await readyModel(w);
  w.t.offset = 6 * DAY;
  await w.models.cleanup();
  expect(w.models.get(other)).toBeNull();
});
test("a database from before this change opens, and its quotes are normal", async () => {
  const w = market();
  const q = (await quoteFor(w, await readyModel(w))).j;
  w.db.close();
  const old = new Database(path.join(w.cfg.data, "etch.sqlite"));
  old.exec("ALTER TABLE quotes DROP COLUMN seen");
  old.close();
  expect(fs.existsSync(path.join(w.cfg.data, "etch.sqlite"))).toBe(true);
  openDb(w.cfg.data).close();
  const b = w.again();
  expect((await b.get(`/api/quote/${q.id}`)).j).toMatchObject({ speed: "normal", quote: q.quote });
});
