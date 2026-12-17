import { createRecovery, type CreateInput } from "../src/job";
import { payAddressOf, xonlyOf } from "../src/keys";
import { PAGE_TOKEN } from "../src/quote";
import { sha256, utf8, concatBytes } from "../src/tx";

/** Repeatable bytes that do not compress. */
export function bytes(n: number, seed = "x"): Uint8Array {
  const out: Uint8Array[] = [];
  for (let i = 0; i * 32 < n; i++) out.push(sha256(utf8(`${seed}${i}`)));
  return concatBytes(...out).slice(0, n);
}
const addr = (n: number) => payAddressOf(xonlyOf(n.toString(16).padStart(64, "0")), "regtest");
export const ORD = addr(2);
export const REFUND = addr(3);
export const OWNER = addr(4);
export const PAGE = { contentType: "text/html;charset=utf-8", template: `<!doctype html><title>m</title><script type="application/json" id="m">${PAGE_TOKEN}</script><script>/*run*/</script>` };
export function input(sizes: number[], o: Partial<CreateInput> = {}): CreateInput {
  return {
    network: "regtest", feeRate: 1, pieces: sizes.map((n, i) => ({ body: bytes(n, `p${i}-`), contentType: "application/octet-stream" })), meta: { name: "bird </script> $&" },
    page: PAGE, refundAddress: REFUND, ordinalsAddress: ORD, feeAddress: OWNER, ...o,
  };
}
export const make = (sizes: number[], o: Partial<CreateInput> = {}) => {
  const i = input(sizes, o);
  return { i, f: createRecovery(i) };
};
