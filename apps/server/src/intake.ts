// Model files come in here: a streamed upload, or a fetch from Hugging Face. Nothing is ever executed or unpacked.
import busboy from "busboy";
import fs from "node:fs";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { UserError } from "./util";

const MB = 1e6;
const NO_PICKLE = "We do not take .pt, .pth, .ckpt, pickle or zip files, because they can hold code. Use .safetensors.";
const BLOCKED = /\.(pt|pth|ckpt|pkl|pickle|joblib|npy|npz|zip|tar|t?gz|bz2|xz|7z|rar|h5|onnx|gguf|ggml)$/i;
const MAX_SHARDS = 8;
const JSON_MAX = { "config.json": 1 * MB, "tokenizer.json": 40 * MB };

// ---------------------------------------------------------------- checks on the bytes

function head(file: string, n: number) {
  const fd = fs.openSync(file, "r");
  try {
    const b = Buffer.alloc(n);
    return { b: b.subarray(0, fs.readSync(fd, b, 0, n, 0)), size: fs.fstatSync(fd).size };
  } finally {
    fs.closeSync(fd);
  }
}
const looksUnsafe = (b: Buffer) =>
  (b[0] === 0x50 && b[1] === 0x4b) || (b[0] === 0x80 && b[1]! >= 2 && b[1]! <= 5) || (b[0] === 0x1f && b[1] === 0x8b) || b.subarray(0, 6).toString("latin1") === "7z\xbc\xaf\x27\x1c";

/** A safetensors file starts with a 64-bit header length and then a JSON object. A pickle or a zip can not pass this. */
function checkSafetensors(file: string) {
  const { b, size } = head(file, 9);
  const n = b.length === 9 ? b.readBigUInt64LE(0) : 0n;
  if (n < 2n || n > 50_000_000n || n > BigInt(size) - 8n || b[8] !== 0x7b) throw new UserError(415, looksUnsafe(b) ? NO_PICKLE : "This is not a .safetensors file.", "bad_file");
}
/** Seven small integers, then 32-bit numbers. Returns the vocabulary size. */
function checkLlama2c(file: string): number {
  const { b, size } = head(file, 28);
  const v = b.length === 28 ? Array.from({ length: 7 }, (_, i) => b.readInt32LE(i * 4)) : [];
  const max = [4096, 16384, 64, 64, 64, 200_000, 131_072];
  const ok = v.length === 7 && v.every((x, i) => (i === 5 ? Math.abs(x) : x) >= 1 && Math.abs(x) <= max[i]!) && size % 4 === 0 && size > 28 + 4 * Math.abs(v[5]!) * v[0]!;
  if (!ok) throw new UserError(415, looksUnsafe(b) ? NO_PICKLE : "This .bin file is not a llama2.c model.", "bad_file");
  return Math.abs(v[5]!);
}
function checkTokenizerBin(file: string) {
  const { b, size } = head(file, 12);
  const ok = b.length === 12 && b.readUInt32LE(0) >= 1 && b.readUInt32LE(0) <= 1024 && b.readUInt32LE(8) <= 1024 && size <= 20 * MB;
  if (!ok) throw new UserError(415, looksUnsafe(b) ? NO_PICKLE : "This tokenizer .bin file is not a llama2.c tokenizer.", "bad_file");
}
function checkJson(file: string, name: keyof typeof JSON_MAX) {
  const { b, size } = head(file, 64);
  if (size > JSON_MAX[name]) throw new UserError(413, `${name} is too large.`, "too_large");
  if (looksUnsafe(b)) throw new UserError(415, NO_PICKLE, "bad_file");
  if (!/^(\xef\xbb\xbf)?\s*\{/.test(b.toString("latin1"))) throw new UserError(415, `${name} is not a JSON file.`, "bad_file");
}
export function checkConfig(file: string) {
  let type: unknown;
  try {
    type = JSON.parse(fs.readFileSync(file, "utf8")).model_type;
  } catch {
    throw new UserError(415, "config.json is not valid JSON.", "bad_file");
  }
  if (type !== "llama" && type !== "gpt2" && type !== "gpt_neo") {
    const shown = typeof type === "string" ? type.replace(/[^\w.-]/g, "").slice(0, 40) : "unknown";
    throw new UserError(415, `The model type is "${shown}". Only Llama, GPT-2 and GPT-Neo types work.`, "bad_type");
  }
}
export type SourceKind = "bin" | "dir";
/** Checks a folder of received files. The names are ours, never the user's. */
export function checkSource(dir: string): { kind: SourceKind; tokenizer: boolean } {
  const f = fs.readdirSync(dir);
  const at = (n: string) => path.join(dir, n);
  const st = f.filter((n) => n.endsWith(".safetensors"));
  if (f.includes("model.bin")) {
    if (st.length || f.includes("config.json")) throw new UserError(400, "Send one model only: a .bin file, or .safetensors files.", "bad_file");
    const vocab = checkLlama2c(at("model.bin"));
    const tokenizer = f.includes("tokenizer.bin");
    if (tokenizer) checkTokenizerBin(at("tokenizer.bin"));
    else if (vocab !== 512) throw new UserError(400, "Add the tokenizer .bin file of this model.", "missing_file");
    return { kind: "bin", tokenizer };
  }
  if (!st.length) throw new UserError(400, "Add a .safetensors file or a llama2.c .bin file.", "missing_file");
  for (const n of st) checkSafetensors(at(n));
  for (const n of ["config.json", "tokenizer.json"] as const) {
    if (!f.includes(n)) throw new UserError(400, `Add the ${n} file of this model.`, "missing_file");
    checkJson(at(n), n);
  }
  checkConfig(at("config.json"));
  return { kind: "dir", tokenizer: true };
}

// ---------------------------------------------------------------- upload

/** Our own name for an uploaded file. The user's name only selects the role. */
function roleOf(field: string, filename: string, have: Set<string>): string {
  const name = filename.split(/[\\/]/).pop()!.toLowerCase();
  if (BLOCKED.test(name)) throw new UserError(415, NO_PICKLE, "bad_file");
  let role: string;
  if (name.endsWith(".safetensors")) {
    const n = [...have].filter((x) => x.endsWith(".safetensors")).length;
    if (n >= MAX_SHARDS) throw new UserError(400, `The limit is ${MAX_SHARDS} .safetensors files.`, "bad_file");
    role = `model-${n}.safetensors`;
  } else if (name.endsWith(".bin")) role = field === "tokenizer" || (field !== "model" && name.startsWith("tok")) ? "tokenizer.bin" : "model.bin";
  else if (name.endsWith(".json") && (field === "config" || name === "config.json")) role = "config.json";
  else if (name.endsWith(".json") && (field === "tokenizer" || name === "tokenizer.json")) role = "tokenizer.json";
  else throw new UserError(415, "We take .safetensors with config.json and tokenizer.json, or a llama2.c .bin file.", "bad_file");
  if (have.has(role)) throw new UserError(400, "The same file is there twice.", "bad_file");
  have.add(role);
  return role;
}

/** Streams a multipart body to `dir`. Only small chunks are in memory at any time. */
export async function receiveUpload(req: Request, dir: string, maxBytes: number, timeoutMs = 15 * 60_000): Promise<void> {
  const tooLarge = () => new UserError(413, `The files are too large. The limit is ${Math.round(maxBytes / MB)} MB.`, "too_large");
  if (!req.body) throw new UserError(400, "The request holds no file.", "missing_file");
  if (Number(req.headers.get("content-length") ?? 0) > maxBytes + MB) throw tooLarge();
  let bb: busboy.Busboy;
  try {
    bb = busboy({ headers: { "content-type": req.headers.get("content-type") ?? "" }, defParamCharset: "utf8", limits: { files: MAX_SHARDS + 2, fields: 10, fieldSize: 1000, parts: 24, fileSize: maxBytes } });
  } catch {
    throw new UserError(400, "The upload form is not valid.", "bad_request");
  }
  const writes: Promise<void>[] = [];
  const have = new Set<string>();
  let stop!: (e: Error) => void;
  const failed = new Promise<never>((_, no) => (stop = no));
  failed.catch(() => undefined);
  const closed = new Promise<void>((ok) => bb.on("close", ok));
  bb.on("file", (field, stream, info) => {
    try {
      const role = roleOf(field, info.filename ?? "", have);
      stream.on("limit", () => stop(tooLarge()));
      const w = pipeline(stream, fs.createWriteStream(path.join(dir, role), { flags: "wx", mode: 0o640 }));
      w.catch(stop);
      writes.push(w);
    } catch (e) {
      stream.resume();
      stop(e as Error);
    }
  });
  bb.on("filesLimit", () => stop(new UserError(400, "There are too many files.", "bad_file")));
  bb.on("partsLimit", () => stop(new UserError(400, "The upload form is not valid.", "bad_request")));
  bb.on("error", () => stop(new UserError(400, "The upload stopped before the end. Try again.", "bad_request")));
  const timer = setTimeout(() => stop(new UserError(400, "The upload took too long. Try again.", "timeout")), timeoutMs);
  const reader = req.body.getReader();
  let total = 0;
  let sinceGc = 0;
  try {
    for (;;) {
      const r = await Promise.race([reader.read().catch(() => { throw new UserError(400, "The upload stopped before the end. Try again.", "bad_request"); }), failed]);
      if (r.done) break;
      if ((total += r.value.byteLength) > maxBytes + MB) throw tooLarge();
      // The chunks are garbage at once, but the collector does not see their size. Without this the server grows past its limit.
      if ((sinceGc += r.value.byteLength) > 16 * MB) (sinceGc = 0), Bun.gc(true);
      if (!bb.write(r.value)) await Promise.race([new Promise((ok) => bb.once("drain", ok)), failed]);
    }
    bb.end();
    await Promise.race([closed, failed]);
    await Promise.race([Promise.all(writes), failed]);
  } catch (e) {
    reader.cancel().catch(() => undefined);
    bb.destroy();
    await Promise.race([Promise.allSettled(writes), Bun.sleep(2000)]);
    throw e;
  } finally {
    clearTimeout(timer);
  }
  if (!have.size) throw new UserError(400, "The request holds no file.", "missing_file");
}

// ---------------------------------------------------------------- Hugging Face

const PART = /^[A-Za-z0-9](?:[A-Za-z0-9._-]{0,94}[A-Za-z0-9_-])?$/;
/** "owner/name" or a huggingface.co link. Everything else is refused before any request. */
export function parseRepo(input: unknown): string {
  const bad = () => new UserError(400, "This is not a Hugging Face model. Use owner/name or a huggingface.co link.", "bad_link");
  if (typeof input !== "string" || input.length > 300) throw bad();
  let s = input.trim();
  if (/^(https?:\/\/)?(www\.)?(huggingface\.co|hf\.co)\//i.test(s)) {
    let u: URL;
    try {
      u = new URL(/^https?:/i.test(s) ? s : `https://${s}`);
    } catch {
      throw bad();
    }
    if (u.username || u.password || u.port) throw bad();
    const p = u.pathname.split("/").filter(Boolean);
    if (["datasets", "spaces", "api", "docs", "papers", "collections"].includes(p[0] ?? "")) throw bad();
    if (p[2] && (!["tree", "blob", "resolve"].includes(p[2]) || p[3] !== "main")) throw new UserError(400, "Use the main branch of the model.", "bad_link");
    s = p.slice(0, 2).join("/");
  }
  const [owner, name, ...rest] = s.split("/");
  if (rest.length || !owner || !name || !PART.test(owner) || !PART.test(name) || s.includes("..") || s.includes("--")) throw bad();
  return `${owner}/${name}`;
}

const HF = "https://huggingface.co";
export const hfHostOk = (u: URL) => u.protocol === "https:" && !u.port && !u.username && !u.password && /^(huggingface\.co|([a-z0-9-]+\.)+huggingface\.co|([a-z0-9-]+\.)+hf\.co)$/.test(u.hostname);

/** GET that follows redirects by hand, and only to Hugging Face hosts. */
async function hfGet(url: string, f: typeof fetch, signal: AbortSignal): Promise<Response> {
  let u = new URL(url);
  for (let hop = 0; hop < 6; hop++) {
    if (!hfHostOk(u)) throw new UserError(502, "Hugging Face sent us to another site, so we stopped.", "bad_redirect");
    const r = await f(u, { redirect: "manual", signal, headers: { "user-agent": "etch-model", "accept-encoding": "identity" } });
    if (r.status < 300 || r.status >= 400) return r;
    const to = r.headers.get("location");
    await r.body?.cancel();
    if (!to) break;
    u = new URL(to, u);
  }
  throw new UserError(502, "Hugging Face did not give the file. Try again later.", "hf_error");
}
async function save(r: Response, file: string, max: number, what: string): Promise<number> {
  if (!r.ok || !r.body) throw new UserError(502, `Hugging Face did not give ${what}. Try again later.`, "hf_error");
  const out = await fs.promises.open(file, "wx", 0o640);
  let n = 0;
  try {
    for await (const c of r.body as unknown as AsyncIterable<Uint8Array>) {
      if ((n += c.byteLength) > max) throw new UserError(413, `${what} is larger than Hugging Face said, so we stopped.`, "too_large");
      for (let o = 0; o < c.byteLength; ) o += (await out.write(c, o)).bytesWritten;
    }
  } finally {
    await out.close();
  }
  return n;
}

/** Hugging Face's own bot (SFconvertbot) offers a .safetensors copy of old models in a pull request. We take the weights from there. */
async function botCopy(repo: string, f: typeof fetch, signal: AbortSignal): Promise<{ sha: string; size: number } | null> {
  const json = async (u: string) => {
    const r = await hfGet(u, f, signal);
    if (r.ok && Number(r.headers.get("content-length") ?? 0) <= 5 * MB) return r.json();
    await r.body?.cancel();
    return null;
  };
  const list = (await json(`${HF}/api/models/${repo}/discussions?type=pull_request&author=SFconvertbot`)) as { discussions?: { num?: number; status?: string; isPullRequest?: boolean; author?: { name?: string } }[] } | null;
  const nums = (list?.discussions ?? []).filter((d) => d.isPullRequest && d.author?.name === "SFconvertbot" && d.status === "open" && Number.isSafeInteger(d.num) && d.num! > 0).map((d) => d.num!).sort((a, b) => a - b);
  if (!nums.length) return null;
  const pr = (await json(`${HF}/api/models/${repo}/revision/refs%2Fpr%2F${nums[0]}?blobs=true`)) as { sha?: string; siblings?: { rfilename: string; size?: number }[] } | null;
  const size = pr?.siblings?.find((x) => x.rfilename === "model.safetensors")?.size;
  return pr && /^[0-9a-f]{40}$/.test(pr.sha ?? "") && typeof size === "number" && size > 0 ? { sha: pr.sha!, size } : null;
}

/** `known(rev)` gets the exact versions of the files before the download. When it returns true, the result is there already and nothing more is fetched. */
export async function fetchRepo(repo: string, dir: string, maxBytes: number, f: typeof fetch = fetch, known: (rev: string) => boolean = () => false, timeoutMs = 15 * 60_000): Promise<void> {
  const signal = AbortSignal.timeout(timeoutMs);
  const info = await hfGet(`${HF}/api/models/${repo}?blobs=true`, f, signal);
  if ([401, 403, 404].includes(info.status)) throw new UserError(404, "We did not find this model on Hugging Face. It may be private or gated.", "not_found");
  if (!info.ok || Number(info.headers.get("content-length") ?? 0) > 5 * MB) throw new UserError(502, "Hugging Face did not answer. Try again later.", "hf_error");
  const j = (await info.json()) as { sha?: string; gated?: unknown; siblings?: { rfilename: string; size?: number }[] };
  if (j.gated) throw new UserError(403, "This model is gated on Hugging Face, so we can not read it.", "gated");
  if (!/^[0-9a-f]{40}$/.test(j.sha ?? "") || !Array.isArray(j.siblings)) throw new UserError(502, "Hugging Face did not answer as expected. Try again later.", "hf_error");
  const sizes = new Map(j.siblings.map((s) => [s.rfilename, s.size]));
  const sizeOf = (n: string) => {
    const s = sizes.get(n);
    if (typeof s !== "number" || !(s > 0)) throw new UserError(404, `This model has no ${n} file.`, "missing_file");
    return s;
  };
  let bot: { sha: string; size: number } | null = null;
  const url = (n: string) => `${HF}/${repo}/resolve/${bot && n === "model.safetensors" ? bot.sha : j.sha}/${n}`;
  const limit = () => new UserError(413, `The model is too large. The limit is ${Math.round(maxBytes / MB)} MB.`, "too_large");
  const get = async (n: string, as = n) => {
    const want = sizeOf(n);
    if ((await save(await hfGet(url(n), f, signal), path.join(dir, as), want, n)) !== want) throw new UserError(502, `${n} did not arrive in full. Try again later.`, "hf_error");
  };
  for (const n of ["config.json", "tokenizer.json"] as const) if (sizeOf(n) > JSON_MAX[n]) throw new UserError(413, `${n} is too large.`, "too_large");
  await get("config.json");
  checkConfig(path.join(dir, "config.json"));

  if (!sizes.has("model.safetensors") && !sizes.has("model.safetensors.index.json") && (bot = await botCopy(repo, f, signal))) sizes.set("model.safetensors", bot.size);
  if (known(bot ? `${j.sha}+${bot.sha}` : j.sha!)) return;
  let weights = ["model.safetensors"];
  if (!sizes.has("model.safetensors")) {
    const index = "model.safetensors.index.json";
    if (!sizes.has(index)) throw new UserError(404, "This model has no model.safetensors file. We do not read other formats.", "missing_file");
    if (sizeOf(index) > 2 * MB) throw new UserError(413, "The file index is too large.", "too_large");
    await get(index, "index.tmp");
    const map = JSON.parse(fs.readFileSync(path.join(dir, "index.tmp"), "utf8")).weight_map;
    fs.rmSync(path.join(dir, "index.tmp"));
    weights = [...new Set(Object.values(map ?? {}) as string[])];
    if (!weights.length || weights.length > MAX_SHARDS || !weights.every((w) => typeof w === "string" && /^model-\d{5}-of-\d{5}\.safetensors$/.test(w))) throw new UserError(415, "We can not read the file index of this model.", "bad_file");
  }
  if (["config.json", "tokenizer.json", ...weights].reduce((n, w) => n + sizeOf(w), 0) > maxBytes) throw limit();
  await get("tokenizer.json");
  for (const [i, w] of weights.entries()) await get(w, `model-${i}.safetensors`);
}
