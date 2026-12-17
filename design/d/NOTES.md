# Prototype D: Birds on the wire

Group Crafted 2D, family C (living illustrated scene). No 3D and no libraries. WebGL2 is used only for flat 2D shaders.

## Direction

One long hand-drawn landscape with a line of telegraph poles. The page scrolls down and the land moves sideways, so the
text always sits in the sky, under the wires. A pole is a Bitcoin block and carries its height. A bird is a piece of a model.
The seven scratches on the breast of a bird come from real weights in `bird.etch`. The same seven scratches go into the pole.

When the visitor drops a file, the birds fly out of the box, fill the tree, and go to the poles one by one.

| Section | Hour | Scene |
|---|---|---|
| First screen | Dawn | The bird model sings. Each word leaves the beak and settles on the sheet that hangs from the wire. |
| Smaller file | Noon | 54 birds pull the wires down. The scroll sends birds away until 4 are left. The byte count falls and the wires rise. |
| One box for each piece | Rain | Birds go into 12 numbered nest boxes. Hover a box to see its state. |
| Hash check | Dusk | Each bird goes to its mark before the tree. Piece 9 is wrong and is turned away. A button sends the right piece. |
| Key | Blue hour | A close bird holds the key. The recovery file is nailed to the post. |
| Cost | First night | 23 birds: 20 for the miners, 3 for us (15%). The slider changes the price and pulls on the wire. |
| Gallery | Night | Four prints on pegs. One is real, three say "Sample". |
| $ETCH | Moon | Birds sleep. They wake near the pointer. |
| Close | First light | Full tree. A close bird sings words from the story. |

## Signature moment

Drop a file, or press "Show me". The tree shakes, the flock breaks up and turns, and each bird flies to a pole. It pecks,
chips fall, and the mark appears stroke by stroke. Then it lands on the wire. The wire sags and swings (a spring line of 26 points).

## References, opened 2026-12-17 in a temporary browser

| Site | Technique taken |
|---|---|
| [Son Daven](https://sondaven.com) | An animal made of upright engraved lines. Close birds and prints use it. |
| [100 years without Monet](https://100yearsmonet.com) | Soft garden light and a quiet centre for the words. |
| [Getty Tracing Art](https://www.getty.edu/tracingart/) | One line of objects that leads through the whole page. |
| [Ponpon Mania](https://ponpon-mania.com) | Opened, but only the loader and the cover were seen. The comic scroll itself was not seen. |

## Palette

Sampled: umber #2b2623 (Son Daven, the ink), sand #746755 (Son Daven, the wood, made lighter), willow #6d623a and
plaster #ac9c7c (Monet, the fields and the sheets, made lighter). The nine palettes are in `pal.js`. Accent: saffron #f1b434.

## Fonts

Suez One (display) and Cabin (text and numbers), both local files from Fontsource 5.0.x.

## Logo mark

`mark.svg`: a bird on a wire with three scratches cut through the breast.

## How it is drawn

- `land.js`: one fragment shader draws sky, fields and rain. The width of each hatch line comes from the weights (`0.gate`).
  The result stays in a texture and is painted again only when it changes. Grass is 4,200 instanced blades.
- `ink.js`: pen lines with a changing width, the bird, the tree, the pole, the marks and the hand-drawn frames.
- `scene.js`: wires, flock, flights and the scene of each section, on Canvas 2D.
- Pixel ratio is at most 1.5. Drawing stops when the tab is hidden. Slow machines get a smaller landscape.

## Sample and provisional data

- Block heights, the 12-piece job and three gallery entries are samples.
- `facts.js` says 75 KB, but the shared `bird.etch` is 155,946 bytes. The page shows the facts. Update one of them.
- The bird model sometimes falls into broken characters after about 140 tokens. The page stops at the last full sentence.
- The bird model fits in one piece. "Show me" draws 24 birds and says so.
- A file estimate reads the parameter count from the header, then uses the bytes per parameter of the bird model.
- A Hugging Face link asks the public Hugging Face API for the size. This was not tested with a real model.

## Checks

- Brave 159, headless with the GPU, on this Mac. About 16.7 ms a frame at 1280, 1920 and 390 px (2x capped to 1.5).
- No console errors. No sideways scroll at 390, 1280 and 1920 px.
- Tested: file drop, wrong file type, bad link, own prompt, hover, "Send the right piece", reduced motion.
- Contrast of section text against the drawn sky: median 6.9:1 or more, 4.8:1 or more for 98% of the pixels.
- `full-1280.png` is joined from nine stops, because the land is a fixed picture that moves sideways.
- Windows under 1240 x 670 px, phones and reduced motion get a normal vertical page.
- Not tested: a real phone, Safari, Firefox.
