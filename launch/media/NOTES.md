# Launch media

Made on 2026-12-17 from the live testnet4 site, the testnet4 chain and files in this repo. Design: `design/f`, "The Note".

## Final values: one command
1. Fill in `vars.js`. Put the final bird live on the site first, because the GIFs record the live page.
2. If the bird file changed, run `node launch/video/tools/build-data.mjs 15 4` first (picture 13 uses that data).
3. Run `node launch/media/make.mjs`. It makes each file that has its values. `node launch/media/make.mjs 01 18` makes only these.
4. Look at each new file. Compare the numbers with `posts.md`.

Without `birdBytes` and `mainnetBlock`, files 01 and 18 go to `drafts/`.

| File | State | Needs |
|---|---|---|
| 02, 06, 08, 15, 17 (PNG) | Done | Nothing |
| 13 (PNG) | Done again for mainnet | Nothing |
| 03, 07, 10, 14 (MP4, no sound) | Done | Nothing |
| 09 (GIF), 20 (MP4) | Done again from etchamodel.xyz | Nothing |
| 01, 18 (GIF) | Draft made, command tested | `mainnetBlock`. `node launch/video/tools/finish.mjs` fills it in and makes them |
| 05 (GIF) | Script tested on a job with one piece | `etchId` of a complete job with 3 pieces. Run it at each change of state |
| 11 (GIF) | Done | Nothing |
| 16 (GIF) | Script written, not tested | `refundFile`, and `--send` for the last picture |
| 04, 12, 19 | Not made | The owner decides about the paid service |

`pageLink` is in `vars.js`, but no picture uses it. It goes into the posts.

## Sources
| File | Source |
|---|---|
| 02, 15 | Live model a8b39c4b03ba1c04568824745c1440ca: its squares and its two samples, not changed |
| 03 | Real captures of the upload, the press lines, the squares and the test run. Waits are cut. The upload and the finished run are two uploads of the same file |
| 06 | Sizes and blocks from `packages/btc/work/bird1.log` and the chain. Explorer: mempool.emzy.de, two crops of one page |
| 07 | Eight word pieces of stories260K. Start: weights in `stories260K.bin`. End: integers and steps in the 127,709-byte file |
| 08 | Live quote. The name and the text are as long as necessary to give the 43,192 sats of the posts |
| 10 | A throwaway testnet4 job, not paid. Its quote is 43,195 sats, because the name is different |
| 09 | Live capture of etchamodel.xyz with the final bird |
| 11 | A real run of nickypro/tinyllama-15M (MIT) on etchamodel.xyz, model 54096878945767f1fa042c3f08aed6f4: 30,389,560 to 3,812,400 bytes, 2.01 bits, +3.9% on held-out text. The wait before the last card is cut |
| 13 | The 12,499 bytes read from the witness of ce1b55f4...b03 (mainnet block 980,555), the same as `packages/btc/work/engine-mainnet.js` |
| 14 | A real 3 in the tensor 0.gate. The five costs come from the coder (`src/data.py`) |
| 20 | The upload box of etchamodel.xyz and its real answer to a file with the name model.pt (`cap-box.mjs`) |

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

## Open points (2026-12-17)
- 01 and 18 wait for the block of the bird.
- 11: an earlier press run gave 3,781,061 bytes, 1.99 bits and +4.7% on the tuning text. The live run gave other numbers, and the GIF shows the live run.
- 02 has the label "testnet4 site", but post 02 says "our live site". The run was on the testnet4 site. 03 and 10 have the same kind of label.
- The mainnet press refused a new upload of stories260K.bin (held-out quality limit). The 127,709-byte result in 02, 03, 07, 08, 14 and 15 is from the run before it.
- The alt text of post 20 speaks of two trays. The video has one upload box.
- 10 does not show the newer recovery file, because that needs a paid job.
- 17 is from the first run. The new token page was in a transition when the script took the picture.
