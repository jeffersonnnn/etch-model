import { expect, test } from "bun:test";
import { cardSvg, paramsLine } from "../src/card";
import { loadConfig } from "../src/config";
import { browser, quoteFor, readyModel, world } from "./helpers";

const ID = `${"cd".repeat(32)}i0`;
test("links: ordinals.com on mainnet, the reveal transaction and the UniSat content on testnet4", () => {
  const main = loadConfig({ NETWORK: "mainnet" }), t4 = loadConfig({ NETWORK: "testnet4" }), own = loadConfig({ NETWORK: "testnet4", ORD_URL: "https://ord.test/" });
  expect([main.inscriptionUrl(ID), main.ordUrl]).toEqual([`https://ordinals.com/inscription/${ID}`, "https://ordinals.com"]);
  expect([t4.inscriptionUrl(ID), t4.ordUrl]).toEqual([`https://mempool.space/testnet4/tx/${"cd".repeat(32)}`, "https://static-testnet4.unisat.io"]);
  expect(own.inscriptionUrl(ID)).toBe(`https://ord.test/inscription/${ID}`);
});
test("each page of the site has absolute share tags", async () => {
  const w = world();
  const seen = new Set<string>();
  for (const p of ["/", "/etch", "/gallery", "/token", "/recover", "/gallery/"]) {
    const r = await w.req(p), html = await r.text();
    expect([p, r.status]).toEqual([p, 200]);
    expect(html).toContain('<meta property="og:image" content="https://etch.test/og.png">');
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image">');
    expect(html).toContain(`<meta property="og:url" content="https://etch.test${p.replace(/(.)\/$/, "$1")}">`);
    expect(html).toMatch(/property="og:title" content="[^"]+"/);
    expect(html).toMatch(/property="og:description" content="[^"]+"/);
    seen.add(/<title>(.*?)<\/title>/.exec(html)![1]!);
  }
  expect(seen.size).toBe(5);
});
test("an unknown page is a 404 with the same page", async () => {
  const w = world();
  const none = "a".repeat(32);
  for (const p of ["/nope", "/gallery/x", "/constructor", "/nope.html", "/m/short", `/m/${none}`, `/etch/${none}`]) {
    const r = await w.req(p);
    expect([p, r.status, r.headers.get("content-type")?.slice(0, 9)]).toEqual([p, 404, "text/html"]);
    expect(await r.text()).toContain("<body>");
  }
  expect((await w.req(`/m/${ID}`)).status).toBe(200); // the browser reads this one from the chain
  const q = (await quoteFor(w, await readyModel(w))).j;
  for (const p of [`/etch/${q.id}`, `/etch/${q.id}/`, `/m/${q.id}`, `/m/${q.id}/`]) expect([p, (await w.req(p)).status]).toEqual([p, 200]);
});
test("the gallery and the card say how many parameters are in the file", async () => {
  const w = world();
  const model = await readyModel(w);
  w.db.query("UPDATE models SET report = ? WHERE id = ?").run(JSON.stringify({ params: 260032, params_kept: 249856, bytes_before: 1056540 }), model);
  const q = (await quoteFor(w, model)).j;
  const { job } = await browser(w, q);
  expect((await w.post("/api/etch", { quoteId: q.id, job })).status).toBe(201);
  for (let i = 0; i < 5; i++) { await w.etches.tickAll(); w.chain.mine(); }
  await w.etches.tickAll();
  const { j } = await w.get("/api/gallery");
  expect(j.items[0]).toMatchObject({ params: 260032, paramsKept: 249856 });
  expect((await w.get(`/api/gallery/${q.id}`)).j.paramsKept).toBe(249856);
  expect((await w.get(`/api/etch/${q.id}`)).j).not.toHaveProperty("paramsKept");
  expect(cardSvg(j.items[0])).toContain("260,032 parameters, 249,856 kept");
  expect(paramsLine(5, 5)).toBe("5 parameters");
  expect((await w.req(`/api/card/${q.id}.png`)).status).toBe(200);
});
