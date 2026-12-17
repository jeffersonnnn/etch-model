import { describe, expect, test } from "bun:test";
import { p2tr, Transaction } from "@scure/btc-signer";
import { envelopeScript, envelopeScriptLen, MAX_PIECE_BYTES, parseInscriptions, parseOwnScript } from "../../src/envelope";
import { mergeFees, fetchFees } from "../../src/fees";
import { build, createRecovery, exportRecovery, importRecovery, NeedFunds, paymentState } from "../../src/job";
import { p2trScript, xonlyOf } from "../../src/keys";
import { addressToScript, dustLimit } from "../../src/network";
import { MAX_UNCONFIRMED_VSIZE } from "../../src/plan";
import { serviceFeeFor } from "../../src/quote";
import { readModel } from "../../src/reader";
import { bytesToHex, concatBytes, hexToBytes, leafHash, parseTx, sighash, toHex, txWeight, utf8, weightOf } from "../../src/tx";
import { verifyJob } from "../../src/verify";
import { bytes, input, make, ORD, OWNER } from "../fixtures";

const K = "11".repeat(32);
const pay = (value: number, n = 1) => ({ txid: String(n).padStart(64, "a"), vout: 0, value, confirmed: true });

test("sighash matches @scure/btc-signer for key path and script path", () => {
  const x = hexToBytes(xonlyOf(K));
  const script = envelopeScript(x, { body: bytes(1200), contentType: "a/b" });
  const lh = leafHash(script);
  const prev = [{ script: p2trScript(xonlyOf(K)).script, value: 5000 }, { script: p2trScript(xonlyOf(K), bytesToHex(lh)).script, value: 7000 }];
  expect(bytesToHex(prev[0]!.script)).toBe(bytesToHex(p2tr(x).script));
  const t = new Transaction({ version: 2, allowUnknownOutputs: true });
  for (const [i, p] of prev.entries()) t.addInput({ txid: "ab".repeat(32), index: i, sequence: 0xfffffffd, witnessUtxo: { script: p.script, amount: BigInt(p.value) } });
  t.addOutput({ script: addressToScript(ORD, "regtest"), amount: 900n });
  const mine = { version: 2, locktime: 0, inputs: [0, 1].map((vout) => ({ txid: "ab".repeat(32), vout, sequence: 0xfffffffd, witness: [] })), outputs: [{ script: addressToScript(ORD, "regtest"), value: 900 }] };
  const s = prev.map((p) => p.script), a = prev.map((p) => BigInt(p.value));
  expect(bytesToHex(sighash(mine, 0, prev))).toBe(bytesToHex(t.preimageWitnessV1(0, s, 0, a)));
  expect(bytesToHex(sighash(mine, 1, prev, lh))).toBe(bytesToHex(t.preimageWitnessV1(1, s, 0, a, undefined, script)));
});

describe("envelope", () => {
  const x = hexToBytes(xonlyOf(K));
  test("round trip and length for edge sizes", () => {
    for (const n of [1, 75, 76, 255, 256, 519, 520, 521, 1040, MAX_PIECE_BYTES])
      for (const enc of [undefined, "br"]) {
        const c = { body: bytes(n), contentType: "application/octet-stream", ...(enc ? { contentEncoding: enc } : {}) };
        const s = envelopeScript(x, c);
        expect(s.length).toBe(envelopeScriptLen({ size: n, contentType: c.contentType, contentEncoding: enc }));
        const own = parseOwnScript(s)!;
        expect(own.content.contentType).toBe(c.contentType);
        expect(own.content.contentEncoding).toBe(enc);
        expect(Buffer.compare(own.content.body, c.body)).toBe(0);
      }
  });
  test("a script with one more opcode is not ours", () => {
    const s = envelopeScript(x, { body: bytes(10), contentType: "a/b" });
    expect(parseOwnScript(concatBytes(s, Uint8Array.of(0x51)))).toBeNull();
    expect(parseOwnScript(s.slice(0, -1))).toBeNull();
  });
  test("reads two inscriptions, OP_1 tags and an annex; ignores junk", () => {
    const env = (b: string, tag: number[]) => concatBytes(Uint8Array.of(0, 0x63, 3), utf8("ord"), Uint8Array.from(tag), Uint8Array.of(3), utf8("a/b"), Uint8Array.of(0, b.length), utf8(b), Uint8Array.of(0x68));
    const script = concatBytes(Uint8Array.of(0x51), env("one", [0x51]), env("two", [1, 1]), Uint8Array.of(0, 0x63, 0x68));
    const tx = { version: 2, locktime: 0, inputs: [{ txid: "cd".repeat(32), vout: 1, sequence: 1, witness: [script, new Uint8Array(33), Uint8Array.of(0x50, 1)] }], outputs: [{ script: Uint8Array.of(0x6a), value: 0 }] };
    const r = parseInscriptions(toHex(tx));
    expect(r.map((i) => [new TextDecoder().decode(i.body), i.contentType, i.id.slice(64)])).toEqual([["one", "a/b", "i0"], ["two", "a/b", "i1"]]);
  });
});

test("dust limits are those of Bitcoin Core", () => {
  const d = (hex: string) => dustLimit(hexToBytes(hex));
  expect([d("5120" + "00".repeat(32)), d("0014" + "00".repeat(20)), d("a914" + "00".repeat(20) + "87"), d("76a914" + "00".repeat(20) + "88ac")]).toEqual([330, 294, 540, 546]);
});

describe("quote and build", () => {
  for (const [name, sizes, rate] of [["1 piece of 80 KB", [80_000], 1], ["3 small pieces at 0.23", [5000, 5000, 77], 0.23], ["10 full pieces", Array(10).fill(MAX_PIECE_BYTES), 1]] as const)
    test(`${name}: the quote is exact`, () => {
      const { i, f } = make([...sizes], { feeRate: rate });
      const r = build(f, i.pieces, [pay(f.quote.total)]);
      const job = r.job!;
      const q = f.quote;
      const lines = [q.lines.fund, ...q.lines.pieces, q.lines.commit, q.lines.manifest, q.lines.page!];
      expect(job.steps.map((s) => s.vsize)).toEqual(lines.map((l) => l.vsize));
      expect(job.steps.map((s) => s.fee)).toEqual(lines.map((l) => l.fee));
      for (const s of job.steps) expect(txWeight(parseTx(s.hex))).toBeLessThanOrEqual(400_000);
      const refund = parseTx(job.steps.find((s) => s.kind === "commit")!.hex).outputs.at(-1)!;
      expect(refund.value).toBe(q.buffer); // the buffer comes back, exactly
      verifyJob(job, { network: "regtest", feeAddress: OWNER });
      const order = job.steps.map((s) => s.txid);
      for (const s of job.steps) for (const d of [...s.after, ...s.confirmed]) expect(order.indexOf(job.steps.find((x) => x.id === d)!.txid)).toBeLessThan(order.indexOf(s.txid));
      const total = job.steps.reduce((n, s) => n + s.vsize, 0);
      expect(job.steps[1]!.confirmed.length > 0).toBe(total > MAX_UNCONFIRMED_VSIZE);
      if (process.env.SHOW) console.log(name, JSON.stringify({ lines: job.steps.map((s) => [s.id, s.vsize, s.fee]), totalVsize: total, miner: q.minerFee, postage: q.postage, service: q.serviceFee, buffer: q.buffer, total: q.total }));
    });
  test("weightOf agrees with real bytes", () => {
    const { i, f } = make([600]);
    for (const s of build(f, i.pieces, [pay(f.quote.total)]).job!.steps) {
      const t = parseTx(s.hex);
      expect(weightOf(t.inputs.map((x) => x.witness.map((w) => w.length)), t.outputs.map((o) => o.script.length))).toBe(txWeight(t));
    }
  });
  test("service fee: 15%, minimum 3,000, waived", () => {
    expect([serviceFeeFor(100_000), serviceFeeFor(100), serviceFeeFor(1e6, { percent: 15, min: 3000, waived: true })]).toEqual([15_000, 3_000, 0]);
    const { i, f } = make([1000], { serviceFee: { percent: 15, min: 3000, waived: true } });
    expect(f.quote.serviceFee).toBe(0);
    const job = build(f, i.pieces, [pay(f.quote.total)]).job!;
    verifyJob(job, { network: "regtest", feeAddress: OWNER, rule: { percent: 15, min: 3000, waived: true } });
    expect(() => verifyJob(job, { network: "regtest", feeAddress: OWNER })).toThrow("service fee output is missing");
  });
  test("exact minimum works, one sat less does not, overpayment goes to the refund", () => {
    const { i, f } = make([1000]);
    build(f, i.pieces, [pay(f.quote.minimum)]);
    let e: unknown;
    try { build(f, i.pieces, [pay(f.quote.minimum - 1)]); } catch (x) { e = x; }
    expect(e).toBeInstanceOf(NeedFunds);
    expect((e as NeedFunds).missing).toBe(1 + 58); // one sat, and the cost of a second input
    build(f, i.pieces, [pay(f.quote.minimum - 1), pay(59, 2)]);
    const j = build(f, i.pieces, [pay(f.quote.total), pay(70_000, 2)]).job!;
    const refund = parseTx(j.steps.find((s) => s.kind === "commit")!.hex).outputs.at(-1)!.value;
    expect(refund).toBe(f.quote.buffer + 70_000 - (j.steps[0]!.fee - f.quote.lines.fund.fee));
    expect(paymentState(f.quote, [pay(1)]).state).toBe("under");
    expect(paymentState(f.quote, [pay(f.quote.total + 1)], f.quote.expiresAt + 1)).toEqual({ state: "over", received: f.quote.total + 1, missing: 0, expired: true });
  });
  test("bad input is refused", () => {
    expect(() => createRecovery(input([10], { feeRate: 0.05 }))).toThrow("fee rate");
    expect(() => make([MAX_PIECE_BYTES + 1])).toThrow("piece size");
    expect(() => make([10], { refundAddress: "bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4" })).toThrow("not a valid regtest address");
    expect(() => make([10], { postage: 329 })).toThrow("dust");
    expect(() => make([10], { page: { contentType: "a/b", template: "x" } })).toThrow("ETCH_MANIFEST");
  });
  test("the manifest inside the page cannot close the script element", () => {
    const { i, f } = make([10]);
    const job = build(f, i.pieces, [pay(f.quote.total)]).job!;
    const page = new TextDecoder().decode(parseInscriptions(job.steps.at(-1)!.hex)[0]!.body);
    expect(page.match(/<\/script>/g)!.length).toBe(2);
    expect(JSON.parse(/id="m">(.*?)<\/script>/.exec(page)![1]!).meta.name).toBe("bird </script> $&");
  });
});

test("recovery file: round trip, damage is found", () => {
  const { i, f } = make([1000]);
  const r = build(f, i.pieces, [pay(f.quote.total)]);
  expect(importRecovery(exportRecovery(r))).toEqual(r);
  expect(() => importRecovery(exportRecovery({ ...r, key: "22".repeat(32) }))).toThrow("damaged");
  expect(() => importRecovery("{}")).toThrow("not an Etch");
  expect(createRecovery(i).key).not.toBe(f.key);
});

describe("verifyJob refuses", () => {
  const { i, f } = make([1000, 2000]);
  const r = build(f, i.pieces, [pay(f.quote.total)]);
  const policy = { network: "regtest", feeAddress: OWNER } as const;
  const cases: [string, (j: any) => void, string][] = [
    ["another network", (j) => (j.network = "mainnet"), "network"],
    ["a key in the job", (j) => (j.key = f.key), "private key"],
    ["another ordinals address", (j) => (j.ordinalsAddress = OWNER), "ordinals address"],
    ["another refund address", (j) => (j.refundAddress = OWNER), "unknown"],
    ["a changed hash", (j) => (j.pieces[0].sha256 = "00".repeat(32)), "hash"],
    ["a missing step", (j) => j.steps.pop(), "missing"],
    ["a wrong plan", (j) => (j.steps[1].after = []), "does not wait"],
    ["a wrong txid", (j) => (j.steps[1].txid = "00".repeat(32)), "txid"],
    ["a false input value", (j) => (j.steps[0].inputs[0].value += 5), "signature"],
    ["a broken signature", (j) => { const t = parseTx(j.steps[1].hex); t.inputs[0]!.witness[0] = new Uint8Array(64); j.steps[1].hex = toHex(t); }, "signature"],
    ["an unknown script", (j) => { const t = parseTx(j.steps[1].hex); t.inputs[0]!.witness[1] = concatBytes(t.inputs[0]!.witness[1]!, Uint8Array.of()).map((b, k) => (k === 33 ? 0xad : b)); j.steps[1].hex = toHex(t); }, "unknown script"],
  ];
  for (const [name, change, why] of cases)
    test(name, () => {
      const j = structuredClone(r.job!);
      change(j);
      expect(() => verifyJob(j, policy)).toThrow(why);
    });
  test("a service fee below the server's quote", () => expect(() => verifyJob(r.job!, { ...policy, serviceFee: 9_999 })).toThrow("expected 9999"));
  test("the honest job passes", () => verifyJob(r.job!, policy));
});

describe("fees", () => {
  const b = { "1": 1.112, "2": 1.112, "3": 1.07, "6": 0.214, "144": 0.12 };
  test("real values of 2026-12-17", () => {
    expect(mergeFees({ fastestFee: 2, halfHourFee: 1, hourFee: 1, economyFee: 1 }, b)).toMatchObject({ fast: 2, medium: 1.07, slow: 0.214, economy: 0.12, disagree: false });
    expect(mergeFees({ fastestFee: 1.641, halfHourFee: 0.926, hourFee: 0.437, economyFee: 0.2 }, b)).toMatchObject({ fast: 1.641, medium: 1.07, slow: 0.437 });
  });
  test("one source down, both down, junk", () => {
    expect(mergeFees(null, b)!.sources).toEqual(["blockstream"]);
    expect(mergeFees({ fastestFee: 5, halfHourFee: 4, hourFee: 3 }, null)).toMatchObject({ fast: 5, economy: 3 });
    expect(mergeFees(null, null)).toBeNull();
    expect(mergeFees({ fastestFee: NaN, halfHourFee: 1, hourFee: 1 }, {})).toBeNull();
  });
  test("a source that is far off cannot set the price", () => {
    expect(mergeFees({ fastestFee: 400, halfHourFee: 300, hourFee: 200 }, b)).toMatchObject({ fast: 3.336, disagree: true });
    expect(mergeFees({ fastestFee: 9000, halfHourFee: 9000, hourFee: 9000 }, null)!.fast).toBe(500);
  });
  test("fetchFees falls back from precise to recommended, and survives a dead source", async () => {
    const f = (async (u: string) => {
      if (u.includes("precise")) return new Response("no", { status: 404 });
      if (u.includes("recommended")) return Response.json({ fastestFee: 3, halfHourFee: 2, hourFee: 2 });
      throw new Error("timeout");
    }) as unknown as typeof fetch;
    expect(await fetchFees(undefined, { fetch: f })).toMatchObject({ fast: 3, sources: ["mempool"] });
  });
});

test("readModel reads raw txs, rejects a lying API and uses the next one", async () => {
  const { i, f } = make([1500, 900]);
  const job = build(f, i.pieces, [pay(f.quote.total)]).job!;
  const hex = new Map(job.steps.map((s) => [s.txid, s.hex]));
  const fake = (async (u: string) => {
    const id = u.split("/tx/")[1]!.slice(0, 64);
    if (u.startsWith("http://liar")) return new Response(job.steps[1]!.hex.replace("6f7264", "6f7265"));
    return hex.has(id) ? new Response(hex.get(id)) : new Response("", { status: 404 });
  }) as unknown as typeof fetch;
  const r = await readModel(job.manifest.id, ["http://liar", "http://good"], { fetch: fake });
  expect(Buffer.compare(r.bytes, concatBytes(...i.pieces.map((p) => p.body)))).toBe(0);
  expect(readModel(job.manifest.id, ["http://liar"], { fetch: fake })).rejects.toThrow("cannot read");
});
