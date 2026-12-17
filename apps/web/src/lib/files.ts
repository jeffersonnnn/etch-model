// Sorts the files that a visitor drops, before anything is sent.
import type { UploadFiles } from "./api";

export const MAX_UPLOAD = 130e6;
const BAD = /\.(pt|pth|ckpt|pkl|pickle|zip|tar|gz|7z|rar|gguf|onnx|h5|npz|npy)$/i;

export type Sorted = { files: UploadFiles } | { problem: "pickle" | "unknown" | "no_model" | "mixed" | "too_large" | "need_config" | "need_tokenizer"; name?: string };
export function sortFiles(list: File[]): Sorted {
  const out: UploadFiles = { model: [] };
  let bins = 0;
  for (const f of list) {
    const n = f.name.toLowerCase();
    if (BAD.test(n)) return { problem: "pickle", name: f.name };
    if (n.endsWith(".safetensors")) out.model.push(f);
    else if (n.endsWith(".bin")) {
      if (n.startsWith("tok")) out.tokenizer = f;
      else bins++, out.model.push(f);
    } else if (n.endsWith(".json") && n.includes("token")) out.tokenizer = f;
    else if (n.endsWith(".json")) out.config = f;
    else return { problem: "unknown", name: f.name };
  }
  if (!out.model.length) return { problem: "no_model" };
  if (bins > 1 || (bins && out.model.length > bins)) return { problem: "mixed" };
  if (list.reduce((s, f) => s + f.size, 0) > MAX_UPLOAD) return { problem: "too_large" };
  if (!bins && !out.config) return { problem: "need_config" };
  if (!bins && !out.tokenizer) return { problem: "need_tokenizer" };
  return { files: out };
}
/** `owner/name` or a huggingface.co link. Null when it is neither. */
export function hubRepo(s: string): string | null {
  const t = s.trim();
  const m = /^(?:https?:\/\/)?(?:www\.)?(?:huggingface\.co|hf\.co)\/([\w.-]+\/[\w.-]+)(?:[/?#].*)?$/i.exec(t) ?? /^([\w.-]+\/[\w.-]+)$/.exec(t);
  return m && !/^(datasets|spaces)\//i.test(m[1]!) ? m[1]! : null;
}
