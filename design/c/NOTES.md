# Prototype C: The Land

The model is a piece of country. Seven weight matrices of `bird.etch` (`0.q` to `4.q`) are the heights of the land, one matrix for each
scale of detail. Two more bend the ridges. Then simulated water and falling rock shape it, so the weights become ridges, gullies and
snow fields. The placing of the summit and of the flat snow field is mine, not from the weights. The thickness of the five coloured
layers in a cut side comes from the size of the weights in the five layers of the network.

## Signature moment
A dropped file, a Hugging Face link or "Show me" plays a 21 second film. A burning line cuts the land into eight plots. Each plot lifts,
tilts and lands on a basalt block in a line that goes to the horizon. A fine burning line etches the contour map of that plot into the
block, with embers that cool. For the check, each map leaves the stone as a sheet of light, folds over the plot and settles on its
relief. A wrong plot shows broken red lines and falls into the fog. The right one comes down, and the land closes.
Dragging a file over the window opens the land a little. Stop, Escape or a scroll ends the film.

## Scroll, one camera flight
| Section | State of the land |
|---|---|
| First screen | Wind moves over the ridges with each word. The words are trodden into the snow |
| Gets a lot smaller | The land shrinks inside the outline of its old size, with the true ratio of the two files. Its slopes become steps |
| One box for each piece | Plots land on blocks and the maps burn in. The boxes fill with them |
| Doesn't take our word | The maps fold over the plots. Pick a part: one byte changes, the real SHA-256 fails, that plot lifts with broken lines |
| You hold the key | A thin slice of the summit comes out. Its skyline is the key. It turns and fits one place only |
| What it costs | The slider changes the size of the land. Survey lines divide it into the real number of pieces |
| Etched models | A row flies the camera to its block |
| $ETCH | Night. The contour lines glow, and one plot stands higher than the others |
| What will your model say? | The first view again, with the words under the question |

## References (opened on 2026-12-17 in a temporary Brave profile)
| Site | What I took |
|---|---|
| [Terminal Industries](https://terminal-industries.com) | One heavy object on an empty evening horizon. Sky from apricot (#e0c4ac, sampled) to grey |
| [Son Daven](https://sondaven.com) | Umber stone (#2d2721, sampled), vertical grooves (the basalt columns), low fog between hills |
| [Mont-Fort](https://mont-fort.com) | One peak that stands out of cloud. I left its cold blue |

I did not open 100 Years Without Monet or Floema.

## Palette, type, mark
Apricot #ffbe8c, glacier teal #0b3b3e, snow #f3f5f2, umber #241a1a. Red (#b02a14) is only for heat and for a wrong piece.
Krona One (headings, the words in the snow) and Hanken Grotesk (text), both from Google Fonts. Panels have the ladder frame of a survey map.
`mark.svg`: a peak on a block, with its contour lines cut in the stone.

## Build
- three.js 0.170.0 from jsDelivr. `worker.js` runs the model, `land.js` makes the relief, `glsl.js` has the shaders, `scene.js` the states.
- About 187,000 triangles for the land. Each pixel reads its slope from a 1280 x 640 height map.
- Snow: teal sky light, a rose edge where the shadow starts, sparkle in fixed grains, drift close to the ground.
- Shadows: a small pass stores, for each place, the height below which it is dark. It runs only when the land or the sun changes.
- Fog: no ray march. One rolling surface with soft depth, lit by the sun, with the shadows of the land and the blocks on it.
- Every value follows a damped spring. The drift of the camera is a closed loop.
- GPU care: pixel ratio 1.5 at most and lower on a slow machine, 60 frames a second at most, 30 when idle, none when the tab is hidden.
  The canvas is behind the whole page, so it is never off screen. A lost WebGL context gives the flat page.

## Checks (Brave, headless, Metal)
- 60 frames a second at 1280 x 800 in the first screen, the film and the boxes, at pixel ratio 1 and 1.5.
- First paint 1.6 s, scene about 3 s (local server). No console errors. No sideways scroll at 1280 or 390.
- Lowest text contrast against real pixels: 6.1:1 at 1280 and 7.0:1 at 390.
- Tested: prompt, drag over, file drop, wrong type, empty file, bad link, a real Hugging Face link, Escape, film to its end, one wrong byte,
  reduced motion (first screen, boxes, key).
- `full-1280.png` is twelve stops of the scroll, joined.

## Weak
- The lower sections are mostly one apricot tone. The first screen and the night have more contrast.
- In "One box for each piece", the far end of the line stands faintly behind the text.
- The words in the snow look rough up close, and the cards cover some of them on a phone.
- The wind over the ridges is quiet. It is easy to miss in a still picture.
- `bird.etch` is 155,946 bytes, but the page says 75 KB (from `facts.js`). The final model file must fix this.
- Stories use temperature 0.35 and stop at a bad symbol. Some stories are still odd.
- Price estimates use the bytes for each parameter of the bird. For "TinyStories-1M" the page counts 12 million parameters.
- Not tested on a real phone, Safari or Firefox.
