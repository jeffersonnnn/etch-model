# Brand kit of Etch a Model

Design: `design/f`, "The Note". Each picture is a true render of the same plate. The width of each line is the tone of the picture times a real weight from `bird.etch`. The renderer is `src/art.js`.

## Recommended avatar: A, the head in its rosette
It is the same robin as on the site. At 48 px it still reads as a bird with an orange breast, on white and on black.

| Option | Idea | At 48 px |
|---|---|---|
| A | The head, with the beak over a guilloche ring | Best: bird, eye, breast and beak are clear |
| B | The eye is the loupe. Real numbers of the model run round the iris | A strong eye, but not clearly a bird |
| C | The flat mark with braided lines, on solid blue | Clear bird, darker on a black page |

To change the choice, copy `avatar/option-b.png` or `option-c.png` to `avatar/avatar.png` and run `src/run.sh mock`.

## Identity references (read on 2026-12-17)
| Reference | Taken |
|---|---|
| Norges Bank notes, Snohetta and Metric Design | Fine line patterns make the picture. A soft wave print fills the empty paper |
| First Lady, Span | Custom guilloche as a brand pattern (from the case text; its pictures were not studied) |
| Penguin Books, Angus Hyland at Pentagram, 2003 | One bird, few shapes, works small (from articles on the logo) |

## Web references
| Reference | Award on Awwwards | Taken |
|---|---|---|
| Son Daven | Site of the Day, 5 June 2026 | An animal made only of lines, and the line width carries the tone |
| Quynh Folio (quynh.moe) | Honorable Mention, 1 November 2026 | Palette source. Numbers set round a circle, used in the iris of B |

Both pictures were seen on their Awwwards pages.

## Files
| File | Use |
|---|---|
| `avatar/option-a, b, c.png`, `avatar/preview.png` | Three options, and circle crops at 400, 96 and 48 px |
| `banner-4500x1500.png`, `banner-1500x500.png` | Banner, full size and X size |
| `banner-mock.png` | X profile on a desktop and a phone |
| `logo-1500.png`, `og-1200x630.png` | Flat mark and link preview |
| `profile-bio.txt` | The bio that the mock shows |

## Checks
- The text starts at x 190, so the avatar and the back button of the X app stay clear of it. The search button of the app covers the tip of the beak.
- The positions of the app buttons in the mock are estimates.
- `logo-1500.png` has clean gaps round the eye and the beak. In `mark.svg` these parts touch, which shows only at large sizes.
- The art in A uses one weight for each 15 units of line, and the site uses one for each 10. The swells are longer.

## Render again
`src/run.sh head eye mark logo banner og preview mock` takes the browser lock, opens Brave and closes it. `node src/ints.mjs` (run inside `src`) reads the numbers from the model again.
