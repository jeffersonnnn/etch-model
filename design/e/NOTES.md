# Prototype E: The Feather

Group Crafted 2D, family A (shader collage with one real object). No three.js, no 3D model, no libraries. One WebGL2 canvas, flat 2D shaders.

## The object
- "Guinea hen feather" by gunthercox, own work, Wikimedia Commons: https://commons.wikimedia.org/wiki/File:Guinea_hen_feather.JPG
- Licence: CC0 1.0. I read it from the Commons file record on 2026-12-17. Original: 2064 x 5056 pixels.
- Cut-out: each fine barb is separated from the white table by its own tone (matting, not a mask edge). The real slits stay open.
- Retouch: the scan burnt out the bare quill, so I gave the quill new round shading. Burnt white spots got a cream tone. The shaft is level.
- Files: `feather.webp` (4096 px), `feather-s.webp` (2048 px, phones and first paint), `map.webp` (distance to the outline and the spots, for the etched line).

## Shader stack (`glsl.js`)
1. Paper: 5,200 fibres. The length and angle of each fibre come from one real weight of the bird model (`0.q`). Grain, torn edge, tray, rim.
2. Liquid: 8 waves. A grid of light rays goes through the surface, and the paper is bright where the rays crowd. The line, the shadow and the feather bend with the same waves.
3. Fluted glass: each flute is a small cylinder lens with a little colour at its edges.

## Signature moment
A dropped file, a Hugging Face link or "Show me" plays an 18 second film. The feather parts into eight exact strips. Each strip slides
under its pane, the glass warps it, and the liquid bites its line. The panes leave and the lines stay. Each strip is laid over its line.
Piece 6 is wrong, leaves a gap and is refused. The right one fits. The feather closes barb by barb and writes again. Escape, Stop or a scroll ends it.

| Section | State of the tray |
|---|---|
| First screen | Each word sends a wave of light along the barbs and a ring from the quill |
| Gets a lot smaller | The feather shrinks and leaves its first outline. The areas are to scale (1,056,540 to 75,000) |
| One box for each piece | Twelve strips slide along the row of panes. The boxes fill with the bite |
| Doesn't take our word | A lit table on dark paper. Pick a part: one byte changes, the real SHA-256 fails, that strip is refused |
| You hold the key | The quill signs |
| What it costs | Three cuts: miners, us, sats that stay. The lengths are the true shares |
| Etched models | Dry plates. Hover or focus brings the liquid and the feather |
| $ETCH | One wide pane slides over the feather |
| What will your model say? | The feather from very near, with the last line of the story |

## References
| Site | Opened by me | What I took |
|---|---|---|
| ERA Residence (era-residence.com) | yes | Tall condensed serif set very large over a picture. Pool water |
| 100 Years Without Monet (100yearsmonet.com) | yes, the entrance only | Very large thin numerals, warm light on a cool wall |
| quynh.moe | yes | One object, a calm page, one loud accent |
| Son Daven (sondaven.com) | no | |
| Paper Shaders (shaders.paper.design) | no | I know its fluted glass and paper effects. All shader code here is my own |

## Palette
Sampled: pool #6e969e (ERA) became the liquid #8fb3c6 and, much darker, the ink #0f2a33. Monet wall #a7977b, much lighter, became the light #fff0a8.
Not sampled, my choice: wisteria paper #cbbfe0 (the opposite of the yellow light) and vermilion #d63a18, only for a wrong strip.

## Type and mark
Libre Caslon Condensed 5.3.2 (display, numbers) and Anek Latin 5.3.1 (text), local files from Fontsource.
`mark.svg`: a feather in three parts. The middle part is only its etched outline.

## Checks (Brave, headless, Metal, 1280 x 800, pixel ratio 1)
- 60 frames a second on the first screen and in the film. No console errors. No sideways scroll at 1280 or 390.
- Tested: own prompt, drag and drop, safetensors header, wrong type, empty file, bad link, a Hugging Face link, one wrong byte, slider, hover, Escape, reduced motion (first screen, and the film as one still picture).
- Contrast of the ink on the paper: 8.6:1 typical, 5.5:1 at the darkest crease.
- Pixel ratio is 1.5 at most. Drawing stops when the tab is hidden, and drops to 30 frames a second when nobody moves.
- `full-1280.png` is joined from eleven stops, because the canvas is fixed. The pinned section appears once.
- Not tested: a real phone, Safari, Firefox, pixel ratio 1.5 speed on desktop.

## Sample and provisional
- The film (8 pieces) and the boxes (12 pieces) show a larger model, and the page says so. Three gallery entries say "Sample".
- `facts.js` says 75,000 bytes, but `bird.etch` is 155,946 bytes. The page shows the facts file.
- Estimates use the bytes for each parameter of the bird model. A story is cut at the first odd symbol (temperature 0.35).

## Weak
- A Hugging Face repository without safetensors data is measured by its .bin file size / 4. TinyStories-1M then reads as 12 million parameters ($459.93), which is probably too high.
- The same feather stands for every sample in the gallery.
- The smallest share in the cost section is a thin sliver.
- On a phone, the film and the hash strips are small, and the upload box is below the first screen.
