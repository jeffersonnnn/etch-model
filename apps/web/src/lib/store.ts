// The recovery files of this browser. The one-time key is in here and never goes anywhere else.
import type { Network } from "./types";

export type Rec = {
  id: string; modelId: string; network: Network; name: string; createdAt: number;
  payAddress: string;
  /** exportRecovery() text. It holds the private key. */
  file: string;
  /** -1 before the job is signed, then job.rev. */
  rev: number;
  /** The visitor showed us the downloaded file. No payment before that. */
  checked: boolean;
  /** The revision in the last file that the visitor downloaded. */
  savedRev: number;
  addressSet?: boolean;
  /** A wallet said that it sent this payment. */
  sent?: { txid: string; value: number; at: number }[];
  refund?: { txid: string; value: number; at: number };
  /** The compressed model, until the job is signed. Then the job holds it. */
  etch?: Uint8Array;
};
export interface RecStore {
  get(id: string): Promise<Rec | undefined>;
  list(): Promise<Rec[]>;
  /** One atomic step. Returns what is stored after it. */
  update(id: string, fn: (old: Rec | undefined) => Rec): Promise<Rec>;
  remove(id: string): Promise<void>;
}
/** Two tabs can write. The newest revision wins, and one job never takes the key of another job. */
export function guard(old: Rec | undefined, next: Rec): Rec {
  if (!old) return next;
  if (old.payAddress !== next.payAddress) throw new Error("this job already has another key in this browser");
  return next.rev < old.rev ? { ...next, file: old.file, rev: old.rev } : next;
}

export class MemoryRecs implements RecStore {
  m = new Map<string, string>();
  private etch = new Map<string, Uint8Array>();
  private read(id: string): Rec | undefined {
    const s = this.m.get(id);
    const e = this.etch.get(id);
    return s ? { ...(JSON.parse(s) as Rec), ...(e ? { etch: e } : {}) } : undefined;
  }
  get = async (id: string) => this.read(id);
  list = async () => [...this.m.keys()].map((k) => this.read(k)!);
  update = async (id: string, fn: (old: Rec | undefined) => Rec) => {
    const old = this.read(id);
    const { etch, ...r } = guard(old, fn(old));
    if (etch) this.etch.set(id, etch);
    else this.etch.delete(id);
    this.m.set(id, JSON.stringify(r));
    return this.read(id)!;
  };
  remove = async (id: string) => void (this.m.delete(id), this.etch.delete(id));
}

/** For browsers that block IndexedDB. It keeps the recovery file, and not the copy of the model. */
export class LocalRecs implements RecStore {
  private k = (id: string) => `etch:rec:${id}`;
  constructor(private s: Storage = localStorage) {}
  get = async (id: string) => {
    const t = this.s.getItem(this.k(id));
    return t ? (JSON.parse(t) as Rec) : undefined;
  };
  list = async () => Object.keys(this.s).filter((k) => k.startsWith("etch:rec:")).map((k) => JSON.parse(this.s.getItem(k)!) as Rec);
  update = async (id: string, fn: (old: Rec | undefined) => Rec) => {
    const old = await this.get(id);
    const { etch: _, ...r } = guard(old, fn(old));
    this.s.setItem(this.k(id), JSON.stringify(r));
    return r;
  };
  remove = async (id: string) => this.s.removeItem(this.k(id));
}

const done = <T>(r: IDBRequest<T>) => new Promise<T>((ok, fail) => ((r.onsuccess = () => ok(r.result)), (r.onerror = () => fail(r.error))));
export class IdbRecs implements RecStore {
  private constructor(private db: IDBDatabase) {}
  static async open(): Promise<IdbRecs> {
    const r = indexedDB.open("etch-a-model", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("recovery", { keyPath: "id" });
    const db = await done(r);
    db.onversionchange = () => db.close();
    return new IdbRecs(db);
  }
  private store = (mode: IDBTransactionMode) => this.db.transaction("recovery", mode, { durability: "strict" }).objectStore("recovery");
  get = (id: string) => done<Rec | undefined>(this.store("readonly").get(id));
  list = () => done<Rec[]>(this.store("readonly").getAll());
  update = (id: string, fn: (old: Rec | undefined) => Rec) =>
    new Promise<Rec>((ok, fail) => {
      const s = this.store("readwrite");
      let next: Rec;
      let why: unknown;
      const g = s.get(id);
      g.onsuccess = () => {
        try {
          next = guard(g.result as Rec | undefined, fn(g.result as Rec | undefined));
          s.put(next);
        } catch (e) {
          why = e;
          s.transaction.abort();
        }
      };
      // "complete" means that the data is on the disk. A request success does not.
      s.transaction.oncomplete = () => ok(next);
      s.transaction.onabort = s.transaction.onerror = () => fail(why ?? s.transaction.error ?? new Error("the browser did not store the file"));
    });
  remove = async (id: string) => void (await done(this.store("readwrite").delete(id)));
}

let opened: Promise<{ store: RecStore; kind: "idb" | "local" | "memory" }> | null = null;
export const openStore = () =>
  (opened ??= (async () => {
    try {
      const store = await IdbRecs.open();
      void navigator.storage?.persist?.().catch(() => false); // ask the browser not to clean it up
      return { store, kind: "idb" as const };
    } catch { /* next */ }
    try {
      localStorage.setItem("etch:test", "1");
      localStorage.removeItem("etch:test");
      return { store: new LocalRecs(), kind: "local" as const };
    } catch {
      return { store: new MemoryRecs(), kind: "memory" as const };
    }
  })());
