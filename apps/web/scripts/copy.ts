// Prints every sentence of src/content/copy.ts, one on each line, and runs the copy checker on it.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { copy } from "../src/content/copy";
const lines: string[] = [];
const walk = (v: unknown): void => { if (typeof v === "string") lines.push(v); else if (v && typeof v === "object") Object.values(v).forEach(walk); };
walk(copy);
const file = path.join(os.tmpdir(), `etch-copy-${process.pid}.txt`);
fs.writeFileSync(file, lines.join("\n"));
const r = Bun.spawnSync(["python3", path.join(os.homedir(), ".claude/skills/launch-once/web-copy/check.py"), file], { stdout: "inherit", stderr: "inherit" });
fs.rmSync(file);
process.exit(r.exitCode);
