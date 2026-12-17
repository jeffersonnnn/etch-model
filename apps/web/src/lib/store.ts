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
  /** `rest`: only a later payment went back. The job itself is complete. */
  refund?: { txid: string; value: number; at: number; rest?: boolean };
  /** The miner fees that the visitor said yes to, when they are more than the price. */
  okFees?: number;
  /** A top-up that the page asked for. A payment of exactly this amount is a yes to `okFees`. */
  offer?: { missing: number; before: number; okFees: number };
  /** The compressed model, until the job is signed. Then the job holds it. */
  etch?: Uint8Array;
};
export interface RecStore {
  get(id: string): Promise<Rec | undefined>;
  list(): Promise<Rec[]>;
  /** One atomic step. Returns what is stored after it. */
  update(id: string, fn: (old: Rec | undefined) => Rec): Promise<Rec>;
  remove(id: string): Promise<void>;
  /** Writes and deletes this many bytes. Throws when the browser can not keep them. */
  probe(bytes: number): Promise<void>;
}
const noStore = () => new Error("This browser can not store the signed job, so we stopped before the payment. Use a normal window (not a private one), free some disk space, or try another browser.");
/** Space for the signed job: hex of the model, and some room for a second signature. */
export const jobBytes = (model: number) => Math.ceil(model * 2.1 + 500_000);
/** Two tabs can write. The newest revision wins, and one job never takes the key of another job. */
export function guard(old: Rec | undefined, next: Rec): Rec {
  if (!old) return next;
  if (old.payAddress !== next.payAddress) throw new Error("this job already has another key in this browser");
  return next.rev < old.rev ? { ...next, file: old.file, rev: old.rev } : next;
}

export class MemoryRecs implements RecStore {
  /** `refuse`: the browser has no storage. Reading works, a payment does not start. */
  constructor(private refuse = false) {}
  probe = async (_: number) => { if (this.refuse) throw noStore(); };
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

const PROBE = "~probe";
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
  list = async () => (await done<Rec[]>(this.store("readonly").getAll())).filter((r) => r.id !== PROBE);
  probe = async (bytes: number) => {
    const end = (t: IDBTransaction) => new Promise<void>((ok, fail) => ((t.oncomplete = () => ok()), (t.onabort = t.onerror = () => fail(t.error))));
    try {
      const w = this.store("readwrite");
      const data = new Uint8Array(bytes); // random at both ends and zero between: the size counts, not the content
      crypto.getRandomValues(data.subarray(0, 1024));
      w.put({ id: PROBE, data });
      await end(w.transaction);
      const back = await done<{ data: Uint8Array } | undefined>(this.store("readonly").get(PROBE));
      if (back?.data.length !== bytes) throw new Error("the data did not come back");
    } catch {
      throw noStore();
    } finally {
      await this.remove(PROBE).catch(() => undefined);
    }
  };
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

let opened: Promise<{ store: RecStore; kind: "idb" | "memory" }> | null = null;
/** A signed job is large, so only IndexedDB is good enough. Without it nobody pays. */
export const openStore = () =>
  (opened ??= (async () => {
    try {
      const store = await IdbRecs.open();
      void navigator.storage?.persist?.().catch(() => false); // ask the browser not to clean it up
      return { store, kind: "idb" as const };
    } catch {
      return { store: new MemoryRecs(true), kind: "memory" as const };
    }
  })());
