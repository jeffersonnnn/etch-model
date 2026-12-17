// One real browser, one page, against a local server that sends /api to the live backend (TESTNET ONLY).
//   bun scripts/e2e.ts pages [--onchain <manifest inscription id>]     home, gallery, token, recover, 404, and a model from the chain
//   bun scripts/e2e.ts upload [--file model.bin]                       upload in the page, and print the model id
//   bun scripts/e2e.ts etch --model <id>                               to the pay step, and stop. Nothing is paid
//   bun scripts/e2e.ts etch --model <id> --pay --wallet <key file>     pays with a testnet wallet and waits for the last block
//   bun scripts/e2e.ts fake                                            the complete flow with a fake chain: upload, pay, blocks, run, refund
//   bun scripts/e2e.ts resume --id <etch id> --profile <dir>           after a stop: the same browser profile, the same job
// Other options: --shots <dir>, --browser <path>, --url <site>, --profile <dir> (kept; the default is temporary and is deleted).
// A wallet file is what `bun packages/btc/src/cli.ts keygen` writes. Its key stays in this process: the page gets an address and a txid.
import { EsploraSource, ESPLORA, addressToScript } from "@etch/btc";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium, type BrowserContext, type Page } from "playwright-core";
import { newKey, p2trScript, payAddressOf, signInput, xonlyOf } from "../../../packages/btc/src/keys";
import { SEQUENCE, toHex, vsizeOf, type Tx } from "../../../packages/btc/src/tx";
import { buildSite } from "./build";
import { serve } from "./dev";
import { fakeBackend } from "./fake-backend";

const [cmd, ...rest] = process.argv.slice(2);
const opt = (k: string) => { const i = rest.indexOf(`--${k}`); return i >= 0 ? rest[i + 1] : undefined; };
const flag = (k: string) => rest.includes(`--${k}`);
const here = import.meta.dir;
const shots = opt("shots");
const say = (s: string) => console.log(`[e2e] ${s}`);
const check = (ok: unknown, what: string) => { if (!ok) throw new Error(`FAILED: ${what}`); say(`ok: ${what}`); };

const chain = new EsploraSource(ESPLORA.testnet4);
const fake = cmd === "fake" ? await fakeBackend(0) : null;
const W = fake ? "xverse" : "unisat";
const NET = fake ? "regtest" : "testnet4";
type Wallet = { network: string; key: string; address: string };
const wallet: Wallet = opt("wallet") ? (JSON.parse(fs.readFileSync(opt("wallet")!, "utf8")) as Wallet) : (() => { const key = newKey(); return { network: NET, key, address: payAddressOf(xonlyOf(key), NET) }; })();
if (wallet.network !== NET) throw new Error("only a testnet4 wallet works here");
let paid = 0;
/** What the mock wallet does when the page asks for a payment. */
async function send(to: string, value: number): Promise<string> {
  if (fake) return ((await (await fetch(`${fake.url}/fake/pay?address=${to}&sats=${value}`, { method: "POST" })).json()) as { txid: string }).txid;
  if (!flag("pay")) throw new Error("the test stops here: no --pay");
  if (paid++) throw new Error("the page asked for a second payment");
  if (!(value > 0 && value <= Number(opt("max-sats") ?? 500_000))) throw new Error(`${value} sats is over the limit of this test`);
  const coins = await chain.utxos(wallet.address);
  const total = coins.reduce((s, c) => s + c.value, 0);
  const fee = Math.ceil(vsizeOf(coins.map(() => [64]), [34, 34]) * 1.5);
  if (total < value + fee) throw new Error(`the wallet has ${total} sats, ${value + fee} are necessary`);
  const script = p2trScript(xonlyOf(wallet.key)).script;
  const tx: Tx = { version: 2, locktime: 0, inputs: coins.map((c) => ({ txid: c.txid, vout: c.vout, sequence: SEQUENCE, witness: [] })), outputs: [{ script: addressToScript(to, "testnet4"), value }] };
  if (total - value - fee >= 330) tx.outputs.push({ script, value: total - value - fee });
  coins.forEach((_, i) => signInput(tx, i, coins.map((c) => ({ script, value: c.value })), wallet.key));
  return chain.broadcast(toHex(tx));
}

const problems: string[] = [];
const sent: string[] = [];
async function open(): Promise<{ page: Page; url: string; close: () => Promise<void> }> {
  let url = opt("url");
  let server: ReturnType<typeof serve> | null = null;
  if (!url) { await buildSite(); server = serve(0, fake?.url); url = `http://127.0.0.1:${server.port}`; }
  const dir = opt("profile") ?? fs.mkdtempSync(path.join(os.tmpdir(), "etch-e2e-"));
  const ctx: BrowserContext = await chromium.launchPersistentContext(dir, {
    headless: true, executablePath: opt("browser") ?? "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser", viewport: { width: 1100, height: 900 }, acceptDownloads: true,
    args: ["--disable-extensions", "--disable-gpu", "--renderer-process-limit=2", "--js-flags=--max-old-space-size=512"],
  });
  const page = ctx.pages()[0] ?? (await ctx.newPage());
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) problems.push(m.text().slice(0, 300)); });
  page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
  page.on("request", (r) => void sent.push(`${r.method()} ${r.url()} ${r.postData() ?? ""}`));
  await page.exposeFunction("__etchSend", send);
  // UniSat has no regtest, so the fake run uses a mock of Xverse.
  await page.addInitScript(fake ? `(() => { const a = ${JSON.stringify(wallet.address)}; window.XverseProviders = { BitcoinProvider: { request: async (m, p) => ({ result: m === "sendTransfer" ? { txid: await window.__etchSend(p.recipients[0].address, p.recipients[0].amount) } : m === "wallet_getNetwork" ? { bitcoin: { name: "Regtest" } } : { addresses: [{ address: a, purpose: "ordinals" }, { address: a, purpose: "payment" }] } }) } }; })()` : `(() => { let chain = "BITCOIN_MAINNET"; window.unisat = {
    requestAccounts: async () => [${JSON.stringify(wallet.address)}], getChain: async () => ({ enum: chain }), switchChain: async (c) => ({ enum: (chain = c) }), sendBitcoin: (to, sats) => window.__etchSend(to, sats) }; })()`);
  return { page, url, close: async () => { await ctx.close(); server?.stop(true); fake?.stop(); if (!opt("profile")) fs.rmSync(dir, { recursive: true, force: true }); } };
}
const shot = async (page: Page, name: string) => { if (shots) { fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: path.join(shots, `${name}.png`), fullPage: true }); } };
const ready = (page: Page, box: string, ms = 60_000) => page.waitForSelector(`[data-prompt=${box}][data-state=ready]`, { timeout: ms });

const commands: Record<string, (p: Page, url: string) => Promise<void>> = {
  async pages(page, url) {
    const t0 = Date.now();
    await page.goto(url);
    await page.waitForFunction(() => (document.querySelector("[data-prompt=home] .prompt__text")?.textContent?.length ?? 0) > 40, null, { timeout: 60_000 });
    say(`the bird writes after ${Date.now() - t0} ms`);
    const frames = await page.evaluate(() => new Promise<number>((ok) => { let worst = 0, last = performance.now(), n = 0; const f = (t: number) => { worst = Math.max(worst, t - last); last = t; if (++n < 60) requestAnimationFrame(f); else ok(worst); }; requestAnimationFrame(f); }));
    say(`longest frame while the model runs: ${frames.toFixed(0)} ms`);
    await ready(page, "home");
    await page.waitForSelector(".price-line");
    say(await page.locator("[data-region=price]").innerText());
    check(await page.locator(".test-notice").isVisible(), "the test network notice is there");
    const scripts = sent.filter((s) => /assets\/.*\.js/.test(s)).map((s) => s.split("/").pop()!.trim());
    const dist = path.resolve(here, "../dist/assets");
    if (!opt("url")) check(!scripts.some((s) => fs.readFileSync(path.join(dist, s), "utf8").includes("TapSighash")), "the home page does not load @etch/btc");
    await shot(page, "home");
    for (const r of ["gallery", "token", "recover", "nothing-here"]) {
      const before = sent.length;
      await page.goto(`${url}/${r}`);
      await page.waitForFunction(() => document.querySelector("main h1") && !document.querySelector("main > .status"));
      await page.waitForTimeout(1500);
      say(`/${r}: ${(await page.locator("h1").innerText())}`);
      if (r === "recover") check(!sent.slice(before).some((s) => s.includes("/api/") && s.includes("127.0.0.1")), "/recover makes no request to the server");
      await shot(page, r);
    }
    if (opt("onchain")) {
      await page.goto(`${url}/m/${opt("onchain")}`);
      await page.waitForSelector(".model[data-state=ready], .model[data-state=failed]", { timeout: 120_000 });
      check((await page.locator(".model").getAttribute("data-state")) === "ready", "the model came from the chain and every hash matches");
      say((await page.locator(".box").allInnerTexts()).join(" | ").replace(/\n/g, " "));
      await page.click("[data-prompt=model] [data-action=run]");
      await page.waitForFunction(() => (document.querySelector("[data-prompt=model] .prompt__text")?.textContent?.length ?? 0) > 60, null, { timeout: 60_000 });
      say(`it wrote: ${(await page.locator("[data-prompt=model] .prompt__out").innerText()).slice(0, 160)}`);
      await shot(page, "model");
    }
  },
  async upload(page, url) {
    await page.goto(`${url}/etch`);
    await page.setInputFiles("#upload-files", opt("file") ?? path.resolve(here, "../../../packages/press/work/stories260K.bin"));
    await page.waitForURL(/\/etch\?model=[0-9a-f]{32}/, { timeout: 120_000 });
    await page.waitForSelector(".steps__item");
    say(`model ${new URL(page.url()).searchParams.get("model")}`);
    say((await page.locator(".steps__item").allInnerTexts()).join(" | "));
    await shot(page, "press");
  },
  async etch(page, url) {
    await page.goto(`${url}/etch?model=${opt("model")}`);
    await page.waitForSelector(".etch-form", { timeout: 40 * 60_000 });
    await ready(page, "small");
    await page.click("[data-prompt=small] [data-action=run]");
    await page.waitForFunction(() => (document.querySelector("[data-prompt=small] .prompt__text")?.textContent?.length ?? 0) > 60, null, { timeout: 60_000 });
    say("the small model answered before the payment");
    await page.fill("#f-ordinals", "bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq");
    await page.click("[data-action=price]");
    check(await page.locator("[data-field=ordinals] .field__error").innerText(), "a mainnet address is refused");
    await page.click(`.wallets [data-wallet=${W}]`);
    await page.waitForFunction((a) => (document.querySelector("#f-ordinals") as HTMLInputElement).value === a, wallet.address);
    await page.fill("#f-name", "Test <b>bird</b>");
    await page.fill("#f-about", "A test of the website.");
    await page.click("[data-action=price]");
    await page.waitForSelector("table.price", { timeout: 60_000 });
    say((await page.locator("table.price").innerText()).replace(/\s*\n\s*/g, " ").replace(/\t/g, " "));
    await shot(page, "price");
    if (fake) await speeds(page);
    const mark = sent.length;
    await page.click("[data-action=make-key]");
    await page.waitForURL(/\/etch\/[0-9a-f]{32}$/);
    say(`etch ${page.url().split("/").pop()}`);
    await page.waitForSelector("[data-action=download-recovery]");
    check((await page.locator("[data-step=pay]").count()) === 0, "no pay step before the file check");
    const [d] = await Promise.all([page.waitForEvent("download"), page.click("[data-action=download-recovery]")]);
    const keep = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "etch-file-")), d.suggestedFilename());
    await d.saveAs(keep);
    fs.chmodSync(keep, 0o600);
    const key = (JSON.parse(fs.readFileSync(keep, "utf8")) as { key: string }).key;
    await shot(page, "file");
    await page.setInputFiles("#recovery-check", { name: "other.json", mimeType: "application/json", buffer: Buffer.from("{}") });
    await page.waitForFunction(() => document.querySelector(".choose-file .field__error")?.textContent);
    check((await page.locator("[data-step=pay]").count()) === 0, "a wrong file does not open the pay step");
    await page.setInputFiles("#recovery-check", keep);
    await page.waitForSelector("[data-step=pay]", { timeout: 60_000 });
    const address = await page.locator(".pay-to__address").innerText();
    const f = JSON.parse(fs.readFileSync(keep, "utf8")) as { payAddress: string; quote: { total: number } };
    check(address === f.payAddress && (await page.locator(".pay-to__amount").getAttribute("data-sats")) === String(f.quote.total), `the page shows the address and the amount of the file: ${f.quote.total} sats`);
    await shot(page, "pay");
    await page.reload();
    await page.waitForSelector("[data-step=pay]", { timeout: 60_000 });
    say("ok: the pay step is there after a reload");
    const dom = await page.evaluate(() => document.documentElement.outerHTML + location.href);
    check(!sent.slice(mark).some((s) => s.includes(key)) && !dom.includes(key), "the key is in no request, no URL and no element");
    if (!flag("pay")) {
      // The recovery page with a real file and the real public APIs. Nothing was paid, so there is nothing to send back.
      const before = sent.length;
      await page.goto(`${url}/recover`);
      await page.setInputFiles("#recover-file", keep);
      await page.waitForFunction(() => document.querySelector("[data-region=state]")?.textContent, null, { timeout: 60_000 });
      say(`/recover: ${await page.locator("[data-region=state]").innerText()}`);
      await page.waitForFunction(() => (document.querySelector("#f-refund-rate") as HTMLInputElement)?.value, null, { timeout: 60_000 });
      await page.click("[data-action=refund-look]");
      await page.waitForFunction(() => document.querySelector("[data-panel=refund] .panel__result")?.textContent, null, { timeout: 60_000 });
      say(`refund: ${await page.locator("[data-panel=refund] .panel__result").innerText()}`);
      check(!sent.slice(before).some((x) => x.includes(key) || x.includes("/api/models") || x.includes(`${url}/api/`)), "the recovery page sends no key and never asks our server");
      await shot(page, "recover-file");
    }
    if (!flag("pay")) { fs.rmSync(path.dirname(keep), { recursive: true }); return say("stop: nothing was paid"); }
    if (fake) fs.rmSync(path.dirname(keep), { recursive: true });
    else say(`recovery file: ${keep}`);
    await page.click(`[data-action=pay][data-wallet=${W}]`);
    await finish(page);
    check(!sent.some((s) => s.includes(key)), "the key is in no request of the complete run");
  },
  async fake(page, url) {
    await commands.upload!(page, url);
    rest.push("--model", new URL(page.url()).searchParams.get("model")!, "--pay");
    const miner = setInterval(() => fake!.chain.mine(), 4000);
    try { await commands.etch!(page, url); } finally { clearInterval(miner); }
    say((await page.locator(".facts").innerText()).replace(/\s*\n\s*/g, " "));
    check((await page.locator("h1").innerText()) === "Test <b>bird</b>", "a name with HTML is text on the model page");
    await page.goto(`${url}/gallery`);
    await page.waitForSelector(".gallery__item img");
    await shot(page, "gallery-full");
    // A second job: an underpayment, and then the coins go back.
    await page.goto(`${url}/etch?model=${opt("model")}`);
    await toPay(page);
    const address = await page.locator(".pay-to__address").innerText();
    fake!.chain.pay(addressToScript(address, "regtest"), 3000);
    await page.waitForSelector(".etch-job[data-phase=under]", { timeout: 60_000 });
    say(await page.locator("[data-step=pay] > p").first().innerText());
    await shot(page, "under");
    check(await page.locator("[data-panel=refund]").isVisible(), "take my coins back is there");
  },
  async resume(page, url) {
    await page.goto(`${url}/etch/${opt("id")}`);
    await finish(page);
  },
};
/** The speed choice: keyboard only, both widths, no "Accept" on an old price. Ends on "patient". */
async function speeds(page: Page) {
  const total = () => page.locator("tr[data-line=total]").getAttribute("data-sats");
  const of = (s: string) => page.locator(`[data-speed=${s}]`).getAttribute("data-total");
  const settled = (s: string) => page.waitForFunction((x) => document.querySelector(`[data-speed=${x}]`)?.getAttribute("data-total") === document.querySelector("tr[data-line=total]")?.getAttribute("data-sats") && !(document.querySelector("[data-action=make-key]") as HTMLButtonElement).disabled, s);
  check(await page.locator("#speed-normal").isChecked() && (await of("normal")) === (await total()), "normal is the first choice, and its total is the price");
  await page.locator("#speed-normal").focus();
  await page.keyboard.press("ArrowDown");
  check(await page.locator("[data-action=make-key]").isDisabled(), "nobody can accept while the new price is on its way");
  await settled("patient");
  check(await page.evaluate(() => document.activeElement?.id) === "speed-patient", "the keyboard focus stays on the choice");
  check(Number(await total()) < Number(await of("normal")), `patient costs less: ${await total()} and ${await of("normal")} sats`);
  say(`screen reader: ${await page.locator(".speeds").ariaSnapshot()}`.replace(/\s*\n\s*/g, " | "));
  say(`status: ${await page.locator("[data-region=price] .status").innerText()}`);
  // A server that stops answering: the old choice and its price come back.
  await page.route("**/api/quote", (r) => r.abort());
  await page.click("[data-speed=fast]");
  await page.waitForSelector("[data-region=price] .notice");
  check(await page.locator("#speed-patient").isChecked() && !(await page.locator("[data-action=make-key]").isDisabled()) && (await of("patient")) === (await total()), "a failed request goes back to the price on the screen");
  await shot(page, "speed-failed");
  await page.unroute("**/api/quote");
  // Two fast clicks: the last one wins.
  await page.click("[data-speed=fast]");
  await page.click("[data-speed=normal]");
  await page.waitForTimeout(300);
  await page.click("[data-speed=patient]");
  await settled("patient");
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll(".speeds *, .receipt *")].every((e) => !e.getClientRects().length || e.classList.contains("sr-only") || e.getBoundingClientRect().right <= innerWidth)), `the price step fits ${width} px`);
    await shot(page, `speed-${width}`);
    if (shots) await page.locator("[data-region=price]").screenshot({ path: path.join(shots, `speed-only-${width}.png`) });
  }
  await page.setViewportSize({ width: 1100, height: 900 });
}
/** Name, addresses, price, key and file check. Ends at the pay step. */
async function toPay(page: Page) {
  await page.waitForSelector(".etch-form", { timeout: 60_000 });
  await page.click(`.wallets [data-wallet=${W}]`);
  await page.waitForFunction((a) => (document.querySelector("#f-ordinals") as HTMLInputElement).value === a, wallet.address);
  await page.fill("#f-name", "Test <b>bird</b>");
  await page.fill("#f-about", "A test of the website.");
  await page.click("[data-action=price]");
  await page.waitForSelector("table.price", { timeout: 60_000 });
  await page.click("[data-action=make-key]");
  const [d] = await Promise.all([page.waitForEvent("download"), page.click("[data-action=download-recovery]")]);
  await page.setInputFiles("#recovery-check", await d.path());
  await page.waitForSelector("[data-step=pay]", { timeout: 60_000 });
}
async function finish(page: Page) {
  let last = "";
  for (const end = Date.now() + Number(opt("minutes") ?? 180) * 60_000; Date.now() < end; await page.waitForTimeout(5000)) {
    const phase = (await page.locator(".etch-job").getAttribute("data-phase")) ?? "";
    const boxes = (await page.locator(".box").evaluateAll((l) => l.map((b) => `${(b as HTMLElement).dataset.box}=${(b as HTMLElement).dataset.state}`))).join(" ");
    if (`${phase} ${boxes}` !== last) say((last = `${phase} ${boxes}`));
    if (phase === "done" || phase === "final") {
      await page.click("[data-action=open-model]");
      await page.waitForSelector(".model[data-state=ready]", { timeout: 180_000 });
      await shot(page, "done");
      return say(`done: ${page.url()}`);
    }
    if (["mismatch", "refunded", "missing"].includes(phase)) throw new Error(`the job ended as ${phase}`);
  }
  throw new Error("out of time. Run `resume` with the same --profile");
}

const run = commands[cmd ?? ""];
if (!run) { console.error("use: pages, upload, etch or resume. See the top of this file."); process.exit(2); }
if (flag("pay") && !opt("profile")) { console.error("--pay needs --profile <dir>, so a stop does not lose the job"); process.exit(2); }
const b = await open();
let failed = false;
try { await run(b.page, b.url); } catch (e) { failed = true; console.error(`[e2e] ${(e as Error).message}`); await shot(b.page, "failed").catch(() => undefined); }
await b.close();
if (problems.length) { failed = true; console.error("[e2e] browser errors:", problems); }
process.exit(failed ? 1 : 0);
