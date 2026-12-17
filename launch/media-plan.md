# Media plan

One file for each post, plus the launch video and the demo video. 6 images, 6 GIFs, 5 motion videos, 3 presenter videos.

## Rules for every file

1. Take product pictures from the live site at etchamodel.xyz. Do not use the local app, `fake-backend.ts` or a mock.
2. Use real data. If a number on screen differs from the post, correct the post or record again.
3. Use the brand: blue #14227f, orange #ff5a1c, paper #f5ccd0, form #fff1f1, Chonburi and Libre Franklin. Take the mark from `apps/web/public/mark.svg` and the engraved bird from the live first page.
4. Never show a private key, the inside of a recovery file, a wallet balance, a seed phrase or a browser profile name.
5. Crop the test network notice only when the picture is from mainnet. A testnet4 picture must say "testnet4".
6. When a wait is cut, cut it with a plain jump. Do not show a timer, a clock or a time claim.
7. Do not put a price in dollars, a token chart or another project's logo on screen.
8. Burn captions into every video that has speech. Keep text inside the middle 90% of the frame.

| Type | Spec |
|---|---|
| Image | PNG, under 5 MB, made at 2x and scaled down |
| GIF | 6 s or less, 720 px wide or less, under 15 MB, loops without a jump, ffmpeg `palettegen` and `paletteuse` |
| Motion video | MP4 H.264, 6 to 30 s, `-crf 23`, under 10 MB, reads without sound |
| Presenter video | MP4 H.264, 1080x1350, 30 to 75 s, captions, under 10 MB |

**Motion:** load `launch-motion` and `hyperframes` before the storyboard. Use Lasseter's principles as each brief says, and pass the `launch-motion` gates.

## Overview

| Post | File | Type | Live source | Can be made |
|---|---|---|---|---|
| Launch | `launch/video/launch.mp4` | launch video | etchamodel.xyz, etchamodel.xyz/m/ of the bird | after mainnet |
| Pinned | `launch/video/demo.mp4` | demo video | etchamodel.xyz/etch to etchamodel.xyz/m/ | after mainnet |
| 01 | `launch/media/01-small-bird.gif` | GIF | first screen | after the final bird |
| 02 | `launch/media/02-eight-times-smaller.png` | image | etchamodel.xyz/etch?model= of stories260K | now |
| 03 | `launch/media/03-upload-a-model.mp4` | motion | etchamodel.xyz/etch | now, record again if the notice must go |
| 04 | `launch/media/04-why-we-built-it.mp4` | presenter | first page | after the owner's yes on cost |
| 05 | `launch/media/05-one-box-per-piece.gif` | GIF | etchamodel.xyz/etch/ of a 3-piece job | when that job is complete |
| 06 | `launch/media/06-testnet-proof.png` | image | testnet4 explorer, block 166,863 | now |
| 07 | `launch/media/07-a-step-for-each-weight.mp4` | motion | integers from a real `.etch` file | now |
| 08 | `launch/media/08-the-full-price.png` | image | price table of etchamodel.xyz/etch | now |
| 09 | `launch/media/09-one-wrong-byte.gif` | GIF | first page, section `check` | now |
| 10 | `launch/media/10-recovery-file.mp4` | motion | etchamodel.xyz/etch/ file step | now |
| 11 | `launch/media/11-hugging-face-link.gif` | GIF | etchamodel.xyz/etch | when [HF_EXAMPLE] is chosen |
| 12 | `launch/media/12-full-walkthrough.mp4` | presenter | the full flow | after mainnet |
| 13 | `launch/media/13-the-engine.png` | image | engine inscription on testnet4 | now |
| 14 | `launch/media/14-yes-or-no.mp4` | motion | integers from a real `.etch` file | now |
| 15 | `launch/media/15-the-quality-limit.png` | image | samples of etchamodel.xyz/etch?model= | now |
| 16 | `launch/media/16-take-your-coins-back.gif` | GIF | etchamodel.xyz/recover | after a real testnet4 refund |
| 17 | `launch/media/17-etch-token.png` | image | etchamodel.xyz/token | now |
| 18 | `launch/media/18-where-the-bird-came-from.gif` | GIF | first screen | after the final bird |
| 19 | `launch/media/19-you-hold-the-key.mp4` | presenter | file step and pay step | after the owner's yes on cost |
| 20 | `launch/media/20-what-fits.mp4` | motion | upload box and its refusals | now |

## Videos for the launch and pinned posts

### Launch: `launch/video/launch.mp4` (1920x1080, 25 to 30 s)

- **Must show:** the engraved bird, the real bird page on mainnet, and the real block height [MAINNET_BLOCK].
- **Shots:** (1) The bird writes "Once there was a small bird who" and goes on. (2) The engraving separates into numbered tiles. (3) A burin cuts each tile into a block. (4) One tile is wrong and is refused, then the right one lands. (5) The tiles join and the live model page runs. (6) The mark, the name and etchamodel.xyz.
- **On-screen text:** "A language model in 94,915 bytes", "Written to Bitcoin", "Checked in your browser", "Etch a Model".
- **Data:** the bird fits in one piece. Say "A larger model, in 20 pieces" while the tiles are on screen, as the film on the site does.
- **Principles:** anticipation (the burin lifts before it cuts), staging (one tile moves at a time), overlapping action (tiles settle one after another), arcs (tile paths), slow in and slow out.

### Pinned: `launch/video/demo.mp4` (1920x1080, 45 to 75 s)

- **Must show:** one real mainnet job, from the upload to the model page, in the order of the ten steps in post 12.
- **Shots:** upload, press lines, sizes and samples, details, price table, recovery file check, payment, boxes, model page, a story.
- **On-screen text:** one short caption for each step, in the words of the button on screen.
- **Check:** the amount in the price step and the amount in the pay step are equal. The wallet window is not in the picture.

## Images

### 02: `02-eight-times-smaller.png` (1600x900)

- **Source:** the compare section ("Read both before you pay") of the stories260K run on the live site. Capture the two squares, which are true to scale by area.
- **Layout:** the two squares on paper #f5ccd0, the large one on the left. Under them "1,056,540 bytes" and "127,709 bytes" in Chonburi.
- **Text:** "stories260K, before and after the press". Small line: "8.3 times smaller".
- **Check:** the side of the small square is 34.8% of the side of the large one.

### 06: `06-testnet-proof.png` (1600x900)

- **Source:** mempool.space/testnet4, transaction `f582ea87949483526a09412c6323bc7a3eb17dcafc134d2abb4c042f0e71f9ff`, confirmed in block 166,863.
- **Layout:** a four-row card on the left: Engine 12,053 bytes, Model 155,946 bytes, List, Page. Each row ends with "block 166,863". The explorer capture is on the right.
- **Text:** "testnet4, block 166,863" and "Read back, byte for byte the same".
- **Check:** the height and the transaction ID are readable in the capture.

### 08: `08-the-full-price.png` (1080x1350)

- **Source:** the price table on etchamodel.xyz/etch for the 127,709-byte model at 1 sat/vB on testnet4. Capture the element `.receipt` at 2x.
- **Layout:** the table fills the width, with the mark above it. Hide the US dollar column by a crop, because the rate moves.
- **Data:** miner fee 33,242, service fee 4,987, stays on your inscriptions 1,638, buffer 3,325, total 43,192.
- **Text:** "One price, paid once. This quote is from testnet4."
- **Check:** the rows add up to the total. If the new quote has other numbers, change post 08 and post 17 too.

### 13: `13-the-engine.png` (1600x900)

- **Source:** the engine inscription on a testnet4 ordinals explorer, ID `1dd6294bab883cb7ae131f2d06106c175cdbe8ede43856d7a022c5d393f30439i0`. Use its text, not the source file in the repository.
- **Layout:** the complete 12,053 characters in small type as one block that fades into the engraved bird. "12,053 bytes" is large in Chonburi.
- **Text:** "The whole engine". Small line: "testnet4, block 166,863".
- **Check:** the byte count of the downloaded inscription is 12,053.

### 15: `15-the-quality-limit.png` (1600x900)

- **Source:** the two samples of the stories260K run on the live compare page (`.samples`). Copy them exactly, with their mistakes.
- **Layout:** two columns, "Your original" and "The small version", both from "Once upon a time".
- **Text:** "1,056,540 bytes" over the left column and "127,709 bytes" over the right one. Small line: "Prediction error may rise by 5% at most".
- **Check:** do not choose between runs to get a better sample. Use the one that the press reported.

### 17: `17-etch-token.png` (1600x900)

- **Source:** etchamodel.xyz/token before the launch of the token.
- **Layout:** the two benefits and the line "Contract address: not live yet", with the engraved bird in its ring from the first page, section `token`.
- **Text:** only the text of the page.
- **Check:** no address, no price, no chart, and no logo of pump.fun or PINO. Make the image again when the address is live.

## GIFs

### 01: `01-small-bird.gif` (720x720)

- **Source:** the first screen of the live site, final bird file, prompt "Once there was a small bird who".
- **Action:** the button "Write the rest" is pressed, the words arrive, and the lines of the engraving swell with each word.
- **Loop:** hold the finished sentence, then fade to the prompt.
- **Check:** the speed is the real speed. The sentence is real model output.

### 05: `05-one-box-per-piece.gif` (720x720)

- **Source:** etchamodel.xyz/etch/ of a real job with 3 pieces. Capture the boxes each time a state changes.
- **Action:** 5 boxes go from "Not sent" to "Sent, waiting for a block" to "In block" with the real height. The list and the page are last.
- **Text:** only the labels of the page.
- **Check:** the captured order is the real order. No time is on screen.

### 09: `09-one-wrong-byte.gif` (720x720)

- **Source:** the first page, section `check`, button "Change one byte".
- **Action:** press the button. One tile changes, the hash in "Downloaded" no longer matches "On the list", and the line "Piece ... is wrong, so the model will not run" appears. Press "Put the byte back".
- **Loop:** the state after "Put the byte back" is the first frame.
- **Check:** both hashes are readable at phone size. If they are not, crop to the hash rows.

### 11: `11-hugging-face-link.gif` (720x405)

- **Source:** etchamodel.xyz/etch with the link of [HF_EXAMPLE].
- **Action:** paste the link, press "Fetch it", and show "Downloading the model from Hugging Face" and then the line "Opened it".
- **Check:** the licence of the model lets us show it and republish it. The name in the GIF is the name in the post.

### 16: `16-take-your-coins-back.gif` (720x720)

- **Source:** etchamodel.xyz/recover with a paid testnet4 job that is not in a block yet.
- **Action:** choose the file, press "Show me what comes back", read the line with the value and the fee, press "Stop the job and send them", and show the transaction link.
- **Privacy:** show the file name only. Do not open the file. Use a throwaway job.
- **Check:** the refund is in a block before the post goes out.

### 18: `18-where-the-bird-came-from.gif` (720x720)

- **Source:** the first screen of the live site.
- **Action:** the bird finishes a line. Three credit lines then come in, one after another: "Model: stories260K, Andrej Karpathy, MIT licence", "Stories: TinyStories, Ronen Eldan and Yuanzhi Li", "Press, engine and page: Etch a Model".
- **Check:** the names are text only. Do not use a photo, an avatar or a logo, because it can suggest a partnership.

## Motion videos

### 03: `03-upload-a-model.mp4` (1080x1080, 20 to 25 s)

- **Source:** a recording of etchamodel.xyz/etch with `stories260K.bin`.
- **Shots:** (1) The file drops on the box. (2) "Opened it: 260,032 parameters in 5 layers". (3) The press lines arrive. (4) The large square shrinks to the small one. (5) A prompt runs in "Try the small version yourself".
- **Captions:** "Drop the file", "The press finds what matters", "1,056,540 bytes to 127,709", "Try it before you pay".
- **Principles:** squash and stretch on the file as it lands, timing (the large square feels heavy), follow through on the numbers.
- **Check:** the captions use the numbers of the recording.

### 07: `07-a-step-for-each-weight.mp4` (1080x1080, 15 to 20 s)

- **Source:** one matrix of the live 127,709-byte file. Download it with "Download the small file" and read the integers and the row and column steps with `fmt.unpack(raw, ints=True)`.
- **Shots:** (1) A grid of weights as engraved marks. (2) A ruler for each row and each column. Fine rulers go to rows with a small step. (3) Each mark snaps to its ruler, and many go to zero. (4) The grid becomes 127,709 bytes.
- **Captions:** "Some weights matter more", "Fine steps for those", "Coarse steps for the rest", "3.93 bits for each weight, on average".
- **Principles:** anticipation before the snap, overlapping action across the rows, slow in and slow out on the rulers.
- **Check:** the pattern comes from the file. Do not draw random marks.

### 10: `10-recovery-file.mp4` (1080x1350, 20 to 25 s)

- **Source:** a recording of a testnet4 job, from "Make my key and recovery file" to the open pay step. Then etchamodel.xyz/recover with the same file.
- **Shots:** (1) The button. (2) "Download the recovery file". (3) The file is chosen again and the pay step opens. (4) "Download the newer file". (5) The file opens on the recovery page.
- **Captions:** "Your browser makes the key", "Save the file", "Prove that you have it", "Save the newer one too".
- **Privacy:** show the file icon and name only. Use a throwaway job.
- **Principles:** staging (one action in the frame), secondary action (the stub tears off as on the first page, section `key`).

### 14: `14-yes-or-no.mp4` (1080x1080, 15 to 20 s)

- **Source:** a run of neighbouring integers from the live 127,709-byte file that contains a 3.
- **Shots:** (1) A strip of real integers. (2) The 3 moves forward. (3) Five gates ask: zero? negative? more than 1? more than 2? more than 3? (4) Each answer leaves a mark whose width is its cost in bits, from the probabilities of the coder. (5) The marks join the strip of bytes.
- **Captions:** "Store a 3", "Five answers", "Easy guesses cost less".
- **Principles:** pose to pose for the gates, exaggeration of the cost widths with a true ratio, arcs for the number.
- **Check:** log the five probabilities with the coder. Do not invent the widths.

### 20: `20-what-fits.mp4` (1080x1080, 15 to 20 s)

- **Source:** the upload box on etchamodel.xyz/etch and its real refusal texts.
- **Shots:** (1) Cards drop: `.safetensors`, `llama2.c .bin`, `.pt`. (2) The `.pt` card bounces off with the live text "We don't open ... Files of that type can hold code that runs when you load them." (3) The others go in. (4) The upload box and etchamodel.xyz/etch.
- **Captions:** "Llama and GPT-2 types", "Up to 30 million parameters", "Public and permanent".
- **Principles:** squash and stretch on the bounce, timing that gives the cards different weights, appeal.

## Presenter videos

**Before you generate:** HeyGen spends credits. Tell the owner the presenter, the voice and the credit cost, and wait for a yes. Use one stock presenter and one voice for all three. The presenter does not give a name and does not say that they are the owner. Use a real room or a soft background. Cut in `hyperframes` with captions in Libre Franklin, live-site footage, and the mark on the last frame.

### 04: `04-why-we-built-it.mp4` (1080x1350, about 55 s)

- **Footage:** the first screen writes a story (second paragraph of the script). The two squares of the compare page (third paragraph).

```text
Somebody always pays for the server. So here's the thing. Most small models people train end up on a disk somewhere, and one day the link stops working.
Etch a Model writes the model to Bitcoin instead. Every full archive node keeps a copy of every block, and nobody can edit one afterwards. The code that runs the model goes on the chain as well, so a web page can read it all back and run it in your browser.
It only works for small ones, because you pay by the byte. We took a story model with two hundred and sixty thousand weights and got it down to about a hundred and twenty-eight thousand bytes. That fits in one transaction.
It writes little stories. It's a bit silly, and I like it a lot. Go and give it a first line.
```

### 12: `12-full-walkthrough.mp4` (1080x1350, 60 to 75 s)

- **Footage:** a real mainnet job fills the frame. The presenter is in a circle at the bottom right. Change the screen at each sentence.

```text
Okay, this is the whole thing, start to finish. I've got a small model file here, and I'm dropping it on the box.
The press is working on it now. It tries a few ways to pack the weights and keeps the smallest one that still reads well. And there it is, before and after.
Both versions get the same first words, so you can read them side by side. I'd always do that before paying.
Now a name. Check your spelling, because this part is permanent. My wallet fills in the two addresses, and here's the full price on one screen.
This next bit matters. The browser makes a key, and I save it as a recovery file. The page asks me to choose that file again, just to be sure I have it.
Then I pay once, and these boxes fill as the pieces land in blocks.
And this is the model's own page. It reads the pieces back, checks every hash, and now it's writing me a story. That link is the one to share.
```

### 19: `19-you-hold-the-key.mp4` (1080x1350, about 55 s)

- **Footage:** "Make my key and recovery file", the file check, and the pay step with the text "We can't spend from it."

```text
People ask who holds the bitcoin while a job is running. You do, and I'll show you how that works.
When you accept a price, your browser makes a key for that one job. You pay to an address that belongs to the key. Then the browser signs everything, which for a one-piece model is five transactions.
We only get the signed ones. Think of sealed envelopes with the address already written on them, so all we can do is put them in the post.
The key is also in your recovery file. Please save it, and save the newer one that shows up after you pay, because if our site goes down that file can still finish the job or get your unspent coins back. We don't have a copy.
You do trust us to send your browser the right page in the first place, and I'd rather say that out loud.
```

## Final check for each file

1. Open the image, or look at frames of the GIF or video.
2. Compare each number on screen with the post and with the live page.
3. Make sure that no text is cut off at phone size.
4. Check the file size and the length against the specs above.
5. Compare the alt text in `posts.md` with the final picture, and correct it if they differ.
