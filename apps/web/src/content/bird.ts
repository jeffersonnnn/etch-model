// The model on the home page. `scripts/build.ts` reads public/bird.etch and its report, public/bird.json, and fills in BIRD.
import type { Sizes } from "../lib/price";
export type Bird = { bytes: number; params: number; /** The parameters that are in the file. */ kept: number; bytesBefore: number; sizes: Sizes };
declare const BIRD: Bird;
export const bird = (): Bird => BIRD;
