import { schnorr } from "@noble/curves/secp256k1.js";
import { taprootTweakPrivKey, taprootTweakPubkey } from "@scure/btc-signer/utils.js";
import { scriptToAddress, type Network } from "./network";
import { bytesToHex, concatBytes, hexToBytes, sighash, type Tx, type TxOut } from "./tx";

export const newKey = (): string => bytesToHex(schnorr.utils.randomSecretKey());
export const xonlyOf = (key: string): string => bytesToHex(schnorr.getPublicKey(hexToBytes(key)));

const EMPTY = new Uint8Array();
/** P2TR script for an internal key and an optional single leaf. */
export function p2trScript(xonly: string, leafHash?: string): { script: Uint8Array; controlBlock: Uint8Array } {
  const internal = hexToBytes(xonly);
  const [out, parity] = taprootTweakPubkey(internal, leafHash ? hexToBytes(leafHash) : EMPTY);
  return { script: concatBytes(Uint8Array.of(0x51, 0x20), out), controlBlock: concatBytes(Uint8Array.of(0xc0 | parity), internal) };
}
export const payAddressOf = (xonly: string, network: Network) => scriptToAddress(p2trScript(xonly).script, network);

export type Signer = { leafHash?: string; script?: Uint8Array };
/**
 * Signs one input. With `script`: an envelope (script path) spend. Without it: a key path spend, where
 * `leafHash` is the tweak of a commit output that is not revealed.
 */
export function signInput(tx: Tx, index: number, prevouts: TxOut[], key: string, s: Signer = {}): void {
  const priv = hexToBytes(key);
  if (s.script) {
    if (!s.leafHash) throw new Error("leafHash is necessary with a script");
    const msg = sighash(tx, index, prevouts, hexToBytes(s.leafHash));
    tx.inputs[index]!.witness = [schnorr.sign(msg, priv), s.script, p2trScript(xonlyOf(key), s.leafHash).controlBlock];
  } else {
    const tweaked = taprootTweakPrivKey(priv, s.leafHash ? hexToBytes(s.leafHash) : EMPTY);
    tx.inputs[index]!.witness = [schnorr.sign(sighash(tx, index, prevouts), tweaked)];
  }
}
export const verifySig = (sig: Uint8Array, msg: Uint8Array, xonly: Uint8Array): boolean => {
  try {
    return schnorr.verify(sig, msg, xonly);
  } catch {
    return false;
  }
};
