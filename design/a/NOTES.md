# Prototype A: The Music Box

The model is the pinned cylinder of a music box. Each pin is one real weight from `bird.etch`: a small weight has no pin,
a large weight has a tall pin. The cylinder turns one step for each word, and the pins that pass the comb pluck its teeth.

## Signature moment
A dropped file, a Hugging Face link or "Show me" plays a 19 second film. The cylinder opens into eight rings. Each ring
slides along the rod, turns, rolls along the rail and pushes into a stone block. A stylus cuts the weights of that ring
into the face, with heat, sparks and bright metal. The rings come out, a gauge reads each one, they join, and the story starts again.
Dragging a file over the window opens the rings a little. Stop, Escape or a scroll ends the film.

## Scroll
| Section | What the mechanism does |
|---|---|
| First screen | Plays the story that the model writes |
| Gets a lot smaller | A rough casting breaks off, and the pins round to three heights |
| One box for each piece | The etch, tied to the scroll. The boxes fill with it |
| Doesn't take our word | The gauge reads the rings. Pick a part: one byte changes, the real SHA-256 fails and that ring jams |
| You hold the key | A winding key goes into the cylinder and turns it |
| What it costs | The slider adds and removes rings |
| Etched models | The finished chain. A card moves the chain to its block |
| $ETCH | The rings become a stack |
| What will your model say? | The box plays again, and the words appear under the question |

## References (opened 2026-12-17 in a temporary Brave profile)
| Site | What I took |
|---|---|
| [100 Years Without Monet](https://100yearsmonet.com) | Butter numerals, deep green door, lilac shutters, soft light that falls off to the edges |
| [ORYZO AI](https://oryzo.ai) | Moss stage (#4b5b3d, sampled), one object lit like a product, shallow focus |
| [No Mercy Michel](https://no.merci-michel.com) | Only its loading screen opened for me: one pool of light on a deep stage. I did not see the scene |

I did not open bruno-simon.com.

## Palette and type
Moss #5d6e45 to #33401f (ORYZO), butter #f2eabb and lilac #ddd3dd (Monet), fern #4d6a4c, peony enamel #a92a4f, button #a3214b,
stone #85777f, brass #dcb469, ink #20260f. Hedvig Letters Serif for headings and the story, Hedvig Letters Sans for the rest.

## Logo mark
`mark.svg`: a ring seated in a square block, with its pins showing.

## Build
- three.js 0.170.0 from jsDelivr. The model runs in `worker.js`, so decoding does not block the page.
- Custom GLSL: the etch front (cut order, heat, groove normal from the weights), brushed steel with the light cone of turned metal,
  cast stone, comb teeth that ring, stretched sparks, one-pass depth of field.
- The environment map is a small studio of soft boxes, made in the page. A spring with damping turns the cylinder.
- GPU care: pixel ratio at most 1.5 and lower on a slow machine, 60 frames a second at most, 30 when the page is idle, none when
  the tab is hidden. Phones get no depth of field and fewer triangles. A lost WebGL context gives the flat page.

## Checks (Brave, headless, Metal, M2)
- 60 frames a second on the first screen at 1280 x 800, pixel ratio 1. Pixel ratio 1.5 on desktop was not measured.
- No page errors in the console. No sideways scroll at 1280 or 390.
- Lowest text contrast against real pixels: 5.0:1 (first screen), 5.08:1 (sections).
- Tested: prompt, drag and drop, file header reading, wrong type, empty file, bad link, a real Hugging Face model, a model that is too
  big, Escape, one wrong byte, price slider, gallery, sound button, reduced motion. I did not listen to the sound.
- The interface text has no banned words. `check.py` fails its sentence rhythm rule, because this is a list of short labels.

## For the owner: problems outside this prototype
- The bird model breaks into symbols in about 1 of 4 stories at the engine's default temperature of 0.8 (6 of 24 runs), and in
  1 of 24 at 0.3. This page uses 0.3 and ends the story if a symbol appears. The model itself needs a fix.
- `bird.etch` is 155,946 bytes, but `facts.js` says 75,000. The engine counts 249,856 parameters, but the copy says 260,032.
- The parts of the price do not add up to the total: $8.96 + $1.35 = $10.31, and the total is $11.05. The rest is 546 sats
  for each output. The page does not explain it.

## Weak
- The film shows eight pieces, but the bird needs one. The caption says so.
- Price estimates use the bytes for each parameter of the bird model, so a bigger model can differ.
- At 390 px the film and the hash row are small.
- Not tested on a real phone, Safari or Firefox.
