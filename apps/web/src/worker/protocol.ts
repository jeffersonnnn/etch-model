export type ToWorker =
  | { t: "load"; bytes: ArrayBuffer }
  | { t: "run"; run: number; prompt: string; max: number; temp: number; seed?: number }
  | { t: "stop" };
export type FromWorker =
  | { t: "progress"; share: number }
  | { t: "ready"; params: number; bytes: number }
  | { t: "text"; run: number; text: string }
  | { t: "end"; run: number; tokens: number; ms: number; stopped: boolean }
  | { t: "error"; run?: number; message: string };
