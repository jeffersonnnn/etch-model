// The real quote(), for a file of any size. This module brings @etch/btc, so the home page loads it only near the price section.
import { payAddressOfTest, quote } from "../../../scripts/bird-quote";
export const sizesFor = (bytes: number) => quote(Math.max(1, Math.round(bytes)), payAddressOfTest);
