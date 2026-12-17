import type { Network } from "./types";
export const isTest = (n: Network) => n !== "mainnet";
export const networkName = (n: Network) => ({ mainnet: "Bitcoin", testnet4: "Bitcoin testnet4", signet: "Bitcoin signet", regtest: "Bitcoin regtest" })[n];
export const explorer = (n: Network) => ({ mainnet: "https://mempool.space", testnet4: "https://mempool.space/testnet4", signet: "https://mempool.space/signet", regtest: "http://127.0.0.1:8080" })[n];
export const ordinals = (n: Network) => ({ mainnet: "https://ordinals.com", testnet4: "https://testnet4.ordinals.com", signet: "https://signet.ordinals.com", regtest: "http://127.0.0.1:8080" })[n];
const KEY = "etch:network";
/** Until the server answers, a page uses the network it saw last. A new visitor gets the test notice, which is the safe side. */
export function lastNetwork(): Network {
  try {
    const n = localStorage.getItem(KEY);
    if (n === "mainnet" || n === "testnet4" || n === "signet" || n === "regtest") return n;
  } catch { /* storage is off */ }
  return "testnet4";
}
export function rememberNetwork(n: Network) {
  try { localStorage.setItem(KEY, n); } catch { /* storage is off */ }
}
/** A link from the server goes into href only when it is a web link. */
export const webLink = (u: string | null | undefined): string | null => {
  try { return u && /^https?:$/.test(new URL(u).protocol) ? u : null; } catch { return null; }
};
