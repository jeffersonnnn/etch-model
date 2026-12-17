import { expect, test } from "bun:test";
import { FeeService } from "../src/fees";
const svc = (median: unknown, live = true) => new FeeService({ network: "mainnet", esplora: [], feeTier: "slow", minFeeRate: 0.3, liveFees: live } as any, (async (u: string) => {
  if (u.includes("mempool-blocks")) return Response.json([{ medianFee: 2 }, { medianFee: 0.5 }, { medianFee: median }]);
  if (u.includes("/v1/fees/recommended")) return Response.json({ fastestFee: 2, halfHourFee: 1, hourFee: 1, economyFee: 1, minimumFee: 0.1 });
  if (u.endsWith("/fee-estimates")) return Response.json({ 1: 2, 2: 2, 3: 1.5, 6: 1.2, 144: 1 });
  return Response.json({ USD: 45000 });
}) as any, Date.now);
test("the live mempool lowers the rate, never raises it, and never goes below the minimum", async () => {
  expect((await svc(0.2).get())!.rate).toBeCloseTo(0.4);
  expect((await svc(0.05).get())!.rate).toBe(0.3);
  const slow = (await svc(0.2, false).get())!.rate;
  expect((await svc(40).get())!.rate).toBe(slow);
  expect((await svc("x").get())!.rate).toBe(slow);
});
