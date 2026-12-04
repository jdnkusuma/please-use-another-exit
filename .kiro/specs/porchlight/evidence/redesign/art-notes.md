# Porchlight baked art: notes (task 13.1)

No image-generation tool was available. The art is layered SVG (`src/porchlight/ui/backdrop-art.ts`), rendered once in Chromium by `scripts/bake-porchlight.mjs` (`npm run bake:porchlight`). Grain, hatching and dry-brush are painted in at bake time. Nothing is a live filter.

## How the layers register
- Everything is drawn in house units (the 344 x 604 `ART` box). The street SVG's viewBox is the house box plus scenery (`SCENES` in `backdrop-art.ts`); `facade.webp` is exactly the house box.
- CSS scales the street from the House size, not with `cover`, so the facade lands on the same spot of the street in every viewport. Desktop: house box 1056/1080 of the image height, centre at 56% of the width. Phone: house box 520/900 of the image width, standing on the bottom edge.
- The moon, halo and crooked chimney live in the facade image. That is why the chimney cuts across the moon in both compositions: they can never drift apart.
- Foreground railings and the branch are drawn in both images from the same coordinates and seeds. The street clips them out of the house box, so nothing is doubled.

## Deviations from the brief and design
- **Facade is WebP, not JPEG.** It needs alpha (moon halo, roof edge, railing sit on the street). JPEG has none.
- **Stone courses, not per-window lintels and sills.** A Board decides which cells are windows and which are bricks, so per-cell stone cannot be baked. The baked facade has a continuous lintel course and sill course on every storey, in 60-unit blocks aligned to the cell grid. Each block has a cool upper-left edge and a lower-right cast shadow. The live layer still draws the window surround, glass and its own sill on top (task 13.3).
- **Foreground gate is darkest, not brightest.** The design text says gate luminance increases toward the viewer, the brief says darkest. I followed the brief. Contrast against the layer behind still rises (sky to roofline to facade to a near-black gate), but a strict "mean luminance increases" test (13.2) would fail on the gate band. The test should compare contrast, not luminance.
- Window openings are not cut out of the facade image (see above). Brick shows under every live window surround.

## Wiring
- `.backdrop` now uses `street-phone.jpg` / `street-desktop.jpg` (scene by the same media query as the stage). The CSS placeholder street is gone.
- `view.ts` adds `img.facade` under the live SVG and calls `renderHouse(..., { baked: true })`, which skips the sky, moon, roof, wall, cornice, pipe and door. Practice (crop mode) keeps the old flat art.
- Layer order inside `.house`: facade (0), live art (1), fx (2), hit buttons (3).
- The old `#paper-grain` filter on the live cells is still there. Removing it is task 13.3.

## Keep-out check
Playable windows occupy x 18 to 318, y 196 to 526. Branch points are clamped to y <= 104. Railing spear tips reach y 548. Gate pier ball finials top out at y 536. Street end piers sit at x < 0 and x > 344.

## Review loop (what I looked at, what I changed)
Screenshots in `evidence/redesign/wip/` (`v1` to `v4`, four sizes each).

**v1** (first bake wired in)
- Neighbouring houses were as bright as the facade and as tall as the roof. The left ones sat directly behind the title text and their windows competed with it.
- The branch was a straight limb with perpendicular stubs that read as an X.
- The lamp halo was two hard-edged discs.
- Pale ghost blobs showed to the right of the wall: the weathering ellipses were not clipped to the wall.
- The chimney only touched the right edge of the moon.
- Changes: neighbours darkened with a per-building dim overlay and lowered (left ones to a low, very dark terrace); branch rewritten as a tapering, forking limb with twigs at acute angles; lamp halo made a radial gradient; weathering clipped to the wall; chimney shifted 17 units left so it crosses the moon body; facade bricks and left-edge moonlight raised slightly so the House is the brightest object.

**v2**
- House clearly brightest, title legible, chimney across the moon at all four sizes.
- Measured clue contrast: the 99th percentile of baked brick against parchment was 4.49:1, below 4.5.
- Change: darkened the two lightest brick tones and the wall moonlight wash. Result: median 7.8:1, 95th percentile 5.7:1, 99th 4.78:1.

**v3 to v4**
- Re-baked at higher resolution because the size budget allowed it: desktop 3200 x 1800, phone 1350 x 2400, facade 1032 x 1812. No composition change.

Measured luminance of four bands of the street (sky, roofline, mid, foot): desktop 0.0086, 0.0134, 0.0149, 0.0112. Phone 0.0063, 0.0131, 0.0196, 0.0159. The foot band includes the dark railing and the pavement.

## What still looks weak
- The distant roofline (plane 2) is almost invisible on desktop: the neighbours hide most of it and it is deliberately close to the sky in value. It reads as a faint serrated edge.
- The neighbours are regular grids of near-identical windows. They read as stock, not hand-drawn. They need irregular heights, varied window sizes and a few shop fronts.
- The window rows look like ladders. The lintel and sill courses are evenly spaced and equally strong. Weakening the lintel course would help.
- Door, gate leaves and lantern are crowded into the bottom 60 units and the door is hard to read through the ironwork.
- Gouache feel is mostly in the sky. Brick and roof read as clean vector with texture, not painted.
- The dry-brush streaks in the sky are uniformly horizontal and show as banding at 390 wide.
- Left side of the street is a dark mass with no focal point; it is quiet on purpose for the title, but flat.
- Not seen yet: the lit/candle window states against the baked wall (live layer is still the old art), WebKit rendering, and a real Retina display.
- Pre-existing, not from this task: on 390 x 844 and 320 x 568 the premise lines overlap the Help and Sound buttons.

## Task 13.3: live window layer, grain profile, v5 review
### #paper-grain profile (`scripts/profile-porchlight-toggles.mjs`)
Chromium headless, 4x CPU throttle, 20 toggles x 3 passes (60 per size), time from pointerdown to the second rAF after it.
| size | | mean | median | p90 | max |
|---|---|---|---|---|---|
| 1440x900 | before (filter on #art) | 26.2 ms | 22.9 | 27.5 | 180.5 |
| 1440x900 | after (no live filter) | 24.8 ms | 22.9 | 24.1 | 128.3 |
| 390x844 | before | 22.8 ms | 22.9 | 23.5 | 23.8 |
| 390x844 | after | 22.7 ms | 22.9 | 23.5 | 24.6 |
Honest reading: headless rAF is quantised to about 11 ms frames, so medians do not move. Only the desktop mean, p90 and worst case improve (p90 27.5 to 24.1; the one 180 ms outlier was a first-toggle spike, 128 ms after). The filter was cheap on this hardware; it is removed anyway because grain is baked and a turbulence filter over the whole façade is a risk on weak phones. No Playwright trace was taken.
The filter now exists only on the static scenery group of the flat Practice art (`#scenery`), which does not repaint on toggles.
### Live layer
Stone surround/lintel/sill with `.l-edge` (cool upper-left light) and `.l-edge-shade` (lower-right shade), `.l-sill` with a honey rim only when a candle burns, `.spill` honey wash under a burning candle's sill (drawn after all cells so it also warms the lintel of the window below; synced in `view.ts`), ivory wax body with highlight and wick. Lit-by-other is a dimmer amber (0.8) with an empty sill and no spill; candle is full amber plus glow. Scenery functions are exported.
### Fixes to 13.1 art (re-baked, 380 KB total)
1. Neighbours: irregular storey heights, window sizes and bays, blank bays, three shop fronts, dim blinds, two faintly warm panes in the whole street.
2. Baked lintel course removed; sill course kept at 42% opacity. Live lintels carry the rhythm.
3. Gate leaves swung open against the piers, rails split around the doorway, lantern moved left. Door and doorstep read.
4. Phone premise now takes the whole 96 px band (lines in the title row, Practice/Skip in the controls row). Title, Help and Sound are hidden until it is dismissed, then return. Desktop unchanged.
5. Sky brush: strokes lean up to 16 degrees, lengths skewed short with a few long sweeps, four tones.
### v5 review (`wip/v5-*`, chromium and webkit, four sizes; unlit, half-lit, conflict; premise at 390/320; grayscale half-lit at 320x568)
Read at actual size: the three states are distinct in grayscale at 320x568 (black glass / mid-grey lit / bright with ivory candle). House is clearly the board. Still weak: the spill is subtle at 320 wide (about 5 units of masonry under the sill, so it mostly lands on the next lintel); I raised its opacity after the first capture and did not recheck every size. Numerals are crisp, no plaque added. Neighbour warm panes read as dim tan.

## Task 14.2: candle contact and first-tap latency
### Contact (ui/fx.ts, porchlight.css)
- Wax and wick are in the art (`.l-candle`) and show on the next frame: entering `data-state='candle'` has no transition. Removal fades the wax in 90 ms (opacity only).
- Flame (fx layer, opacity/transform only), keyframes `flame-ignite` 400 ms: sparks 0-80 ms (three tiny dots fly out from the wick), catch 80-200 ms (thin, tall flame and glow fade in), settle 200-400 ms (overshoot, then lean -3deg toward the upper-left light), then the existing flicker on an inner group. The flame path is asymmetric (tip off-centre). `data-phase` = spark / catch / settle on `.flame-fx` mirrors the keyframes.
- Warm spill under the sill fades in 140 ms (40 ms delay, with the room) and out on removal.
- Removal: ghost flame shrinks in 130 ms, a faint wisp rises (50-330 ms), ghost removed after 300 ms. Restored candles (load) burn steady, no sparks.
- Reduced motion: base style is the settled flame; sparks hidden, no animations or transitions, no ghost.
- Checked in a 3x Chromium screenshot at 390x844 (wax, wick, small leaning flame, spill visible).

### First-tap latency bug
Probe: `scripts/probe-tap-latency.mjs` (fresh context per run, Chromium, 390x844, real `page.mouse.click`, built site on :4173). `handler` = pointerdown timestamp to the end of the page's pointerdown handlers; `frame` = to the first rAF callback after it.
Cause: the first tap created the AudioContext synchronously in the pointerdown handler (`unlockOnce`) plus cold first-use style/JIT work. Handler time on the first tap was 8 ms median, up to 137 ms.
Fix: (1) `boot.ts` runs `unlockOnce()` and the cues after the next frame (rAF then a task); the tap's user activation is still valid. (2) `view.prewarm()` runs from `requestIdleCallback`: one synchronous dry toggle of the first window and back, transitions off, state restored, so the first real tap hits warm style and flame/wave code.

| 20 runs | handler median / max | frame median / max |
|---|---|---|
| Before, first tap | 8.1 / 137.3 ms | 38.2 / 163.2 ms |
| Before, first tap after a control click on empty wall | 9.9 / 133.2 ms | 44.4 / 160.2 ms |
| After, first tap | 1.5 / 1.7 ms | 34.9 / 38.1 ms |
| After, first tap after a control click | 1.4 / 2.4 ms | 4.6 / 42.9 ms |
| Before, taps 2-4 | 3.2 / 4.7 ms | 8.7 / 17.2 ms |
| After, taps 2-4 | 1.6 / 2.4 ms | 11.0 / 16.5 ms (7.8 / 16.4 with control) |

The ~35 ms "frame" on the very first input is the browser's own idle wake-up (a click on empty wall costs the same, 35 ms median), not page work. "Before" numbers were taken with the new fx code but without the two fixes.
