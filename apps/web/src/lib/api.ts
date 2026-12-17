import type { Job } from "@etch/btc";
import type { Challenge, EtchView, Fees, Gallery, GalleryItem, Health, HolderSession, ModelView, QuoteAsk, QuoteView, Token, Utxo, Votes } from "./types";

export class ApiError extends Error {
  constructor(message: string, public code: string, public status: number) {
    super(message);
  }
}
export type Fetch = (input: string, init?: RequestInit) => Promise<Response>;
export type UploadFiles = { model: File[]; config?: File; tokenizer?: File };
const ID = /^[0-9a-f]{32}$/;
export const isEtchId = (s: string) => ID.test(s);

/** A last wall: nothing that looks like a private key may leave the browser. */
export function assertNoKey(v: unknown, depth = 0): void {
  if (!v || typeof v !== "object" || depth > 12) return;
  for (const [k, x] of Object.entries(v)) {
    if (/^(key|wif|seed|mnemonic|xprv)$|private_?key/i.test(k) || (k === "format" && x === "etch-recovery")) throw new Error("a private key must not leave the browser");
    assertNoKey(x, depth + 1);
  }
}

export class Api {
  constructor(private f: Fetch = (i, o) => fetch(i, o), public base = "") {}

  private async call(path: string, init: RequestInit = {}, timeoutMs = 20_000): Promise<Response> {
    let r: Response;
    try {
      r = await this.f(this.base + path, { ...init, signal: AbortSignal.timeout(timeoutMs) });
    } catch {
      throw new ApiError("The server did not answer. Check your connection and try again.", "offline", 0);
    }
    if (r.ok) return r;
    const j = (await r.json().catch(() => null)) as { error?: unknown; code?: unknown } | null;
    throw new ApiError(typeof j?.error === "string" ? j.error : "The server gave an error. Try again.", typeof j?.code === "string" ? j.code : "http", r.status);
  }
  private get = async <T>(p: string) => (await this.call(p)).json() as Promise<T>;
  private async post<T>(p: string, body: unknown, timeoutMs?: number): Promise<T> {
    assertNoKey(body);
    return (await this.call(p, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }, timeoutMs)).json() as Promise<T>;
  }

  health = () => this.get<Health>("/api/health");
  fees = () => this.get<Fees>("/api/fees");
  model = (id: string) => this.get<ModelView>(`/api/models/${id}`);
  fromHub = (hf: string) => this.post<ModelView>("/api/models", { hf });
  file = async (id: string) => new Uint8Array(await (await this.call(`/api/models/${id}/file`, {}, 120_000)).arrayBuffer());
  quote = (a: QuoteAsk) => this.post<QuoteView>("/api/quote", a);
  readQuote = (id: string) => this.get<QuoteView>(`/api/quote/${id}`);
  setAddress = (id: string, payAddress: string) => this.post<{ payAddress: string }>(`/api/quote/${id}/address`, { payAddress });
  utxos = (addr: string) => this.get<{ utxos: Utxo[] }>(`/api/address/${addr}/utxos`);
  submit = (quoteId: string, job: Job) => this.post<EtchView>(`/api/etch?quote=${quoteId}`, { quoteId, job }, 600_000);
  etch = (id: string) => this.get<EtchView>(`/api/etch/${id}`);
  txHex = async (txid: string) => (await this.call(`/api/chain/tx/${txid}`, {}, 60_000)).text();
  gallery = (before?: number | null) => this.get<Gallery>(`/api/gallery?limit=24${before ? `&before=${before}` : ""}`);
  galleryItem = (id: string) => this.get<GalleryItem>(`/api/gallery/${id}`);
  cardUrl = (id: string) => `${this.base}/api/card/${id}.png`;
  token = () => this.get<Token>("/api/token");
  votes = () => this.get<Votes>("/api/votes");
  holderChallenge = (wallet: string) => this.post<Challenge>("/api/holder/challenge", { wallet });
  holderVerify = (wallet: string, signature: string, nonce: string) => this.post<HolderSession>("/api/holder/verify", { wallet, signature, nonce });
  voteChallenge = (wallet: string, round: string, choice: string) => this.post<Challenge>("/api/votes/challenge", { wallet, round, choice });
  vote = (b: { wallet: string; round: string; choice: string; signature: string; nonce: string }) => this.post<{ voted: string; weight: number }>("/api/votes", b);

  /** XMLHttpRequest, because fetch does not report upload progress. */
  upload(files: UploadFiles, onProgress?: (share: number) => void, signal?: AbortSignal): Promise<ModelView> {
    const form = new FormData();
    if (files.config) form.append("config", files.config);
    if (files.tokenizer) form.append("tokenizer", files.tokenizer);
    for (const m of files.model) form.append("model", m);
    return new Promise((ok, fail) => {
      const x = new XMLHttpRequest();
      x.open("POST", `${this.base}/api/models`);
      x.responseType = "json";
      x.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
      x.onload = () => {
        const j = x.response as (ModelView & { error?: string; code?: string }) | null;
        if (x.status === 201 && j) ok(j);
        else fail(new ApiError(typeof j?.error === "string" ? j.error : "The upload did not work. Try again.", j?.code ?? "http", x.status));
      };
      x.onerror = () => fail(new ApiError("The connection stopped during the upload. Try again.", "offline", 0));
      x.onabort = () => fail(new ApiError("You stopped the upload.", "stopped", 0));
      signal?.addEventListener("abort", () => x.abort(), { once: true });
      x.send(form);
    });
  }
}
