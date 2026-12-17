// The page side of the model worker.
import type { FromWorker, ToWorker } from "../worker/protocol";

declare const WORKER_URL: string; // the build fills it in
export type WorkerLike = { postMessage(m: unknown, transfer?: Transferable[]): void; terminate(): void; onmessage: ((e: MessageEvent) => void) | null; onerror: ((e: ErrorEvent) => void) | null };
export type RunOptions = { max?: number; temp?: number; seed?: number; onText: (piece: string, all: string) => void };
export type RunResult = { text: string; tokens: number; ms: number; stopped: boolean };

/** 0.5 and not the engine's 0.8: at 0.8 the small story model falls into junk tokens in most long runs. */
export class Runner {
  private w: WorkerLike;
  private runs = 0;
  private current: { id: number; text: string; o: RunOptions; ok: (r: RunResult) => void; fail: (e: Error) => void } | null = null;
  private loading: { ok: (r: { params: number; bytes: number }) => void; fail: (e: Error) => void; progress?: (share: number) => void } | null = null;
  constructor(make: () => WorkerLike = () => new Worker(WORKER_URL, { type: "module" }) as unknown as WorkerLike) {
    this.w = make();
    this.w.onmessage = (e) => this.on(e.data as FromWorker);
    this.w.onerror = () => this.broken(new Error("The model worker stopped."));
  }
  private broken(e: Error) {
    this.loading?.fail(e);
    this.current?.fail(e);
    this.loading = this.current = null;
  }
  private on(m: FromWorker) {
    if (m.t === "progress") this.loading?.progress?.(m.share);
    else if (m.t === "ready") this.loading?.ok(m), (this.loading = null);
    else if (m.t === "error") {
      if (m.run === undefined) this.loading?.fail(new Error(m.message)), (this.loading = null);
      else if (m.run === this.current?.id) this.current.fail(new Error(m.message)), (this.current = null);
    } else if (this.current && m.run === this.current.id) {
      if (m.t === "text") this.current.text += m.text, this.current.o.onText(m.text, this.current.text);
      else this.current.ok({ text: this.current.text, tokens: m.tokens, ms: m.ms, stopped: m.stopped }), (this.current = null);
    }
  }
  private post = (m: ToWorker, t?: Transferable[]) => this.w.postMessage(m, t);
  load(bytes: Uint8Array, progress?: (share: number) => void): Promise<{ params: number; bytes: number }> {
    const copy = bytes.slice().buffer as ArrayBuffer;
    return new Promise((ok, fail) => {
      this.loading = { ok, fail, ...(progress ? { progress } : {}) };
      this.post({ t: "load", bytes: copy }, [copy]);
    });
  }
  run(prompt: string, o: RunOptions): Promise<RunResult> {
    const old = this.current;
    old?.ok({ text: old.text, tokens: 0, ms: 0, stopped: true });
    return new Promise((ok, fail) => {
      this.current = { id: ++this.runs, text: "", o, ok, fail };
      this.post({ t: "run", run: this.runs, prompt: prompt.slice(0, 2000), max: o.max ?? 256, temp: o.temp ?? 0.5, ...(o.seed === undefined ? {} : { seed: o.seed }) });
    });
  }
  stop = () => this.post({ t: "stop" });
  close() {
    this.w.terminate();
    this.broken(new Error("closed"));
  }
}
