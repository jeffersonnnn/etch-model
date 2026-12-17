// The price step and everything after it, for each speed.
import { expect, test } from "bun:test";
import { ESPLORA } from "@etch/btc";
import { publicRate } from "../src/lib/actions";
import { checkQuote, checkRate } from "../src/lib/check";
import { startEtch } from "../src/lib/etch";
import { choices, rateFor } from "../src/lib/speed";
import type { Speed } from "../src/lib/types";
import { begin, blocks, N, pay, RAN, setup } from "./kit";

const rates = { "1": 5, "3": 3, "6": 2, "144": 1 };
async function market(size = 900, speed?: Speed) {
  const k = await setup(size);
  k.w.net.rates = rates;
  if (speed) k.ask.speed = speed;
  return k;
}
test("every total on the price step is the total that the server then asks for", async () => {
  const k = await market(1_000_000);
  const q = await k.api.quote(k.ask);
  const all = choices(q);
  expect(all.map((x) => [x.speed, x.rate])).toEqual([["fast", 5], ["normal", 3], ["patient", 1.3]]);
  expect(all[2]!.total).toBeLessThan(all[1]!.total / 2);
  const file = await k.api.file(k.modelId);
  for (const x of all) {
    const ask = { ...k.ask, ...(x.speed === "normal" ? {} : { speed: x.speed }) };
    const s = await k.api.quote(ask);
    expect(checkQuote(ask, s, file, N).quote.total).toBe(x.total);
    expect(choices(s)).toEqual(all); // the same three numbers from each side
  }
});
test("a choice that gives nothing is not shown, and an old server shows no choice", async () => {
  const k = await market();
  k.w.net.rates = { "1": 3, "3": 3, "6": 3, "144": 1 };
  const q = await k.api.quote(k.ask);
  expect(choices(q).map((x) => x.speed)).toEqual(["normal", "patient"]);
  expect(choices({ ...q, speeds: { fast: 3, normal: 3, patient: 3 } })).toEqual([]);
  expect(choices({ ...q, speeds: undefined })).toEqual([]);
  expect(choices({ ...q, speeds: { fast: NaN, normal: 3, patient: 0 } })).toEqual([]);
});
test("a server that answers with another speed is stopped before a key exists", async () => {
  const k = await market(900, "patient");
  const file = await k.api.file(k.modelId);
  const q = await k.api.quote(k.ask);
  const { speed: _, ...plain } = k.ask;
  expect(() => checkQuote(k.ask, q, file, N)).not.toThrow();
  expect(() => checkQuote(plain, q, file, N)).toThrow("another speed");
  expect(() => checkQuote({ ...plain, speed: "fast" }, q, file, N)).toThrow("another speed");
  expect(() => checkQuote(k.ask, { ...q, speed: undefined }, file, N)).toThrow("another speed");
});
test("the public rate for fast is the next block, so an honest fast price passes", async () => {
  const f = async (u: string) => Response.json(u.startsWith(ESPLORA.mainnet[0]!) ? { fastestFee: 6, halfHourFee: 0.5 } : {});
  expect([await publicRate("mainnet", f, "fast"), await publicRate("mainnet", f), await publicRate("mainnet", f, "patient")]).toEqual([6, 0.5, 0.5]);
  expect(() => checkRate(6, 6, false)).not.toThrow();
  expect(() => checkRate(6, 0.5, false)).toThrow("public source");
  const k = await market(900, "fast");
  const asked: unknown[] = [];
  const q = await k.api.quote(k.ask);
  await startEtch({ ...k.deps, publicRate: async (_, s) => (asked.push(s), 5) }, k.ask, q, await k.api.file(k.modelId), N, RAN);
  expect(asked).toEqual(["fast"]);
});
test("paid late: a patient job is measured with the patient rate, not with the normal one", async () => {
  const k = await market(200_000, "patient");
  const { etch, f } = await begin(k);
  expect(f.quote).toMatchObject({ speed: "patient", feeRate: 1.3 });
  await etch.refresh();
  pay(k.w, f.payAddress, f.quote.total);
  k.w.t.offset += 5 * 3600_000;
  expect((await etch.refresh()).phase).toBe("writing"); // the normal rate of 3 would ask for more sats here
  expect((await etch.file())!.job!.steps.every((s) => s.fee / s.vsize < 1.5)).toBe(true);
  expect(rateFor({ rate: 3, speeds: { fast: 5, normal: 3, patient: 1.3 } }, "patient")).toBe(1.3);
  expect(rateFor({ rate: 3 }, "patient")).toBe(3);
});
test("a patient job to the end, with a raise to today's rate on the way", async () => {
  const k = await market(500_000, "patient");
  const { etch, f } = await begin(k);
  await etch.refresh();
  pay(k.w, f.payAddress, f.quote.total);
  expect((await etch.refresh()).phase).toBe("writing");
  expect(await etch.raiseRate()).toBe(3);
  const p = await etch.planRaise(3);
  if (p.kind !== "funds") throw new Error(p.kind); // the 10% buffer is far too small, so the page names the exact amount
  pay(k.w, f.payAddress, p.missing);
  const s = await etch.planRaise(3);
  if (s.kind !== "signed") throw new Error(s.kind);
  await etch.applyRaise(s);
  expect((await etch.file())!.job!.steps.every((x) => x.fee / x.vsize >= 2.99)).toBe(true);
  await blocks(k.w, 4);
  expect(["done", "final"]).toContain((await etch.refresh()).phase);
});
test("a patient job can stop before its pieces are out, and almost everything comes back", async () => {
  const k = await market(500_000, "patient");
  const { etch, f } = await begin(k);
  await etch.refresh();
  pay(k.w, f.payAddress, f.quote.total);
  await etch.refresh();
  await k.w.etches.tickAll(); // only the first transaction is out
  const r = (await etch.planRefund(null)).sweep!;
  expect(r.value).toBeGreaterThan(f.quote.total * 0.98);
  await etch.applyRefund(r);
  expect((await etch.refresh()).phase).toBe("refunded");
});
test("the payment left the mempools: the page warns before it asks for a second one", async () => {
  const k = await market(900, "patient");
  const { etch, f } = await begin(k);
  await etch.refresh();
  pay(k.w, f.payAddress, f.quote.total, false);
  await etch.refresh();
  k.w.chain.txs.clear();
  for (let i = 0; i < 8; i++) await k.w.etches.tickAll();
  k.w.t.offset += 6000;
  expect(await etch.refresh()).toMatchObject({ phase: "need_funds", funds: { gone: true } });
});
