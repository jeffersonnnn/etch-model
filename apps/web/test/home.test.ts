import { expect, test } from "bun:test";
import fs from "node:fs";
import { engineText, MARK } from "../src/pages/home/weights";
import { priceOf } from "../src/lib/price";
import { realFor, payAddressOfTest } from "../scripts/bird-quote";
import { sizesFor } from "../src/pages/home/cost";

test("the loupe can still read the integers: the engine has the line that it follows, once", () => {
  expect(engineText.split(MARK).length).toBe(2);
  expect(engineText).toContain("export class Model");
});
test("the price slider gives the total and the pieces of the real quote", () => {
  for (const bytes of [155_946, 6_500_000]) {
    const q = realFor(bytes, payAddressOfTest, 2.5), s = sizesFor(bytes);
    expect(priceOf(s, 2.5).total).toBe(q.total);
    expect(s.vsizes.length - 4).toBe(Math.ceil(bytes / 395_000));
  }
});
test("the plate has whole lines", () => {
  const b = fs.readFileSync(new URL("../public/plate.bin", import.meta.url));
  let o = 0, n = 0;
  while (o < b.length) { o += 3 + (b[o]! | (b[o + 1]! << 8)) * 5; n++; }
  expect(o).toBe(b.length);
  expect(n).toBeGreaterThan(1000);
});
