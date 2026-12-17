// The rules that stop a payment, and the rules that stop a signature.
import { expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";
import { pageTemplate } from "@etch/btc";
import { ENGINE, OWNER, REFUND } from "../../server/test/helpers";
import { fees } from "../src/lib/actions";
import { checkQuote, checkRate } from "../src/lib/check";
import { Etch, startEtch } from "../src/lib/etch";
import { readPins } from "../src/lib/pins";
import { Preview } from "../src/lib/preview";
import { LocalJob } from "../src/lib/recover";
import { begin, blocks, N, pay, RAN, setup } from "./kit";

const late = 31 * 60_000;
test("a late payment at a higher rate: the exact cost first, and a signature only after the yes", async () => {
  const k = await setup();
  const { q, etch, f } = await begin(k);
  await etch.refresh();
  pay(k.w, f.payAddress, 2_000_000);
  k.w.t.offset += late;
  let rate = 100;
  k.net.change = (p, j) => (p === "/api/fees" ? { ...j, rate } : j);
  const s = await etch.refresh();
  expect(s.phase).toBe("price_rose");
  expect(s.ask).toMatchObject({ rate: 100, extra: s.ask!.fees - f.quote.minerFee - f.quote.buffer });
  expect((await etch.refresh()).phase).toBe("price_rose"); // it waits
  rate = 400;
  const more = await etch.acceptCost(s.ask!); // the rate rose again after the yes
  expect(more.phase).toBe("price_rose");
  expect(more.ask!.fees).toBeGreaterThan(s.ask!.fees);
  rate = 100;
  expect((await etch.refresh()).phase).toBe("writing");
  expect(fees((await etch.file())!)).toBe(s.ask!.fees);
  expect((await k.store.get(q.id))!.okFees).toBe(s.ask!.fees);
});
test("the exact top-up that the page asked for is a yes, another amount is not", async () => {
  for (const exact of [true, false]) {
    const k = await setup();
    const { etch, f } = await begin(k);
    await etch.refresh();
    pay(k.w, f.payAddress, f.quote.total);
    k.w.t.offset += late;
    k.net.change = (p, j) => (p === "/api/fees" ? { ...j, rate: 20 } : j);
    const s = await etch.refresh();
    expect(s.phase).toBe("price_rose");
    pay(k.w, f.payAddress, s.funds!.missing + (exact ? 0 : 500_000));
    const t = await etch.refresh();
    expect(t.phase).toBe(exact ? "writing" : "price_rose");
    if (!exact) expect(t.ask).not.toBeNull();
  }
});
test("a repair never takes a higher rate without a yes", async () => {
  const k = await setup();
  const { etch, f } = await begin(k);
  const first = pay(k.w, f.payAddress, f.quote.total, false);
  await etch.refresh();
  k.w.chain.drop(first.txid);
  for (const id of [...k.w.chain.sent]) k.w.chain.drop(id);
  pay(k.w, f.payAddress, 3_000_000);
  k.net.change = (p, j) => (p === "/api/fees" ? { ...j, rate: 500 } : j);
  for (let i = 0; i < 8; i++) await k.w.etches.tickAll();
  expect((await etch.refresh()).phase).toBe("writing"); // signed again at the rate of the price
  expect(fees((await etch.file())!)).toBeLessThanOrEqual(f.quote.minerFee + f.quote.buffer);
});
test("a second payment: shown when the job is done, and it goes back without changing the job", async () => {
  const k = await setup();
  const { etch, f } = await begin(k);
  await etch.refresh();
  pay(k.w, f.payAddress, f.quote.total);
  await etch.refresh();
  pay(k.w, f.payAddress, 70_000);
  await blocks(k.w);
  const s = await etch.refresh();
  expect(s.leftover).toBe(70_000);
  expect(s.problem).toContain("70,000");
  const r = (await etch.planRefund(1)).sweep!;
  expect(r.value).toBe(70_000 - r.fee);
  await etch.applyRefund(r);
  k.w.t.offset += 6000; // the server keeps the coins of an address for 5 seconds
  const t = await etch.refresh();
  expect(["done", "final"]).toContain(t.phase);
  expect(t.leftover).toBe(0);
});
test("the file from before the payment asks for no second payment while the job runs", async () => {
  const k = await setup(500_000); // two pieces: the rest waits at the payment address
  const { etch, f, rec, q } = await begin(k);
  await etch.refresh();
  pay(k.w, f.payAddress, f.quote.total);
  await etch.refresh();
  await k.w.etches.tickAll();
  k.w.chain.mine();
  const j = LocalJob.open(rec.file, () => k.w.chain);
  expect(await j.payment()).toMatchObject({ state: "under", started: true });
  await expect(j.sign(await k.api.file(k.modelId))).rejects.toThrow("signed already");
  const other = await setup();
  const b = new Etch({ ...k.deps, store: other.store }, q.id);
  await b.refresh();
  await b.importFile(rec.file);
  k.net.down = true;
  const s = await b.refresh();
  expect([s.phase, s.funds]).toEqual(["needs_file", null]);
});
test("no key before the exact bytes ran, the rate is checked, and the storage works", async () => {
  const k = await setup();
  const q = await k.api.quote(k.ask);
  const file = await k.api.file(k.modelId);
  let tokens = 3;
  let broken = false;
  const runner = { load: async () => { if (broken) throw new Error("bad model"); return { params: 1, bytes: 1 }; }, run: async () => ({ text: "", tokens, ms: 1, stopped: false }) };
  const v = new Preview(() => runner);
  expect(v.previewReady(q)).toBe(false);
  await expect(startEtch(k.deps, k.ask, q, file, N, v)).rejects.toThrow("did not run");
  await v.check(file.slice(1));
  expect(v.previewReady(q)).toBe(false); // other bytes
  tokens = 0;
  await expect(v.check(file)).rejects.toThrow();
  expect(v.previewReady(q)).toBe(false);
  tokens = 3;
  await v.check(file);
  expect(v.previewReady(q)).toBe(true);
  broken = true;
  await expect(v.check(file)).rejects.toThrow("bad model");
  expect(v.previewReady(q)).toBe(false);

  const start = (rate: number | null, disagree: boolean) => {
    k.net.change = (p, j) => (p === "/api/fees" ? { ...j, disagree } : j);
    return startEtch({ ...k.deps, publicRate: async () => rate }, k.ask, q, file, N, RAN);
  };
  await expect(start(null, true)).rejects.toThrow("do not agree");
  expect(() => checkRate(500, 3, false)).toThrow("public source");
  expect(() => checkRate(15, 3, true)).not.toThrow();
  expect((await start(null, false)).rev).toBe(-1);
});
test("pins: mainnet does not start without them, and wrong pins stop the build", async () => {
  const good = "bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq";
  expect(readPins({})).toEqual({});
  expect(readPins({ ETCH_PIN_FEE_ADDRESS_MAINNET: good, ETCH_PIN_ENGINE_MAINNET: ENGINE })).toEqual({ mainnet: { feeAddress: good, engine: ENGINE } });
  expect(() => readPins({ ETCH_PIN_FEE_ADDRESS_MAINNET: good })).toThrow("both");
  expect(() => readPins({ ETCH_PIN_FEE_ADDRESS_MAINNET: OWNER, ETCH_PIN_ENGINE_MAINNET: ENGINE })).toThrow("not a valid");
  expect(() => readPins({ ETCH_PIN_FEE_ADDRESS_MAINNET: good, ETCH_PIN_ENGINE_MAINNET: "x" })).toThrow("inscription id");
  const k = await setup();
  const q = await k.api.quote(k.ask);
  const file = await k.api.file(k.modelId);
  const main = { ...q, network: "mainnet" as const, input: { ...q.input, network: "mainnet" as const } };
  expect(() => checkQuote(k.ask, main, file, "mainnet", {})).toThrow("without the fee address");
  expect(() => checkQuote(k.ask, q, file, N, { regtest: { feeAddress: REFUND, engine: ENGINE } })).toThrow("fee address");
  expect(() => checkQuote(k.ask, q, file, N, { regtest: { feeAddress: OWNER, engine: `${"cd".repeat(32)}i0` } })).toThrow("the engine");
  expect(q.input.page!.template).toBe(pageTemplate("Bird", ENGINE));
});
test("a 10 MB job: payment, signature, and the end", async () => {
  const k = await setup(10_000_000);
  const { etch, f } = await begin(k);
  await etch.refresh();
  pay(k.w, f.payAddress, f.quote.total);
  expect((await etch.refresh()).phase).toBe("writing");
  await blocks(k.w, 4);
  expect(["done", "final"]).toContain((await etch.refresh()).phase);
});

const exe = process.env.TEST_BROWSER ?? "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser";
test.skipIf(!fs.existsSync(exe))("IndexedDB in a real browser keeps a signed 10 MB job after a reload", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "etch-idb-"));
  fs.writeFileSync(path.join(dir, "t.ts"), `import { openStore, jobBytes } from ${JSON.stringify(path.resolve(import.meta.dir, "../src/lib/store.ts"))}; Object.assign(globalThis, { openStore, jobBytes });`);
  const built = await Bun.build({ entrypoints: [path.join(dir, "t.ts")], target: "browser", format: "esm" });
  const js = await built.outputs[0]!.text();
  const web = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: (r) => (r.url.endsWith(".js") ? new Response(js, { headers: { "content-type": "text/javascript" } }) : new Response("<!doctype html><script type=module src=/t.js></script>", { headers: { "content-type": "text/html" } })) });
  const ctx = await chromium.launchPersistentContext(path.join(dir, "profile"), { headless: true, executablePath: exe });
  try {
    const page = await ctx.newPage();
    const ready = () => page.waitForFunction(() => "openStore" in globalThis);
    await page.goto(`http://127.0.0.1:${web.port}/`);
    await ready();
    const kind = await page.evaluate(async () => {
      const g = globalThis as any;
      const { store, kind } = await g.openStore();
      await store.probe(g.jobBytes(10_000_000));
      const r = { id: "a", modelId: "m", network: "testnet4", name: "n", createdAt: 1, payAddress: "p", file: "x", rev: -1, checked: true, savedRev: -1, etch: new Uint8Array(10_000_000) };
      await store.update("a", () => r);
      await store.update("a", (o: any) => { const { etch: _, ...x } = o; return { ...x, rev: 0, file: "ab".repeat(10_400_000) }; });
      return kind;
    });
    expect(kind).toBe("idb");
    await page.reload();
    await ready();
    const back = await page.evaluate(async () => {
      const { store } = await (globalThis as any).openStore();
      const all = await store.list();
      return [all.length, all[0].rev, all[0].file === "ab".repeat(10_400_000), all[0].etch === undefined];
    });
    expect(back).toEqual([1, 0, true, true]);
    // A browser without IndexedDB refuses before the payment.
    await page.addInitScript(() => Object.defineProperty(globalThis, "indexedDB", { value: undefined }));
    await page.reload();
    await ready();
    const no = await page.evaluate(async () => { const { store, kind } = await (globalThis as any).openStore(); return [kind, await store.probe(1).catch((e: Error) => e.message)]; });
    expect(no[0]).toBe("memory");
    expect(no[1]).toContain("can not store");
  } finally {
    await ctx.close();
    web.stop(true);
    fs.rmSync(dir, { recursive: true, force: true });
  }
}, 60_000);
