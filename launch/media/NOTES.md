# Launch media

Made on 2026-12-17 from etchamodel.xyz, the Bitcoin chain and files in this repo. Design: `design/f`, "The Note".

## Final values: one command
1. Fill in `vars.js`. Put the final bird live on the site first, because the GIFs record the live page.
2. If the bird file changed, run `node launch/video/tools/build-data.mjs 15 4` first (picture 13 uses that data).
3. Run `node launch/media/make.mjs`. It makes each file that has its values. `node launch/media/make.mjs 01 18` makes only these.
4. Look at each new file. Compare the numbers with `posts.md`.

All pictures use mainnet facts only. Files 06, 12 and 16 are dropped.

## Sources
| File | Source |
|---|---|
| 01, 09, 18 (GIF) | Live captures of etchamodel.xyz |
| 02 (PNG) | The real squares of Small Bird on the mainnet report page, to scale by area |
| 03 (MP4) | The upload box and the run of nickypro/tinyllama-15M on etchamodel.xyz (`cap-main.mjs`). The three file cards are drawn. The model came from a Hugging Face link. Waits are cut |
| 04, 19 (PNG) | Drawings in `stills.html`. 04 uses the robin of the site |
| 05 (GIF) | The real boxes of Small Bird (`cap-main.mjs`, `gif05.mjs`). The order of the fills is an animation, and the picture says so |
| 07 (MP4) | Real weights of tinyllama-15M, and the integers and steps in its mainnet press file (`data-15m.py`) |
| 08 (PNG) | The receipt of Small Bird, 17 December, drawn in `stills.html` |
| 10 (MP4) | The price and the amount come from a mainnet job that was not paid (`cap/demo`). Its total is 15,632 sats, 1 less than Small Bird, because the name is different. The file step and the recovery page are captures of the same screens from the first run, and they show no network or number |
| 11 (GIF) | A real run of nickypro/tinyllama-15M on etchamodel.xyz |
| 13 (PNG) | The 12,499 bytes of the engine, the same as `packages/btc/work/engine-mainnet.js` |
| 14 (MP4) | A real 3 in the tensor 0.gate of Small Bird. The five costs come from the coder |
| 15 (PNG) | The two samples in `packages/press/work/bird_g1.json`, not changed |
| 17 (PNG) | The live token page with the contract address (`cap-token.mjs`) |
| 20 (MP4) | The upload box of etchamodel.xyz and its real answer to model.pt |

## Motion
Three directions were possible: the engraving as the stage, the live page as the stage, only type. I kept the live page with paper objects that have weight, and engraved marks for 07 and 14. Signature move: a thing falls on the paper and gets flat.

| Lasseter principle | Where |
|---|---|
| Squash and stretch | Files on the upload box (03, 20), the 3 at each question (14), the recovery stub (10) |
| Timing | The .safetensors card is heavy and falls slowly, the .bin card is light (20). The large square is heavy (03) |
| Anticipation | Cards lift before they sink (03, 20). Marks pull back before they snap (07). The square grows before it shrinks (03) |
| Staging | One action at a time, under one caption |
| Follow through, overlapping action | The box gives after each landing. Rows and bars move one after another (07, 14) |
| Straight ahead and pose to pose | 09 and 01 are recorded straight ahead. The questions in 14 are poses |
| Slow in and slow out | All camera, square and bar moves |
| Arcs | The .pt card (20), the pointer, the 3 and the bars (14), the stub (10) |
| Exaggeration | The .pt card turns and leaves the frame (20). Bar lengths in 14 keep the true ratio |
| Secondary action | Captions swing in, zero rings open after the snap (07) |
| Appeal | Paper, two inks, one loud orange object in each shot |

## Render one file again
`src/render.sh 07 07-a-step-for-each-weight` takes the browser lock, uses one worker and gives the lock back. `python3 src/pages.py` writes the pages of 03, 10 and 20. `node src/snap.mjs 07.html 0,5,10 out.png` gives a quick look.

Licences: Chonburi and Libre Franklin (SIL OFL), GSAP (standard licence, no cost). No music.
