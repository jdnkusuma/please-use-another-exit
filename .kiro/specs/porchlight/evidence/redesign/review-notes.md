# Task 15.2 review notes

Images reviewed at actual size from `after/` (re-captured by `e2e/porchlight-review.spec.ts`). The "before" for each change is the `after/` capture taken at the start of this task; those files were overwritten, so the older `before/` set (unlit only, pre-redesign) is the only preserved original. Files named below are the current ones.

## 1. Conflict marks (`conflict-1440x900.png`, `conflict-1280x720.png`, `conflict-390x844.png`)
Problem: the "///" was about 3 units tall inside a 6-unit sill, a few px on desktop.
Change (`ui/fx.ts` `scratchMark`, `fx-sill-clip`): each sill of a pair now carries a jagged crack across the full sill width plus a bold "///" at both ends that reaches above and below the ledge (y 54.6 to 65.6, clear of the glass). Parchment on a dark keyline, about 3x the earlier weight. Pure shape and value, so it reads in grayscale and with reduced motion (the captures run with reduced motion).
Still weak: at 390 wide it is clear but busy next to the candle base. The crack is symmetric and a little heavy for a "scratch"; I kept it because legibility was the request.

## 2. Phone empty sky (`half-lit-390x844.png`, `playthrough-320x568-*.png`)
Problem: the house is width-limited at 390, so spare height became an empty band between the Help/Sound row and the moon.
Change (`porchlight.css`): new `--top-off` (0 to 84 px) centres the 96 px title/controls band in that spare sky; the premise uses the same offset. Desktop sets it to 0. At 390x844 the band moved down about 62 px; the moon-to-controls gap fell from about 125 px to about 65 px, with about 62 px of sky above the title.
Not done: the house is not scaled up. The wall already spans 94% of the viewport width, and scaling it would cause horizontal overflow or push windows off screen. So the sky is redistributed, not removed. At 320x568 the shift is about 20 px. Windows stay at 47 px at 320; metrics files show no horizontal overflow.
Also fixed: at 320 the receipt title "EVERY WINDOW LIT." wrapped to two lines and touched the hairline (`playthrough-320x568-06-solved-receipt.png`). `.result-title` now uses `clamp(12px, 4.1vw, 15px)`, `letter-spacing: .1em`, `nowrap`; it fits on one line.

## 3. Solved candles (`solved-1280x720.png`, `solved-1440x900.png`, `solved-390x844.png`)
Problem: closed curtains left only tiny flame outlines.
Change (`ui/fx.ts` `candleThroughCloth`, `closeCurtains`): windows that held a candle get, inside the closed cloth, a soft plum shadow, a backlit cream wax body, a flame bloom and a bright core, fading in with the curtain glow. The warm cloth is unchanged. The candles now read as pale wax shapes under a halo, in every candle window.
Still weak: the wax is a flat shape and slightly pale against the lightest cloth; the original flame outline still sits on top of the bloom.

## 4. Desktop roofline (`unlit-1440x900.png`, `half-lit-1440x900.png`, `solved-1280x720.png`)
Change (`ui/backdrop-art.ts` `distantRoofline`, re-baked with `npm run bake:porchlight`, 384 KB total): the far plane fill went from #101b2b-#25394f to #1a2b41-#2e4760, chimney pots #1a2b41, window marks .35 to .5, roof edge lines .12 to .28. Gables and pots now show as a hazy petrol-blue skyline left of the house, still below the neighbours in value. Four planes read (sky, far roofline, neighbours, house/fence).
Still weak: on the right the neighbours hide most of it; it shows mainly on the left.

## Checks
- `tsc --noEmit`: clean. `vitest run`: 89 files, 464 tests pass (includes the asset size and luminance tests).
- `e2e/porchlight-review.spec.ts`: 28 passed.
- `e2e/porchlight-layout.spec.ts` in webkit: 14 passed.
- Full `e2e/porchlight*` on chromium projects: 173 passed, 12 failed (mobile-320 and mobile-375; edge midnight/sound-off tests, help Help-opens test, midnight test). They wait on `.result` and similar selectors that the redesign removed; this is task 16.1 (repair existing specs), not caused by these changes. I did not verify them against an earlier commit.
- Gotcha: `playwright.config.ts` reuses a running preview server, so after editing source run `npm run build` before re-capturing, or the images show a stale build.

## Checkpoint 15.4: a real tap bug found by the existing specs

- 12 existing e2e tests (edge, help, midnight) failed at 320x568 and 375x667 after the redesign. The Playwright error was not a missing selector: `<svg class="house-art"> intercepts pointer events` on the Help, Skip and switch buttons.
- Cause: on short phones the Title_Block overlaps the top of the House frame (at 320x568 Help spans y 77-121, the house starts at y 96). Both had `z-index: 1` and the house came later in the DOM, so a tap on the lower half of Help hit the house art.
- Fix: `.stage > .title-block { z-index: 2; }` in `porchlight.css`. No spec changed. All 12 pass.
