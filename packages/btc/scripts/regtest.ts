#!/usr/bin/env bun
// Proof on a real bitcoind and a real ord (regtest). It starts both, stops them by PID, and removes its folder.
import { spawn, type ChildProcess } from "node:child_process";
import { closeSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build, continueJob, createRecovery, exportRecovery, NeedFunds, paymentState, publicJob, sweep } from "../src/job";
import { payAddressOf, xonlyOf } from "../src/keys";
import { checkPiece } from "../src/envelope";
import { readModel } from "../src/reader";
import { Broadcaster, CoreSource, FileStore, type JobReport } from "../src/server";
import { concatBytes, parseTx, sha256hex } from "../src/tx";
import type { RecoveryFile, Step } from "../src/types";
import { bytes, input, OWNER } from "../test/fixtures";

const dir = mkdtempSync(join(process.env.REGTEST_DIR ?? tmpdir(), "etch-regtest-"));
const RPC = 19543, ORD = 19580, SHIM = 19581;
const kids: ChildProcess[] = [];
const logFd = openSync(join(dir, "log"), "a");
const run = (cmd: string, args: string[]) => {
  const p = spawn(cmd, args, { stdio: ["ignore", logFd, logFd] });
  kids.push(p);
  return p;
};
const stop = (p: ChildProcess, sig: NodeJS.Signals = "SIGTERM") =>
  new Promise<void>((ok) => (p.exitCode !== null || p.signalCode ? ok() : (p.once("exit", () => ok()), void p.kill(sig))));
let failed = 0;
const check = (name: string, ok: boolean, info: unknown = "") => {
  if (!ok) failed++;
  console.log(`  ${ok ? "ok  " : "FAIL"} ${name}${info === "" ? "" : `  ${typeof info === "string" ? info : JSON.stringify(info)}`}`);
};
const until = async (what: string, fn: () => Promise<boolean>, ms = 60_000) => {
  for (const end = Date.now() + ms; Date.now() < end; await Bun.sleep(250)) if (await fn().catch(() => false)) return;
  throw new Error(`timeout: ${what}`);
};

try {
  const node = (more: string[] = []) => run("bitcoind", [...more, "-regtest", `-datadir=${dir}`, "-txindex", "-txospenderindex", "-listen=0", "-dbcache=16", "-maxmempool=50", `-rpcport=${RPC}`, "-fallbackfee=0.00001", "-printtoconsole=0"]);
  const first = node();
  const cookie = join(dir, "regtest/.cookie");
  let core!: CoreSource;
  await until("bitcoind", async () => ((core = new CoreSource(`http://127.0.0.1:${RPC}`, readFileSync(cookie, "utf8").trim(), "regtest")), (await core.tipHeight()) >= 0));
  await core.rpc("createwallet", "w");
  const miner = await core.rpc<string>("getnewaddress");
  const mine = (n = 1) => core.rpc<string[]>("generatetoaddress", n, miner);
  const mineOnly = (txids: string[]) => core.rpc("generateblock", miner, txids);
  await mine(101);
  run("ord", ["--regtest", "--bitcoin-data-dir", dir, "--cookie-file", cookie, "--bitcoin-rpc-url", `127.0.0.1:${RPC}`, "--data-dir", join(dir, "ord"), "--index-cache-size", "33554432", "server", "--address", "127.0.0.1", "--http", "--http-port", String(ORD), "--polling-interval", "500ms"]);
  const ordUrl = `http://127.0.0.1:${ORD}`;
  await until("ord", async () => (await fetch(`${ordUrl}/blockheight`)).ok);
  // The one Esplora route that the reader uses.
  const shim = Bun.serve({ port: SHIM, hostname: "127.0.0.1", fetch: async (q) => new Response((await core.txHex(new URL(q.url).pathname.split("/")[2]!)) ?? "", { status: 200 }) });
  const ver = await core.rpc<{ subversion: string }>("getnetworkinfo");
  console.log(`node ${ver.subversion}, ${Bun.spawnSync(["ord", "--version"]).stdout.toString().trim()}`);

  let n = 10;
  const addresses = () => {
    const a = () => payAddressOf(xonlyOf((++n).toString(16).padStart(64, "0")), "regtest");
    return { ordinalsAddress: a(), refundAddress: a() };
  };
  const pay = (address: string, sats: number) => core.rpc<string>("sendtoaddress", address, (sats / 1e8).toFixed(8));
  const job = async (sizes: number[], o: { pay?: number; mined?: boolean; rate?: number } = {}) => {
    const i = input(sizes, { ...addresses(), feeRate: o.rate ?? 1, pieces: sizes.map((s, k) => ({ body: bytes(s, `${n}-${k}-`), contentType: "application/octet-stream" })) });
    const f = createRecovery(i);
    await pay(f.payAddress, o.pay ?? f.quote.total);
    if (o.mined !== false) await mine();
    return { i, f };
  };
  const server = (final = 6) => new Broadcaster(core, new FileStore(join(dir, "state")), { policy: { network: "regtest", feeAddress: OWNER }, finalDepth: final, log: (l) => void (process.env.VERBOSE && console.log("     ", l)) });
  const balance = async (a: string) => (await core.utxos(a)).reduce((s, u) => s + u.value, 0);
  /** Mines until the server says done. Every tx must pass testmempoolaccept right before it is sent. */
  const finish = async (b: Broadcaster, f: RecoveryFile, max = 12): Promise<{ r: JobReport; blocks: number }> => {
    await b.submit(publicJob(f));
    for (let k = 0; k <= max; k++) {
      const r = await b.tick(f.payAddress);
      if (r.status !== "active") return { r, blocks: k };
      await mine();
    }
    throw new Error("the job did not finish");
  };
  /** Content, type, owner and hash from ord, and the whole model from raw transactions. */
  const proof = async (name: string, f: RecoveryFile, i: { pieces: { body: Uint8Array }[] }) => {
    const j = f.job!;
    const tip = await core.tipHeight();
    await until("ord index", async () => Number(await (await fetch(`${ordUrl}/blockheight`)).text()) >= tip);
    let good = 0;
    const all = [...j.pieces, j.manifest, ...(j.page ? [j.page] : [])];
    for (const p of all) {
      const c = await fetch(`${ordUrl}/content/${p.id}`);
      const info = (await (await fetch(`${ordUrl}/inscription/${p.id}`, { headers: { accept: "application/json" } })).json()) as { address: string; value: number; charms: string[] };
      const ok = c.status === 200 && sha256hex(new Uint8Array(await c.arrayBuffer())) === p.sha256 && c.headers.get("content-type") === p.contentType && info.address === f.ordinalsAddress && info.value === 546 && !info.charms.length;
      if (ok) good++;
      else console.log("     bad", p.id, c.status, c.headers.get("content-type"), info);
    }
    check(`${name}: ord shows all inscriptions, the user owns them`, good === all.length, `${good}/${all.length}`);
    const m = await readModel(j.manifest.id, [`http://127.0.0.1:${SHIM}`]);
    check(`${name}: model from raw transactions is equal`, Buffer.compare(m.bytes, concatBytes(...i.pieces.map((p) => p.body))) === 0, `${m.bytes.length} bytes`);
  };
  const vsizes = (s: Step[]) => s.reduce((t, x) => t + x.vsize, 0);

  console.log("1. one 80 KB piece, 1 sat/vB, payment not in a block yet");
  {
    const { i, f } = await job([80_000], { mined: false });
    const r = build(f, i.pieces, await core.utxos(f.payAddress));
    const a = await core.accept(r.job!.steps.map((s) => s.hex));
    check("testmempoolaccept: the whole job as one package", a.every((x) => x.allowed === true), a.filter((x) => !x.allowed));
    check("the node measures the same vsize", a.every((x, k) => x.vsize === r.job!.steps[k]!.vsize), r.job!.steps.map((s) => `${s.id} ${s.vsize}`).join(", "));
    const { r: rep, blocks } = await finish(server(), r);
    check("done", rep.status === "done", `${blocks} block, ${vsizes(r.job!.steps)} vB, miner ${f.quote.minerFee}, total ${f.quote.total}`);
    check("the buffer came back", (await balance(f.refundAddress)) === f.quote.buffer, `${f.quote.buffer} sats`);
    await proof("80 KB", r, i);
  }

  console.log("2. ten full pieces, manifest and page. The broadcaster process is killed twice");
  {
    const { i, f } = await job(Array(10).fill(395_000));
    const ownerBefore = await balance(OWNER);
    const r = build(f, i.pieces, await core.utxos(f.payAddress));
    const fund = r.job!.steps[0]!, p = r.job!.steps.filter((s) => s.kind === "piece");
    check("testmempoolaccept: fund tx", (await core.accept([fund.hex]))[0]!.allowed === true);
    // Why the plan waits: prove that a second large reveal is refused when the fund tx is not in a block.
    await core.broadcast(fund.hex);
    const one = (await core.accept([p[0]!.hex]))[0]!;
    await core.broadcast(p[0]!.hex);
    const two = (await core.accept([p[1]!.hex]))[0]!;
    check("fund not in a block: reveal 1 is accepted, reveal 2 is refused", one.allowed === true && two.allowed === false, two["reject-reason"]);
    const path = join(dir, "job.recovery.json");
    writeFileSync(path, exportRecovery(r), { mode: 0o600 });
    const cli = () => run("bun", [join(import.meta.dir, "../src/cli.ts"), "run", "--job", path, "--state", join(dir, "state"), "--rpc", `http://127.0.0.1:${RPC}`, "--cookie", cookie, "--every", "0.2", "--broadcast"]);
    const sent = async () => (await Promise.all(p.map((s) => core.outspend(s.inputs[0]!.txid, s.inputs[0]!.vout)))).filter((x) => x.spent).length;
    let proc = cli();
    await Bun.sleep(1500);
    await mine();
    await until("some pieces are sent", async () => (await sent()) >= 3);
    await stop(proc, "SIGKILL");
    const at = await sent();
    // A broadcast that the killed process had just sent can land between our two calls: that is "already in mempool".
    const accepted = await Promise.all(p.map(async (s) => {
      if ((await core.outspend(s.inputs[0]!.txid, s.inputs[0]!.vout)).spent) return true;
      const a = (await core.accept([s.hex]))[0]!;
      return a.allowed === true || a["reject-reason"] === "txn-already-in-mempool";
    }));
    check("testmempoolaccept: every full reveal", accepted.every(Boolean), `${p[0]!.vsize} vB each`);
    proc = cli();
    await until("all pieces are sent", async () => (await sent()) === 10);
    await stop(proc, "SIGKILL");
    await mine(2); // 10 pieces are 995 kvB: a default block template may not take all of them
    proc = cli();
    for (let k = 0; k < 8 && proc.exitCode === null; k++) (await Bun.sleep(1500), await mine());
    await until("the process ends", async () => proc.exitCode !== null);
    const rep = await server().tick(f.payAddress);
    check("done after two SIGKILLs", rep.status === "done" || rep.status === "final", `killed at ${at}/10 and 10/10 pieces; heights ${rep.pieces.map((x) => x.height).join(" ")} manifest ${rep.manifest.height}`);
    check("no manifest before the last piece", rep.manifest.height! > Math.max(...rep.pieces.map((x) => x.height!)));
    check("service fee and buffer", (await balance(OWNER)) - ownerBefore === f.quote.serviceFee && (await balance(f.refundAddress)) === f.quote.buffer, `service ${f.quote.serviceFee}, buffer back ${f.quote.buffer}, miner ${f.quote.minerFee}, postage ${f.quote.postage}, total ${f.quote.total}, ${vsizes(r.job!.steps)} vB`);
    await proof("10 pieces", r, i);
  }

  console.log("3. wrong payments");
  {
    const { i, f } = await job([50_000], { pay: 9_000 });
    let e: unknown;
    try { build(f, i.pieces, await core.utxos(f.payAddress)); } catch (x) { e = x; }
    const st = paymentState(f.quote, await core.utxos(f.payAddress));
    check("underpaid: build refuses and names the missing sats", e instanceof NeedFunds && e.missing === st.missing, `${st.missing}`);
    const s = (await sweep(f, core, { feeRate: 1 }))!;
    check("testmempoolaccept: refund", (await core.accept([s.hex]))[0]!.allowed === true);
    await core.broadcast(s.hex);
    await mine();
    check("underpaid: refunded", (await balance(f.refundAddress)) === 9_000 - s.fee, `9000 - ${s.fee}`);

    const b = await job([50_000], { pay: 9_000 });
    const miss = paymentState(b.f.quote, await core.utxos(b.f.payAddress)).missing;
    await pay(b.f.payAddress, miss);
    await mine();
    const r = build(b.f, b.i.pieces, await core.utxos(b.f.payAddress));
    const { r: rep } = await finish(server(), r);
    check("two payments, exact top-up: done", rep.status === "done" && r.job!.steps[0]!.inputs.length === 2);
    await pay(b.f.payAddress, 25_000); // late, after the job
    await mine();
    const late = (await sweep(b.f, core, { feeRate: 1 }))!;
    await core.broadcast(late.hex);
    check("a payment after the end is refunded", late.value === 25_000 - late.fee);

    const c = await job([50_000], { pay: 1_000_000 });
    const q = { ...c.f, quote: { ...c.f.quote, expiresAt: 0 } };
    const over = build(q, c.i.pieces, await core.utxos(c.f.payAddress), { feeRate: 2 });
    await finish(server(), over);
    const spent = over.job!.steps.reduce((s, x) => s + x.fee, 0) + c.f.quote.serviceFee + c.f.quote.postage;
    check("overpaid, quote expired, rate is now 2: the rest comes back", (await balance(c.f.refundAddress)) === 1_000_000 - spent, `${1_000_000 - spent} sats`);
  }

  console.log("4. stuck fees");
  {
    const fees = (f: RecoveryFile, min: number) => f.job!.steps.filter((s) => s.fee / s.vsize < min).map((s) => s.id);
    const topUp = async (f: RecoveryFile, rate: number) => {
      try { return { f: await continueJob(f, core, { feeRate: rate }), paid: 0 }; }
      catch (e) {
        if (!(e instanceof NeedFunds)) throw e;
        await pay(f.payAddress, e.missing);
        await mineOnly([(await core.rpc<string[]>("getrawmempool")).filter((x) => !f.job!.steps.some((s) => s.txid === x))[0]!]);
        return { f: await continueJob(f, core, { feeRate: rate }), paid: e.missing };
      }
    };
    // a. Everything is in the mempool at 1 sat/vB, nothing is mined.
    const a = await job([80_000, 30_000]);
    let r = build(a.f, a.i.pieces, await core.utxos(a.f.payAddress));
    const b = server();
    await b.submit(publicJob(r));
    await b.tick(r.payAddress);
    const t = await topUp(r, 4);
    await b.submit(publicJob(t.f));
    await b.tick(r.payAddress);
    const inPool = await core.rpc<string[]>("getrawmempool");
    const split = t.f.job!.steps.find((s) => s.kind === "split")!;
    check("a. small job, all in the mempool: fund tx stays, split tx pays for it (CPFP)", inPool.includes(split.txid) && inPool.includes(r.job!.steps[0]!.txid), `top-up ${t.paid}, split ${split.vsize} vB pays ${split.fee}`);
    const replaced = t.f.job!.steps.filter((s) => s.kind === "piece").every((s) => inPool.includes(s.txid));
    check("a. the new reveals replace the old ones at once (Core 31+)", replaced);
    const fin = await finish(b, t.f);
    check("a. done with new inscription ids (RBF of the reveals)", fin.r.status === "done" && t.f.job!.pieces[0]!.id !== r.job!.pieces[0]!.id, `${fin.blocks} blocks; below 4 sat/vB: ${fees(t.f, 4).join(",")}`);
    await proof("bump a", t.f, a.i);

    // b. Only the fund tx is out: plain RBF.
    const c = await job([395_000, 395_000], { pay: 900_000 });
    r = build(c.f, c.i.pieces, await core.utxos(c.f.payAddress));
    await b.submit(publicJob(r));
    await b.tick(r.payAddress);
    const r1 = await continueJob(r, core, { feeRate: 1.5 });
    check("b. fund tx alone: RBF", r1.job!.steps[0]!.txid !== r.job!.steps[0]!.txid && (await core.accept([r1.job!.steps[0]!.hex]))[0]!.allowed === true, `${r.job!.steps[0]!.fee} -> ${r1.job!.steps[0]!.fee} sats`);
    await b.submit(publicJob(r1));
    await b.tick(r.payAddress);
    await mine();
    await b.tick(r.payAddress); // both reveals are out at 1.5
    // c. One full reveal is mined, the other one is stuck.
    await mineOnly([r1.job!.steps[1]!.txid]);
    const r2 = await continueJob(r1, core, { feeRate: 3 });
    await b.submit(publicJob(r2));
    await b.tick(r.payAddress);
    const x = r2.job!.steps;
    check("c. mined piece keeps its id, stuck full piece gets a new one", r2.job!.pieces[0]!.id === r1.job!.pieces[0]!.id && r2.job!.pieces[1]!.id !== r1.job!.pieces[1]!.id, `paid from the overpayment; new reveal ${x.find((s) => s.id === "piece1")!.vsize} vB ${x.find((s) => s.id === "piece1")!.fee} sats`);
    await mineOnly([x.find((s) => s.kind === "split")!.txid]);
    const acc = (await core.accept([x.find((s) => s.id === "piece1")!.hex]))[0]!;
    check("c. testmempoolaccept: the replacement of a full reveal", acc.allowed === true, acc["reject-reason"] ?? "");
    await b.tick(r.payAddress);
    await mineOnly([x.find((s) => s.id === "piece1")!.txid]);
    await b.tick(r.payAddress); // commit, manifest and page are out at 3
    // d. The commit tx is stuck.
    const r3 = await continueJob(r2, core, { feeRate: 6 });
    check("d. stuck commit: RBF, the contents stay", r3.job!.manifest.sha256 === r2.job!.manifest.sha256 && r3.job!.pieces.every((p, k) => p.id === r2.job!.pieces[k]!.id));
    await b.submit(publicJob(r3));
    await b.tick(r.payAddress);
    await mineOnly([r3.job!.steps.find((s) => s.kind === "commit")!.txid]);
    // e. Commit is mined, manifest and page are stuck. Only a top-up can pay.
    const e = await topUp(r3, 12);
    await b.submit(publicJob(e.f));
    const fe = await finish(b, e.f);
    check("e. stuck manifest and page: paid by a top-up", fe.r.status === "done" && e.paid > 0, `top-up ${e.paid}`);
    await proof("bump b-e", e.f, c.i);
    check("nothing is left at the payment address", (await sweep(e.f, core, { feeRate: 1 })) === null);
  }

  console.log("5. refund after a partial write");
  {
    const { i, f } = await job([395_000, 395_000, 100_000]);
    const r = build(f, i.pieces, await core.utxos(f.payAddress));
    const b = server();
    await b.submit(publicJob(r));
    await b.tick(f.payAddress);
    await mine();
    await b.cancel(f.payAddress);
    await core.broadcast(r.job!.steps[1]!.hex);
    await mine();
    const s = (await sweep(f, core, { feeRate: 1 }))!; // the file from BEFORE the payment
    check("testmempoolaccept: refund with the old file", (await core.accept([s.hex]))[0]!.allowed === true, `${s.inputs.length} outputs, ${s.vsize} vB`);
    await core.broadcast(s.hex);
    await mine();
    const used = r.job!.steps[0]!.fee + r.job!.steps[1]!.fee + f.quote.serviceFee + 546 + s.fee;
    check("every sat is accounted for", (await balance(f.refundAddress)) === f.quote.total - used, `paid ${f.quote.total}, refunded ${s.value}`);
    checkPiece((await core.txHex(r.job!.steps[1]!.txid))!, r.job!.pieces[0]!);
    // Cancel while a small job is in the mempool.
    const c = await job([20_000], { pay: 200_000 });
    const rc = build(c.f, c.i.pieces, await core.utxos(c.f.payAddress));
    for (const x of rc.job!.steps) await core.broadcast(x.hex);
    const sc = (await sweep(rc, core, { feeRate: 2, cancel: true }))!;
    const ac = (await core.accept([sc.hex]))[0]!;
    check("cancel replaces a job that is still in the mempool", ac.allowed === true, ac["reject-reason"] ?? `${sc.value} of 200000 sats back`);
  }

  console.log("6. reorg");
  {
    const { i, f } = await job([60_000, 395_000]);
    const r = build(f, i.pieces, await core.utxos(f.payAddress));
    const b = server();
    await b.submit(publicJob(r));
    await b.tick(f.payAddress);
    const [h] = await mine();
    await b.tick(f.payAddress);
    await mine();
    await b.tick(f.payAddress);
    await core.rpc("invalidateblock", h);
    const during = await b.tick(f.payAddress);
    const { r: rep } = await finish(b, r);
    check("blocks removed, then done again", during.status === "active" && during.steps.every((s) => s.state !== "confirmed") && rep.status === "done", `during: ${during.steps.map((s) => s.state).join(" ")}`);
  }

  console.log("7. 0.1 sat/vB, the relay minimum of Core 30+");
  {
    const { i, f } = await job([100_000], { rate: 0.1 });
    const r = build(f, i.pieces, await core.utxos(f.payAddress));
    const a = await core.accept(r.job!.steps.map((s) => s.hex));
    check("testmempoolaccept: accepted", a.every((x) => x.allowed === true), a.find((x) => !x.allowed)?.["reject-reason"] ?? `miner fee ${f.quote.minerFee} sats`);
  }
  console.log("8. 0.3 sat/vB: everything is sent, a raise to 0.5, and a refund");
  {
    const { i, f } = await job([100_000, 30_000], { rate: 0.3 });
    const r = build(f, i.pieces, await core.utxos(f.payAddress));
    const b = server();
    await b.submit(publicJob(r));
    const sent = await b.tick(f.payAddress);
    check("the node takes every tx", sent.steps.every((s) => s.state === "sent"), `miner fee ${f.quote.minerFee}, service fee ${f.quote.serviceFee}, total ${f.quote.total}`);
    let up: RecoveryFile;
    let paid = 0;
    try {
      up = await continueJob(r, core, { feeRate: 0.5 });
    } catch (e) {
      if (!(e instanceof NeedFunds)) throw e;
      paid = e.missing;
      await mineOnly([await pay(f.payAddress, paid)]);
      up = await continueJob(r, core, { feeRate: 0.5 });
    }
    await b.submit(publicJob(up));
    const now = await b.tick(f.payAddress);
    check("the raise to 0.5 replaces the pieces", now.steps.every((s) => s.state === "sent"), now.steps.find((s) => s.error)?.error ?? `top-up ${paid}`);
    const s = (await sweep(up, core, { feeRate: 0.3, cancel: true }))!;
    const less = (await sweep(up, core, { feeRate: 0.3, cancel: true, incrementalRate: 0.09 }))!;
    check("the refund adds 0.1 sat/vB: accepted", (await core.accept([s.hex]))[0]!.allowed === true, `fee ${s.fee}, of it ${s.replacedFees} for ${s.replaces} replaced txs`);
    const no = (await core.accept([less.hex]))[0]!;
    check("a smaller fee is refused, so this is the smallest", no.allowed === false, no["reject-reason"]);
    const fin = await finish(b, up);
    check("or the job finishes", fin.r.status === "done", `${fin.blocks} blocks`);
  }

  console.log("9. a node with the old rule: 1 sat/vB for a replacement (like the public testnet4 API)");
  {
    await stop(kids[1]!); // ord
    await stop(first);
    node(["-incrementalrelayfee=0.00001", "-minrelaytxfee=0.00001"]);
    await until("bitcoind again", async () => ((core = new CoreSource(`http://127.0.0.1:${RPC}`, readFileSync(cookie, "utf8").trim(), "regtest")), (await core.tipHeight()) >= 0));
    await core.rpc("loadwallet", "w").catch(() => undefined);
    const { i, f } = await job([30_000]);
    const r = build(f, i.pieces, await core.utxos(f.payAddress));
    for (const x of r.job!.steps) await core.broadcast(x.hex);
    const old = (await sweep(r, core, { feeRate: 1, cancel: true, incrementalRate: 0.1 }))!; // what the site did before
    const no = (await core.accept([old.hex]))[0]!;
    check("the refund of before is refused", no.allowed === false && /insufficient fee/.test(no["reject-reason"] ?? ""), no["reject-reason"]);
    const s = (await sweep(r, core, { feeRate: 1, cancel: true }))!;
    const yes = (await core.accept([s.hex]))[0]!;
    check("the new one is accepted at rate 1", yes.allowed === true, yes["reject-reason"] ?? `fee ${old.fee} -> ${s.fee}, ${s.value} sats back`);
  }
  console.log("10. patient, 0.26 sat/vB: a 1 MB job. A full mempool refuses it first, and later it goes through");
  {
    const i = input([395_000, 395_000, 210_000], { ...addresses(), feeRate: 0.26, speed: "patient" });
    const f = createRecovery(i);
    await pay(f.payAddress, f.quote.total);
    await mine();
    const r = build(f, i.pieces, await core.utxos(f.payAddress));
    let b = server();
    await b.submit(publicJob(r));
    let rep = await b.tick(f.payAddress); // this node wants 1 sat/vB, like a node that purges
    for (let k = 0; k < 6; k++) rep = await b.tick(f.payAddress);
    const fund = rep.steps[0]!;
    check("refused for its fee: the job stays active and waits", rep.status === "active" && rep.stuck.join() === "fund" && fund.attempts === 3 && fund.retryAt! > Date.now(), fund.error);
    const back = (await sweep(r, core, { feeRate: 1, cancel: true }))!;
    check("the coins can go back at that moment", (await core.accept([back.hex]))[0]!.allowed === true, `${back.value} of ${f.quote.total} sats`);
    await stop(kids.at(-1)!);
    node();
    await until("bitcoind with its defaults", async () => ((core = new CoreSource(`http://127.0.0.1:${RPC}`, readFileSync(cookie, "utf8").trim(), "regtest")), (await core.tipHeight()) >= 0));
    await core.rpc("loadwallet", "w").catch(() => undefined);
    await until("the next try", async () => (await core.tipHeight()) > 0 && Date.now() > fund.retryAt!);
    b = server();
    rep = await b.tick(f.payAddress);
    check("now the node takes it", rep.steps[0]!.state === "sent" && !rep.stuck.length, rep.steps[0]!.error ?? "");
    const fin = await finish(b, r);
    check("done at the patient rate", fin.r.status === "done", `${fin.blocks} blocks, miner fee ${f.quote.minerFee}, total ${f.quote.total}`);
    check("the buffer came back", (await balance(f.refundAddress)) === f.quote.buffer);
  }
  void parseTx;
  shim.stop(true);
} catch (e) {
  failed++;
  console.error(e);
  console.error(readFileSync(join(dir, "log"), "utf8").split("\n").slice(-25).join("\n").slice(-4000));
} finally {
  for (const p of kids.reverse()) await stop(p);
  closeSync(logFd);
  const size = Bun.spawnSync(["du", "-sm", dir]).stdout.toString().split("\t")[0];
  rmSync(dir, { recursive: true, force: true });
  console.log(`${failed ? `${failed} FAILED` : "ALL OK"}. Disk used: ${size} MB, removed.`);
  process.exit(failed ? 1 : 0);
}
