// No payment before the exact bytes that go on the chain ran in this browser.
import type { Runner } from "./runner";
import type { QuoteView } from "./types";

const hash = async (b: Uint8Array) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b as BufferSource))].map((x) => x.toString(16).padStart(2, "0")).join("");
export interface PreviewState { previewReady(q: Pick<QuoteView, "modelSha256">): boolean }
export class Preview implements PreviewState {
  private good: string | null = null;
  constructor(private runner: () => Pick<Runner, "load" | "run">) {}
  /** Loads the model in the worker and writes a few tokens. Throws when one of the two does not work. */
  async check(bytes: Uint8Array, progress?: (share: number) => void): Promise<void> {
    this.good = null;
    const own = bytes.slice(); // nobody can change these bytes between the hash and the run
    const sha = await hash(own);
    const r = this.runner();
    await r.load(own, progress);
    const { tokens } = await r.run("Once", { max: 4, onText: () => undefined });
    if (!(tokens > 0)) throw new Error("The compressed model loaded, but it did not write anything.");
    this.good = sha;
  }
  /** True only when the model of this quote loaded and ran here. */
  previewReady = (q: Pick<QuoteView, "modelSha256">) => this.good !== null && this.good === q.modelSha256;
}
