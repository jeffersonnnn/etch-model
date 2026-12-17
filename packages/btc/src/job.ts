// Browser side: create the recovery file, sign the job, continue it after a problem, and refund.
import { envelopeScript, parseOwnScript, tapscriptOf, type Content } from "./envelope";
import { newKey, p2trScript, payAddressOf, signInput, xonlyOf, type Signer } from "./keys";
import { addressToScript, dustLimit, scriptToAddress } from "./network";
import { makePlan, type PlainStep } from "./plan";
import { feeFor, KEY_SPEND, leafSpend, makeManifest, MANIFEST_TYPE, MAX_TX_WEIGHT, P2TR_LEN, quote, renderPage, type QuoteInput } from "./quote";
import { bytesToHex, concatBytes, hexToBytes, leafHash, parseTx, SEQUENCE, serialize, sha256hex, toHex, txidOf, txVsize, txWeight, vsizeOf, type Tx } from "./tx";
import type { ChainSource, Job, OldTx, PieceInfo, Quote, RecoveryFile, Sats, Spend, Step, StepInput, StepKind, Utxo } from "./types";

/** More sats must go to the payment address. `missing` is the exact amount. */
export class NeedFunds extends Error {
  constructor(public missing: Sats, public address: string, why: string) {
    super(`${why}: ${missing} more sats are necessary at ${address}`);
  }
}

/** The same range as `quote`. A wrong rate must not turn the coins of the user into a miner fee. */
const checkRate = (rate: number) => {
  if (!(rate >= 0.1 && rate <= 2000)) throw new Error(`fee rate ${rate} is out of range (0.1 to 2000 sat/vB)`);
};
const foreign = (o: { txid: string; vout: number }, txid: string) =>
  new Error(`${o.txid}:${o.vout} was refunded, or spent by a newer revision of this job (transaction ${txid}). Use the newest recovery file.`);
/** A top-up is one more input, and the top-up must pay for that too. */
const topUp = (missing: Sats, rate: number) => missing + feeFor(58, rate);

// ---------------------------------------------------------------- recovery file

export type CreateInput = Omit<QuoteInput, "pieces"> & { pieces: Content[] };
/** Call this before the user pays, and give the user the file. It is enough for a refund at any time. */
export function createRecovery(i: CreateInput, key = newKey()): RecoveryFile {
  const { pieces, ...rest } = i;
  const q = quote({ ...rest, pieces: pieces.map(specOf) });
  const xonly = xonlyOf(key);
  return {
    format: "etch-recovery",
    v: 1,
    warning: "This file holds a private key. Anyone who has it can take the sats that are not used yet. Keep it until the job is complete.",
    network: i.network,
    key,
    payAddress: payAddressOf(xonly, i.network),
    refundAddress: i.refundAddress,
    ordinalsAddress: i.ordinalsAddress,
    feeAddress: q.serviceFee > 0 ? i.feeAddress : null,
    quote: q,
    pieces: pieces.map((c) => ({ ...specOf(c), sha256: sha256hex(c.body), leafHash: bytesToHex(leafHash(envelopeScript(hexToBytes(xonly), c))) })),
    modelSha256: sha256hex(concatBytes(...pieces.map((c) => c.body))),
    ...(i.meta === undefined ? {} : { meta: i.meta }),
    page: i.page ?? null,
    createdAt: q.createdAt,
    job: null,
  };
}
const specOf = (c: Content) => ({ size: c.body.length, contentType: c.contentType, ...(c.contentEncoding ? { contentEncoding: c.contentEncoding } : {}) });

export const exportRecovery = (f: RecoveryFile) => JSON.stringify(f);
export function importRecovery(json: string): RecoveryFile {
  const f = JSON.parse(json) as RecoveryFile;
  if (f?.format !== "etch-recovery" || f.v !== 1) throw new Error("this is not an Etch a Model recovery file");
  if (payAddressOf(xonlyOf(f.key), f.network) !== f.payAddress) throw new Error("the recovery file is damaged: the key does not match the address");
  addressToScript(f.refundAddress, f.network);
  addressToScript(f.ordinalsAddress, f.network);
  for (const s of f.job?.steps ?? []) if (txidOf(parseTx(s.hex)) !== s.txid) throw new Error(`the recovery file is damaged: step ${s.id}`);
  return f;
}
/** The part that the server gets. It never holds the key. */
export function publicJob(f: RecoveryFile): Job {
  if (!f.job) throw new Error("the job is not signed yet");
  return f.job;
}

export type PaymentState = { state: "none" | "under" | "ok" | "over"; received: Sats; missing: Sats; expired: boolean };
/** `minimum` is enough: the buffer is optional. An expired quote can still be built when the rate did not rise. */
export function paymentState(q: Quote, utxos: Utxo[], now = Date.now()): PaymentState {
  const received = utxos.reduce((s, u) => s + u.value, 0);
  const state = received === 0 ? "none" : received < q.minimum ? "under" : received > q.total ? "over" : "ok";
  return { state, received, missing: received >= q.minimum ? 0 : q.minimum - received + (received ? feeFor(58, q.feeRate) : 0), expired: now > q.expiresAt };
}

/**
 * For a file without a signed job: the fund txid when this job was signed before in another browser, or null.
 * Then the sats at the payment address are the rest of that job. Do not ask for a payment and do not build again.
 */
export async function startedBy(f: RecoveryFile, chain: ChainSource, utxos: Utxo[]): Promise<string | null> {
  const first = bytesToHex(p2trScript(xonlyOf(f.key), f.pieces[0]!.leafHash).script);
  for (const txid of new Set(utxos.map((u) => u.txid))) {
    const hex = await chain.txHex(txid);
    if (hex === null) throw new Error("the Bitcoin APIs do not agree about this payment now: try again in a few minutes");
    if (hex && bytesToHex(parseTx(hex).outputs[0]!.script) === first) return txid;
  }
  return null;
}

// ---------------------------------------------------------------- signing helpers

type Spendable = StepInput & { leafHash?: string };
type SignIn = Spendable & { script?: Uint8Array };
function signTx(key: string, ins: SignIn[], outputs: { script: Uint8Array; value: Sats }[]): { tx: Tx; fee: Sats } {
  const xonly = xonlyOf(key);
  const tx: Tx = { version: 2, locktime: 0, inputs: ins.map((i) => ({ txid: i.txid, vout: i.vout, sequence: SEQUENCE, witness: [] })), outputs };
  const prev = ins.map((i) => ({ value: i.value, script: p2trScript(xonly, i.leafHash).script }));
  ins.forEach((i, n) => signInput(tx, n, prev, key, i as Signer));
  if (txWeight(tx) > MAX_TX_WEIGHT) throw new Error("the transaction is over the standard weight limit");
  const fee = ins.reduce((s, i) => s + i.value, 0) - outputs.reduce((s, o) => s + o.value, 0);
  if (fee <= 0) throw new Error("outputs are more than inputs");
  return { tx, fee };
}
const stepOf = (id: string, kind: StepKind, t: { tx: Tx; fee: Sats }, ins: StepInput[], index?: number): PlainStep => ({
  id, kind, ...(index === undefined ? {} : { index }), txid: txidOf(t.tx), hex: toHex(t.tx), vsize: txVsize(t.tx), fee: t.fee,
  inputs: ins.map(({ txid, vout, value }) => ({ txid, vout, value })),
});
const sum = (a: { value: Sats }[]) => a.reduce((s, x) => s + x.value, 0);
const rateOf = (s: { fee: Sats; vsize: number }) => s.fee / s.vsize;

/** Content and tapscript of piece `n`, read back from a signed reveal. */
function contentFromStep(s: Step): Content {
  const own = parseOwnScript(tapscriptOf(parseTx(s.hex).inputs[0]!.witness) ?? new Uint8Array());
  if (!own) throw new Error(`step ${s.id} does not hold an inscription`);
  return own.content;
}

type Tail = { steps: PlainStep[]; manifest: PieceInfo; page: PieceInfo | null };
/** Commit step + manifest reveal + page reveal. All sats that are left go to the refund address. */
function signTail(f: RecoveryFile, revealIds: string[], funds: Spendable[], rate: number, o: { suffix?: string; minFee?: Sats; extraFee?: Sats } = {}): Tail {
  const xonly = xonlyOf(f.key);
  const ordScript = addressToScript(f.ordinalsAddress, f.network);
  const refundScript = addressToScript(f.refundAddress, f.network);
  const postage = f.quote.postagePerInscription;
  const json = makeManifest(f.pieces.map((p, i) => ({ ...p, id: revealIds[i]! })), f.modelSha256, f.meta);
  const contents: { kind: "manifest" | "page"; c: Content }[] = [{ kind: "manifest", c: { body: new TextEncoder().encode(json), contentType: MANIFEST_TYPE } }];
  if (f.page) contents.push({ kind: "page", c: { body: renderPage(f.page, json), contentType: f.page.contentType } });
  const commits = contents.map(({ kind, c }) => {
    const script = envelopeScript(hexToBytes(xonly), c);
    const lh = bytesToHex(leafHash(script));
    const fee = feeFor(vsizeOf([leafSpend(script.length)], [ordScript.length]), rate);
    return { kind, c, script, lh, value: postage + fee, out: p2trScript(xonly, lh).script };
  });
  const ins = funds.map(() => KEY_SPEND);
  const outs = commits.map((c) => ({ script: c.out, value: c.value }));
  const want = (vs: number) => Math.max(feeFor(vs, rate) + (o.extraFee ?? 0), o.minFee ?? 0);
  const feeNoRefund = want(vsizeOf(ins, outs.map(() => P2TR_LEN)));
  const feeRefund = want(vsizeOf(ins, [...outs.map(() => P2TR_LEN), refundScript.length]));
  const left = sum(funds) - sum(outs);
  if (left < feeNoRefund) throw new NeedFunds(topUp(feeNoRefund - left, rate), f.payAddress, "the manifest and page cannot be paid");
  if (left - feeRefund >= dustLimit(refundScript)) outs.push({ script: refundScript, value: left - feeRefund });
  const commit = signTx(f.key, funds, outs);
  const commitTxid = txidOf(commit.tx);
  const sfx = o.suffix ?? "";
  const steps = [stepOf(`commit${sfx}`, "commit", commit, funds)];
  const infos = commits.map((c, vout): PieceInfo => {
    const inp = { txid: commitTxid, vout, value: c.value, leafHash: c.lh, script: c.script };
    const t = signTx(f.key, [inp], [{ script: ordScript, value: postage }]);
    steps.push(stepOf(`${c.kind}${sfx}`, c.kind, t, [inp]));
    return { id: `${txidOf(t.tx)}i0`, ...specOf(c.c), sha256: sha256hex(c.c.body), leafHash: c.lh };
  });
  return { steps, manifest: infos[0]!, page: infos[1] ?? null };
}

// ---------------------------------------------------------------- build

/**
 * Signs the complete job: fund -> piece reveals, fund -> commit -> manifest and page.
 * `payments` are all unspent outputs at the payment address. Throws NeedFunds when they are not enough.
 */
export function build(f: RecoveryFile, pieces: Content[], all: Utxo[], opts: { feeRate?: number; minFundFee?: Sats } = {}): RecoveryFile {
  const rate = opts.feeRate ?? f.quote.feeRate;
  // Anyone can send dust to the address. An output that costs more than it holds must not make the job more expensive.
  const payments = all.filter((u) => u.value > feeFor(58, rate));
  if (pieces.length !== f.pieces.length) throw new Error("the pieces do not match the recovery file");
  const xonly = xonlyOf(f.key);
  const ordScript = addressToScript(f.ordinalsAddress, f.network);
  const postage = f.quote.postagePerInscription;
  const q = quote({
    network: f.network, feeRate: rate, pieces: pieces.map(specOf), meta: f.meta, page: f.page, refundAddress: f.refundAddress, ordinalsAddress: f.ordinalsAddress,
    feeAddress: null, postage,
  });
  const reveals = pieces.map((c, i) => {
    if (sha256hex(c.body) !== f.pieces[i]!.sha256) throw new Error(`piece ${i} does not match the recovery file`);
    const script = envelopeScript(hexToBytes(xonly), c);
    return { script, lh: f.pieces[i]!.leafHash, value: postage + q.lines.pieces[i]!.fee };
  });
  const outs = reveals.map((r) => ({ script: p2trScript(xonly, r.lh).script, value: r.value }));
  if (f.feeAddress) outs.push({ script: addressToScript(f.feeAddress, f.network), value: f.quote.serviceFee });
  const payScript = p2trScript(xonly).script;
  const fundFee = Math.max(feeFor(vsizeOf(payments.map(() => KEY_SPEND), [...outs.map((o) => o.script.length), P2TR_LEN]), rate), opts.minFundFee ?? 0);
  const tailNeed = q.lines.commit.fee + q.lines.manifest.fee + (q.lines.page?.fee ?? 0) + postage * (f.page ? 2 : 1);
  const change = sum(payments) - sum(outs) - fundFee;
  if (!payments.length || change < tailNeed) throw new NeedFunds(payments.length ? topUp(tailNeed - change, rate) : f.quote.minimum, f.payAddress, "the payment is too small");
  outs.push({ script: payScript, value: change });

  const fundIns = payments.map(({ txid, vout, value }) => ({ txid, vout, value }));
  const fund = signTx(f.key, fundIns, outs);
  const fundTxid = txidOf(fund.tx);
  const steps = [stepOf("fund", "fund", fund, fundIns)];
  const infos = reveals.map((r, i): PieceInfo => {
    const inp = { txid: fundTxid, vout: i, value: r.value, leafHash: r.lh, script: r.script };
    const t = signTx(f.key, [inp], [{ script: ordScript, value: postage }]);
    steps.push(stepOf(`piece${i}`, "piece", t, [inp], i));
    return { id: `${txidOf(t.tx)}i0`, ...f.pieces[i]! };
  });
  const tail = signTail(f, infos.map((p) => p.id), [{ txid: fundTxid, vout: outs.length - 1, value: change }], rate);
  steps.push(...tail.steps);
  const oldLeaves = f.job ? [...new Set([...(f.oldLeaves ?? []), f.job.manifest.leafHash, ...(f.job.page ? [f.job.page.leafHash] : [])])] : undefined;
  return { ...f, ...(oldLeaves ? { oldLeaves } : {}), job: jobOf(f, infos, tail.manifest, tail.page, makePlan(steps), f.job ? retire(f.job.steps) : []) };
}

function jobOf(f: RecoveryFile, pieces: PieceInfo[], manifest: PieceInfo, page: PieceInfo | null, steps: Step[], retired: OldTx[]): Job {
  const now = new Set(steps.map((s) => s.txid));
  const old = [...(f.job?.old ?? []), ...retired].filter((o, i, a) => !now.has(o.txid) && a.findIndex((x) => x.txid === o.txid) === i);
  return {
    v: 1, id: f.payAddress, rev: (f.job?.rev ?? -1) + 1, network: f.network, pubkey: xonlyOf(f.key), refundAddress: f.refundAddress, ordinalsAddress: f.ordinalsAddress,
    feeAddress: f.feeAddress, quote: f.quote, pieces, manifest, page, steps, old,
  };
}
const retire = (steps: PlainStep[]): OldTx[] =>
  steps.map(({ id, kind, index, txid, vsize, fee, inputs, hex }) => ({ id, kind, ...(index === undefined ? {} : { index }), txid, vsize, fee, inputs, stripped: bytesToHex(serialize(parseTx(hex), false)) }));

// ---------------------------------------------------------------- chain survey

type Known = OldTx | PlainStep;
const txOf = (k: Known) => parseTx("hex" in k ? k.hex : k.stripped);

/** What the chain says about every output that the one-time key made. */
async function survey(f: RecoveryFile, chain: ChainSource) {
  const job = f.job!;
  const xonly = xonlyOf(f.key);
  const paySpk = bytesToHex(p2trScript(xonly).script);
  const leaves = new Map([...job.pieces, job.manifest, ...(job.page ? [job.page] : []), ...f.pieces].map((p) => [bytesToHex(p2trScript(xonly, p.leafHash).script), p.leafHash]));
  const known = new Map<string, Known>([...job.old, ...job.steps].map((k) => [k.txid, k]));
  const spends = new Map<string, Spend>();
  const spendOf = async (o: { txid: string; vout: number }): Promise<Spend> => {
    const k = `${o.txid}:${o.vout}`;
    if (!spends.has(k)) spends.set(k, await chain.outspend(o.txid, o.vout));
    return spends.get(k)!;
  };
  /** Outputs of a known tx that the one-time key can spend. */
  const ownOutputs = (k: Known): Spendable[] =>
    txOf(k).outputs.flatMap((o, vout) => {
      const spk = bytesToHex(o.script);
      if (spk === paySpk) return [{ txid: k.txid, vout, value: o.value }];
      const lh = leaves.get(spk);
      return lh ? [{ txid: k.txid, vout, value: o.value, leafHash: lh }] : [];
    });

  // Which txs are live? A tx is live when the first input of it is spent by it.
  const live = new Map<string, { known: Known; confirmed: boolean }>();
  await each([...known.values()], async (k) => {
    const s = await spendOf(k.inputs[0]!);
    if (s.spent && s.txid === k.txid) live.set(k.txid, { known: k, confirmed: s.confirmed });
  });
  return { job, known, live, spendOf, ownOutputs };
}
type Survey = Awaited<ReturnType<typeof survey>>;

async function each<T>(items: T[], fn: (t: T) => Promise<void>, width = 6): Promise<void> {
  const queue = [...items];
  await Promise.all(Array.from({ length: Math.min(width, queue.length) }, async () => {
    for (let x = queue.shift(); x !== undefined; x = queue.shift()) await fn(x);
  }));
}
/** All unconfirmed live txs that a spend of these outpoints removes from the mempool. */
function evictedBy(s: Survey, outpoints: { txid: string; vout: number }[]): Known[] {
  const keys = new Set(outpoints.map((o) => `${o.txid}:${o.vout}`));
  const out = new Map<string, Known>();
  for (let grew = true; grew; ) {
    grew = false;
    for (const { known: k, confirmed } of s.live.values())
      if (!confirmed && !out.has(k.txid) && k.inputs.some((i) => keys.has(`${i.txid}:${i.vout}`) || out.has(i.txid))) {
        out.set(k.txid, k);
        grew = true;
      }
  }
  return [...out.values()];
}
const feesOf = (k: Known[]) => k.reduce((n, x) => n + x.fee, 0);

// ---------------------------------------------------------------- continue: bump, top up, resume

export type ContinueOptions = {
  feeRate: number;
  /** sat/vB that a replacement adds for its own size. Without it the chain source tells it. */
  incrementalRate?: number;
};
/**
 * One function for "bump the fee", "use a top-up" and "resume a partial write". It reads the chain, keeps
 * everything that is in a block, and signs again only what must change:
 *  - fund tx not in a block and nothing depends on it yet: replace it (RBF) and sign the job again.
 *  - fund tx not in a block but reveals depend on it: do not replace it (an RBF must also pay for all the
 *    reveals that it removes). The split tx spends its change and pays for it (CPFP).
 *  - stuck reveal: CPFP is not possible, its only output belongs to the user. So RBF with one more input
 *    from a split tx. The inscription id changes, so the manifest and the page are signed again.
 *  - stuck commit tx: RBF, paid by the refund output. Contents do not change.
 */
export async function continueJob(f: RecoveryFile, chain: ChainSource, o: ContinueOptions): Promise<RecoveryFile> {
  if (!f.job) throw new Error("the job is not signed yet: use build()");
  const rate = o.feeRate;
  checkRate(rate);
  const incr = o.incrementalRate ?? (await chain.incrementalRate?.()) ?? 0.1;
  const postage = f.quote.postagePerInscription;
  const job = f.job;
  const xonly = xonlyOf(f.key);
  const s = await survey(f, chain);
  const wallet = (await chain.utxos(f.payAddress)).filter((u) => s.known.has(u.txid) || u.value > feeFor(58, rate)); // no dust from strangers
  const contents = () => f.pieces.map((_, i) => contentFromStep(job.steps.find((x) => x.kind === "piece" && x.index === i)!));

  const fundLive = [...s.live.values()].find((l) => l.known.kind === "fund");
  if (!fundLive) {
    const first = job.steps.find((x) => x.kind === "fund")!;
    const spent = await s.spendOf(first.inputs[0]!);
    if (spent.spent) throw new Error("the payment was spent by a transaction that is not part of this job (a refund?)");
    // One API says that the fund tx is not there, and another API shows an output of it. Signing again now would
    // ask the user to pay for the complete job a second time.
    if (wallet.some((u) => s.known.has(u.txid))) throw new Error("the Bitcoin APIs do not agree about this job now: try again in a few minutes");
    // Not sent, removed from the mempools, or the wallet replaced the payment tx.
    return build(f, contents(), wallet, { feeRate: rate });
  }
  const fund = fundLive.known;
  if (!fundLive.confirmed && evictedBy(s, s.ownOutputs(fund).map((x) => x)).length === 0) {
    if (rate <= rateOf(fund) && fund.txid === job.steps[0]!.txid) return f; // nothing to improve
    const ins = [...fund.inputs.map((i) => ({ ...i, confirmed: true })), ...wallet.filter((u) => u.confirmed)];
    return build(f, contents(), ins, { feeRate: rate, minFundFee: fund.fee + feeFor(txVsizeWith(fund, ins.length), incr) });
  }

  if (await healthy(f, s, fund, rate)) return f;

  // ---- The fund tx stays. Find the state of each piece.
  const fundTx = txOf(fund);
  const isConfirmed = (txid: string) => s.live.get(txid)?.confirmed === true;
  const kept = new Map<number, PlainStep>(); // pieces that keep their txid
  const todo: { id: string; kind: "piece" | "manifest" | "page"; index?: number; commit: Spendable; script: Uint8Array; now?: Known }[] = [];
  const unconfirmedSplit = [...s.live.values()].find((l) => l.known.kind === "split" && !l.confirmed);
  const pieceContents = contents();
  const ordScript = addressToScript(f.ordinalsAddress, f.network);
  const revealVsize = (script: Uint8Array, extraInput: boolean) => vsizeOf([leafSpend(script.length), ...(extraInput ? [KEY_SPEND] : [])], [ordScript.length]);
  for (let i = 0; i < f.pieces.length; i++) {
    const commit: Spendable = { txid: fund.txid, vout: i, value: fundTx.outputs[i]!.value, leafHash: f.pieces[i]!.leafHash };
    const st = await s.spendOf(commit);
    const current = job.steps.find((x) => x.kind === "piece" && x.index === i)!;
    const script = envelopeScript(hexToBytes(xonly), pieceContents[i]!);
    if (st.spent && st.confirmed) {
      kept.set(i, st.txid === current.txid ? current : await adopt(chain, st.txid, commit, i));
      continue;
    }
    const inMempool = st.spent ? s.known.get(st.txid) : undefined;
    if (st.spent && !inMempool) throw foreign(commit, st.txid);
    // Keep a tx that pays enough, if its inputs do not depend on a tx that we replace below.
    const parentsOk = current.inputs.every((x) => x.txid === fund.txid || isConfirmed(x.txid));
    const mine = !st.spent || st.txid === current.txid;
    if (mine && parentsOk && rateOf(current) >= rate * 0.999) kept.set(i, current);
    else todo.push({ id: `piece${i}`, kind: "piece", index: i, commit, script, ...(inMempool ? { now: inMempool } : {}) });
  }

  // ---- The manifest and page. A commit tx in a block counts when it commits to the contents we need,
  // also when it is from an earlier revision.
  const idsNow = f.pieces.map((_, i) => (kept.has(i) ? `${kept.get(i)!.txid}i0` : null));
  const sameIds = idsNow.every((x, i) => x === job.pieces[i]!.id);
  const currentCommit = job.steps.find((x) => x.kind === "commit")!;
  const tailInfos = [job.manifest, ...(job.page ? [job.page] : [])];
  const commitLive = [...s.live.values()].find(
    (l) => l.known.kind === "commit" && l.confirmed && tailInfos.every((t, n) => bytesToHex(txOf(l.known).outputs[n]!.script) === bytesToHex(p2trScript(xonly, t.leafHash).script)),
  );
  const tailDone = !!commitLive && sameIds;
  const needTail = !tailDone;
  const tailKept: PlainStep[] = [];
  if (tailDone) {
    const c = commitLive.known;
    tailKept.push(c.txid === currentCommit.txid ? currentCommit : { ...(await adopt(chain, c.txid, c.inputs[0]!, undefined, "commit", c)), id: "commit" });
    for (const [vout, info] of tailInfos.entries()) {
      const kind = vout === 0 ? "manifest" : "page";
      const step = job.steps.find((x) => x.kind === kind)!;
      const commit: Spendable = { txid: c.txid, vout, value: txOf(c).outputs[vout]!.value, leafHash: info.leafHash };
      const st = await s.spendOf(commit);
      const parentsOk = step.inputs.every((x) => isConfirmed(x.txid));
      const mine = !st.spent || st.txid === step.txid;
      if ((st.spent && st.confirmed && mine) || (mine && parentsOk && rateOf(step) >= rate * 0.999)) tailKept.push(step);
      else if (st.spent && st.confirmed) tailKept.push({ ...(await adopt(chain, st.txid, commit)), id: step.id, kind });
      else {
        const c = contentFromStep(step);
        const script = envelopeScript(hexToBytes(xonly), c);
        todo.push({ id: step.id, kind, commit, script, ...(st.spent && s.known.get(st.txid) ? { now: s.known.get(st.txid)! } : {}) });
      }
    }
  }
  const commitInputsOk = currentCommit.inputs.every((x) => x.txid === fund.txid || isConfirmed(x.txid));
  const tailOk = !tailDone && !todo.length && sameIds && commitInputsOk && !commitLive && rateOf(currentCommit) >= rate * 0.999;
  if (!todo.length && (tailDone || tailOk)) {
    // Only adopt mined txs, if there are any.
    const steps = job.steps.map((x) => (x.kind === "piece" ? kept.get(x.index!)! : tailKept.find((t) => t.kind === x.kind) ?? x));
    return { ...f, job: { ...jobOf(f, job.pieces, job.manifest, job.page, makePlan(steps, isConfirmed), retire(job.steps)), rev: steps.some((x, i) => x.txid !== job.steps[i]!.txid) ? job.rev + 1 : job.rev } };
  }

  // ---- Money: every own output that no block has spent, not used by a tx that we keep.
  const usedByKept = new Set([...kept.values(), ...tailKept].flatMap((x) => x.inputs.map((i) => `${i.txid}:${i.vout}`)));
  const claimed = new Set([...usedByKept, ...todo.map((t) => `${t.commit.txid}:${t.commit.vout}`)]);
  const funds: Spendable[] = [];
  const add = async (x: Spendable) => {
    const k = `${x.txid}:${x.vout}`;
    if (claimed.has(k)) return;
    claimed.add(k);
    const st = await s.spendOf(x);
    if (st.spent && !s.known.has(st.txid)) throw foreign(x, st.txid);
    if (!st.spent || !st.confirmed) funds.push(x);
  };
  for (const l of s.live.values()) if (l.confirmed || l.known.txid === fund.txid) for (const x of s.ownOutputs(l.known)) if (!x.leafHash) await add(x);
  // Top-ups that an unconfirmed split or commit tx holds now.
  for (const l of s.live.values())
    if (!l.confirmed && (l.known.kind === "split" || l.known.kind === "commit"))
      for (const i of l.known.inputs) if (!s.known.has(i.txid)) await add(i);
  const evicting = evictedBy(s, funds);
  for (const u of wallet) if (!s.known.has(u.txid) && (u.confirmed || !evicting.length)) await add(u);
  if (!funds.length && (needTail || todo.some((t) => feeFor(revealVsize(t.script, false), rate) > t.commit.value - postage))) throw new NeedFunds(todo.reduce((n, t) => n + feeFor(revealVsize(t.script, true), rate), 0) + 1_000, f.payAddress, "there are no sats left for a fee bump");

  const gone = new Set(evicting.map((x) => x.txid));
  const replaceMin = (vs: number) => (evicting.length ? feesOf(evicting) + feeFor(vs, incr) : 0);
  const parentDebt = fundLive.confirmed ? 0 : Math.max(0, feeFor(fund.vsize, rate) - fund.fee);
  const suffix = `-r${job.rev + 1}`;
  const steps: PlainStep[] = [];
  let money: Spendable[] = funds;
  if (todo.length) {
    // A commit output that holds enough for the new fee needs no more input.
    const need = (t: (typeof todo)[number], extra: boolean) => {
      const vs = revealVsize(t.script, extra);
      const now = t.now && !gone.has(t.now.txid) ? t.now : undefined;
      return Math.max(feeFor(vs, rate), now ? now.fee + feeFor(vs, incr) : 0) - (t.commit.value - postage);
    };
    const reveal = (t: (typeof todo)[number], more: Spendable[]) => {
      const ins: SignIn[] = [{ ...t.commit, script: t.script }, ...more];
      const r = signTx(f.key, ins, [{ script: ordScript, value: postage }]);
      const step = stepOf(t.kind === "piece" ? t.id : `${t.kind}${suffix}`, t.kind, r, ins, t.index);
      steps.push(step);
      if (t.kind === "piece") kept.set(t.index!, step);
      else tailKept.push(step);
      return step;
    };
    for (const t of todo.filter((t) => need(t, false) <= 0)) reveal(t, []);
    const poor = todo.filter((t) => need(t, false) > 0);
    if (poor.length) {
      const splitOuts = poor.map((t) => Math.max(330, need(t, true)));
      const payScript = p2trScript(xonly).script;
      const lastScript = needTail ? payScript : addressToScript(f.refundAddress, f.network);
      const vs = vsizeOf(funds.map(() => KEY_SPEND), [...poor.map(() => P2TR_LEN), lastScript.length]);
      const fee = Math.max(feeFor(vs, rate) + parentDebt, replaceMin(vs));
      const change = sum(funds) - splitOuts.reduce((a, b) => a + b, 0) - fee;
      const tailGuess = needTail ? f.quote.lines.commit.vsize + f.quote.lines.manifest.vsize + (f.quote.lines.page?.vsize ?? 0) : 0;
      const changeNeed = needTail ? feeFor(tailGuess, rate) + postage * (f.page ? 2 : 1) : 0;
      if (change < changeNeed) throw new NeedFunds(topUp(changeNeed - change, rate), f.payAddress, "the new fee is more than the sats that are left");
      const outs = splitOuts.map((value) => ({ script: payScript, value }));
      const hasChange = change >= dustLimit(lastScript);
      if (hasChange) outs.push({ script: lastScript, value: change });
      const split = signTx(f.key, funds, outs);
      const splitStep = stepOf(`split${suffix}`, "split", split, funds);
      steps.push(splitStep);
      // Nodes before Core 31 refuse a replacement with a new unconfirmed parent ("replacement-adds-unconfirmed").
      // The broadcaster then tries again until the split is in a block.
      poor.forEach((t, n) => {
        reveal(t, [{ txid: splitStep.txid, vout: n, value: splitOuts[n]! }]);
      });
      money = hasChange && needTail ? [{ txid: splitStep.txid, vout: splitOuts.length, value: change }] : [];
    }
  }
  const hasSplit = steps.some((x) => x.kind === "split");
  const pieces = f.pieces.map((p, i): PieceInfo => ({ id: `${kept.get(i)!.txid}i0`, ...p }));
  let manifest = job.manifest;
  let page = job.page;
  if (needTail) {
    const tail = signTail(f, pieces.map((p) => p.id), money, rate, hasSplit ? { suffix } : { suffix, extraFee: parentDebt, minFee: replaceMin(vsizeOf(money.map(() => KEY_SPEND), [P2TR_LEN, P2TR_LEN, P2TR_LEN])) });
    tailKept.push(...tail.steps);
    ({ manifest, page } = tail);
  } else {
    manifest = { ...manifest, id: `${tailKept.find((x) => x.kind === "manifest")!.txid}i0` };
    if (page) page = { ...page, id: `${tailKept.find((x) => x.kind === "page")!.txid}i0` };
  }
  // Confirmed helper txs stay in the plan, so a reorg can be repaired.
  const history = job.steps.filter((x) => isConfirmed(x.txid) && x.kind === "split");
  const fundStep = job.steps.find((x) => x.txid === fund.txid) ?? (await adopt(chain, fund.txid, fund.inputs[0]!, undefined, "fund", fund));
  const all = [fundStep, ...history, ...steps.filter((x) => x.kind === "split"), ...[...kept.entries()].sort((a, b) => a[0] - b[0]).map((e) => e[1]), ...tailKept];
  const oldLeaves = [...new Set([...(f.oldLeaves ?? []), ...tailInfos.map((t) => t.leafHash)])];
  return { ...f, oldLeaves, job: jobOf(f, pieces, manifest, page, makePlan(all, isConfirmed), retire(job.steps)) };
}
/** True when every step pays the rate and can still enter a block. Then there is nothing to sign again. */
async function healthy(f: RecoveryFile, s: Survey, fund: Known, rate: number): Promise<boolean> {
  const steps = f.job!.steps;
  if (!steps.some((x) => x.txid === fund.txid)) return false;
  for (const x of steps) {
    if (s.live.get(x.txid)?.confirmed) continue;
    for (const i of x.inputs) {
      const st = await s.spendOf(i);
      // An unconfirmed tx of an earlier revision is fine: this step replaces it.
      if (st.spent && st.txid !== x.txid && (st.confirmed || !s.known.has(st.txid))) return false;
    }
    if (x.kind === "fund") {
      const kid = steps.find((k) => (k.kind === "split" || k.kind === "commit") && k.inputs.some((i) => i.txid === x.txid));
      if (rateOf(x) < rate * 0.999 && (!kid || (x.fee + kid.fee) / (x.vsize + kid.vsize) < rate * 0.999)) return false;
    } else if (rateOf(x) < rate * 0.999) return false;
  }
  return true;
}
const txVsizeWith = (k: Known, inputs: number) => k.vsize + 58 * Math.max(0, inputs - k.inputs.length);

/** Takes a mined tx of an earlier revision back into the plan. */
async function adopt(chain: ChainSource, txid: string, commit: Spendable | StepInput, index?: number, kind: StepKind = "piece", known?: Known): Promise<PlainStep> {
  const hex = await chain.txHex(txid);
  if (!hex) throw new Error(`cannot read transaction ${txid}`);
  const tx = parseTx(hex);
  if (txidOf(tx) !== txid) throw new Error(`the server returned wrong bytes for ${txid}`);
  if (kind === "piece") {
    const script = tapscriptOf(tx.inputs[0]!.witness);
    if (!script || bytesToHex(leafHash(script)) !== (commit as Spendable).leafHash) throw foreign(commit, txid);
  }
  const inputs = known?.inputs ?? tx.inputs.map((i, n) => ({ txid: i.txid, vout: i.vout, value: n === 0 ? commit.value : 0 }));
  const fee = known?.fee ?? Math.max(0, sum(inputs) - sum(tx.outputs));
  return { id: kind === "piece" ? `piece${index ?? ""}` : kind, kind, ...(index === undefined ? {} : { index }), txid, hex, vsize: txVsize(tx), fee, inputs };
}

// ---------------------------------------------------------------- refund

export type Sweep = {
  hex: string; txid: string; vsize: number; fee: Sats; value: Sats; inputs: Spendable[]; skipped: Spendable[];
  /** Unconfirmed txs of the job that this one removes, and their fees. The refund must pay those fees again. */
  replaces: number;
  replacedFees: Sats;
};
export type SweepOptions = {
  feeRate: number;
  /** Also take outputs that an unconfirmed tx of the job spends now (cancels what is not in a block yet). */
  cancel?: boolean;
  incrementalRate?: number;
  /** Pay at least this much, for example because a node asked for it. */
  minFee?: Sats;
};
/** The coins that a refund can take now, and the txs that it removes. */
export type RefundCoins = { found: Spendable[]; replaces: number; replacedFees: Sats; incremental: number; /** Txs of the job that the network has now: true when in a block. */ live: Map<string, boolean> };
export async function refundCoins(f: RecoveryFile, chain: ChainSource, o: { cancel?: boolean; incrementalRate?: number } = {}): Promise<RefundCoins> {
  const xonly = xonlyOf(f.key);
  const found = new Map<string, Spendable>();
  const put = (x: Spendable) => found.set(`${x.txid}:${x.vout}`, x);
  const leaves = new Set([...(f.oldLeaves ?? []).map((leafHash) => ({ leafHash })), ...f.pieces, ...(f.job ? [...f.job.pieces, f.job.manifest, ...(f.job.page ? [f.job.page] : [])] : [])].map((p) => p.leafHash));
  for (const u of await chain.utxos(f.payAddress)) put({ txid: u.txid, vout: u.vout, value: u.value });
  await each([...leaves], async (lh) => {
    for (const u of await chain.utxos(scriptToAddress(p2trScript(xonly, lh).script, f.network))) put({ txid: u.txid, vout: u.vout, value: u.value, leafHash: lh });
  });
  let evicted: Known[] = [];
  const live = new Map<string, boolean>();
  if (o.cancel && f.job) {
    const s = await survey(f, chain);
    for (const l of s.live.values()) live.set(l.known.txid, l.confirmed);
    // Start from what blocks hold: payments and confirmed own txs. Remove everything that is built on top.
    const roots: Spendable[] = [];
    for (const { known, confirmed } of s.live.values()) {
      if (confirmed) for (const x of s.ownOutputs(known)) roots.push(x);
      else for (const i of known.inputs) if (!s.known.has(i.txid)) roots.push(i);
    }
    for (const r of roots) {
      const st = await s.spendOf(r);
      if (!st.spent || !st.confirmed) put(r);
    }
    evicted = evictedBy(s, [...found.values()]);
    const gone = new Set(evicted.map((e) => e.txid));
    for (const [k, x] of found) if (gone.has(x.txid)) found.delete(k);
  }
  // A node that took a tx below 1 sat/vB has the new rule, whatever the API says.
  const incremental = !evicted.length ? 0 : o.incrementalRate ?? (evicted.some((x) => rateOf(x) < 0.95) ? 0.1 : (await chain.incrementalRate?.()) ?? 0.1);
  return { found: [...found.values()], replaces: evicted.length, replacedFees: feesOf(evicted), incremental, live };
}
/** Signs the refund of these coins. Null: nothing to send, or the fee is more than the coins. */
export function signRefund(f: RecoveryFile, c: RefundCoins, o: { feeRate: number; minFee?: Sats }): Sweep | null {
  checkRate(o.feeRate);
  const cost = 57.5 * Math.max(o.feeRate, c.incremental);
  const all = c.found;
  const inputs = all.filter((x) => x.value > cost);
  if (!inputs.length) return null;
  const script = addressToScript(f.refundAddress, f.network);
  const vs = vsizeOf(inputs.map(() => KEY_SPEND), [script.length]);
  const fee = Math.max(feeFor(vs, o.feeRate), c.replaces ? c.replacedFees + feeFor(vs, c.incremental) : 0, Math.ceil(o.minFee ?? 0));
  const value = sum(inputs) - fee;
  if (value < dustLimit(script)) return null;
  const t = signTx(f.key, inputs, [{ script, value }]);
  return { hex: toHex(t.tx), txid: txidOf(t.tx), vsize: vs, fee, value, inputs, skipped: all.filter((x) => !inputs.includes(x)), replaces: c.replaces, replacedFees: c.replacedFees };
}
/**
 * Sends every unspent output of the one-time key to the refund address, commit outputs that are not
 * revealed included (key path, 58 vB each). Works with the file from before the payment. Null: nothing to send.
 */
export async function sweep(f: RecoveryFile, chain: ChainSource, o: SweepOptions): Promise<Sweep | null> {
  checkRate(o.feeRate);
  return signRefund(f, await refundCoins(f, chain, o), o);
}
