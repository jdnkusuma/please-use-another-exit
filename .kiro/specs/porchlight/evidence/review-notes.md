# Porchlight screenshot review (task 5.2)

Originals are kept in `screens/before/`. Re-captured images are in `screens/` under the same filenames. Captures come from `e2e/porchlight-review.spec.ts` (reduced motion, so each is the settled frame).

## Before / after

| # | Problem found in `before/` | Image | Change | After |
|---|---|---|---|---|
| 1 | Solved/result frame was darker than the lit house. Closed curtains were opaque plum with thin vertical stripes, so it read as barred shutters and lost its amber. | `solved-390x844.png`, `result-390x844.png`, `solved-*` | `fx.ts` `curtainMarkup`: curtains are honey-to-parchment cloth with broad soft folds (repeating low-opacity gradient), a warm radial glow behind them (fades in with each curtain) and a faint centre seam. | `solved-390x844.png`: every window is now a glowing honey/parchment pane. It is the warmest frame in the set. Flames show as small outlines through the cloth. The wax candles are hidden, as accepted. |
| 2 | At 1280x800 the art sat in a visibly different rectangle: the sky rect (19,24,39) was multiplied by the paper grain to (16,20,32) against the page's (19,24,39). Clouds and ground also ended in hard edges. | `before/half-lit-1280x800.png` | `art.ts`: removed the sky fill (page ink shows through); clouds use a horizontally fading gradient; the ground band fades to nothing. `porchlight.css`: the art is masked with a soft top, bottom and side feather. | `half-lit-1280x800.png`: no panel edge is visible. |
| 3 | At 320x568 the page was about 803 CSS px tall: a 112 px empty `.ending` slot sat between the doorstep and Help/Sound, and the house was 320 px wide (562 px tall). | `before/conflict-320x568.png` | Controls now sit directly under the house. `.ending` is hidden while empty and moves below the controls. The house width floor is 256 px (window cells are 44.7 px, so buttons stay at least 44 px). A short-viewport rule shrinks the title block. | `conflict-320x568.png`: the page is 568 px tall, so it fits with no scroll and no dead band. |
| 4 | Conflict "///" marks spilled above the sill into the window and below onto the brick, reading as loose hatching. | `before/conflict-320x568.png`, `before/solved-390x844.png` (no marks there) | `fx.ts` `scratchMark`: three short slashes at each end of the sill, clipped to the sill rectangle. | `conflict-320x568.png`: both offending sills carry a matching pair, seated on the stone. |
| 5 | Imprint "No. 702 · 3 December 2026" implied 702 unique puzzles. | all screens | `boot.ts`: imprint and result line read "House N of 7 · date", with N = (day index mod 7) + 1. | `House 2 of 7 · 3 December 2026` on every screen. The e2e assertion in `porchlight-ending.spec.ts` was updated to match. |

## The four task checks, on the new images

- Candle lost in glow: no. In `half-lit-1280x800.png` each wax candle has a dark ledge and a visible flame against the amber. In the solved frame the candles are hidden by the curtains, by design.
- Brick looks tappable: no. Numbered bricks are flat carved digits with no raised edge, in the same plum wall as the plain bricks.
- Sill shadow looks like a missing tile: no. The sill and its shadow read as one ledge.
- Façade reads as UI buttons: no. Windows differ in furniture, drapes and curtain colour.

## Not right yet

- At 320x568 the conflict marks are small (about 3 px tall) and rely on the paired layout to read as "///".
- The moon halo, now drawn straight on the page background, is slightly more visible than before. It is soft but is a noticeable lighter disc.
- The imprint's house number uses the same epoch-day formula as `boot.ts`. The real mapping arrives with task 7.2 (`core/daily.ts`) and should replace it.
- Only 320, 390 and 1280 widths were re-read. 375 was not viewed, only run by the e2e suite.
## Task 7.11 polish pass (a11y, keyboard, reduced motion)
- Premise "Practice" and "Skip" moved to the right of the sky (`.premise-links`, right-aligned, tighter padding); moon, chimney and roofline sky are clear in `premise-320x568.png`. e2e asserts both links start right of 55% of the house width.
- Imprint, result line and share text now read "House N of 7 · date" (no "No. N"); `boot.ts` no longer uses `puzzleNumber`.
- Share button is a sans-text control with a hairline underline and a 44 px target; no pill.
- Moon halo uses a longer multi-stop falloff; cloud bands are radial-gradient ellipses kept inside the art width, so no flat bottom or side edge. Checked in `unlit-390x844.png`/`premise-320x568.png`; 320 and 1280 captures were regenerated but not re-read closely.
- Keyboard: roving tabindex over windows, arrows/Home/End move, Enter/Space toggle. Focus is a parchment hairline frame inside the window reveal (`keyboard-focus-320x568.png`). Labels read "Row r, column c, unlit | lit | candle[, in conflict]". A hidden live region announces new conflicts, exceeded clues and the solve. `e2e/porchlight-keyboard.spec.ts` solves the 2025-03-05 board by keyboard under reduced motion.

## Task 9.4 final capture review
Final images are in `screens/final/` (23 files), taken from the final build with `e2e/porchlight-review.spec.ts` plus the help, keyboard, fx and ending specs. I added one test to the review spec, "capture half-lit grayscale at 320x568", which writes `half-lit-gray-320x568.png` using a CSS `grayscale(1)` filter. Images were captured at device scale 2.75 (for example, 320x568 CSS is 880x1562 px).
Read at display size: `half-lit-320x568`, `half-lit-gray-320x568`, `half-lit-390x844`, `premise-320x568`, `conflict-neighbour-390x844`, `conflict-distant-390x844`, `result-390x844`. Not individually re-read: `help`, `practice`, `keyboard-focus`, `exceeded`, `solved-*`, `unlit-*` and the 1280x800 desktop images. I only confirmed those regenerated.
### Checks
- Candle visible: pass. Wax and flame stand out from the amber, including in grayscale.
- Three window states distinct in grayscale: pass. Unlit is dark, lit is bright, and a candle window is lit with a white candle and a dark ledge. The candle against a lit pane is the weakest pair, but it reads.
- Brick not tappable: pass. Carved digits are flat and sit in the same wall.
- Sill shadows: pass. They read as one ledge, with no missing tiles.
- Facade not UI buttons: pass. Furniture and drapes vary window to window.
- Moon, chimney, roofline: pass. The chimney overlaps the moon cleanly. The roof edge is clean.
- Hard-edged boxes in sky: pass. None seen.
- Pill shapes: **partial fail, fixed.** The two clouds were symmetric lens shapes that read as soft pills. In `art.ts` I replaced each with two overlapping, offset ellipses at 0.7 opacity. After re-capture they are fainter and irregular. The Share control is a text link with an underline, so it is not a pill.
- Blue across most of the screen when half-lit: **borderline.** Page ink, sky, roof, window frames and sills are all blue, but the brick wall is plum and takes up the middle of the screen. I did not change this.
### Remaining flaws
- The moon halo is still a faintly visible lighter disc.
- Conflict slashes on sills are small at 320 px. They were seen at 390 px, not re-read at 320.
- At 390x844 the result screenshot is cropped by the viewport, so the share control is cut off in that image. That is a screenshot-framing issue, not a layout one, and I did not verify it.
- The grayscale test uses a CSS filter, not true luminance measurement.
- Nothing was viewed on a real phone.

## Orchestrator review after task 9.4

- Read `final/solved-320x568.png` (full-page capture, 706 CSS px tall). "Every window lit.", the house label and Share sit below the 568 px fold, so a 320x568 player would not see the result without scrolling.
- Fix: `src/porchlight/boot.ts` now scrolls the ending block into view when the result phase starts (smooth, or instant under reduced motion).
- Guard: `e2e/porchlight-ending.spec.ts` "ending on a short phone" asserts `.share-btn` is in the viewport at 320x568 after a win. Passes.
- Also read `final/conflict-320x568.png` and `final/keyboard-focus-320x568.png`: paired sill scratches readable at 320; parchment focus frame visible inside the window reveal and does not read as a button outline.
