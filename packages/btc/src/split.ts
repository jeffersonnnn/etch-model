import { MAX_PIECE_BYTES, type Content } from "./envelope";

/** Cuts a model into pieces of `size` bytes or less. */
export function contentSplit(bytes: Uint8Array, size = MAX_PIECE_BYTES, contentType = "application/octet-stream", contentEncoding?: string): Content[] {
  if (!(size > 0 && size <= MAX_PIECE_BYTES)) throw new Error(`piece size is not 1 to ${MAX_PIECE_BYTES}`);
  const out: Content[] = [];
  for (let i = 0; i < bytes.length; i += size) out.push({ body: bytes.slice(i, i + size), contentType, ...(contentEncoding ? { contentEncoding } : {}) });
  return out;
}
