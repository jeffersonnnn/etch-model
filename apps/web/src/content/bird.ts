// The model on the home page. `scripts/build.ts` reads public/bird.etch and its report, public/bird.json, and fills in BIRD.
import type { Sizes } from "../lib/price";
export type Bird = { bytes: number; params: number; /** The parameters that are in the file. */ kept: number; bytesBefore: number; sizes: Sizes };
declare const BIRD: Bird;
export const bird = (): Bird => BIRD;
/** The same file on Bitcoin mainnet: the etch id on our site. The first screen reads it back from the chain and compares the bytes. */
export const ETCHED = { network: "mainnet", etchId: "7c4656986cacc74a935b1504c6a5d9c9" } as const;
