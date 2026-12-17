// Node or bun only: the file store for the broadcaster.
import fs from "node:fs";
import path from "node:path";
import type { JobState, JobStore } from "./broadcaster";
import type { Job } from "./types";

export * from "./broadcaster";
export * from "./verify";
export { CoreSource } from "./core-rpc";

/** Two files for each job. The job file is large and written once for each revision. The state file is small. */
export class FileStore implements JobStore {
  constructor(private dir: string) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }
  private file(id: string, kind: "job" | "state") {
    if (!/^[a-z0-9]{20,100}$/.test(id)) throw new Error("bad job id");
    return path.join(this.dir, `${id}.${kind}.json`);
  }
  private read<T>(f: string): T | null {
    return fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, "utf8")) as T) : null;
  }
  /** Write, flush, rename: a crash leaves the old file or the new file, never half of one. */
  private write(f: string, data: unknown) {
    const tmp = `${f}.tmp`;
    const fd = fs.openSync(tmp, "w", 0o600);
    fs.writeFileSync(fd, JSON.stringify(data));
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fs.renameSync(tmp, f);
  }
  getJob = async (id: string) => this.read<Job>(this.file(id, "job"));
  putJob = async (j: Job) => this.write(this.file(j.id, "job"), j);
  getState = async (id: string) => this.read<JobState>(this.file(id, "state"));
  putState = async (s: JobState) => this.write(this.file(s.id, "state"), s);
  list = async () => fs.readdirSync(this.dir).filter((f) => f.endsWith(".state.json")).map((f) => f.slice(0, -".state.json".length));
}
