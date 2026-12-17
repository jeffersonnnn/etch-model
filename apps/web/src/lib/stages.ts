// Press lines from the server, in plain words.
import type { ModelView, Stage } from "./types";
import { bytes, int } from "./format";
import { copy } from "../content/copy";
import { fill } from "./format";

export type Step = { id: string; text: string; state: "done" | "now" | "next" };
const num = (s: Stage, k: string) => (typeof s[k] === "number" ? (s[k] as number) : null);

function line(s: Stage): string | null {
  const c = copy.press;
  if (s.stage === "loaded") return fill(c.loaded, { PARAMS: int(num(s, "params") ?? 0), LAYERS: int(num(s, "layers") ?? 0) });
  if (s.stage === "text") return s.chosen === "stories" ? c.textStories : c.textGeneral;
  if (s.stage === "pruned") return fill(c.pruned, { BEFORE: int(num(s, "vocab_before") ?? 0), AFTER: int(num(s, "vocab") ?? 0) });
  if (s.stage === "curvature") return c.curvature;
  return null;
}
export function steps(m: ModelView): Step[] {
  const out: Step[] = [];
  const tried = m.stages.filter((s) => s.stage === "tried");
  for (const s of m.stages) {
    const text = line(s);
    if (text) out.push({ id: s.stage, text, state: "done" });
  }
  if (tried.length) {
    const good = tried.filter((s) => s.ok === true).map((s) => num(s, "bytes")).filter((n) => n !== null);
    out.push({ id: "tried", text: fill(tried.length === 1 ? copy.press.triedOne : copy.press.tried, { N: tried.length }) + (good.length ? ` ${fill(copy.press.best, { BYTES: bytes(Math.min(...good)) })}` : ""), state: "done" });
  }
  if (m.state === "queued") out.push({ id: "queued", text: (m.position ?? 1) > 1 ? fill(copy.press.queued, { N: m.position! - 1 }) : copy.press.queuedFirst, state: "now" });
  if (m.state === "fetching") out.push({ id: "fetching", text: copy.press.fetching, state: "now" });
  if (m.state === "pressing") {
    if (tried.length) out.at(-1)!.state = "now";
    else out.push({ id: "working", text: m.stages.some((s) => s.stage === "curvature") ? copy.press.packing : copy.press.working, state: "now" });
  }
  return out;
}
/** The press asks both versions the same thing. The prompt is fixed for each kind of text. */
export const samplePrompt = (m: ModelView) => (m.report?.prompt ?? (m.report?.text === "general" ? "The history of" : "Once upon a time"));
