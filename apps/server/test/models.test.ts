import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { parseRepo } from "../src/intake";
import { clientIp } from "../src/limits";
import { bin, safetensors, startWorker, tokBin, until, world } from "./helpers";

const enc = (s: string) => new TextEncoder().encode(s);
const CONFIG = '{"model_type":"llama"}';

test("an upload goes in the queue, and the user's file name touches no path", async () => {
  const w = world();
  const r = await w.upload([["model", "../../../evil.safetensors", safetensors()], ["config", "config.json", CONFIG], ["tokenizer", "tokenizer.json", "{}"]]);
  expect(r.status).toBe(201);
  expect(r.j).toMatchObject({ state: "queued", position: 1 });
  expect(r.j.id).toMatch(/^[0-9a-f]{32}$/);
  expect(fs.readdirSync(path.join(w.cfg.shared, "src", r.j.id)).sort()).toEqual(["config.json", "model-0.safetensors", "tokenizer.json"]);
  expect((await w.upload([["model", "stories.bin", bin()], ["tokenizer", "t.bin", tokBin()]])).j.position).toBe(2);
});

test("pickle, zip, wrong types and missing files are refused, and nothing stays on the disk", async () => {
  const w = world();
  const cases: [[string, string, Uint8Array | string][], number, RegExp][] = [
    [[["model", "a.pt", "x"]], 415, /pickle/],
    [[["model", "a.CKPT", "x"]], 415, /pickle/],
    [[["model", "a.zip", "x"]], 415, /pickle/],
    [[["model", "pytorch_model.bin", enc("PK\x03\x04" + "x".repeat(100))]], 415, /pickle/],
    [[["model", "a.bin", new Uint8Array([0x80, 2, 0x8a, 0x0a, ...Array(60).fill(1)])]], 415, /pickle/],
    [[["model", "a.safetensors", enc("PK\x03\x04" + "x".repeat(100))], ["config", "config.json", CONFIG], ["tokenizer", "tokenizer.json", "{}"]], 415, /pickle/],
    [[["model", "a.safetensors", safetensors()]], 400, /config\.json/],
    [[["model", "a.safetensors", safetensors()], ["config", "config.json", '{"model_type":"bert"}'], ["tokenizer", "tokenizer.json", "{}"]], 415, /"bert"/],
    [[["model", "a.bin", bin("", 32000, 1_100_000)]], 400, /tokenizer/],
    [[["model", "a.bin", bin()], ["model", "b.bin", bin()]], 400, /twice/],
    [[["model", "a.txt", "x"]], 415, /We take/],
  ];
  for (const [files, status, why] of cases) {
    const r = await w.upload(files);
    expect([r.status, r.j.error]).toEqual([status, expect.stringMatching(why)]);
  }
  expect(fs.readdirSync(path.join(w.cfg.shared, "src"))).toEqual([]);
  expect(w.db.query("SELECT count(*) n FROM models").get()).toEqual({ n: 0 });
});

test("size, queue, disk and rate limits", async () => {
  const small = world({ MAX_UPLOAD_MB: "0.05" });
  expect((await small.upload([["model", "a.bin", bin("", 512, 60_000)]])).status).toBe(413);
  expect((await small.upload([["model", "a.bin", bin("", 512, 2_000_000)]])).status).toBe(413);
  const q = world({ QUEUE_MAX: "1" });
  expect((await q.upload([["model", "a.bin", bin()]])).status).toBe(201);
  expect(await q.upload([["model", "a.bin", bin()]])).toMatchObject({ status: 503, j: { code: "queue_full" } });
  expect((await world({ DISK_LIMIT_MB: "0.02" }).upload([["model", "a.bin", bin()]])).status).toBe(507);
  expect((await q.req("/api/models", { method: "POST", body: "x", headers: { "transfer-encoding": "chunked" } })).status).toBe(411);
  const r = world({ UPLOADS_PER_HOUR: "1" });
  await r.upload([["model", "a.bin", bin()]]);
  expect((await r.upload([["model", "a.bin", bin()]])).status).toBe(429);
  expect((await r.post("/api/models", { hf: "x".repeat(30_000) })).status).toBe(429);
});

test("X-Forwarded-For counts only from the proxy", () => {
  const ip = clientIp(["172.31.77.1", "10.0.0.0/8"]);
  expect(ip("203.0.113.5", "1.1.1.1")).toBe("203.0.113.5");
  expect(ip("172.31.77.1", "9.9.9.9, 198.51.100.7")).toBe("198.51.100.7");
  expect(ip("::ffff:172.31.77.1", "198.51.100.7, 10.1.1.1")).toBe("198.51.100.7");
  expect(ip("172.31.77.1", "garbage")).toBe("172.31.77.1");
  expect(ip("2001:db8:1:2:3::1")).toBe(ip("2001:db8:1:2:ffff::9"));
});

test("Hugging Face links: only a model name passes", () => {
  for (const ok of ["a-b/c.d_e", "https://huggingface.co/a-b/c.d_e", "hf.co/a-b/c.d_e/tree/main", "https://huggingface.co/a-b/c.d_e?x=1#y"]) expect(parseRepo(ok)).toBe("a-b/c.d_e");
  for (const bad of ["", "a", "a/b/c", "../b", "a/..", "a/b..c", "http://169.254.169.254/latest/meta", "https://huggingface.co.evil.com/a/b", "https://evil.com/huggingface.co/a/b", "https://u:p@huggingface.co/a/b", "https://huggingface.co:8080/a/b", "https://huggingface.co/datasets/a/b", "https://huggingface.co/a/b/tree/dev", "a/b?x", "a/%2e%2e", 5, null])
    expect(() => parseRepo(bad)).toThrow();
});

const SHA = "c".repeat(40);
function hub(files: Record<string, Uint8Array | string>, over: Record<string, number> = {}) {
  return (u: URL) => {
    if (u.pathname === "/api/models/own/m") return Response.json({ sha: SHA, gated: false, siblings: Object.entries(files).map(([rfilename, b]) => ({ rfilename, size: over[rfilename] ?? b.length })) });
    const f = files[u.pathname.replace(`/own/m/resolve/${SHA}/`, "")];
    return f === undefined ? new Response("", { status: 404 }) : new Response(f as any);
  };
}
const OK = { "config.json": CONFIG, "tokenizer.json": "{}", "model.safetensors": safetensors(), "pytorch_model.bin": "PK", "README.md": "x" };

test("a Hugging Face model: three files only, sizes first, redirects only to Hugging Face", async () => {
  const w = world();
  const run = async (h: (u: URL) => Response) => {
    w.net.hf = h;
    w.net.calls.length = 0;
    const { j } = await w.post("/api/models", { hf: "own/m" });
    expect(j.state).toBe("fetching");
    await w.models.settled();
    return (await w.get(`/api/models/${j.id}`)).j;
  };
  expect((await run(hub(OK))).state).toBe("queued");
  expect(w.net.calls.map((c) => c.split("/").pop())).toEqual(["m?blobs=true", "config.json", "tokenizer.json", "model.safetensors"]);

  const big = await run(hub(OK, { "model.safetensors": 131e6 }));
  expect(big).toMatchObject({ state: "refused", reason: expect.stringMatching(/too large/) });
  expect(w.net.calls.some((c) => c.endsWith("model.safetensors"))).toBe(false);

  expect(await run(hub(OK, { "model.safetensors": 10 }))).toMatchObject({ state: "refused", reason: expect.stringMatching(/larger/) });
  expect(await run(hub({ "config.json": CONFIG, "tokenizer.json": "{}", "pytorch_model.bin": "PK" }))).toMatchObject({ state: "refused", reason: expect.stringMatching(/no model\.safetensors/) });
  for (const to of ["http://169.254.169.254/", "https://evil.com/x", "https://huggingface.co.evil.com/", "http://huggingface.co/x", "file:///etc/passwd"]) {
    const r = await run((u) => (u.pathname.endsWith("config.json") ? new Response(null, { status: 302, headers: { location: to } }) : hub(OK)(u)));
    expect(r.state).toBe("failed");
    expect(w.net.calls).toHaveLength(2);
  }
  const ok = await run((u) => (u.host === "cdn-lfs.hf.co" ? new Response(safetensors() as any) : u.pathname.endsWith("model.safetensors") ? new Response(null, { status: 302, headers: { location: "https://cdn-lfs.hf.co/x" } }) : hub(OK)(u)));
  expect(ok.state).toBe("queued");
  const shard = "model-00001-of-00002.safetensors";
  expect((await run(hub({ "config.json": CONFIG, "tokenizer.json": "{}", [shard]: safetensors(), "model.safetensors.index.json": JSON.stringify({ weight_map: { a: shard } }) }))).state).toBe("queued");
  expect((await run(hub({ "config.json": CONFIG, "tokenizer.json": "{}", "model.safetensors.index.json": JSON.stringify({ weight_map: { a: "../../x.safetensors" } }) }))).state).toBe("refused");
});

test("a model without .safetensors: the weights come from the pull request of the Hugging Face bot, and from nobody else", async () => {
  const w = world();
  const PR = "d".repeat(40), st = safetensors();
  const serve = (author: string, status = "open") => (u: URL) => {
    if (u.pathname === "/api/models/own/m/discussions") return Response.json({ discussions: [{ num: 4, status, isPullRequest: true, author: { name: author } }] });
    if (u.pathname === "/api/models/own/m/revision/refs%2Fpr%2F4") return Response.json({ sha: PR, siblings: [{ rfilename: "model.safetensors", size: st.length }, { rfilename: "config.json", size: 5 }] });
    if (u.pathname === `/own/m/resolve/${PR}/model.safetensors`) return new Response(st as any);
    return hub({ "config.json": CONFIG, "tokenizer.json": "{}", "pytorch_model.bin": "PK" })(u);
  };
  const run = async (h: (u: URL) => Response) => { w.net.hf = h; w.net.calls.length = 0; const { j } = await w.post("/api/models", { hf: "own/m" }); await w.models.settled(); return (await w.get(`/api/models/${j.id}`)).j; };
  expect(await run(serve("somebody"))).toMatchObject({ state: "refused", reason: expect.stringMatching(/no model\.safetensors/) });
  expect((await run(serve("SFconvertbot", "closed"))).state).toBe("refused");
  expect((await run(serve("SFconvertbot"))).state).toBe("queued");
  expect(w.net.calls.some((c) => c.includes("pytorch_model"))).toBe(false);
});

test("the same public model is pressed one time: queued twins and later links get the result", async () => {
  const w = world();
  const add = async () => { const { j } = await w.post("/api/models", { hf: "own/m" }); await w.models.settled(); return j.id as string; };
  const at = async (id: string) => (await w.get(`/api/models/${id}`)).j;
  w.net.hf = hub(OK);
  const a = await add(), b = await add();
  const p = startWorker(w, {});
  await until(async () => { w.models.poll(); return (await at(a)).state === "ready"; }, 20_000);
  w.models.poll();
  await until(async () => { w.models.poll(); return (await at(b)).state === "ready"; }, 20_000);
  w.net.calls.length = 0;
  const c = await at(await add());
  expect(c).toMatchObject({ state: "ready", file: { sha256: (await at(a)).file.sha256 } });
  expect(w.net.calls.some((x) => x.endsWith("model.safetensors"))).toBe(false);
  expect((await w.req(c.file.url)).status).toBe(200);
  expect(fs.readdirSync(path.join(w.cfg.shared, "src"))).toEqual([]);
  p.kill();
});

test("the worker: result, refusal, crash, time limit with a child process, memory limit", async () => {
  const w = world();
  const p = startWorker(w, { PRESS_LIMIT_MINUTES: "0.05", PRESS_MEMORY_MB: "250" });
  const ids: Record<string, string> = {};
  for (const m of ["slow", "refuse", "crash", "hang", "eat"]) ids[m] = (await w.upload([["model", "m.bin", bin(m)]])).j.id;
  const end = (id: string) => until(async () => { w.models.poll(); const { j } = await w.get(`/api/models/${id}`); return ["ready", "refused", "failed"].includes(j.state) && j; }, 30_000);
  await until(async () => { w.models.poll(); return (await w.get(`/api/models/${ids.slow}`)).j.state === "pressing"; });
  expect((await w.get(`/api/models/${ids.crash}`)).j.position).toBe(3);
  const ok = await end(ids.slow!);
  expect(ok).toMatchObject({ state: "ready", report: { bytes: 900, params: 1000, loss_rise: null, env: [] }, file: { size: 900 } });
  expect(ok.stages.map((s: any) => s.stage)).toEqual(["loaded", "slow", "tried"]);
  const f = await w.req(ok.file.url);
  expect(f.headers.get("x-content-sha256")).toBe(ok.file.sha256);
  expect(new Bun.CryptoHasher("sha256").update(await f.arrayBuffer()).digest("hex")).toBe(ok.file.sha256);
  expect(await end(ids.refuse!)).toMatchObject({ state: "refused", reason: "The model does not predict English text <img src=x onerror=1>." });
  expect(await end(ids.crash!)).toMatchObject({ state: "failed", reason: expect.stringMatching(/could not read/) });
  const hang = await end(ids.hang!);
  expect(hang.reason).toMatch(/did not finish/);
  expect(() => process.kill(hang.stages.find((s: any) => s.stage === "child").pid, 0)).toThrow(); // the child is gone too
  expect((await end(ids.eat!)).reason).toMatch(/memory/);
  expect(fs.readdirSync(path.join(w.cfg.shared, "src"))).toEqual([]);
  p.kill("SIGTERM");
  expect(await p.exited).toBe(0);
}, 60_000);

test("a job that the worker lost goes back in the queue one time", async () => {
  const w = world();
  const id = (await w.upload([["model", "m.bin", bin("hang")]])).j.id;
  const started = () => until(() => { w.models.poll(); return w.models.view(id).stages.some((s: any) => s.stage === "child") && (w.models.view(id).stages as any[]).find((s) => s.stage === "child").pid; });
  for (const last of [false, true]) {
    const p = startWorker(w);
    const child = await started();
    p.kill("SIGTERM");
    await p.exited;
    expect(() => process.kill(child, 0)).toThrow();
    fs.rmSync(path.join(w.cfg.shared, "progress", `${id}.jsonl`));
    w.models.poll();
    if (!last) expect(w.models.view(id).state).toBe("queued");
  }
  startWorker(w);
  expect((await until(() => { w.models.poll(); const v = w.models.view(id); return v.state === "failed" ? v.reason : null; }))).toMatch(/two times/);
}, 60_000);

test("a result that is a link or too large is not read", async () => {
  const w = world({ MAX_ETCH_MB: "0.001" });
  for (const kind of ["link", "large"]) {
    const id = (await w.upload([["model", "m.bin", bin()]])).j.id;
    const out = path.join(w.cfg.shared, "out", `${id}.etch`);
    if (kind === "link") fs.symlinkSync(path.join(w.cfg.data, "etch.sqlite"), out);
    else fs.writeFileSync(out, "ETCH\x01" + "x".repeat(2000));
    fs.writeFileSync(path.join(w.cfg.shared, "done", `${id}.json`), '{"state":"ready","report":{}}');
    w.models.poll();
    expect(w.models.view(id).state).toBe("failed");
  }
});

test("restart: a half upload goes away, a fetch starts again, a lost queue file comes back", async () => {
  const w = world();
  const id = (await w.upload([["model", "m.bin", bin()]])).j.id;
  fs.readdirSync(path.join(w.cfg.shared, "queue")).forEach((f) => fs.rmSync(path.join(w.cfg.shared, "queue", f)));
  const half = "0".repeat(32);
  w.db.query("INSERT INTO models (id, state, source, created, updated) VALUES (?, 'receiving', 'upload', 1, 1)").run(half);
  const b = w.again();
  expect(b.models.get(half)).toBeNull();
  expect(fs.readdirSync(path.join(w.cfg.shared, "queue"))[0]).toContain(id);
});

test("polling gives 304 when nothing changed", async () => {
  const w = world();
  const id = (await w.upload([["model", "m.bin", bin()]])).j.id;
  const r = await w.req(`/api/models/${id}`);
  expect((await w.req(`/api/models/${id}`, { headers: { "if-none-match": r.headers.get("etag")! } })).status).toBe(304);
  expect((await w.get("/api/models/..%2f..%2fetc")).status).toBe(404);
});
