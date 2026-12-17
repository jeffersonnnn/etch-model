import { expect, test } from "bun:test";
import { inscriptionUrl, keptOf, paramsLine } from "../src/pages/ui";

test("an inscription link goes to a site that has it", () => {
  const id = `${"ab".repeat(32)}i0`;
  expect(inscriptionUrl("mainnet", id)).toBe(`https://ordinals.com/inscription/${id}`);
  expect(inscriptionUrl("testnet4", id)).toBe(`https://mempool.space/testnet4/tx/${"ab".repeat(32)}`);
});
test("one line for the parameters", () => {
  expect(paramsLine(260_032, 249_856)).toBe("260,032 parameters, 249,856 kept");
  for (const same of [260_032, null, undefined]) expect(paramsLine(260_032, same)).toBe("260,032 parameters");
  expect([keptOf({ paramsKept: 5 }), keptOf({})]).toEqual([5, null]);
});
