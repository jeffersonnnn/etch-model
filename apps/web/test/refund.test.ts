// Refunds of a running job, and prices below 1 sat/vB.
import { expect, test } from "bun:test";
import { EsploraSource, mergeFees } from "@etch/btc";
import { publicRate, raiseRate } from "../src/lib/actions";
import { checkRate } from "../src/lib/check";
import { Etch } from "../src/lib/etch";
import { LocalJob } from "../src/lib/recover";
import { lookRefund, refused, RefundRefused } from "../src/lib/refund";
import { begin, blocks, pay, setup } from "./kit";

/** A signed job with everything in the mempool, and a node with fee rules. */
async function running(extra = 0, incremental = 1) {
  const k = await setup(30_000);
  const b = await begin(k);
  await b.etch.refresh();
  pay(k.w, b.f.payAddress, b.f.quote.total + extra);
  expect((await b.etch.refresh()).phase).toBe("writing");
  await k.w.etches.tickAll();
  k.w.chain.incremental = incremental;
  return { k, ...b, file: (await b.etch.file())! };
}
test("the first refund that the page offers is accepted, and it is the smallest", async () => {
  for (const incremental of [1, 0.1]) {
    const { k, etch, file } = await running(0, incremental);
    const x = await etch.planRefund(null);
    expect(x.sweep!.replaces).toBe(file.job!.steps.length);
    expect(x.sweep!.fee).toBe(x.sweep!.replacedFees + Math.ceil(x.sweep!.vsize * incremental));
    const low = await lookRefund(file, { ...k.w.chain, incrementalRate: async () => incremental - 0.05 } as never, null, 1); // a little less is refused
    await expect(k.w.chain.broadcast(low.sweep!.hex)).rejects.toThrow("not enough additional fees");
    expect((await etch.planRefund(1)).sweep!.fee).toBe(x.sweep!.fee); // a lower rate in the field changes nothing
    const more = (await etch.planRefund(x.rate + 5)).sweep!;
    expect(more.fee / more.vsize).toBeGreaterThanOrEqual(x.rate + 5);
    await expect(etch.planRefund(x.rate * 2 + 3000)).rejects.toThrow("too high");
    await etch.applyRefund(x.sweep!);
    expect(await etch.refresh()).toMatchObject({ phase: "refunded", payment: null });
    await k.w.etches.tickAll();
    const v = await k.api.etch(etch.id);
    expect([v.status, ...v.pieces.map((p) => p.state), v.page.state]).toEqual(["cancelled", "not_sent", "not_sent"]);
  }
});
test("to let the job finish is the advice when pieces are sent, with both amounts", async () => {
  const { k, etch, f } = await running();
  const x = await etch.planRefund(null);
  expect([x.advice, x.finishIsCheaper]).toEqual(["finish", x.finishBack >= x.sweep!.value]);
  expect(x.finishBack).toBeGreaterThan(0);
  await blocks(k.w);
  expect((await k.w.chain.utxos(f.refundAddress)).reduce((n, u) => n + u.value, 0)).toBe(x.finishBack);
  const done = await etch.planRefund(null);
  expect([done.sweep, done.advice, done.tooDear]).toEqual([null, null, false]);
});
test("a refusal is in plain words and gives the next good rate", async () => {
  const { k, file, rec } = await running();
  const j = LocalJob.open(JSON.stringify(file), () => Object.assign(Object.create(k.w.chain), { incrementalRate: async () => 0.1 })); // the API does not know the rule of the node
  const x = await j.refund(null, 1);
  const e = await j.send(x.sweep!).catch((y) => y);
  expect(e).toBeInstanceOf(RefundRefused);
  expect(e.message).not.toMatch(/insufficient|replacement|sendraw/);
  const again = (await j.refund(e.rate, 1)).sweep!;
  expect(again.fee).toBeGreaterThan(x.sweep!.fee);
  expect(await j.send(again)).toBe(again.txid);
  expect(rec.id).toBeTruthy();

  const s = { fee: 1000, vsize: 200 };
  const ask = (m: string) => refused(m, s).rate;
  expect(ask("insufficient fee, rejecting replacement ab, less fees than conflicting txs; 0.00001 < 0.00005")).toBe(26);
  expect(ask("insufficient fee, rejecting replacement ab, not enough additional fees to relay; 0.00000020 < 0.000002")).toBe(5.9);
  expect(ask("min relay fee not met, 1000 < 1300")).toBe(6.5);
  expect(ask("mempool min fee not met, 1000 < 2000 | network: timeout")).toBe(10);
  expect(ask("replacement-failed: insufficient feerate: does not improve feerate diagram")).toBe(7.25);
  expect([ask("bad-txns-inputs-missingorspent"), ask("network: timed out"), ask("dust")]).toEqual([null, null, null]);
});
test("a payment above the price is told while the job runs", async () => {
  const { etch, f } = await running(8000);
  expect((await etch.refresh()).payment).toMatchObject({ state: "over", received: f.quote.total + 8000 });
  const exact = await running();
  expect((await exact.etch.refresh()).payment).toBeNull();
});
test("a refund from /recover: no page asks for the payment again", async () => {
  const k = await setup();
  const { etch, f, rec } = await begin(k);
  expect((await etch.refresh()).phase).toBe("pay");
  pay(k.w, f.payAddress, 3000);
  expect((await etch.refresh()).phase).toBe("under");
  const j = LocalJob.open(rec.file, () => k.w.chain);
  await j.send((await j.refund(null, 1)).sweep!);
  k.w.t.offset += 6000;
  for (const e of [etch, new Etch(k.deps, etch.id)]) {
    const s = await e.refresh();
    expect([s.phase, s.funds]).toEqual(["cancelled", null]);
    expect(s.problem).toContain("Do not pay");
  }
  expect(await j.payment()).toMatchObject({ state: "none", used: true });
});

test("0.3 sat/vB: price, payment, a raise with a clear cost, and a refund", async () => {
  const k = await setup(30_000);
  k.w.cfg.feeTier = "slow";
  k.w.cfg.minFeeRate = 0.3;
  k.w.net.rates = { "1": 2.1, "3": 0.35, "6": 0.2, "144": 0.12 };
  k.deps.publicRate = async () => 0.2;
  k.w.t.offset += 31_000;
  const { etch, f } = await begin(k);
  expect(f.quote.feeRate).toBe(0.3);
  await etch.refresh();
  pay(k.w, f.payAddress, f.quote.total);
  expect((await etch.refresh()).phase).toBe("writing");
  await k.w.etches.tickAll();
  k.w.chain.incremental = 0.1;
  k.w.t.offset += 4 * 3600_000;
  await k.w.etches.tickAll();
  expect((await etch.refresh()).phase).toBe("stuck");
  const next = await etch.raiseRate();
  expect(next).toBeGreaterThanOrEqual(0.4);
  const ask = await etch.planRaise(next);
  if (ask.kind !== "funds") throw new Error(ask.kind);
  k.w.chain.mine([pay(k.w, f.payAddress, ask.missing, false).txid]);
  const p = await etch.planRaise(next);
  if (p.kind !== "signed") throw new Error(p.kind);
  await etch.applyRaise(p);
  await k.w.etches.tickAll();
  expect((await k.api.etch(etch.id)).transactions.every((t) => t.state !== "not_sent" && t.state !== "waiting")).toBe(true); // the fee rules of 0.1 take it
  const x = await etch.planRefund(null);
  expect(x.sweep!.fee).toBe(x.sweep!.replacedFees + Math.ceil(x.sweep!.vsize * 0.1));
  await blocks(k.w);
  expect(["done", "final"]).toContain((await etch.refresh()).phase);
});
test("the limits of the browser below 1 sat/vB", async () => {
  expect(() => checkRate(0.3, 0.1, false)).not.toThrow();
  expect(() => checkRate(2, 0.2, false)).not.toThrow();
  expect(() => checkRate(2.5, 0.2, false)).toThrow("public source");
  const only = (o: Record<string, unknown>) => async (u: string) => { const hit = Object.entries(o).find(([k]) => u.endsWith(k)); return hit ? Response.json(hit[1]) : new Response("", { status: 404 }); };
  expect(await publicRate("mainnet", only({ "/v1/fees/precise": { halfHourFee: 0.21 }, "/v1/fees/recommended": { halfHourFee: 1 } }))).toBe(0.21);
  expect(await publicRate("mainnet", only({ "/fee-estimates": { "3": 0.14 } }))).toBe(0.14);
  expect(raiseRate(null, 0.2)).toBe(0.2);
  expect(mergeFees({ fastestFee: 1, halfHourFee: 1, hourFee: 1, economyFee: 1 }, { "1": 0.3, "3": 0.2, "6": 0.2, "144": 0.1 })).toMatchObject({ medium: 0.2, slow: 0.2, disagree: false });
  const rule = (h: unknown) => new EsploraSource(["http://a"], { fetch: (async () => Response.json({ fee_histogram: h })) as never }).incrementalRate();
  expect([await rule([[3, 10], [0.1, 99]]), await rule([[1, 200_045], [0, 5]]), await rule([])]).toEqual([0.1, 1, 1]);
});
