import { expect, test } from "bun:test";
import { MINT, wallet, world, type World } from "./helpers";

const sign = async (w: World, a: ReturnType<typeof wallet>, round: string, choice: string) => {
  const c = (await w.post("/api/votes/challenge", { wallet: a.address, round, choice })).j;
  return { wallet: a.address, round, choice, signature: a.sign(c.message), message: c.message as string };
};

test("before the launch every endpoint says that the token is not live", async () => {
  const w = world();
  const a = wallet();
  expect((await w.get("/api/token")).j).toMatchObject({ live: false, address: null, message: "Contract address: not live yet" });
  for (const p of ["/api/holder/challenge", "/api/holder/verify", "/api/votes/challenge", "/api/votes"]) expect(await w.post(p, { wallet: a.address })).toMatchObject({ status: 409, j: { error: "The token is not live yet." } });
  expect((await w.get("/api/votes")).j).toMatchObject({ tokenLive: false, round: null });
});

test("signatures: one time, one wallet, one message, ten minutes", async () => {
  const w = world({ TOKEN_MINT: MINT });
  const [a, b] = [wallet(), wallet()];
  w.balances.set(a.address, 2e6);
  w.balances.set(b.address, 2e6);
  const ask = async (x = a) => (await w.post("/api/holder/challenge", { wallet: x.address })).j.message as string;
  const verify = (x: unknown, signature: unknown) => w.post("/api/holder/verify", { wallet: x, signature }).then((r) => r.status);
  const m = await ask();
  expect(m).toContain("etch.test asks you");
  expect(m).toContain(a.address);
  expect(await verify(a.address, b.sign(m))).toBe(401);
  expect(await verify(a.address, a.sign(`${m} `))).toBe(401);
  expect(await verify(b.address, b.sign(m))).toBe(401); // a message for another wallet
  expect(await verify(a.address, "zz")).toBe(400);
  expect(await verify("nope", a.sign(m))).toBe(400);
  expect(await verify(a.address, a.sign(m))).toBe(200); // wrong tries did not use it up
  expect(await verify(a.address, a.sign(m))).toBe(401); // replay
  const old = await ask();
  w.t.offset = 11 * 60_000;
  expect(await verify(a.address, a.sign(old))).toBe(401);
  w.balances.set(a.address, 10);
  expect(await verify(a.address, a.sign(await ask()))).toBe(403);
});

test("votes: one for each wallet, changeable, weighted, and read again at the end", async () => {
  const w = world({ TOKEN_MINT: MINT });
  const round = w.holders.open("Round 1", 7, ["a/one", "b/two"]);
  expect(() => w.holders.open("Round 2", 7, ["a/one", "b/two"])).toThrow();
  const [a, b, poor] = [wallet(), wallet(), wallet()];
  w.balances.set(a.address, 3e6);
  w.balances.set(b.address, 1e6);
  w.balances.set(poor.address, 5);
  const tally = async () => (await w.get("/api/votes")).j.round?.candidates.map((c: any) => [c.votes, c.weight]);
  const first = await sign(w, a, round, "a/one");
  expect(first.message).toContain("My choice: a/one");
  expect(first.message).toContain(round);
  expect((await w.post("/api/votes", { ...first, choice: "b/two" })).status).toBe(401); // the signature names another choice
  expect((await w.post("/api/votes", first)).status).toBe(200);
  expect((await w.post("/api/votes", await sign(w, b, round, "b/two"))).status).toBe(200);
  expect(await tally()).toEqual([[1, 3e6], [1, 1e6]]);
  expect((await w.post("/api/votes", await sign(w, a, round, "b/two"))).status).toBe(200);
  expect(await tally()).toEqual([[0, 0], [2, 4e6]]);
  expect((await w.post("/api/votes", first)).status).toBe(401); // an old vote can not come back
  expect((await w.post("/api/votes", await sign(w, poor, round, "a/one"))).status).toBe(403);
  expect((await w.post("/api/votes/challenge", { wallet: a.address, round, choice: "c/x" })).status).toBe(400);

  const late = await sign(w, b, round, "a/one");
  w.balances.set(a.address, 0); // sold before the end
  w.balances.set(b.address, 2e6);
  w.t.offset = 8 * 86400_000;
  expect((await w.post("/api/votes", late)).status).toBe(409);
  await w.holders.closeDue();
  const j = (await w.get("/api/votes")).j;
  expect(j.round).toBeNull();
  expect(j.last.candidates.map((c: any) => [c.votes, c.weight])).toEqual([[0, 0], [1, 2e6]]);
});
