// The model runs here, so the page stays smooth. No network and no storage.
import { Model } from "@etch/engine";
import type { FromWorker, ToWorker } from "./protocol";

const send = (m: FromWorker) => (self as unknown as { postMessage(m: FromWorker): void }).postMessage(m);
let model: Awaited<ReturnType<typeof Model.decode>> | null = null;
let stop: AbortController | null = null;
let last: Promise<unknown> = Promise.resolve();

async function handle(m: ToWorker) {
  if (m.t === "load") {
    const b = new Uint8Array(m.bytes);
    model = await Model.decode(b, (share: number) => send({ t: "progress", share }));
    send({ t: "ready", params: (model as unknown as { params: number }).params, bytes: b.length });
  } else if (m.t === "run") {
    if (!model) throw new Error("the model is not loaded");
    const mine = (stop = new AbortController());
    const t0 = performance.now();
    let tokens = 0;
    for await (const text of model.generate(m.prompt, { max: m.max, temp: m.temp, signal: mine.signal, ...(m.seed === undefined ? {} : { seed: m.seed }) } as object)) {
      tokens++;
      if (text) send({ t: "text", run: m.run, text });
    }
    send({ t: "end", run: m.run, tokens, ms: performance.now() - t0, stopped: mine.signal.aborted });
  }
}
self.onmessage = (e: MessageEvent<ToWorker>) => {
  const m = e.data;
  stop?.abort(); // a new prompt replaces the old one
  if (m.t === "stop") return;
  last = last.then(() => handle(m)).catch((x: Error) => send({ t: "error", ...(m.t === "run" ? { run: m.run } : {}), message: x.message }));
};
