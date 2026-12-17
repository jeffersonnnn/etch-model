// The three speeds: the patient rule, and a job that waits for days.
import { describe, expect, test } from "bun:test";
import { Broadcaster, MemoryStore } from "../../src/broadcaster";
import { mergeFees } from "../../src/fees";
import { build, createRecovery, exportRecovery, importRecovery, publicJob } from "../../src/job";
import { addressToScript } from "../../src/network";
import { FakeChain } from "../fake-chain";
import { input, OWNER } from "../fixtures";

const B = { "1": 2.005, "3": 2.005, "6": 1.07, "144": 0.12 };
const M = { fastestFee: 4.896, halfHourFee: 3.453, hourFee: 2.106, economyFee: 0.2, minimumFee: 0.1 };
describe("the patient rate", () => {
  test("real values of 2026-12-17: above the crowd at 0.2, far below medium", () => {
    expect(mergeFees(M, B)).toMatchObject({ medium: 3.453, economy: 0.2, patient: 0.26, disagree: false });
  });
  test("never under twice the relay minimum, also with one source", () => {
    expect(mergeFees({ ...M, economyFee: 0.1 }, B)!.patient).toBe(0.2);
    expect(mergeFees(null, { ...B, "144": 0.1 })!.patient).toBe(0.2);
    expect(mergeFees({ fastestFee: 3, halfHourFee: 2, hourFee: 2 }, null)!.patient).toBe(2);
  });
  test("a full mempool: at least twice the purge rate", () => {
    expect(mergeFees({ ...M, fastestFee: 9, halfHourFee: 8, hourFee: 6, minimumFee: 1.4, economyFee: 2.8 }, { "1": 9, "3": 8, "6": 6, "144": 0.8 })!.patient).toBe(3.12);
    expect(mergeFees({ ...M, fastestFee: 9, halfHourFee: 8, hourFee: 6, minimumFee: 2, economyFee: 2.1 }, { "1": 9, "3": 8, "6": 6, "144": 2 })!.patient).toBe(4);
  });
  test("a purge rate of 1 from the rounded API means 1 or less", () => {
    const r = { fastestFee: 5, halfHourFee: 4, hourFee: 3, economyFee: 1, minimumFee: 1 };
    expect(mergeFees(r, B)!.patient).toBe(0.2);
    expect(mergeFees(r, null)!.patient).toBe(2); // nothing says that less works
  });
  test("never more than medium, and junk does not move it", () => {
    expect(mergeFees({ ...M, minimumFee: 400 }, B)!.patient).toBe(3.453);
    expect(mergeFees({ ...M, minimumFee: NaN }, B)!.patient).toBe(0.26);
    expect(mergeFees({ fastestFee: 0.15, halfHourFee: 0.12, hourFee: 0.12, economyFee: 0.12 }, null)!.patient).toBe(0.12);
  });
});

function job(speed: "patient" | undefined, sizes = [395_000, 395_000], feeRate = 0.26) {
  const chain = new FakeChain();
  const i = input(sizes, { feeRate, ...(speed ? { speed } : {}) });
  const f = createRecovery(i);
  chain.pay(addressToScript(f.payAddress, "regtest"), f.quote.total);
  const t = { now: 1e12 };
  const b = new Broadcaster(chain, new MemoryStore(), { policy: { network: "regtest", feeAddress: OWNER }, now: () => t.now });
  return { chain, i, f, t, b };
}
const H = 3600_000;
test("the speed is in the recovery file, and no speed leaves the file as it was", async () => {
  const { f } = job("patient");
  expect(importRecovery(exportRecovery(f)).quote.speed).toBe("patient");
  expect("speed" in job(undefined).f.quote).toBe(false);
  expect({ ...f.quote, speed: undefined, createdAt: 0, expiresAt: 0 }).toEqual({ ...job(undefined).f.quote, speed: undefined, createdAt: 0, expiresAt: 0 } as never);
});
test("a patient job is stuck after a day, a normal one after 3 hours", async () => {
  for (const [speed, early] of [["patient", []], [undefined, ["fund"]]] as const) {
    const { chain, i, f, t, b } = job(speed);
    await b.submit(publicJob(build(f, i.pieces, await chain.utxos(f.payAddress))));
    await b.tick(f.payAddress);
    t.now += 23 * H;
    expect((await b.tick(f.payAddress)).stuck).toEqual([...early]);
    t.now += 2 * H;
    expect((await b.tick(f.payAddress)).stuck).toEqual(["fund"]);
  }
});
test("purged for days: the job stays active, tries again with pauses, and finishes", async () => {
  const { chain, i, f, t, b } = job("patient");
  const j = build(f, i.pieces, await chain.utxos(f.payAddress));
  await b.submit(publicJob(j));
  await b.tick(f.payAddress);
  chain.drop(j.job!.steps[0]!.txid);
  let tries = 0;
  chain.fail = () => (tries++, "mempool min fee not met, 100 < 200");
  for (let n = 0; n < 3 * 24 * 180; n++) { // three days, a round each 20 s
    t.now += 20_000;
    const r = await b.tick(f.payAddress);
    if (r.status !== "active" || r.stuck[0] !== "fund") throw new Error(JSON.stringify([n, r.status, r.reason, r.stuck]));
  }
  expect(tries).toBeLessThan(450); // 12,960 rounds
  // One late answer after hundreds of tries is not "the payment is gone".
  t.now += 600_000;
  chain.fail = () => "bad-txns-inputs-missingorspent";
  expect((await b.tick(f.payAddress)).status).toBe("active");
  for (let n = 0; n < 4; n++) await b.tick(f.payAddress);
  expect((await b.tick(f.payAddress)).status).toBe("needs_browser");
  chain.fail = null;
  let r = await b.tick(f.payAddress);
  expect([r.status, r.stuck]).toEqual(["active", []]);
  for (let n = 0; n < 3; n++) { t.now += 30 * H; chain.mine(); r = await b.tick(f.payAddress); }
  expect(r.status).toBe("done");
});
