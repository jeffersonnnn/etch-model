# Batch 2, posts 21 to 40

Made on 17 December 2026. `queue.json` has the order. `python3 src/posts.py` writes `queue/` and `queue.json` from `src/texts.py` and checks each text. Add `--copy` to copy the batch to the Desktop.

## Make a file again
| What | Command (in `src/`) |
|---|---|
| Images | `node stills.mjs 23 28` |
| Pages of the GIFs and videos | `python3 pages.py` |
| GIFs | `node gif.mjs 22 24` |
| Videos | `./render.sh 26 26-check-it-yourself` |
| Captures of the live run (21) | `node cap-run.mjs start`, then `node cap-run.mjs ready` when the press is done |

All of them take `/tmp/etch-browser.lock` and give it back.

## Facts and sources
| Post | Source |
|---|---|
| 21 | A real run of Maykeye/TinyLLama-v0 (Apache 2.0) on etchamodel.xyz on 17 December. The waits are cut |
| 22, 24, 27, 29 | Output of `models/small-bird.etch` with `packages/engine`, temperature 0.6, top-p 0.9. Each prompt, seed and full text is in `src/stories.json`: red hat seed 7, cat seed 3, rain seed 4, "Once there was" seed 5. The posts quote parts and change no word |
| 25 | nickypro/tinyllama-15M and Maykeye/TinyLLama-v0 ran on the live site. vijaymohan/gpt2-tinystories-from-scratch-10m ran in our press, and the live site accepted the link |
| 26 | The raw transaction from blockstream.info, read with `packages/btc`: 94,915 bytes, SHA-256 0a797700...07d90c95. The list (526 bytes) has the same hash |
| 28, 30 | `quote()` in `packages/btc/src/quote.ts` at 1 sat/vB (and 2 and 0.4 where the text says so). It gives exactly 15,633 for Small Bird at 0.4 |
| 31 | 3 inscriptions of 546 sats, sizes from the chain |
| 32 | A browser that could open only the page, the engine and the model, read back from raw transactions. It made 3 requests and no other |
| 34 | `apps/server/src/holders.ts` |
| 36 | `press()` in `packages/press/etchpress/cli.py` refuses a model that does not predict English text |
| 38 | A test model that we trained on a laptop and put through `packages/press` |
| 39 | Our press, not etched |

## Motion
Three directions were possible: the engraving as the stage, the live page as the stage, paper objects with weight. I kept the paper objects, the signature of batch 1: a thing falls on the paper and gets flat. The live page is the stage in 21 only.

| Lasseter principle | Where |
|---|---|
| Squash and stretch | Every card that lands (21 to 37), the two letters (35), the characters (37) |
| Timing | Heavy things fall slower: the last card in 24 and 27, the word in 29 |
| Anticipation | The roll leans back before it rolls (39), the stamp stops and lifts (35), the files bend the block before they jump (32) |
| Staging | One action under one caption |
| Follow through, overlapping action | Cards that lie there jump when a new one lands (24, 27). The needle passes its mark and comes back (30) |
| Straight ahead and pose to pose | The text of the robin is straight ahead (22, 32). The characters are poses (37) |
| Slow in and slow out | The sign, the roll and the needle |
| Arcs | The two letters (35), the pointer (21), the sign on its ropes (32) |
| Exaggeration | The word "helpwinins" (29) |
| Secondary action | The robin looks up and blinks when the hat lands (22), rain (27) |
| Appeal | Paper, two inks, one orange object in each shot |

The videos have no sound, the same as batch 1. Fonts: Chonburi and Libre Franklin (SIL OFL). GSAP: standard licence.
