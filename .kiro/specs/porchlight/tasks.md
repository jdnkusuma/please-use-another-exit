# Implementation Plan: Porchlight

## Overview

Language: TypeScript (matches the design). Build order: (A) finish one verified house on the Reference_Board, review its screenshots, then (B) build the daily game, then (C) verify the real build and write the evidence. Property tests are required, not optional. Files live under `src/porchlight/` unless stated.

## Tasks

- [x] 1. Core engine, solver and tests (Reference_Board first)
  - [x] 1.1 Implement `core/board.ts`
    - `Cell`, `Board`, `parseBoard`, `printBoard`; descriptive errors for empty, ragged or invalid text
    - _Requirements: 4.7, 4.8_
  - [x] 1.2 Write property test for board text round trip
    - **Property 6: Board text round trip**
    - **Validates: Requirements 4.7**
  - [x] 1.3 Write property test for malformed text rejection
    - **Property 7: Malformed text is rejected with a message**
    - **Validates: Requirements 4.8**
  - [x] 1.4 Implement `core/engine.ts`
    - `computeState` (lit grid, conflicts, sightlines, clues, solved) and `toggle` (no-op on bricks)
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7_
  - [x] 1.5 Write property test for the sightline rule
    - **Property 1: Light follows the sightline rule**
    - **Validates: Requirements 2.1**
  - [x] 1.6 Write property test for conflicts
    - **Property 2: Conflicts match mutual sight**
    - **Validates: Requirements 2.2, 2.3**
  - [x] 1.7 Write property test for clue counting
    - **Property 3: Clues count candles only**
    - **Validates: Requirements 2.4, 2.5**
  - [x] 1.8 Write property test for the solved state
    - **Property 4: Solved state is exactly the three conditions**
    - **Validates: Requirements 2.6**
  - [x] 1.9 Write property test for toggling
    - **Property 5: Any toggle sequence is allowed, and toggling twice restores state**
    - **Validates: Requirements 2.7, 2.8, 3.3, 3.4**
  - [x] 1.10 Implement `core/solver.ts` and initial `data/boards.ts`
    - `countSolutions(board, limit = 2)` with pruning; export `PRACTICE_HOUSE` and `REFERENCE_BOARD`
    - _Requirements: 4.1, 4.6_
  - [x] 1.11 Write property test for solver against brute force
    - **Property 8: Solver agrees with brute force**
    - **Validates: Requirements 4.1**
  - [x] 1.12 Write fixture tests for Practice_House and Reference_Board
    - Practice_House: one solution, candle at (2,2). Reference_Board: one solution at (1,1), (1,5), (2,3), (5,2), (5,4). Failure messages name the board
    - _Requirements: 4.2, 4.3, 4.5_

- [x] 2. Move the entry point and repoint e2e
  - [x] 2.1 Restructure pages and build inputs
    - Copy the old `index.html` to `missing-reel.html`; new `index.html` loads `src/porchlight/main.ts` with a minimal shell; update `vite.config.ts` inputs (main, missingReel, lastShowing, threeDoor); drop the redirect
    - _Requirements: 1.1, 1.2, 1.3, 1.4_
  - [x] 2.2 Repoint existing e2e specs
    - `layout.spec.ts` and `playthrough.spec.ts` to `/missing-reel.html?case=…`; `last-showing-coexistence.spec.ts` to `/missing-reel.html` with title and comment updated; `last-showing-m2.spec.ts` to `/last-showing.html` and `/last-showing.html?night=one`; check `playwright.compat.config.ts` for `/` or `index.html`
    - _Requirements: 1.2, 1.5_

- [x] 3. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 4. One finished house on the Reference_Board
  - [x] 4.1 Build the SVG art and CSS
    - `ui/art.ts` symbols and façade layout, `porchlight.css` palette tokens and focus ring, once-applied paper grain; three window states, non-tappable bricks with carved digits, five or six silhouettes, upper-left light and down-right sill shadows
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8, 9.9, 9.10, 9.11, 9.12_
  - [x] 4.2 Build `ui/view.ts` and touch input
    - Transparent window buttons over a shared-constant grid, toggle on `pointerdown`, bricks inert, `data-state` hook, 44 px windows at 320 px, render the Reference_Board by default and via `?board=reference&review=1`
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.8, 3.9_
  - [x] 4.3 Implement illumination and feedback in `ui/fx.ts`
    - 250 ms light travel with per-room delays, curtain and silhouette conflict marks with paired sill scratches (equal clarity at any distance), exceeded-clue crack and bar, idle animation paused when hidden
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 9.13_
  - [x] 4.4 Implement the ending
    - Hold at least 1.5 s, curtain ripple, attic hand, Skip control, `data-win-phase` hook
    - _Requirements: 8.1, 8.2, 8.6_

- [x] 5. Screenshot review (gate before adding more boards)
  - [x] 5.1 Write `e2e/porchlight-review.spec.ts`
    - Capture unlit, half-lit, conflict (horizontal and vertical) and solved at 320×568, 390×844 and 1280×800 into `.kiro/specs/porchlight/evidence/screens/`
    - _Requirements: 11.5_
  - [x] 5.2 Review the images at display size and revise
    - Open each PNG at actual size. Fix `art.ts` or `porchlight.css` if a candle is lost in the glow, a brick looks tappable, a sill shadow looks like a missing tile, or the façade reads as separate UI buttons. Re-capture, and record any real before/after improvement in the evidence notes (state plainly if none occurred)
    - _Requirements: 11.5, 11.6, 11.8, 11.9_

- [x] 6. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. The daily game
  - [x] 7.1 Author the seven Daily_Boards
    - Add 5×5 `DAILY_BOARDS`; accept only boards where `countSolutions === 1`; add a test asserting size and uniqueness per board; log any ambiguous candidate actually caught in the evidence notes
    - _Requirements: 4.4, 4.5, 4.6, 11.8, 11.9_
  - [x] 7.2 Implement `core/daily.ts`
    - `utcDateString`, `dayIndex` (epoch 2025-01-01 UTC, positive mod 7), `puzzleNumber`
    - _Requirements: 5.1, 5.2_
  - [x] 7.3 Write property test for the daily mapping
    - **Property 9: Daily mapping is deterministic and cyclic**
    - **Validates: Requirements 5.1**
  - [x] 7.4 Implement `core/save.ts`
    - `serialize`, `deserialize` (null on invalid), `loadSave`, `writeSave` with try/catch and key `porchlight:v1`; drop saves with out-of-range or brick candles
    - _Requirements: 5.3, 5.4, 5.5_
  - [x] 7.5 Write property test for save round trip and invalid input
    - **Property 10: Save round trip and invalid input safety**
    - **Validates: Requirements 5.3, 5.4, 5.5**
  - [x] 7.6 Wire controller, save/resume and the midnight rule
    - Active-puzzle selection, save on every toggle, completed-today reopens solved, earlier-date puzzle keeps its board with a "Switch to today's puzzle" control, today's puzzle loads after finishing an old one, date re-check on `visibilitychange` and a 60 s interval; puzzle number and date imprint under the title
    - _Requirements: 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9_
  - [x] 7.7 Implement `core/share.ts` and the share action
    - `shareText`, then `navigator.share`, then clipboard, then readonly textarea fallback; Share appears after the win ends or is skipped
    - _Requirements: 8.4, 8.5_
  - [x] 7.8 Write property test for share text
    - **Property 11: Share text leaks no solution**
    - **Validates: Requirements 8.4**
  - [x] 7.9 Implement premise, Practice_House and Help in `ui/help.ts`
    - One-time non-blocking two-line premise with `premiseSeen`, optional skippable Practice_House, Help dialog with rules and a practice control, no permanent tutorial panel
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_
  - [x] 7.10 Implement `ui/audio.ts` and the sound toggle
    - Unlock on first gesture, match, curtain and settle cues, mute toggle persisted in save, silent when hidden, silent fallback if init fails
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6_
  - [x] 7.11 Finish keyboard, focus, accessibility and reduced motion
    - Roving tabindex with arrows and Enter/Space, aria labels for window states and conflicts, live clue summary, 44 px controls, reduced-motion timings of 0 with a static win frame and kept conflict marks
    - _Requirements: 3.5, 3.6, 3.7, 3.9, 7.6, 8.3_

- [x] 8. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 9. Verify the actual build
  - [x] 9.1 Add Playwright projects and the play-through spec
    - Add `desktop` (1280×800) and `mobile-390` (390×844) projects beside the 320×568 project; `e2e/porchlight-play.spec.ts` plays entry to win at all three using `page.clock.setFixedTime` and the solution imported from the solver
    - _Requirements: 11.2_
  - [x] 9.2 Write edge-case e2e specs
    - Rapid taps on one window (parity), intersecting horizontal and vertical conflicts, over-satisfied numbered brick, refresh mid-puzzle, UTC midnight during an active puzzle, win with sound off
    - _Requirements: 3.3, 5.4, 5.6, 5.7, 7.3, 7.5, 8.6, 11.3_
  - [x] 9.3 Write touch-target and coexistence e2e specs
    - Window and control `boundingBox` at least 44×44 at 320 px; `/missing-reel.html`, `/last-showing.html?night=one` and the built three-door page still load; Porchlight plays with WebGL disabled
    - _Requirements: 1.2, 1.4, 3.8, 3.9, 11.4_
  - [x] 9.4 Capture final screenshots
    - Re-run the review spec on the final build and review the images again at display size
    - _Requirements: 11.5, 11.6_
  - [x] 9.5 Run the build gate and write `evidence/EVIDENCE.md`
    - Run `npm run build`, `npm test` and `npm run test:e2e`; record results and any failure, the screenshot table, the real improvement example (or a statement that none occurred), and an honest human-playtest list (light-travel feel, sound, one-handed reach on a phone, screen reader pass, win pacing)
    - _Requirements: 11.1, 11.7, 11.8, 11.9, 11.10_

- [x] 10. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Redesign Phase (requirements 7, 9, 11-15)

- [x] 11. Light model (`ui/wave.ts`)
  - [x] 11.1 Implement `ui/wave.ts`
    - `WAVE_STEP_MS = 50`, `WAVE_FADE_MS = 200`, `WAVE_TOTAL_MS = 4*WAVE_STEP_MS + WAVE_FADE_MS = 400`, `litCount`, `planWave` (origin excluded, `delay = dist * WAVE_STEP_MS`, `dir` faces the origin, `kind` light or dark)
    - _Requirements: 7.2, 7.3, 7.4, 7.6, 7.7_
  - [x] 11.2 Write property test for Lit_Count
    - **Property 12: Lit_Count agrees with the engine**
    - **Validates: Requirements 2.1, 7.6, 7.7**
  - [x] 11.3 Write property test for wave membership
    - **Property 13: The wave touches exactly the windows whose lit state changes**
    - **Validates: Requirements 7.2, 7.6, 7.7**
  - [x] 11.4 Write property test for removal
    - **Property 14: Removal never darkens a window that is still lit**
    - **Validates: Requirements 7.6, 7.7**
  - [x] 11.5 Write property test for wave order
    - **Property 15: Nearer windows start first and the wave stays on its row and column**
    - **Validates: Requirements 7.2, 7.3, 7.4**
  - [x] 11.6 Write property test for place/remove symmetry
    - **Property 16: Placing then removing plans the same windows**
    - **Validates: Requirements 7.2, 7.6, 2.8**
  - [x] 11.7 Checkpoint - Ensure all tests pass
    - Ensure all tests pass, ask the user if questions arise.

- [x] 12. Stage, one coordinate system and layout
  - [x] 12.1 Build the stage and compositions
    - `.stage` with `.backdrop`, aspect-locked `.house-frame` (facade img, `svg.house-art`, `svg.fx-art`, `.hit-layer` buttons by percent of the shared `ART` viewBox), `data-scene` from `matchMedia`; desktop (House centred 50-62% of width, height `--house-h`) and phone (fixed 96 px band, 256 px width floor with scroll fallback below it); remove the 560 px `#porchlight-root` column and the edge-feather mask; flat-wall variant for Practice
    - _Requirements: 11.1, 11.2, 11.3, 12.1, 12.2, 12.5, 12.6, 13.1, 13.2, 13.4_
  - [x] 12.2 Move the Title_Block and receipt into the stage
    - Fixed-size Title_Block in `boot.ts` holding title/imprint/Help/Sound, swapped for the receipt (Share, Switch day) on win; Skip stays inside it; delete `.ending`, `.stale-slot` stacking and `scrollIntoView`; keep `data-win-phase` and `data-state` hooks
    - _Requirements: 8.7, 11.4, 11.5, 11.6, 12.3_
  - [x] 12.3 Add the webkit project and write `e2e/porchlight-layout.spec.ts`
    - Add a `webkit` Playwright project limited to the layout spec (chromium runs it too). Assert: `scrollHeight`/`scrollWidth` within the viewport at 1280×720 and 1440×900 with the result shown and with Help open; House height and centre position; bottom-row Windows and every control visible and clickable without scrolling; `elementFromPoint` returns each Window button after resize, width/height swap and simulated 200% zoom; 44×44 targets at 320×568; no scroll at 390×844; scroll fallback below 480 px height keeps controls reachable
    - _Requirements: 3.8, 3.9, 11.1, 11.5, 11.6, 11.7, 11.8, 12.4, 12.5, 12.6, 13.3, 15.2, 15.3_
  - [x] 12.4 Checkpoint - Ensure all tests pass
    - Ensure all tests pass, ask the user if questions arise.

- [x] 13. Baked artwork and live windows
  - [x] 13.1 Write `scripts/bake-porchlight.mjs` and `ui/backdrop-art.ts`
    - Render street (desktop and phone) and window-free facade masonry once with grain and etched hatching; write `public/porchlight/*.jpg`; add `npm run bake:porchlight`; include the three recognisable details and clear luminance layering; commit outputs
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 14.3_
  - [x] 13.2 Write asset tests
    - Vitest: total size of `public/porchlight/*` ≤ 1.5 MB; baked street band luminance strictly increases; numeral-over-brick contrast ≥ 4.5:1
    - _Requirements: 9.2, 9.11, 14.3_
  - [x] 13.3 Update live art in `ui/art.ts`
    - Export scenery pieces; add `.l-edge`, `.l-amber`, `.l-sill`, `.spill` and the cool sill edge; keep candle, clue and brick art distinct; remove the whole-façade `#paper-grain` filter after profiling it once (20 toggles in a Chromium trace) and record the numbers for the evidence file
    - _Requirements: 9.5, 9.6, 9.10, 9.11, 14.1, 14.2_
  - [x] 13.4 Checkpoint - Ensure all tests pass
    - Ensure all tests pass, ask the user if questions arise.

- [x] 14. The tap sequence
  - [x] 14.1 Wire the light wave into `ui/view.ts` and CSS
    - Set `data-state`, `data-from` and `--wd` from `planWave`; opacity-only transitions edge → interior → sill; removal darkens only Lit_Count 0 rooms; latest plan wins so rapid taps retarget without a jump; remove veils, `lightTravel`, `staggerDelay`
    - _Requirements: 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 14.2_
  - [x] 14.2 Implement contact in `ui/fx.ts`
    - Candle visible within 100 ms; spark, catch, settle phases with an asymmetric flame; warm brick spill and cool sill edge
    - _Requirements: 3.1, 7.1_
  - [x] 14.3 Finish conflict, win, ambient, reduced motion and mute
    - Curtain twitch, silhouette and persistent paired sill marks cleared within 400 ms; exceeded-clue indicator; win hold ≥ 1.5 s, curtain ripple, attic hand, Skip; ambient scheduler (one Window per second, off when hidden); reduced motion zeroes delays and keeps conflict marks; win works with sound off
    - _Requirements: 7.10, 7.11, 7.12, 7.13, 7.14, 7.15, 8.1, 8.2, 8.6_
  - [x] 14.4 Write `e2e/porchlight-light.spec.ts` and `e2e/porchlight-perf.spec.ts`
    - Per-frame opacity sampling: wave 250-400 ms, nearer first, edge before interior before sill, overlapping sources stay fully lit on removal, no jump on retarget, final state within 400 ms, conflict marks gone within 400 ms, reduced motion. Chromium trace of 40 toggles on the Reference_Board: p95 main-thread work ≤ 16 ms, logged
    - _Requirements: 7.1-7.15, 14.4, 15.4, 15.5, 15.6_
  - [x] 14.5 Checkpoint - Ensure all tests pass
    - Ensure all tests pass, ask the user if questions arise.

- [x] 15. Polish the Reference_Board (gate before full verification)
  - [x] 15.1 Update `e2e/porchlight-review.spec.ts` and capture
    - Capture unlit, half-lit, conflict and solved at 1440×900, 1280×720 and 390×844 into `evidence/redesign/after/`, plus a 320×568 playthrough frame sequence
    - _Requirements: 15.7, 15.8_
  - [x] 15.2 Review the images at actual size and revise
    - Fix `art.ts`, `backdrop-art.ts` or CSS for a candle lost in the glow, a tappable-looking brick, a shadow that reads as a missing tile, or a façade that reads as separate buttons; re-bake and re-capture; log each real change, or state that none was needed
    - _Requirements: 9.9, 9.10, 15.9_
  - [x] 15.3 Record the video
    - Playwright `recordVideo` of placement, propagation, removal and a Conflict to `evidence/redesign/video/`
    - _Requirements: 15.7_
  - [x] 15.4 Checkpoint - Ensure all tests pass
    - Ensure all tests pass, ask the user if questions arise.

- [x] 16. Full verification and evidence
  - [x] 16.1 Repair existing specs broken by the new DOM
    - Update `porchlight-ending`, `porchlight-play`, `porchlight-review`, `porchlight-help`, `porchlight-midnight`, `porchlight-touch-coexistence` and others for the removed `.ending`, Title_Block receipt and new frame structure; unit and property tests 1-11 must still pass
    - _Requirements: 13.4, 15.1_
  - [x] 16.2 Write the full-flow spec
    - Chromium and webkit: Help, Practice, a daily solve, the ending, rapid toggles, overlapping sources, reduced motion, keyboard play, save/resume
    - _Requirements: 13.4, 15.1, 15.4, 15.5, 15.6_
  - [x] 16.3 Run the gate and write `evidence/redesign/REDESIGN.md`
    - Run `npm run build`, `npm test`, `npm run test:e2e`; record results and failures, the before/after table (using `before/metrics-chromium.json` and `metrics-webkit.json`: scroll dimensions, House height, perf, grain profile), video path, review log, and an honest "simulated, not real devices" list (Mac trackpad and Retina, phone touch, rotation, OS zoom and safe areas, timing and sound feel)
    - _Requirements: 15.1, 15.7, 15.8, 15.9, 15.10_

- [x] 17. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- All property tests are required and run with `numRuns: 100`, tagged `// Feature: porchlight, Property N: …`.
- The screenshot review (task 5) must pass before task 7 adds more boards.
- The evidence write-up reports only what actually happened.
- Redesign phase (11-17): all property tests are required; the Reference_Board review (15) gates full verification (16).

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "1.3", "1.4"] },
    { "id": 2, "tasks": ["1.5", "1.6", "1.7", "1.8", "1.9", "1.10"] },
    { "id": 3, "tasks": ["1.11", "1.12", "2.1"] },
    { "id": 4, "tasks": ["2.2"] },
    { "id": 5, "tasks": ["3"] },
    { "id": 6, "tasks": ["4.1"] },
    { "id": 7, "tasks": ["4.2"] },
    { "id": 8, "tasks": ["4.3"] },
    { "id": 9, "tasks": ["4.4"] },
    { "id": 10, "tasks": ["5.1"] },
    { "id": 11, "tasks": ["5.2"] },
    { "id": 12, "tasks": ["6"] },
    { "id": 13, "tasks": ["7.1", "7.2", "7.4", "7.7"] },
    { "id": 14, "tasks": ["7.3", "7.5", "7.8"] },
    { "id": 15, "tasks": ["7.6"] },
    { "id": 16, "tasks": ["7.9"] },
    { "id": 17, "tasks": ["7.10"] },
    { "id": 18, "tasks": ["7.11"] },
    { "id": 19, "tasks": ["8"] },
    { "id": 20, "tasks": ["9.1"] },
    { "id": 21, "tasks": ["9.2", "9.3"] },
    { "id": 22, "tasks": ["9.4"] },
    { "id": 23, "tasks": ["9.5"] },
    { "id": 24, "tasks": ["10"] },
    { "id": 25, "tasks": ["11.1"] },
    { "id": 26, "tasks": ["11.2", "11.3", "11.4", "11.5", "11.6"] },
    { "id": 27, "tasks": ["11.7"] },
    { "id": 28, "tasks": ["12.1"] },
    { "id": 29, "tasks": ["12.2"] },
    { "id": 30, "tasks": ["12.3"] },
    { "id": 31, "tasks": ["12.4"] },
    { "id": 32, "tasks": ["13.1"] },
    { "id": 33, "tasks": ["13.2", "13.3"] },
    { "id": 34, "tasks": ["13.4"] },
    { "id": 35, "tasks": ["14.1"] },
    { "id": 36, "tasks": ["14.2"] },
    { "id": 37, "tasks": ["14.3"] },
    { "id": 38, "tasks": ["14.4"] },
    { "id": 39, "tasks": ["14.5"] },
    { "id": 40, "tasks": ["15.1"] },
    { "id": 41, "tasks": ["15.2"] },
    { "id": 42, "tasks": ["15.3"] },
    { "id": 43, "tasks": ["15.4"] },
    { "id": 44, "tasks": ["16.1"] },
    { "id": 45, "tasks": ["16.2"] },
    { "id": 46, "tasks": ["16.3"] },
    { "id": 47, "tasks": ["17"] }
  ]
}
```
