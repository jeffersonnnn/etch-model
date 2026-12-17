// The fee address and the engine of each network, fixed when the site is built. The server can not change them.
// scripts/build.ts reads ETCH_PIN_FEE_ADDRESS_<NETWORK> and ETCH_PIN_ENGINE_<NETWORK>, for example ETCH_PIN_ENGINE_MAINNET.
import { addressToScript, type Network } from "@etch/btc";

export type Pin = { feeAddress: string; engine: string };
export type Pins = Partial<Record<Network, Pin>>;
const NETWORKS: Network[] = ["mainnet", "testnet4", "signet", "regtest"];

/** Throws when a pin is not complete or not valid. Then there is no build. */
export function readPins(env: Record<string, string | undefined>): Pins {
  const out: Pins = {};
  for (const n of NETWORKS) {
    const feeAddress = env[`ETCH_PIN_FEE_ADDRESS_${n.toUpperCase()}`]?.trim();
    const engine = env[`ETCH_PIN_ENGINE_${n.toUpperCase()}`]?.trim();
    if (!feeAddress && !engine) continue;
    if (!feeAddress || !engine) throw new Error(`${n}: set both the pinned fee address and the pinned engine`);
    addressToScript(feeAddress, n);
    if (!/^[0-9a-f]{64}i\d{1,4}$/.test(engine)) throw new Error(`${n}: the pinned engine is not an inscription id`);
    out[n] = { feeAddress, engine };
  }
  return out;
}
declare const ETCH_PINS: Pins; // the build fills it in
export const PINS: Pins = typeof ETCH_PINS === "undefined" ? {} : ETCH_PINS;
