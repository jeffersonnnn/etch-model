# Demo video: shot list and script

State: recorded and cut on 2026-12-17. The table is the first plan. "What we made" below is the film. Never record the local app.
Length 70 to 80 seconds, 1920x1080, captions on the screen, no voice. The words in **bold** are labels from `apps/web/src/content/copy.ts`.
Check them on the live page on the day.

| # | Page and action | Caption | Seconds |
|---|---|---|---|
| 1 | `/` The bird writes. Click **Write the rest** once | This model runs in the browser. Now we put another one on Bitcoin. | 6 |
| 2 | `/etch` **Upload a model**. Drop the file from a folder window | Drop a .safetensors or llama2.c .bin file. A Hugging Face link works too. | 7 |
| 3 | **Shrinking your model**. Show two or three real status lines, then cut | We drop what the model does not need and pack the rest. | 5 |
| 4 | **Read both before you pay**. Push in on **Before** and **After** | {BEFORE} in. {AFTER} out. | 7 |
| 5 | Same page. **Your original** and **The small version**, same prompt | Read both answers before you pay. | 6 |
| 6 | **Name it and say where it goes**. Type the name. Connect the wallet. **Show the full price** | Give it a name. The name stays on the chain. | 6 |
| 7 | **The full price**. Push in on the table, stop on **You pay** | You pay once: miner fee, service fee, and a buffer. What we do not use comes back. | 8 |
| 8 | **Save your recovery file first**. Download it, then choose it again for the check | Your browser makes the key. The file holds it. Keep it to yourself. | 7 |
| 9 | **Pay once**. Click **Pay with {WALLET}** and agree in the wallet | One payment. | 6 |
| 10 | **Pieces**. The boxes change from **Sent, waiting for a block** to **In block {HEIGHT}** | Each box fills when a miner puts its piece in a block. | 8 |
| 11 | **Open the model page**. The hash rows change to **Hash matches** | The page reads each piece from the chain and checks its hash. | 6 |
| 12 | Same page. Type a prompt, click **Run the model**, let it write one full sentence | The model runs on your device. | 8 |
| 13 | End card from the launch film (negative plate) | Put your AI model on Bitcoin. etchamodel.xyz | 3 |

## Before the recording
- [ ] The new design is live, and the flow passes one time from start to finish.
- [ ] Choose the network. On testnet4, keep the "This is a test network" bar in the picture. With real coins, the owner says yes first.
- [ ] Use a model of more than 395,000 bytes after the shrink, so that shot 10 has more than one box. Use a model that we may show (licence in the notes).
- [ ] Use a new browser profile, 1920x1080, no bookmarks, no other tabs, a wallet with only the demo coins.
- [ ] Hold `/tmp/etch-browser.lock` during each recording.

## Rules for the cut
- Put "Time cut" on the screen at each cut in a wait (shots 3, 9 and 10). Do not say how long a wait is.
- Take all figures in captions from the recording itself.
- Do not show the content of the recovery file, the key, a seed phrase or a wallet balance. The file name is fine.
- Do not say "first". No price promise and no partner names.
- If a step fails in the recording, report it. Do not hide it with a cut.

## Motion
Use the look of the launch film: pink paper, registration marks at the corners of the window, Chonburi captions.
Push in on one control at a time (0.5 s, slow in and slow out) and hold while it changes. Make each caption change on the click, not before it.
Music: Goldberg Variation 1, first half (0.28 s to 57 s, with its repeat), same CC0 recording, 12 dB lower than the effects of the clicks.

## What we made (2026-12-17): `renders/demo-v3-10mb.mp4`, 59.5 s
| Step | Recording | Video time |
|---|---|---|
| 1 Run the bird | etchamodel.xyz | 0 |
| 2 to 4 Sizes, both samples, run the small version | etchamodel.xyz, report ca15a134... | 6.2 |
| 5, 6 Name, full price | etchamodel.xyz, a live quote of 15,632 sats | 20.4 |
| 7 Key and recovery file | etchamodel.xyz. The button was pressed one time. Time cut | 29.9 |
| 8 Pay step | etchamodel.xyz, same job, same 15,632 sats. Not paid. The QR code and the address are covered in the page | 36.7 |
| 9, 10 Boxes, model page | Finished testnet4 job 6cf8c126..., with the test notice and a label in the window bar. Time cut | 41.0 |
| End card | The engraved bird, negative | 55.2 |

The upload and the press lines (shots 2 and 3) are not in the film: the report page opens on a finished model.
The page line 'Both were asked to continue "Once upon a time"' is wrong for this report, so the camera keeps it out of the picture (it passes in one scroll).

**Mainnet version of steps 9 and 10, when the bird is in a block:**
1. Run `PROF=<empty folder> node launch/media/src/cap-demo.mjs boxes model`. Copy `boxes.mp4` and `model.mp4` to `demo/assets/cap/`.
2. In `demo/words.js`, set `live` to `"mainnet"`. In `demo/index.html`, change `tboxes.mp4` to `boxes.mp4` and `tmodel.mp4` to `model.mp4`.
3. Set `data-media-start` of the two model clips from the marks in `model.json`. Check the camera frames in `demo/demo.js` with `npx hyperframes snapshot`.
4. Run `tools/render-demo.sh <new name>`.
