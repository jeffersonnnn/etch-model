# Prototype B: The Glass Bird

One small bird, cast in citron and plum glass, sits on a stone ledge by still water. It is the running model.
The threads in the glass are bent by real weights (`0.q`, `1.up`). The largest weights of the word table place the bubbles.
Each word of the story sends light from the tail to the beak. The front face of the ledge holds the two forms.

## Signature moment
A dropped file, a Hugging Face link or "Show me" plays a film of about 17 seconds. Lines of light show the cuts. The bird breaks
into eight pieces with clean faces. Each piece goes to a block of clear resin and sinks in, and a line of light etches its outline
in the face. Then the pieces come out. Two go to the wrong outline, turn red and change places. The bird closes and speaks.
The caption says that the film shows a larger model, because the bird fits in one piece.

## Scroll
| Section | State of the bird |
|---|---|
| First screen | Speaks. Turns its head, also toward the pointer |
| Gets a lot smaller | A large cloudy bird shrinks to the small clear one. The volumes have the same ratio as the two file sizes. The old outline stays |
| One box for each piece | The scroll moves the pieces into the blocks and fills the boxes |
| Doesn't take our word | Each piece is held at its outline. Pick a part: one byte changes, the real SHA-256 fails, that piece turns red |
| You hold the key | One piece is near you. It turns and closes the bird |
| What it costs | The slider changes the size of the bird and the number of blocks |
| Etched models | One bird in each block. A row moves the camera to its block |
| $ETCH | Dusk. The bird glows beside an empty block that waits for the next model |
| What will your model say? | The bird speaks again, and the words are under the question |

## References
Opened on 2026-12-17 in a temporary Brave profile:

| Site | What I took |
|---|---|
| [ERA Residence](https://era-residence.com) | Tall thin letters, pale stone below an open sky, plum #330d24 (sampled, its loading screen) |
| [Floema](https://floema.com) | Citron #e9e778 (sampled, a button), large empty pale ground. I did not see the moss letter |
| [100 Years Without Monet](https://100yearsmonet.com) | Soft light on one quiet scene, reflections. Only its front door opened for me |

I did not open Lusion's ORYZO (oryzo.ai).

## Palette, type, mark
Plum #330d24 and citron #e9e778 are the pair in the glass, the buttons and the mark. Stone, water and sky are pale grey with lilac.
The light changes through the page: day, white day, gold, rose, plum dusk, day. Imbue (headings, story) and Commissioner (text).
`mark.svg`: the bird, cut in pieces, in a square block.

## Build
- three.js 0.170.0 from jsDelivr. `worker.js` runs the model and makes the 3D textures, so the first paint does not wait.
- `bird.js`: one signed distance field. The side outline is a hand-drawn loft, not a stack of shapes.
- `glsl.js`: the shader walks through the glass, bends light on entry and exit, splits red, green and blue, adds colour by thickness.
- Caustics: about 117,000 light paths are traced through the bird to the stone. This runs only when the bird changes.
- Each value follows a damped spring. GPU care: pixel ratio 1.5 at most, 60 frames a second at most, 30 when idle, none when the tab is
  hidden. The canvas is behind the whole page, so it is never off screen. Phones get fewer threads, steps and light paths.

## Checks (Brave, headless, Metal)
- 57 to 60 frames a second at 1280 x 800, at pixel ratio 1 and 1.5. First paint 1.7 s, scene 4.1 s (local server).
- No console errors. No sideways scroll at 1280 or 390. Lowest text contrast against real pixels: 6.8:1.
- Tested: prompt, file drop, file header, wrong type, empty file, bad link, two Hugging Face links, Escape, film to its end, one wrong
  byte, reduced motion (still picture, no frames when nothing changes).

## Weak
- In "One box for each piece", some pieces pass behind the headline.
- A piece inside a block looks softer than a piece in the air.
- `bird.etch` is 155,946 bytes, but the page says 75 KB (from `facts.js`). The final model file must fix this.
- Stories use temperature 0.35 and stop at a bad symbol. Some stories are still odd.
- Price estimates use the bytes for each parameter of the bird.
- Phone layout was checked only at 390 px in an emulator. Not tested on a real phone, Safari or Firefox.
