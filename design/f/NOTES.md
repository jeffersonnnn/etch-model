# Prototype F: The Note

Group Crafted 2D, family B (one signature pointer interaction on an editorial page). No three.js, no 3D model, no photo, no libraries.

One engraved portrait of a robin, printed in two inks on pink paper. Each line is as thick as the tone of the portrait times the real
weight under it (from `bird.etch`), so the model is the ink.

## The one interaction
Where the pointer is, the lines open like a loupe into the real integers from the file, set along the lines that they ink. The edge is a
damped spring. The system cursor does not change. Before a pointer comes, and on touch, the loupe drifts by itself.

## Signature moment
A dropped file, a Hugging Face link or "Show me" plays a 20 second film. Registration marks snap, the portrait separates into 20 tiles, and each
tile goes to a numbered square in a long sheet. A burin cuts it line by line, and fresh cuts are orange. Then each tile lies over its
proof, slightly turned, so a moire pattern shows until they match. Tile 13 is refused and replaced. The tiles lock together and the
story starts again. A file over the window opens the tiles. Stop and Escape end the film.

| Section | State of the sheet |
|---|---|
| First screen | Proof. Lines swell from the eye to the beak for each word, the beak opens, and the word prints in the story |
| Gets a lot smaller | Colour separation. A second copy and the guilloche leave, then the print shrinks to the true ratio of the two files (by area) |
| One box for each piece | Numbering. The scroll cuts 20 tiles into 20 numbered boxes |
| Doesn't take our word | Proof over print. Pick a tile or the button: one byte changes, the real SHA-256 fails and the tile is refused |
| You hold the key | Overprint and perforation. The key prints over the bird, and the stub with its bow tears off |
| What it costs | The size of the print is the size of the model. The orange part of the ink is our share |
| Etched models | A sheet of uncut notes. One is real, four say "Sample" |
| $ETCH | The portrait in a guilloche ring |
| Close | The plate in negative |

## References (opened 2026-12-17 in a temporary Brave profile)
| Site | Taken |
|---|---|
| [Son Daven](https://sondaven.com) | An animal made only of engraved lines whose width carries the tone |
| [Getty Tracing Art](https://www.getty.edu/tracingart/) | Plain serif headlines on an open page, with the pictures kept off the words |
| [quynh.moe](https://quynh.moe) | The split page: picture on one side, calm text on the other. Palette source |

Not seen: Grids by Obys. It showed only a security check. The exemplar pictures and prototypes A and D were used as the quality floor.

## Palette
Sampled from quynh.moe: blue #0c3c9c and orange #ff5710, with a pink family around #e49c84. Moved to printing inks: blue #14227f,
orange #ff5a1c, paper #f5ccd0, form #fff1f1. The sheet also prints on solid blue and solid orange.

## Type and mark
Chonburi (headlines, story, numbers) and Libre Franklin 500 and 700 (text). Both are local files from Fontsource 5.
`mark.svg`: a robin cut with three lines, orange breast, on a blue square.

## Build
- `engraver.js` draws the plate from an outline, a feather-growth field, a light and evenly spaced streamlines (Jobard and Lefer). It is
  not loaded by the page. To rebuild `plate.bin`: call `pack(build(canvasOf).lines)` in a browser console and save the bytes.
- `scene.js`: WebGL2 ribbons (about 69,000 points, 20 tiles), a paper shader, and a 2D canvas for the marks and the loupe numbers.
- `notes.js`: the four sample notes. `worker.js`: the model, the hashes and the integers. The engine drops the integers after it
  decodes, so the worker loads the engine text and adds one statement that keeps them. If that text changes, it estimates them.
- Rows of a table that are half zeros or more are skipped in the portrait. They are words that the model hardly uses.
- Pixel ratio is at most 1.5. About 60 frames a second when busy, about 30 when idle, none when the tab is hidden.

## Checks (Brave 159 headless, Metal, this Mac)
- 16.7 ms a frame at 1440 x 900, pixel ratio 1.5, with the loupe open and in the film. No console messages.
- No sideways scroll at 390, 1000, 1280 and 1920 px.
- Tested: own prompt, file drag and drop, wrong type, bad link, a real Hugging Face model, Escape, one wrong byte (tile and button),
  price slider, reduced motion. A .safetensors file was not dropped in the test.
- Text contrast, computed from the flat colours: lowest about 4.6:1 (a new story word for about half a second), other text 5:1 or more.
- `full-1280.png` is joined from nine stops, because the sheet is a fixed picture.

## Provisional
- `facts.js` says 75,000 bytes. The shared file has 155,946. The page shows the facts.
- The film and the boxes show 20 pieces. The bird needs one, and the page says so. The 20 hashes are real slices of the bird file.
- File estimates use the bytes for each parameter of the bird model.
- The story runs at temperature 0.35 and stops at a bad symbol.

## Weak
- Between "smaller" and "boxes" the tiles almost vanish, because the boxes start empty.
- The handle of the burin can pass over the number of a nearby box.
- The film leaves empty paper at the sides of the portrait on wide screens.
- The stories of the sample model are simple and repeat words.
- Not tested: a real phone, Safari, Firefox.
