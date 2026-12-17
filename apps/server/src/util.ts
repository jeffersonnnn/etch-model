import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/** An error that the user may read. All other errors become "Something went wrong". */
export class UserError extends Error {
  constructor(public status: 400 | 401 | 403 | 404 | 409 | 410 | 411 | 413 | 415 | 429 | 502 | 503 | 507, message: string, public code = "error") {
    super(message);
  }
}
export const newId = () => randomBytes(16).toString("hex");
export const sha256 = (b: Uint8Array | string) => createHash("sha256").update(b).digest("hex");
export const sameSecret = (a: string, b: string) => timingSafeEqual(Buffer.from(sha256(a), "hex"), Buffer.from(sha256(b), "hex"));
export const isId = (s: string) => /^[0-9a-f]{32}$/.test(s);
export const escapeHtml = (s: string) => s.replace(/[&<>"'{}]/g, (c) => `&#${c.charCodeAt(0)};`);

/** One line or a short text from a user: no control, bidi or invisible characters, and a length limit in characters. */
export function cleanText(v: unknown, field: string, max: number, o: { required?: boolean; lines?: boolean } = {}): string {
  if (v === undefined || v === null) v = "";
  if (typeof v !== "string") throw new UserError(400, `The ${field} must be text.`, "bad_text");
  let s = v.toWellFormed().normalize("NFC").replace(/\r\n?/g, "\n");
  if (!o.lines) s = s.replace(/[\n\t]+/g, " ");
  s = s.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, "").trim();
  if (o.required && !s) throw new UserError(400, `Add a ${field}.`, "bad_text");
  if ([...s].length > max) throw new UserError(400, `The ${field} is too long. The limit is ${max} characters.`, "bad_text");
  return s;
}

/** Write, flush, rename. A crash leaves the old file or the new file. */
export function writeAtomic(file: string, data: string | Uint8Array) {
  const tmp = `${file}.${process.pid}.tmp`;
  const fd = fs.openSync(tmp, "w", 0o640);
  try {
    fs.writeFileSync(fd, data);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  fs.renameSync(tmp, file);
}

/** Reads a file that the worker wrote. A link or a path outside `root` is never followed. Null: no file. */
export function readUntrusted(root: string, file: string, max: number): Buffer | null {
  let fd: number;
  try {
    if (fs.realpathSync(path.dirname(file)) !== path.join(fs.realpathSync(root), path.relative(root, path.dirname(file)))) return null;
    fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
  } catch {
    return null;
  }
  try {
    const st = fs.fstatSync(fd);
    if (!st.isFile() || st.size > max) return null;
    return fs.readFileSync(fd);
  } finally {
    fs.closeSync(fd);
  }
}

export function dirSize(dir: string): number {
  let n = 0;
  let items: fs.Dirent[];
  try {
    items = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return 0;
  }
  for (const e of items)
    try {
      n += e.isDirectory() ? dirSize(path.join(dir, e.name)) : fs.lstatSync(path.join(dir, e.name)).size;
    } catch {
      /* it went away */
    }
  return n;
}
export const rm = (p: string) => fs.rmSync(p, { recursive: true, force: true });
