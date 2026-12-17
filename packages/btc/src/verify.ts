// Server side check of a signed job. It uses no chain data and holds no key.
import { envelopeScript, parseOwnScript, tapscriptOf } from "./envelope";
import { p2trScript, payAddressOf, verifySig } from "./keys";
import { addressToScript, dustLimit, type Network } from "./network";
import { makeManifest, MAX_TX_WEIGHT, quoteSizes, SERVICE_FEE, type ServiceFeeRule } from "./quote";
import { bytesToHex, hexToBytes, leafHash, parseTx, sha256hex, sighash, txidOf, txVsize, txWeight, type Tx } from "./tx";
import type { Job, Step } from "./types";

export type VerifyPolicy = {
  network: Network;
  /** The owner's address. Null: no service fee at all. */
  feeAddress: string | null;
  rule?: ServiceFeeRule;
  /** The exact fee of the quote that the server gave. Without it, the fee is computed again from the sizes. */
  serviceFee?: number;
  maxPieces?: number;
  maxBytes?: number;
  minFeeRate?: number;
};

/** Throws an Error with the reason when one thing is wrong. */
export function verifyJob(job: Job, policy: VerifyPolicy): void {
  const bad = (why: string): never => {
    throw new Error(`job rejected: ${why}`);
  };
  if (job?.v !== 1) bad("unknown version");
  if (job.network !== policy.network) bad(`network is ${job.network}, expected ${policy.network}`);
  if (!/^[0-9a-f]{64}$/.test(job.pubkey) || payAddressOf(job.pubkey, job.network) !== job.id) bad("the id is not the payment address of the key");
  if ("key" in job) bad("the job holds a private key");
  const n = job.pieces.length;
  if (n < 1 || n > (policy.maxPieces ?? 100)) bad(`${n} pieces`);
  if (job.pieces.reduce((s, p) => s + p.size, 0) > (policy.maxBytes ?? 40_000_000)) bad("the content is too large");
  const pay = bytesToHex(p2trScript(job.pubkey).script);
  const ord = addressToScript(job.ordinalsAddress, job.network);
  const ordHex = bytesToHex(ord);
  const refund = bytesToHex(addressToScript(job.refundAddress, job.network));
  const infos = { piece: job.pieces, manifest: [job.manifest], page: job.page ? [job.page] : [] };
  const commitHex = (lh: string) => bytesToHex(p2trScript(job.pubkey, lh).script);

  const seen = new Map<string, { step: Step; tx: Tx }>();
  const ids = new Set<string>();
  for (const step of job.steps) {
    const err = (why: string) => bad(`step ${step.id}: ${why}`);
    if (ids.has(step.id)) err("the id is used twice");
    const tx = parseTx(step.hex);
    if (txidOf(tx) !== step.txid) err("txid is wrong");
    if (txVsize(tx) !== step.vsize) err("vsize is wrong");
    if (txWeight(tx) > MAX_TX_WEIGHT) err("over the standard weight limit");
    if (tx.version !== 2 || tx.locktime !== 0) err("version or locktime");
    if (step.inputs.length !== tx.inputs.length || !tx.inputs.length) err("inputs do not match");
    const spk = tx.outputs.map((o) => bytesToHex(o.script));
    const reveal = step.kind === "piece" || step.kind === "manifest" || step.kind === "page";
    const info = reveal ? infos[step.kind as "piece"][step.kind === "piece" ? step.index! : 0] : undefined;

    // Inputs: the one-time key only. Values of outputs in this job come from the parent tx.
    const prevouts = tx.inputs.map((i, k) => {
      const claim = step.inputs[k]!;
      if (claim.txid !== i.txid || claim.vout !== i.vout) err(`input ${k} does not match`);
      if (i.scriptSig?.length) err(`input ${k} has a scriptSig`);
      const parent = seen.get(i.txid);
      const out = parent?.tx.outputs[i.vout];
      if (parent && !out) err(`input ${k} does not exist`);
      if (parent && !step.after.includes(parent.step.id) && !step.confirmed.includes(parent.step.id)) err(`the plan does not wait for ${parent.step.id}`);
      const script = reveal && k === 0 ? commitHex(info!.leafHash) : pay;
      if (out && bytesToHex(out.script) !== script) err(`input ${k} spends an unexpected script`);
      return { value: out ? out.value : claim.value, script: hexToBytes(script) };
    });
    for (const d of [...step.after, ...step.confirmed]) if (!ids.has(d)) err(`the plan needs ${d}, which is not before it`);

    if (reveal) {
      if (!info) err("there is no such piece");
      const parent = seen.get(tx.inputs[0]!.txid)?.step;
      const slot = step.kind === "piece" ? step.index! : step.kind === "manifest" ? 0 : 1;
      if (parent?.kind !== (step.kind === "piece" ? "fund" : "commit") || tx.inputs[0]!.vout !== slot) err("does not spend its commit output");
      const w = tx.inputs[0]!.witness;
      const own = w.length === 3 ? parseOwnScript(tapscriptOf(w) ?? new Uint8Array()) : null;
      if (!own || bytesToHex(own.xonly) !== job.pubkey) return bad(`step ${step.id}: unknown script`);
      const lh = leafHash(envelopeScript(own.xonly, own.content));
      if (bytesToHex(lh) !== info!.leafHash || bytesToHex(w[2]!) !== bytesToHex(p2trScript(job.pubkey, info!.leafHash).controlBlock)) err("the script is not in the commit output");
      if (own.content.body.length !== info!.size || sha256hex(own.content.body) !== info!.sha256) err("the content does not match its hash");
      if (own.content.contentType !== info!.contentType || own.content.contentEncoding !== info!.contentEncoding) err("the content type does not match");
      if (info!.id !== `${step.txid}i0`) err("the inscription id does not match");
      if (tx.outputs.length !== 1 || spk[0] !== ordHex) err("the output is not the ordinals address");
      if (tx.outputs[0]!.value < dustLimit(ord) || tx.outputs[0]!.value !== job.quote.postagePerInscription) err("the postage is wrong");
      if (!verifySig(w[0]!, sighash(tx, 0, prevouts, lh), own.xonly)) err("bad signature");
    } else if (step.kind === "fund") {
      if (ids.size) err("the fund tx must be first");
      job.pieces.forEach((p, k) => spk[k] === commitHex(p.leafHash) || err(`output ${k} is not the commit of piece ${k}`));
      const rest = tx.outputs.slice(n);
      const want = expectedServiceFee(job, policy);
      if (want > 0) {
        const fee = rest.shift();
        if (!fee || bytesToHex(fee.script) !== bytesToHex(addressToScript(policy.feeAddress!, job.network))) err("the service fee output is missing");
        else if (fee.value < want) err(`the service fee is ${fee.value} sats, expected ${want}`);
      }
      if (rest.length !== 1 || bytesToHex(rest[0]!.script) !== pay) err("an output is unknown");
    } else if (step.kind === "commit") {
      const want = [job.manifest, ...(job.page ? [job.page] : [])];
      want.forEach((p, k) => spk[k] === commitHex(p.leafHash) || err(`output ${k} is not the expected commit`));
      const rest = spk.slice(want.length);
      if (rest.length > 1 || rest.some((x) => x !== refund)) err("an output is unknown");
    } else if (step.kind === "split") {
      if (spk.some((x) => x !== pay && x !== refund)) err("an output is unknown");
    } else err("unknown kind");

    for (let k = reveal ? 1 : 0; k < tx.inputs.length; k++) {
      const w = tx.inputs[k]!.witness;
      if (w.length !== 1 || !verifySig(w[0]!, sighash(tx, k, prevouts), hexToBytes(pay).slice(2))) err(`bad signature on input ${k}`);
    }
    const fee = prevouts.reduce((s, p) => s + p.value, 0) - tx.outputs.reduce((s, o) => s + o.value, 0);
    if (fee < step.vsize * (policy.minFeeRate ?? 0.1)) err(`the miner fee ${fee} is too small`);
    ids.add(step.id);
    seen.set(step.txid, { step, tx });
  }

  const count = (k: Step["kind"]) => job.steps.filter((s) => s.kind === k).length;
  if (count("fund") !== 1 || count("piece") !== n || count("commit") !== 1 || count("manifest") !== 1 || count("page") !== (job.page ? 1 : 0)) bad("a step is missing or used twice");
  if (new Set(job.steps.filter((s) => s.kind === "piece").map((s) => s.index)).size !== n) bad("a piece is missing");
  // The manifest must list exactly these pieces.
  const step = job.steps.find((s) => s.kind === "manifest")!;
  const text = new TextDecoder().decode(parseOwnScript(tapscriptOf(seen.get(step.txid)!.tx.inputs[0]!.witness)!)!.content.body);
  let m: { sha256: string; meta?: unknown };
  try {
    m = JSON.parse(text);
  } catch {
    return bad("the manifest is not JSON");
  }
  if (makeManifest(job.pieces, m.sha256, m.meta) !== text) bad("the manifest does not list the pieces of this job");
}

/** Service fee for the sizes and the fee rate that the job really has. */
export function expectedServiceFee(job: Job, policy: VerifyPolicy): number {
  if (!policy.feeAddress || policy.rule?.waived) return 0;
  if (policy.serviceFee !== undefined) return policy.serviceFee;
  const q = quoteSizes({
    network: job.network, feeRate: job.quote.feeRate, pieces: job.pieces, manifest: job.manifest, page: job.page, refundAddress: job.refundAddress,
    ordinalsAddress: job.ordinalsAddress, feeAddress: policy.feeAddress, serviceFee: policy.rule ?? SERVICE_FEE, postage: job.quote.postagePerInscription,
  });
  return q.serviceFee;
}
