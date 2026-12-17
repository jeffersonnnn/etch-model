# Etch a Model: homepage prototype brief

Product: you upload a small language model. We compress it, cut it into pieces, and write each piece into a Bitcoin block. Then
anyone opens a page that reads the pieces back from the chain and runs the model in the browser.
Reader: a crypto or AI person who came from X. They know Bitcoin and they know what a model is.
Must not look like: brok.agenc.ag (near-black page, orange squares, ASCII logo, monospace tables) or any "bitcoin orange on black" page.

## What is ready for you, in design/shared/
- `copy.txt`: use it word for word, in order. Add no slogans, eyebrows or section labels. `{...}` slots come from facts.js.
  New interface text follows ~/.claude/skills/launch-once/web-copy/SKILL.md and passes its check.py. No em dashes anywhere.
- `engine.js` + `bird.etch`: the REAL model and the REAL engine. `import { Model } from "../shared/engine.js"`;
  `const m = await Model.decode(new Uint8Array(await (await fetch("../shared/bird.etch")).arrayBuffer()))`;
  `for await (const t of m.generate("Once there was a small bird who", { max: 220, signal })) ...`. It makes several hundred tokens
  per second, so slow the printing down to the pace of the scene. `m.w["0.q"]` and so on are the real weights (Float32Array): use
  them as the material of the scene where you can.
- `facts.js`: numbers and `price(bytes, rate)`. Do not type a price by hand.

## First screen (1280x800, no scroll)
Nav (Etch, Gallery, Token), the headline, the subhead, and the product itself:
1. the bird model RUNNING, with a prompt box and its story appearing;
2. the upload box (drag and drop plus a Hugging Face link field), which reacts when a file is dragged over it;
3. the price, live: when the visitor drops a file, show an estimate from its size (say that it is an estimate).
In 3 seconds a stranger can say what it is and what to do.

## Signature moment
The model breaks into pieces, and each piece is etched into a Bitcoin block. It must play when a file is dropped (and offer a
"Show me" button that plays it with the bird model). The same object carries the whole page: each section of the copy changes its state.
The progress section shows boxes that fill one by one. The gallery shows the bird model and clearly labelled sample entries.

## Rules
- Heavy 3D or heavy craft (see your direction), motion through the whole page, one idea that explains every section. Micro-interactions
  on cards, rows, inputs, numbers and chips. Smooth: one first-class object with first-class material and light beats many crude ones.
- Buttons: plain hover colour and a focus ring only, no magnetic effect. NEVER touch the cursor: no custom cursor, ring, dot or `cursor: none`.
- Do not use: near-black with acid green, navy and gold, cream with terracotta, purple gradients, Inter, Geist, Space Grotesk, identical
  rounded card grids, all-caps labels, arrows on buttons, monospace data labels, a fade-up on every section.
- Do not reuse the worlds in ~/.claude/skills/launch-once/homepage-design/exemplars/ (copper slab, toy track, woodcut forest).
  Look at their pictures: they are the quality floor. Read homepage-design/SKILL.md first.
- Never say that this is the first AI on Bitcoin. Do not name Pino, Brok, Tetsuo or Etchy.
- Text contrast 4.5:1 or more. Reduced motion gets a still version. 390 px gets a lighter scene with no sideways scroll. The canvas never
  blocks the first paint. Text and form stay readable over the scene at all times.

## Output, in your folder only (design/<your letter>/)
`index.html` (plus local files if needed; pinned CDN versions), `NOTES.md` (references and the technique from each, palette source, fonts,
logo mark), `shot-1280.png`, `full-1280.png`, `shot-390.png`. Also make `mark.svg`: one strong logo mark that reads at 48 px.
Serve the design folder on your own free port with a small static server, and stop it by PID when you finish.
Take shots in a real browser: Brave or Chrome through playwright-core with the system browser and GPU on (headless software rendering is too
slow for WebGL). Use a temporary profile, never the user's. Look at every shot, fix what is broken, weak or plain, and look again. Check the
console, the prompt box, the file drop, and sideways scroll. This laptop has 8 GB of memory and under 4 GB of free disk: open one page
at a time, close the browser each time, do not install large packages. Stop only processes that you started. Do not commit.

Reply in under 150 words: direction, references, signature moment, what you checked, what is still weak.
