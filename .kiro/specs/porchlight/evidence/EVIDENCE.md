# Porchlight evidence (task 9.5)

Run on Thu 3 Dec 2026 (system date), from the repo root. Port 4173 was cleared first with `lsof -ti:4173 | xargs kill -9` (before the Playwright run as well).

## Build gate

| # | Command | Result | Counts |
|---|---|---|---|
| 1 | `npx tsc --noEmit` | pass, exit 0 | no diagnostics |
| 2 | `npm test` (`vitest --run`) | pass, exit 0 | 83 test files, 449 tests, all passed |
| 3 | `npm run build` (`tsc && vite build`) | pass, exit 0 | built in 255 ms. Warning only: `three` chunk is 748.59 kB (over the 500 kB advisory) |
| 4 | `npx playwright test` (same suite as `npm run test:e2e`) | pass, exit 0 | 151 tests passed in 2.0 m, across the configured projects including `mobile-375` |

No failures occurred in any of the four commands. `npm test` printed jsdom "HTMLCanvasElement getContext not implemented" notices. They did not fail any test.

## Screenshots

Final images are in `evidence/screens/final/` (23 files). Originals from before the review are in `evidence/screens/before/` (18 files). Draft iterations are in `evidence/screens/draft/`. Reasoning for each change is in `review-notes.md`.

| State | 320x568 | 390x844 | 1280x800 |
|---|---|---|---|
| Unlit | `screens/final/unlit-320x568.png` | `screens/final/unlit-390x844.png` | `screens/final/unlit-1280x800.png` |
| Half-lit | `screens/final/half-lit-320x568.png` (grayscale: `half-lit-gray-320x568.png`) | `screens/final/half-lit-390x844.png` | `screens/final/half-lit-1280x800.png` |
| Conflict | `screens/final/conflict-320x568.png` | `screens/final/conflict-390x844.png` (also `conflict-neighbour-`, `conflict-distant-`, `conflict-distant-reduced-`) | `screens/final/conflict-1280x800.png` |
| Solved | `screens/final/solved-320x568.png` | `screens/final/solved-390x844.png`, `solved-hold-390x844.png`, `result-390x844.png` | `screens/final/solved-1280x800.png` |
| Exceeded clue | | `screens/final/exceeded-390x844.png` | |
| Premise / help / practice / keyboard focus | `premise-`, `help-`, `practice-`, `keyboard-focus-320x568.png` in `screens/final/` | | |

### Before / after for the review

| Review item | Before | After |
|---|---|---|
| 1. Solved frame (dark barred curtains to warm cloth) | `screens/before/solved-390x844.png`, `before/result-390x844.png` | `screens/final/solved-390x844.png`, `final/result-390x844.png` |
| 2. Desktop sky panel edge | `screens/before/half-lit-1280x800.png` | `screens/final/half-lit-1280x800.png` |
| 3. 320 dead band | `screens/before/conflict-320x568.png` | `screens/final/conflict-320x568.png` |
| 4. Conflict marks | `screens/before/conflict-320x568.png` | `screens/final/conflict-320x568.png` |
| 5. Imprint wording | all `before/` images | all `final/` images |
| 6. Result at 320 off-screen | `screens/final/solved-320x568.png` (full-page capture, 706 CSS px tall) | fixed in code and guarded by an e2e test, see below |

Also in `before/`: `unlit-*`, `half-lit-*`, `solved-*`, `conflict-*` variants for 320, 390 and 1280, plus `conflict-distant*`, `conflict-neighbour`, `exceeded` and `solved-hold`. Counts: 23 final, 18 before.

## Kiro write-up: two real examples

### (a) The solver caught ambiguous and unsolvable boards

Source: `evidence/solver-log.md`. Ten first-draft 5x5 boards were hand-written, then checked with `countSolutions(board, 2)`. Only drafts #1 (the Reference_Board) and #9 were unique as written. Two were ambiguous (count 2: #2 and #5) and six had no solution (count 0: #3, #4, #6, #7, #8, #10). Fixes took further rounds. Some fixes were still ambiguous or unsolvable. For example #2 with a clue 1 added at (5,5) still had count 2, and #3 with a 3 changed to 2 gave count 2. Boards #7 and #10 were abandoned. Seven boards shipped, all with count 1, re-verified by `src/porchlight/data/boards.test.ts`.

Orchestrator re-check: all 21 boards in the log's tables were re-run through `countSolutions(board, 2)` and every logged count matched. The re-check also found that the summary line said "Nine of ten" first drafts were not unique. The table shows eight, so the line was corrected to eight.

### (b) The screenshot review led to visible improvements

Source: `evidence/review-notes.md`.

- Solved frame: closed curtains were opaque plum with thin vertical stripes, which read as barred shutters, and the frame was darker than the lit house. They became honey-to-parchment cloth with broad soft folds and a warm glow behind them. `solved-390x844.png` is now described as the warmest frame in the set.
- Desktop sky card edge: at 1280x800 the art sat in a visibly different rectangle, because the sky fill was multiplied by the paper grain. The sky fill was removed, clouds and ground now fade, and the art is feather-masked. No panel edge is visible in `half-lit-1280x800.png`.
- 320 dead band: the page was about 803 CSS px tall, with a 112 px empty `.ending` slot between the doorstep and the controls. Controls now sit under the house and `.ending` is hidden while empty. At 320x568 the page is 568 px tall with no scroll.
- Imprint made honest: "No. 702 · 3 December 2026" implied 702 unique puzzles. It now reads "House N of 7 · date".
- Result scrolled into view at 320: in `final/solved-320x568.png` the "Every window lit." line, house label and Share control sat below the 568 px fold. `src/porchlight/boot.ts` now scrolls the ending block into view when the result phase starts. `e2e/porchlight-ending.spec.ts` "ending on a short phone" asserts `.share-btn` is in the viewport at 320x568 after a win, and it passes in this run.

Review limits, as recorded in `review-notes.md`: the moon halo is still a faintly visible lighter disc, and conflict slashes at 320 px are small. Several final images (help, practice, keyboard-focus, exceeded, solved-*, unlit-*, desktop) were regenerated but not individually re-read at the 9.4 pass. The orchestrator later read `solved-320x568`, `conflict-320x568` and `keyboard-focus-320x568`. Nothing was viewed on a real phone.

## Needs a human playtest

Nothing below has been verified by a person on a device.

1. Real phone touch feel and latency.
2. Sound, by ear.
3. Whether first-time players grasp the rules from the two-line premise.
4. Difficulty curve of the seven boards. They are ordered by clue density, which was not measured against player difficulty.
5. The 250 ms light travel and the flame flicker, by eye.
6. Screen reader behaviour. Keyboard use and live-region text are covered by e2e, but no real screen reader was used.
7. Performance of the grain filter on low-end phones.
8. Whether the conflict silhouette reads as intended in adjacent pairs.
9. The muted-first-tap AudioContext creation.
