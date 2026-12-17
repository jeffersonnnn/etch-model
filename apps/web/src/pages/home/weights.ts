// The integers in the model file, for the loupe and the thickness of the lines. The engine turns them into floats and drops them,
// so a second worker runs the same engine text with one more statement that keeps them. It ends as soon as it has answered.
// @ts-expect-error the bundler gives the text of this file, and TypeScript reads it as a module
import engine from "../../../../../packages/engine/src/engine.js" with { type: "text" };

export const MARK = "q = d.tensor(r, c, k);";
export const engineText = engine as unknown as string;
const job = `
self.onmessage = async (e) => {
  const model = await Model.decode(new Uint8Array(e.data)), list = [];
  for (const [k, w] of Object.entries(model.w)) {
    const q = model.ints && model.ints[k];
    if (q) list.push(q);
    else if (!model.ints && w.length > 999) { let m = 1e9; for (const v of w) if (v && Math.abs(v) < m) m = Math.abs(v); list.push(Int32Array.from(w, (v) => Math.round(v / m))); }
  }
  // Leave out rows that are half empty: they are words that the model hardly uses, and they would give no ink.
  const D = model.dim, all = new Int16Array(list.reduce((a, b) => a + b.length, 0)); let o = 0;
  for (const a of list) for (let i = 0; i < a.length; i += D) { const row = a.subarray(i, i + D); let z = 0; for (const v of row) z += !v; if (z < row.length / 2) { all.set(row, o); o += row.length; } }
  const used = all.slice(0, o); self.postMessage(used, [used.buffer]);
};`;
export function readWeights(file: Uint8Array, signal: AbortSignal): Promise<Int16Array> {
  const url = URL.createObjectURL(new Blob([engineText.replace(MARK, `${MARK} (m.ints ||= {})[n] = q;`), job], { type: "text/javascript" }));
  const w = new Worker(url, { type: "module" });
  const end = () => { w.terminate(); URL.revokeObjectURL(url); };
  return new Promise<Int16Array>((ok, fail) => {
    w.onmessage = (e) => ok(e.data as Int16Array);
    w.onerror = () => fail(new Error("The weights did not load."));
    signal.addEventListener("abort", () => fail(new Error("closed")), { once: true });
    w.postMessage(file.slice());
  }).finally(end);
}
