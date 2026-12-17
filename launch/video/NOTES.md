# Launch video: "Small Bird"

31 seconds (30.9), 60 frames a second, with music and effects, no voice. Wide 1920x1080 and tall 1080x1350.

**The one claim:** you can put an AI model on Bitcoin and run it in a browser.

## After the mainnet write: one command
Run `node launch/video/tools/finish.mjs`. It stops if a part of the bird has no height. Then it fills in the words, renders both sizes (master and a file under 10 MB) and makes the GIFs 01 and 18.
`film/data.js` already has the final bird (94,915 bytes, seeds 23 and 20).

## Change the words by hand
1. Open `film/words.js`. Fill in `block`, `bytes` and `cost`. Set `live` to `"mainnet"`.
2. If `bird.etch` changed, copy it to `design/shared/` and run `node tools/build-data.mjs 15 4`. This makes new numbers, hashes and stories.
   Read the two stories in the output. Other seeds: `node tools/build-data.mjs list`.
3. Run `tools/render.sh wide $PWD/renders/<new name>.mp4 -q looks -f 60`, then the same with `tall`. Use a new file name each time.
4. Make the upload file: `ffmpeg -i <new>.mp4 -c:v libx264 -crf 21 -maxrate 14M -bufsize 24M -pix_fmt yuv420p -c:a copy -movflags +faststart <new>-x.mp4`.
5. Look at the last card in the new file.

The script takes `/tmp/etch-browser.lock`, uses one worker and low memory mode, and gives the lock back.

## Three directions
| Direction | Result |
|---|---|
| **One plate, never cut.** The camera stays on the same engraving. It goes into the ink, down the sheet and back out of a browser | **Kept.** Only this product can have this film, because its weights draw the picture |
| The printing office. A 3D press, stacks of notes, hands of light | Cut. The press is not the product, and it needs new 3D work |
| The long ledger. Only type and numbers, the bird comes at the end | Cut. The bird is the reason to look, so it can not wait |

Signature move: the loupe on the breast of the bird grows until the whole frame is the integers of the file.

## Beats (music bar = 1.74 s)
| Video time | Picture | Words |
|---|---|---|
| 0.0 to 4.5 | The bird prints a story, one word for each opening of the beak | This bird is an AI model. |
| 4.5 to 9.3 | Loupe, small pull back, dive into the numbers | Its ink is numbers. |
| 9.3 to 12.1 | Pull out, press together, snap into 20 plates | Cut it into pieces. |
| 12.1 to 18.8 | Down to a blue sheet. The eye is cut first, then one box for each sixteenth note | Write each piece into a Bitcoin block. |
| 18.8 to 22.9 | Pieces land on their orange proofs. Piece 13 is refused and replaced | Read them back. Check every hash. One wrong byte and it will not run. |
| 22.9 to 26.5 | The page was in a browser. The bird writes again | It runs in your browser. |
| 26.5 to 30.9 | Negative plate | Put your AI model on Bitcoin. etchamodel.xyz |

## Lasseter's principles: where each one is
| Principle | Place in the film |
|---|---|
| Squash and stretch | Plates get longer in the fall and flat on the box. The bird squashes on the chord at 22.9 s. The button gives under the click |
| Timing | Three slow cuts, then 17 quick ones. The heavy, wrong plate falls slower than the light, good ones land |
| Anticipation | The camera pulls back before the dive. The plates press together before they snap apart. The wrong plate draws back before it falls |
| Staging | One action at a time. The eye of the bird is cut first. Pieces come from under the headline, not over it |
| Follow through and overlapping action | Plates swing after the snap. The head rings after it stops. Each tick comes after its plate |
| Straight ahead and pose to pose | Straight ahead: the burin follows the real order of the lines. Pose to pose: portrait, plates, sheet, portrait, window |
| Slow in and slow out | All camera moves and sheet moves |
| Arcs | Plates fly and turn on arcs. The pointer has a different ease for x and y |
| Exaggeration | The beak opens more than on the page. The wrong plate shakes and gets a big stamp |
| Secondary action | Blinks, the look down at the loupe, the curl of metal at the burin, the wave of ink in the breast |
| Appeal | A small round bird with a bright eye. It tips its head at the end |

## Approved figures (nothing else is on the screen)
| Figure | Source |
|---|---|
| 260,032 parameters | `design/shared/facts.js`, stories260K |
| Integers in the ink | `design/shared/bird.etch`, as the page shows them |
| 20 pieces | An example, and the film says "An example with 20 pieces". Small Bird itself is one piece |
| 20 hashes, and the wrong one | Real SHA-256 sums of 20 slices of `bird.etch`. The wrong one has one changed bit in slice 13 |
| Block 980,563, 94,915 bytes, $7.08 | The live site and blockstream.info for the piece. 15,633 sats, paid by the owner |
| The two stories | Real output of the model: temperature 0.35, top-p 0.9, seeds 23 and 20 |

The browser in the film is a drawing of the new page with the real labels. The model page on the live site can look different.
Compare it with the live page before you post.

## Sound and licences
| Item | Source | Licence |
|---|---|---|
| Bach, Goldberg Variation 1, second half (85.4 s to the end) | Kimiko Ishizaka, Open Goldberg Variations, archive.org/details/cassetteur-open-goldberg-v1 | CC0 1.0 |
| Cards, soft hits, wood, click | Kenney (kenney.nl), copied from the local `brag` skill | CC0 1.0 |
| Chonburi, Libre Franklin | Fontsource 5, same files as `design/f` | SIL Open Font License |
| GSAP 3.12.5 | gsap.com | GSAP standard licence, no cost |

`tools/build-audio.mjs` makes the mix and measures it.

## Files
`film/` is the HyperFrames project. `film-tall/` is made from it by `tools/build-pages.mjs`, so do not edit it.
`film/engrave.js` comes from `design/f/scene.js`. The shaders and the plate are the same, and the film clock replaces the page clock.

## Delivered for mainnet (2026-12-17)
`launch-wide-v3-10mb.mp4` (9.5 MB) and `launch-tall-v3-10mb.mp4` (9.4 MB), with the masters `launch-*-v3.mp4`. Last card: block 980,563, 94,915 bytes for $7.08 (read from the live site). -14.1 LUFS, -1.8 dBTP. Frames checked at 6 times in both.
"$7.08" is what the bird cost. It is not today's price.

## First delivery, testnet4 (do not post)
| File in `renders/` | Use |
|---|---|
| `launch-wide-v2-x.mp4` (50 MB), `launch-tall-v2-x.mp4` (38 MB) | Upload to X |
| `launch-wide-v2.mp4`, `launch-tall-v2.mp4` | Masters |
| `poster-wide-v2.png` | Cover picture |

Checked: frames of both upload files at 18 times, -14.0 LUFS, -1.9 dBTP, HyperFrames check with no errors. I measured the sound, but I did not hear it.
The files are larger than the 10 MB of the launch kit, because thin lines need many bits.

## Demo video (`demo/`, 59.5 s, 1920x1080, 30 frames a second)
Source: `demo/` (HyperFrames), the recordings in `demo/assets/cap/` (not in git), `tools/build-demo-audio.mjs`, `tools/render-demo.sh`. The recorder is `../media/src/cap-demo.mjs`.

Three directions: **the live page as a sheet in a press window (kept)**, a hand and a phone on a desk (cut, it needs a set that is not the product), only type and numbers (cut, a demo must show the product).
Signature move: one orange piece hops from box to box on the rail, one hop for each step.

| Lasseter principle | Place in the demo |
|---|---|
| Squash and stretch | The orange piece gets long in the hop and flat on the box. The "Time cut" stamp gets flat when it lands |
| Timing | Light piece: a quick hop. Heavy end plate: a slow rise |
| Anticipation | The piece goes down before it jumps. The pointer stops before it presses |
| Staging | One control fills the window. One caption for each step |
| Follow through and overlapping action | The window rings after each new sheet. The caption words come one after another, then the small line |
| Straight ahead and pose to pose | The page recordings are straight ahead. The camera goes from pose to pose |
| Slow in and slow out | All camera moves, sheet moves and scrolls |
| Arcs | The pointer and the hop |
| Exaggeration | The stamp starts at almost two times its size |
| Secondary action | The window gives a little under each click. The bird blinks and opens its beak on the last card |
| Appeal | The same paper, two inks and bird as the launch film |

Figures: all from the recordings (1,056,540, 94,915, 2.92 bits, 4.6%, 15,632 sats, block 980,563).
Sound: Goldberg Variation 1, second half with its repeat (57.35 s to the end), and the same Kenney effects. Both CC0. Measured: -14.1 LUFS, -1.4 dBTP. I did not hear it.
