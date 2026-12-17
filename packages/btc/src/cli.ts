#!/usr/bin/env bun
// End-to-end runs from a terminal. MAINNET IS REFUSED unless ETCH_MAINNET_ENABLE=1 (the owner's yes).
//   keygen  --network testnet4 --out keys/testnet4.json
//   new     --network testnet4 --in model.bin --job work/a.recovery.json --ord <addr> --refund <addr> [--fee-address <addr>] [--waive]
//           [--fee-rate 1] [--piece-size 395000] [--type text/javascript] [--page page.html | --no-page] [--name bird]
//   pay     --job <file> --wallet keys/testnet4.json [--amount <sats>] [--broadcast]      a test wallet pays the job
//   build   --job <file> [--fee-rate n]
//   run     --job <file> --state work/state [--every 30] [--once] --broadcast
//   bump    --job <file> --fee-rate n [--incremental 0.1]       also resumes, and uses a top-up
//   sweep   --job <file> --fee-rate n [--cancel] [--broadcast]
//   status  --job <file>
//   read    --network n --id <manifest inscription id> --out model.bin
// The chain comes from --api <esplora url>[,<url>], or from --rpc <url> --cookie <file> (Bitcoin Core).
import fs from "node:fs";
import { PAGE_TOKEN } from "./quote";
import { addressToScript, type Network } from "./network";
import { build, continueJob, createRecovery, exportRecovery, importRecovery, NeedFunds, paymentState, publicJob, sweep } from "./job";
import { contentSplit } from "./split";
import { newKey, p2trScript, payAddressOf, signInput, xonlyOf } from "./keys";
import { ESPLORA, EsploraSource } from "./esplora";
import { readModel } from "./reader";
import { feeFor, KEY_SPEND } from "./quote";
import { Broadcaster, CoreSource, FileStore } from "./server";
import { SEQUENCE, sha256hex, toHex, txidOf, vsizeOf, type Tx } from "./tx";
import type { ChainSource, RecoveryFile } from "./types";

const [cmd, ...rest] = process.argv.slice(2);
const opt = (k: string) => {
  const i = rest.indexOf(`--${k}`);
  return i >= 0 ? rest[i + 1] : undefined;
};
const flag = (k: string) => rest.includes(`--${k}`);
const need = (k: string) => opt(k) ?? fail(`--${k} is necessary`);
function fail(m: string): never {
  console.error(`[etch] ${m}`);
  process.exit(1);
}
const guard = (n: string): Network => {
  if (!["mainnet", "testnet4", "signet", "regtest"].includes(n)) fail(`unknown network ${n}`);
  if (n === "mainnet" && process.env.ETCH_MAINNET_ENABLE !== "1") fail("mainnet is off: it needs ETCH_MAINNET_ENABLE=1 (the owner's yes)");
  return n as Network;
};
const load = (): RecoveryFile => {
  const f = importRecovery(fs.readFileSync(need("job"), "utf8"));
  guard(f.network);
  return f;
};
/** The file holds a private key: owner-only access, and never half a file. */
function secret(path: string, text: string) {
  fs.writeFileSync(`${path}.tmp`, text, { mode: 0o600 });
  fs.renameSync(`${path}.tmp`, path);
}
const save = (f: RecoveryFile) => secret(need("job"), exportRecovery(f));
function chainFor(n: Network): ChainSource {
  if (opt("rpc")) return new CoreSource(opt("rpc")!, fs.readFileSync(need("cookie"), "utf8").trim(), n);
  if (opt("api")) return new EsploraSource(opt("api")!.split(","));
  return n === "regtest" ? fail("regtest needs --rpc and --cookie") : new EsploraSource(ESPLORA[n]);
}
const rate = (d?: number) => Number(opt("fee-rate") ?? d ?? need("fee-rate"));

const commands: Record<string, () => Promise<void> | void> = {
  keygen() {
    const network = guard(need("network"));
    const out = need("out");
    if (fs.existsSync(out)) fail(`${out} exists: it is not replaced`);
    const key = newKey();
    const address = payAddressOf(xonlyOf(key), network);
    secret(out, JSON.stringify({ network, key, address }));
    console.log(`address ${address}`);
  },
  new() {
    const network = guard(need("network"));
    const job = need("job");
    if (fs.existsSync(job)) fail(`${job} exists: it is not replaced (it can hold the key of a paid job)`);
    const page = opt("page") ? fs.readFileSync(opt("page")!, "utf8") : `<!doctype html><pre id="m">${PAGE_TOKEN}</pre>`;
    const f = createRecovery({
      network, feeRate: rate(), pieces: contentSplit(new Uint8Array(fs.readFileSync(need("in"))), Number(opt("piece-size") ?? 395_000), opt("type")),
      meta: { name: opt("name") ?? "test" }, page: flag("no-page") ? null : { contentType: "text/html;charset=utf-8", template: page }, refundAddress: need("refund"), ordinalsAddress: need("ord"),
      feeAddress: opt("fee-address") ?? null, serviceFee: { percent: 15, min: 3_000, waived: flag("waive") },
    });
    secret(job, exportRecovery(f));
    const { lines, ...q } = f.quote;
    console.log(JSON.stringify({ pieces: f.pieces.length, ...q, payAddress: f.payAddress }, null, 1));
  },
  async pay() {
    const f = load();
    const chain = chainFor(f.network);
    const w = JSON.parse(fs.readFileSync(need("wallet"), "utf8")) as { network: Network; key: string; address: string };
    if (w.network !== f.network) fail("the wallet is on another network");
    const amount = Number(opt("amount") ?? f.quote.total);
    const coins = await chain.utxos(w.address);
    const total = coins.reduce((s, c) => s + c.value, 0);
    const fee = feeFor(vsizeOf(coins.map(() => KEY_SPEND), [34, 34]), rate(f.quote.feeRate));
    if (total < amount + fee) fail(`the wallet has ${total} sats, ${amount + fee} are necessary`);
    const script = p2trScript(xonlyOf(w.key)).script;
    const tx: Tx = { version: 2, locktime: 0, inputs: coins.map((c) => ({ txid: c.txid, vout: c.vout, sequence: SEQUENCE, witness: [] })), outputs: [{ script: addressToScript(f.payAddress, f.network), value: amount }] };
    if (total - amount - fee >= 330) tx.outputs.push({ script, value: total - amount - fee });
    coins.forEach((_, i) => signInput(tx, i, coins.map((c) => ({ script, value: c.value })), w.key));
    console.log(flag("broadcast") ? `sent ${await chain.broadcast(toHex(tx))}` : `dry run ${txidOf(tx)}, add --broadcast`);
  },
  async build() {
    const f = load();
    const model = new Uint8Array(fs.readFileSync(need("in")));
    const coins = await chainFor(f.network).utxos(f.payAddress);
    const r = build(f, contentSplit(model, Number(opt("piece-size") ?? 395_000), opt("type")), coins, opt("fee-rate") ? { feeRate: rate() } : {});
    save(r);
    console.log(`signed ${r.job!.steps.length} transactions, manifest ${r.job!.manifest.id}`);
  },
  async run() {
    const f = load();
    if (!flag("broadcast")) fail("dry run: add --broadcast to send");
    const b = new Broadcaster(chainFor(f.network), new FileStore(need("state")), { policy: { network: f.network, feeAddress: f.feeAddress }, finalDepth: Number(opt("final-depth") ?? 6), log: (l) => console.log(l) });
    await b.submit(publicJob(f));
    for (;;) {
      const r = await b.tick(f.payAddress).catch((e) => (console.log(`retry: ${e.message}`), null));
      if (r) console.log(JSON.stringify({ status: r.status, reason: r.reason, stuck: r.stuck, pieces: r.pieces.map((p) => p.height ?? p.state), manifest: r.manifest.height ?? r.manifest.state, page: r.page?.height ?? r.page?.state }));
      if (flag("once") || (r && r.status !== "active")) return;
      await Bun.sleep(Number(opt("every") ?? 30) * 1000);
    }
  },
  async bump() {
    const f = load();
    const r = await continueJob(f, chainFor(f.network), { feeRate: rate(), incrementalRate: Number(opt("incremental") ?? 0.1) });
    if (r === f) return console.log("nothing to change");
    save(r);
    console.log(`revision ${r.job!.rev}: ${r.job!.steps.filter((s) => !f.job!.steps.some((o) => o.txid === s.txid)).map((s) => s.id).join(", ")}`);
  },
  async sweep() {
    const f = load();
    const chain = chainFor(f.network);
    const s = await sweep(f, chain, { feeRate: rate(), cancel: flag("cancel") });
    if (!s) return console.log("nothing to refund");
    console.log(`${s.inputs.length} outputs, ${s.value} sats to ${f.refundAddress}, fee ${s.fee}`);
    console.log(flag("broadcast") ? `sent ${await chain.broadcast(s.hex)}` : "dry run, add --broadcast");
  },
  async status() {
    const f = load();
    console.log(JSON.stringify({ payAddress: f.payAddress, total: f.quote.total, ...paymentState(f.quote, await chainFor(f.network).utxos(f.payAddress)), signed: !!f.job, manifest: f.job?.manifest.id, page: f.job?.page?.id }, null, 1));
  },
  async read() {
    const n = need("network") as Exclude<Network, "regtest">;
    const r = await readModel(need("id"), opt("api")?.split(",") ?? ESPLORA[n], { onPiece: (i, t) => console.log(`piece ${i}/${t}`) });
    fs.writeFileSync(need("out"), r.bytes);
    console.log(`${r.bytes.length} bytes, sha256 ${sha256hex(r.bytes)}: all hashes match`);
  },
};
const run = commands[cmd ?? ""] ?? fail(`usage: see the header of src/cli.ts`);
try {
  await run();
} catch (e) {
  fail(e instanceof NeedFunds ? `${e.message}` : (e as Error).message);
}
