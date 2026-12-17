import type { Api } from "./api";
import type { HolderSession } from "./types";
import type { SolWallet } from "./wallet/solana";

const KEY = "etch:holder";
/** The session lives in this tab only. It proves a balance and can move nothing. */
export function holderSession(now = Date.now()): HolderSession | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as HolderSession | null;
    return s && s.expiresAt > now ? s : null;
  } catch {
    return null;
  }
}
export function forgetHolder() {
  try { sessionStorage.removeItem(KEY); } catch { /* storage is off */ }
}
export async function checkHolder(api: Api, w: SolWallet): Promise<HolderSession> {
  const c = await w.connect();
  const ask = await api.holderChallenge(c.address);
  const s = await api.holderVerify(c.address, await c.sign(ask.message), ask.nonce);
  try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage is off */ }
  return s;
}
export async function castVote(api: Api, w: SolWallet, round: string, choice: string) {
  const c = await w.connect();
  const ask = await api.voteChallenge(c.address, round, choice);
  // The wallet shows this text. A server that changes the choice is found here.
  if (!ask.message.includes(choice) || !ask.message.includes(round)) throw new Error("The message from the server names another choice. Nothing was signed.");
  return api.vote({ wallet: c.address, round, choice, signature: await c.sign(ask.message), nonce: ask.nonce });
}
