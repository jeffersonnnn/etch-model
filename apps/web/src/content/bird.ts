// The model on the home page. `scripts/build.ts` reads the size of public/bird.etch and fills in BIRD.
import type { Sizes } from "../lib/price";
export type Bird = { bytes: number; params: number; bytesBefore: number; sizes: Sizes };
declare const BIRD: Bird;
export const bird = (): Bird => BIRD;
