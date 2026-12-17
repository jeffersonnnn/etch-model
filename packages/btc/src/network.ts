import { Address, OutScript } from "@scure/btc-signer";

export type Network = "mainnet" | "testnet4" | "signet" | "regtest";
const PARAMS = {
  mainnet: { bech32: "bc", pubKeyHash: 0x00, scriptHash: 0x05, wif: 0x80 },
  testnet4: { bech32: "tb", pubKeyHash: 0x6f, scriptHash: 0xc4, wif: 0xef },
  signet: { bech32: "tb", pubKeyHash: 0x6f, scriptHash: 0xc4, wif: 0xef },
  regtest: { bech32: "bcrt", pubKeyHash: 0x6f, scriptHash: 0xc4, wif: 0xef },
} as const;

const params = (n: Network) => {
  const p = PARAMS[n];
  if (!p) throw new Error(`unknown network ${n}`);
  return p;
};
/** Throws when the address is not valid on this network. */
export function addressToScript(address: string, network: Network): Uint8Array {
  let decoded;
  try {
    decoded = Address(params(network)).decode(address);
  } catch {
    throw new Error(`${address} is not a valid ${network} address`);
  }
  // Anyone can spend a pay-to-anchor output, so it is never an address of the user.
  if ((decoded.type as string) === "p2a") throw new Error(`${address} is not a valid ${network} address`);
  return OutScript.encode(decoded);
}
export const scriptToAddress = (script: Uint8Array, network: Network): string => Address(params(network)).encode(OutScript.decode(script));

/** Bitcoin Core dust limit at the default dust relay fee (3 sat/vB). */
export function dustLimit(script: Uint8Array): number {
  const witnessProgram = script.length >= 4 && script.length <= 42 && (script[0] === 0 || (script[0]! >= 0x51 && script[0]! <= 0x60)) && script[1] === script.length - 2;
  return (8 + 1 + script.length + (witnessProgram ? 67 : 148)) * 3;
}
