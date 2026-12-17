// All settings come from the environment. Nothing here is printed.
import path from "node:path";
import { addressToScript, ESPLORA, type Network } from "@etch/btc";

type Env = Record<string, string | undefined>;
const num = (v: string | undefined, d: number): number => {
  if (v === undefined || v.trim() === "") return d;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) throw new Error(`a number in the settings is not valid: ${v}`);
  return n;
};
const list = (v?: string) => (v ?? "").split(",").map((s) => s.trim()).filter(Boolean);
// testnet4: there is no ordinals.com, and the UniSat host serves only /content/<id>. See inscriptionUrl.
const ORD = { mainnet: "https://ordinals.com", testnet4: "https://static-testnet4.unisat.io", signet: "https://signet.ordinals.com", regtest: "http://127.0.0.1:8080" };
const EXPLORER = { mainnet: "https://mempool.space", testnet4: "https://mempool.space/testnet4", signet: "https://mempool.space/signet", regtest: "http://127.0.0.1:8080" };

export type Config = ReturnType<typeof loadConfig>;
export function loadConfig(env: Env = process.env) {
  const network = (env.NETWORK || "testnet4") as Network;
  if (!["mainnet", "testnet4", "signet", "regtest"].includes(network)) throw new Error("NETWORK must be mainnet, testnet4, signet or regtest");
  const root = path.resolve(import.meta.dir, "..");
  const data = path.resolve(env.DATA_DIR || path.join(root, "var/data"));
  const shared = path.resolve(env.SHARED_DIR || path.join(root, "var/shared"));
  const publicUrl = (env.PUBLIC_URL || "http://localhost:8787").replace(/\/+$/, "");
  const esplora = list(env.ESPLORA_URLS);
  if (!esplora.length && network !== "regtest") esplora.push(...ESPLORA[network]);

  const feeAddress = env.FEE_ADDRESS?.trim() || null;
  const engineId = env[`ENGINE_ID_${network.toUpperCase()}`]?.trim() || null;
  let feeAddressOk = false;
  if (feeAddress)
    try {
      addressToScript(feeAddress, network);
      feeAddressOk = true;
    } catch {
      /* not valid on this network */
    }
  // Why the chain part is off. Null: it is on.
  let chainOff: string | null = null;
  if (network === "mainnet" && env.MAINNET_ENABLE !== "1") chainOff = "Etching on Bitcoin mainnet is not open yet.";
  else if (!feeAddressOk) chainOff = "Etching is not open yet. The service fee address is not set.";
  // A quote also needs the engine. Jobs that run already do not.
  const quoteOff = chainOff ?? (engineId && /^[0-9a-f]{64}i\d{1,4}$/.test(engineId) ? null : "Etching is not open yet. The engine is not on this network.");

  const ordUrl = (env.ORD_URL || ORD[network]).replace(/\/+$/, "");
  const explorerUrl = (env.EXPLORER_URL || EXPLORER[network]).replace(/\/+$/, "");

  return {
    /** Where a person can look at an inscription. Without an ordinals site it is the reveal transaction. */
    inscriptionUrl: (id: string) => (network === "testnet4" && ordUrl === ORD.testnet4 ? `${explorerUrl}/tx/${id.slice(0, 64)}` : `${ordUrl}/inscription/${id}`),
    network, chainOff, quoteOff, feeAddress, engineId, esplora, publicUrl, data, shared,
    port: num(env.PORT, 8787),
    host: env.HOST || "127.0.0.1",
    webDist: path.resolve(env.WEB_DIST || path.join(root, "../web/dist")),
    ordUrl, explorerUrl,
    trustedProxies: list(env.TRUSTED_PROXIES),
    adminToken: env.ADMIN_TOKEN?.trim() || null,
    feeTier: (["fast", "medium", "slow", "economy"].includes(env.FEE_TIER ?? "") ? env.FEE_TIER : "medium") as "fast" | "medium" | "slow" | "economy",
    minFeeRate: num(env.MIN_FEE_RATE, 1),
    liveFees: env.LIVE_FEES === "1",
    maxUpload: num(env.MAX_UPLOAD_MB, 130) * 1e6,
    maxEtch: num(env.MAX_ETCH_MB, 12) * 1e6,
    diskLimit: num(env.DISK_LIMIT_MB, 4000) * 1e6,
    queueMax: num(env.QUEUE_MAX, 20),
    uploadsPerHour: num(env.UPLOADS_PER_HOUR, 8),
    unpaidHours: num(env.UNPAID_HOURS, 48),
    quoteMinutes: num(env.QUOTE_MINUTES, 30),
    tickMs: num(env.TICK_SECONDS, 20) * 1000,
    tokenMint: env.TOKEN_MINT?.trim() || null,
    solanaRpc: env.SOLANA_RPC?.trim() || null,
    holderMin: num(env.HOLDER_MIN, 1_000_000),
    solPay: network === "mainnet" && env.SOL_PAY_ENABLE === "1", // see docs/PAY-WITH-SOL.md
  };
}
