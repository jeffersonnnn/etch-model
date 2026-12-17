import type { Step } from "./types";

// Bitcoin Core 31+ limits a cluster to 101 kvB and 64 txs. Older nodes limit a chain to 101 kvB and 25 txs.
// We stay below both, with room for an unconfirmed payment and its parents.
export const MAX_UNCONFIRMED_VSIZE = 100_000;
export const MAX_UNCONFIRMED_COUNT = 23;

export type PlainStep = Omit<Step, "after" | "confirmed">;
/**
 * Adds the dependencies. A parent must be in a block before its children go out when the parent and all
 * its descendants together are over the mempool limits.
 * When pieces wait for a block, the commit step waits until all pieces are in a block, so a manifest on
 * the chain never lists a piece that is not there.
 */
export function makePlan(steps: PlainStep[], isConfirmed: (txid: string) => boolean = () => false): Step[] {
  const byTxid = new Map(steps.map((s) => [s.txid, s]));
  const parents = new Map(steps.map((s) => [s.id, [...new Set(s.inputs.map((i) => byTxid.get(i.txid)).filter((p) => !!p))]]));
  const below = (root: PlainStep) => {
    const seen = new Set([root.id]);
    for (let grew = true; grew; ) {
      grew = false;
      for (const s of steps)
        if (!seen.has(s.id) && parents.get(s.id)!.some((p) => seen.has(p.id))) {
          seen.add(s.id);
          grew = true;
        }
    }
    return steps.filter((s) => seen.has(s.id) && !isConfirmed(s.txid));
  };
  const big = new Set(
    steps
      .filter((s) => {
        const d = below(s);
        return d.length > MAX_UNCONFIRMED_COUNT || d.reduce((n, x) => n + x.vsize, 0) > MAX_UNCONFIRMED_VSIZE;
      })
      .map((s) => s.id),
  );
  const plan = steps.map((s): Step => {
    const p = parents.get(s.id)!;
    const wait = (x: PlainStep) => big.has(x.id);
    return { ...s, after: p.filter((x) => !wait(x)).map((x) => x.id), confirmed: p.filter(wait).map((x) => x.id) };
  });
  const pieces = plan.filter((s) => s.kind === "piece");
  const slow = pieces.some((s) => s.confirmed.length > 0);
  for (const c of plan) if (c.kind === "commit") c[slow ? "confirmed" : "after"].push(...pieces.map((p) => p.id));
  return plan;
}
