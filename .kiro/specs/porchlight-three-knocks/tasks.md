# Implementation Plan: Porchlight Three Knocks

## Overview

Language: TypeScript (matches the design and the existing `src/porchlight/` code). Files live under `src/porchlight/` unless stated. This plan touches only the files listed. It does not change `.kiro/specs/porchlight/`.

Build order, which matches the design's Implementation Order:

1. Pure core: Plate model, Judge, attempt reducer, gesture gate, Pencil core.
2. The Recovery_Board data and its automated verification, then save, resume and share as pure modules.
3. The playable routes: one shared input path, the Pencil toggle with visible marks, the `P` shortcut and keyboard state, the anchored Snuff_Confirmation with free cancel and focus return, the minimal Reference_Board and Recovery_Board routes, the normal daily route, the result block and Practice_Run, save and resume wiring, and the premise. A smoke test then loads every route.
4. Door_Marks, Visitor and the escape performance, then the Knock sequence and the loss performance.
5. Browser tests that need those routes. Reload tests come after save and resume exist (task 7.6).
6. Layout, evidence and the Phase 1 gate. Phase 2 (generated Calendar) follows. In Phase 2 the full-calendar uniqueness, deduction and variety checks run before the Calendar is wired into the daily route.

Every test task below verifies a mandatory requirement or a mandatory property, so none is optional. Evidence is reported only as observed. A check that has not been run is reported as "not run". Playtest answers are written only by the human who gives them, and an agent never fills them in.

## Tasks

- [x] 1. Plate model: sockets, latch, zero glyph
  - [x] 1.1 Implement `core/plates.ts`: `adjacentWindows`, `derivePlates`, `PlateState`
    - Candle_Count reads only `adjacentWindows`; never reads `computeState().lit`
    - _Requirements: 2.1, 2.4, 2.6, 2.8, 2.13_
  - [x] 1.2 Write property test for Candle_Count independence
    - **Property 1: Candle_Count reads only adjacent candles**
    - **Validates: Requirements 2.1, 2.4, 2.6, 2.8, 2.14**
  - [x] 1.3 Write property test for sockets/latch agreement
    - **Property 2: Sockets and Latch agree with Candle_Count**
    - **Validates: Requirements 2.3, 2.5, 2.7, 2.15**
  - [x] 1.4 Implement `core/plates.ts`: `progress(board, candles)` and `Phase`
    - `litUnfinished` iff all Windows lit and at least one Seal open; `victory` iff `computeState().solved`; singular "1 seal open" and plural "K seals open"
    - _Requirements: 3.1, 3.2, 3.3, 3.9, 3.10_
  - [x] 1.5 Write unit tests for zero, edge and corner Plates, all-seals-finished-one-window-dark, and the Illustration A fixture
    - Illustration A literal case: one hollow socket, readout "All windows lit · 1 seal open"
    - A board with every Seal finished and one Window dark: Victory requires all three conditions together
    - _Requirements: 2.13, 3.3, 3.10, 22.2, 22.4_
  - [x] 1.6 Write property test for the progress readout
    - **Property 3: Progress readout is a pure function with the right phase**
    - **Validates: Requirements 3.1, 3.13**
  - [x] 1.7 Write property test for Victory
    - **Property 4: Victory is exactly the three conditions**
    - **Validates: Requirements 3.9, 3.14**
  - [x] 1.8 Write a distant-light-versus-plate-count fixture test
    - A Candle lights an Adjacent_Window of a Plate from a distance without being on it; assert the Lit count changes while that Plate's Candle_Count and Sockets stay unchanged
    - _Requirements: 2.8, 22.3_

- [x] 2. Plate rendering, readout and inspection components
  - [x] 2.1 Implement `ui/plate-view.ts`
    - Render a Plate as a `<button>` with engraved numeral, socket row, latch, Zero_Glyph; apply the four visual states from the design table; 44×44 CSS px minimum
    - _Requirements: 2.2, 2.3, 2.7, 2.9, 2.11, 2.12_
  - [x] 2.2 Implement `ui/readout.ts`
    - One-line `<p class="readout">`, numeric and "All windows lit" forms with correct pluralization, fixed-height Caption_Slot beneath it
    - _Requirements: 3.1, 3.3, 3.4, 3.5, 3.8, 3.11, 3.12_
  - [x] 2.3 Implement `ui/inspect.ts` with the lit-unfinished caption
    - `inspectCaption(plate, phase)`: for an open Plate in `litUnfinished`, "N of T candles beside this seal. An existing candle needs to move." with the real counts ("candle" when T is 1); a finished Plate shows only the first sentence
    - Outline only `p.adjacent` in one static style with no animation, glow, arrow or emphasis, identical in every state
    - Accessible name and polite live region carry the same two sentences; the text names no Window and no Candle
    - 3000 ms timer on tap, persists on keyboard focus until blur/Escape
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 4.9, 4.10, 4.13, 4.15, 4.16, 4.17, 4.18, 4.19_
  - [x] 2.4 Write property test for Plate_Inspection targeting
    - **Property 5: Plate inspection outlines exactly the adjacent set**
    - **Validates: Requirements 4.1, 4.4, 4.5, 4.14**
  - [x] 2.5 Write property test for the lit-unfinished caption
    - **Property 16: The lit-unfinished caption is exact and names nothing**
    - **Validates: Requirements 4.14, 4.15, 4.18, 4.19, 4.20**
  - [x] 2.6 Write unit tests for the rendered components
    - Illustration A fixture rendered through `plate-view.ts` and `readout.ts`: hollow ring, raised latch silhouette, readout text
    - Caption and accessible name for K=1 and K>1 open seals, for T=1 singular, and for a finished Plate in the lit-unfinished state
    - The outline style is the same in the lit-unfinished state as in the building state
    - _Requirements: 2.9, 3.3, 4.15, 4.16, 4.17, 4.19, 22.2_
  - [x] 2.7 Checkpoint - Ensure all tests pass
    - Ensure all tests pass, ask the user if questions arise.

- [x] 3. Judge
  - [x] 3.1 Implement `core/judge.ts`: `judgePlacement`
    - Build sightlines and overfilled Plates from `computeState` on the candidate set; no import of `solver` or Calendar data
    - _Requirements: 5.2, 5.3, 5.6_
  - [x] 3.2 Write static import-boundary test
    - Assert `judge.ts` and `run.ts` import no symbol from `core/solver.ts` or the Calendar data module
    - _Requirements: 5.2_
  - [x] 3.3 Write property test for the Judge
    - **Property 6: The Judge agrees with "no Conflict and no Overfilled_Plate" independent of the solution**
    - **Validates: Requirements 5.2, 5.13**
  - [x] 3.4 Write property test for rejected-placement no-op
    - **Property 7: A rejected placement is a no-op except for one Knock**
    - **Validates: Requirements 5.3, 5.14**
  - [x] 3.5 Write property test for the lit-unfinished state
    - **Property 15: In the Lit_Unfinished_State every placement is a Contradiction**
    - **Validates: Requirements 5.15**

- [x] 4. Attempt record reducer, gesture gate and Pencil core
  - [x] 4.1 Implement `core/run.ts`: `RunState`, `Action`, `GameEvent`, `step`
    - One Costly_Action advances `attempt` or sets `outcome: 'lost'`; a winning move on any attempt sets `outcome: 'escaped'` with no Knock
    - `startPractice` keeps candles and marks and sets `practice`; in practice no Knock and `escaped` is never set; `practiceSolved` is raised only when `computeState().solved` holds (every Window Lit, every Seal exact, no Conflict)
    - _Requirements: 6.1, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 6.15, 9.5, 9.7, 9.14, 9.15_
  - [x] 4.2 Implement `core/run.ts`: `spentMarks`, `grade`, `attemptLabel`, `snuffLabel`
    - Pure derivations from `AttemptRecord` only; `snuffLabel` returns "Snuff candle · costs 1 attempt" for `attempt` 1 and 2 and "Snuff candle · ends this night." for `attempt` 3
    - _Requirements: 6.2, 6.16, 7.1_
  - [x] 4.3 Write property test for attempt advancement
    - **Property 8: The attempt record advances by exactly one Costly_Action per Knock and never decreases**
    - **Validates: Requirements 6.9, 6.17**
  - [x] 4.4 Write property test for locked outcomes
    - **Property 9: A locked outcome fixes the attempt and the grade**
    - **Validates: Requirements 6.4, 6.5, 6.7, 6.18**
  - [x] 4.5 Write unit tests for the four scripted grades, snuff labels and practice
    - Clean win 1/3, one-knock recovery 2/3, two-knock recovery 3/3, third-knock loss X/3
    - `snuffLabel` for attempt 1, 2 and 3
    - "Finish in practice" keeps and relights Candles and never sets `escaped`; a practice board with all Windows Lit, all Seals finished and one Conflict raises no `practiceSolved`; the record stays X/3
    - _Requirements: 6.5, 6.6, 7.1, 7.10, 9.5, 9.7, 9.14, 9.15_
  - [x] 4.6 Write property test for practice completion
    - **Property 17: Practice completion is exactly the engine's solved condition**
    - **Validates: Requirements 9.7, 9.14, 9.16**
  - [x] 4.7 Implement `ui/gesture-gate.ts`
    - Fold a pointerdown+synthesized-click pair and key auto-repeat into one `Action`; 300 ms post-Knock guard
    - _Requirements: 6.12, 6.13_
  - [x] 4.8 Write property test for the one-gesture-one-Knock guarantee
    - **Property 10: One gesture spends at most one Knock**
    - **Validates: Requirements 6.9, 6.10, 6.12**
  - [x] 4.9 Implement `core/run.ts`: Pencil_Mark handling in `step`
    - Toggle marks for free; placing a Candle on a marked Window replaces the mark; marks survive every Knock
    - _Requirements: 8.3, 8.4, 8.5, 8.6, 8.7, 8.8, 8.9, 8.10, 8.11_
  - [x] 4.10 Write property test for Pencil_Mark round trip
    - **Property 11: Pencil marks round-trip with no side effect**
    - **Validates: Requirements 8.3, 8.6, 8.12**
  - [x] 4.11 Checkpoint - Ensure all tests pass
    - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Recovery_Board: verified board and script
  - [x] 5.1 Implement `data/recovery-board.ts`
    - Export `RECOVERY_BOARD_ID = 'recovery'`, `RECOVERY_BOARD_TEXT = '...../....3/..1../...../..0..'` and `RECOVERY_SCRIPT` (0-indexed `[row, col]`): reachFullyLit `[0,2] [1,3] [2,1] [2,4] [3,0]`, openPlate `[1,4]`, snuff `[0,2]`, finish `[0,4]`, expectedGrade `2/3`
    - Not part of the Calendar; the board is selected only by `?board=recovery`
    - _Requirements: 1.9, 22.21_
  - [x] 5.2 Write `data/recovery-board.test.ts` with automated verification
    - `countSolutions(board, 2) === 1` and the solution set equals (0,4), (1,3), (2,1), (2,4), (3,0)
    - After the five placements: every Window Lit, no Conflict, no Overfilled_Plate, exactly one open Seal (the Plate at (1,4), 2 of 3), `solved` false, readout "All windows lit · 1 seal open"
    - Every placement of the five is accepted by `judgePlacement`; `step` leaves `{ attempt: 1, outcome: playing }`
    - `judgePlacement` rejects every empty Window of that position
    - `step` with Snuff (0,2) gives `{ attempt: 2, outcome: playing }` and exactly one `knock` event; then (0,4) is accepted and `step` ends with `outcome: 'escaped'`, `grade === '2/3'` and no further `knock`
    - If any fact fails, report it and pick another board; do not weaken the check
    - _Requirements: 22.21, 5.15, 6.5_

- [x] 6. Save, resume and share (pure modules)
  - [x] 6.1 Implement `core/run-save.ts`: `RunSaveV2`, `serializeRun`, `deserializeRun`
    - Validation rules from `design.md` Data Models, including the `outcome`/`attempt`/`practice` consistency checks and the candle/mark disjointness check
    - _Requirements: 14.1, 14.4, 14.5, 14.6, 14.7_
  - [x] 6.2 Write property test for save round trip and malformed-input safety
    - **Property 13: Save round trip and malformed-input safety**
    - **Validates: Requirements 14.16, 14.17**
  - [x] 6.3 Implement `core/run-save.ts`: `loadRun`, `writeRun`, `legacyFromV1`
    - Guarded storage access; separate keys for the daily, Reference_Board and Recovery_Board runs; v1 record reopened as an unscored Legacy_Run with no Door_Marks and no Visitor_Pose
    - _Requirements: 1.2, 1.9, 14.2, 14.3, 14.8, 14.9, 14.10, 14.11, 14.12, 14.13, 14.14, 14.15_
  - [x] 6.4 Write unit tests for the Legacy_Run boundary and key separation
    - A v1 record never gains Door_Marks or a Visitor_Pose; finishing a Legacy_Run opens today's puzzle as a Scored_Night; the three run keys never read or overwrite each other
    - _Requirements: 1.2, 1.9, 14.8, 14.9, 14.10_
  - [x] 6.5 Update `core/share.ts`: one-line share text
    - "Porchlight #NNN · Escaped N/3", "Porchlight #NNN · Let in X/3", "Reference" substitution for the Reference_Board and the Recovery_Board
    - _Requirements: 1.9, 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 15.7_
  - [x] 6.6 Write property test for share text format
    - **Property 14: Share text format**
    - **Validates: Requirements 15.1, 15.2, 15.3, 15.4, 15.8**
  - [x] 6.7 Checkpoint - Ensure all tests pass
    - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Playable routes and shared input (before any browser test of them)
  - [x] 7.1 Implement `ui/controller.ts`: the shared input path
    - The only code that turns Window clicks, pointer events and keys into `Action`s, through `gesture-gate.ts`, then `step`; render Plates, readout and inspection from `RunState`
    - Expose mount points for Pencil, Snuff and Result so tasks 7.2 to 7.4 add their modules without editing this file again
    - _Requirements: 1.11, 5.1, 6.9, 6.10, 6.11, 6.12, 6.13, 13.13_
  - [x] 7.2 Implement `ui/pencil.ts`: Pencil toggle, visible marks, `P` shortcut and keyboard state
    - One toggle with `aria-pressed`, 44×44 CSS px, on/off differ by shape; click, Enter, Space and `P` all switch Pencil_Mode; `P` ignored in dialogs and while lost outside practice
    - Visible Pencil_Mark cross with an accessible description; "Pencil on" text label; focused Window outlined; toggle keeps focus
    - Pencil taps send `pencil` actions; a tap on a burning Candle opens the Snuff_Confirmation; a tap on a marked Window with Pencil off is a placement; marks saved and kept across Knocks
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8, 8.9, 8.10, 8.11_
  - [x] 7.3 Implement `ui/snuff.ts`: anchored Snuff_Confirmation, free cancel and focus return
    - Control anchored to the selected Window using `snuffLabel(record)`; accessible name equals the visible label; at least 44×44 CSS px; stays inside the viewport; never covers adjacent Plates
    - Cancel is free by outside tap, Escape, another Window or a Plate tap, with announcement "Snuff cancelled."; keyboard opening moves focus to the control and Escape returns focus to the Window; selecting another Candle moves it
    - Several rapid activations send one `snuff` action; reuse the existing snuff animation as the cause display
    - _Requirements: 4.11, 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 7.10, 7.11, 7.12, 7.13_
  - [x] 7.4 Implement `ui/result.ts`: result block, "Finish in practice" and practice completion
    - Result text and share from `core/share.ts`; lost state keeps Windows inert; "Finish in practice" relights retained Candles, makes Windows accept input again and shows the "Practice" label with three spent Door_Marks
    - Practice completion is shown only on `practiceSolved` (engine solved condition, no Conflict); a Conflict stays visible; the result keeps X/3 and the share text
    - _Requirements: 9.4, 9.5, 9.6, 9.7, 9.8, 9.10, 9.11, 9.14, 9.15, 15.5, 15.7_
  - [x] 7.5 Wire the routes in `main.ts` / `boot.ts`
    - Minimal playable `?board=reference` and `?board=recovery` routes (own Save_Store keys; Practice_House unscored from Help) and the normal daily route using the finished spec's seven-board lookup, all through `ui/controller.ts`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.9, 1.11, 9.12_
  - [x] 7.6 Wire save and resume into the controller
    - `writeRun` before any animation (Requirement 6.14); load on boot restores board, candles, marks, attempt, practice state and Visitor_Pose; v1 Legacy_Run path; midnight switch control; invalid or missing storage starts a fresh night
    - _Requirements: 6.14, 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7, 14.8, 14.9, 14.10, 14.11, 14.12, 14.13, 14.14, 14.15, 1.11_
  - [x] 7.7 Update the premise in `ui/view.ts`
    - "Light every window. Match each seal with candles beside it. Candles that see each other bring a knock." shown once as plain text that blocks no input, retired on the first Gesture, recorded as `premiseSeen`; the House is playable at once
    - _Requirements: 9.3_
  - [x] 7.8 Write unit tests for the wired controls
    - Snuff label by attempt and accessible name; premise lifecycle; tapping a Plate closes an open Snuff_Confirmation for free; Plate_Inspection while Pencil_Mode is on and while lost; practice relights and shows no completion with a Conflict
    - _Requirements: 4.10, 4.11, 4.12, 7.1, 7.3, 7.12, 7.13, 9.3, 9.5, 9.14_
  - [x] 7.9 Write the Playwright route smoke and input tests
    - Each route (`?board=reference`, `?board=recovery`, the daily route) loads and accepts a legal placement; Pencil by click, by Enter/Space and by `P`; free cancel of the Snuff_Confirmation with focus returned; Plate inspection with the lit-unfinished caption on the Recovery_Board position P
    - _Requirements: 1.1, 1.3, 1.9, 1.11, 4.15, 7.3, 7.6, 8.2, 22.6_
  - [x] 7.10 Checkpoint - Ensure all tests pass
    - Ensure all tests pass, ask the user if questions arise.

- [x] 8. Door marks, Visitor and the escape performance
  - [x] 8.1 Implement `ui/door-marks.ts`
    - Three marks on the door hardware, spent/unspent shapes, `aria-label` from `attemptLabel`, 24×24 CSS px minimum at 320×568
    - _Requirements: 9.1, 9.2, 9.13, 11.6_
  - [x] 8.2 Implement `core/visitor.ts`: `visitorPose`
    - Total function of `(AttemptRecord, anyCandleLit)` per the design's six-row table
    - _Requirements: 10.1, 10.3, 10.4, 10.6, 10.7, 10.8, 10.9, 10.11_
  - [x] 8.3 Write unit tests for the Visitor_Pose table
    - All six rows as literal cases, including the `pose-quiet`/`pose-shoes` boundary
    - _Requirements: 10.3, 10.4_
  - [x] 8.4 Write property test for Visitor_Pose totality
    - **Property 12: The Visitor_Pose function is total and (almost) injective**
    - **Validates: Requirements 10.1, 10.17**
  - [x] 8.5 Implement `ui/scene.ts`: Street_Scene layers and pose transitions
    - Six Visitor_Layers (`lamp-pool`, `gate`, `shoes`, `coat`, `glass-print`, `handle`) driven by `data-pose`; 300 ms transform/opacity transitions; instant still pose under Reduced_Motion; pose shown immediately on reload
    - _Requirements: 10.2, 10.12, 10.13, 10.14, 10.16, 13.1, 13.2, 13.5_
  - [x] 8.6 Implement `ui/scene.ts`: escape performance
    - Deadbolt slide, 800-1500 ms hold, outside handle depress-and-release with the bolt unmoved, hand off to the result "Porchlight #NNN · Escaped N/3"; Skip control; Reduced_Motion final-frame equivalent
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7, 12.8, 12.9_
  - [x] 8.7 Implement `ui/audio.ts`: latch click, soft tick, handle press, deadbolt cues
    - Guarded `AudioContext` init matching the finished spec's existing pattern; silent continuation on failure
    - _Requirements: 2.10, 2.11, 3.4, 13.7, 13.8_
  - [x] 8.8 Write the Playwright test for the clean escape (1/3)
    - `?board=reference`, zero Knocks, assert Grade 1/3 and the escape performance's final still pose at 320×568 and 1440×900, sound off and Reduced_Motion on
    - _Requirements: 12.3, 12.4, 12.5, 22.1_
  - [x] 8.9 Checkpoint - Ensure all tests pass
    - Ensure all tests pass, ask the user if questions arise.

- [x] 9. Knock sequencing, the loss performance and the remaining browser results
  - [x] 9.1 Implement `ui/scene.ts`: Knock sequence ordering
    - Cause display (sightline/overfilled or snuff darkness) first, then one Knock cue, then the Door_Mark and Visitor_Pose change, within the 100 ms budget after the cause display ends
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.6, 11.7, 11.8, 11.12_
  - [x] 9.2 Implement `ui/scene.ts`: loss performance (`pose-inside`)
    - Inside knock cue, handle turn, floor-by-floor darkening top-down, "You let it in." line, hand off to the result "Porchlight #NNN · Let in X/3" with "Finish in practice"; Reduced_Motion final-still-pose equivalent
    - _Requirements: 9.4, 11.5, 11.10, 11.11_
  - [x] 9.3 Write unit test for Illustration B's Attempt 2 → Attempt 3 → loss sequence
    - Literal reproduction of the ordered steps in `requirements.md` Illustration B
    - _Requirements: 6.3, 6.4, 9.4, 11.1, 11.2, 11.3, 11.4, 11.5_
  - [x] 9.4 Update `ui/help.ts`: Help dialog text
    - Describe Plates, Sockets, the Progress_Readout, attempts, Snuff, Pencil, Practice and the Visitor
    - _Requirements: 9.9_
  - [x] 9.5 Write the Playwright tests for the two recovery grades on the Reference_Board
    - One-Knock recovery (2/3) and two-Knock recovery (3/3) through the real controls, with Door_Marks, Visitor_Pose and result text asserted
    - _Requirements: 6.5, 6.6, 9.2, 10.6, 10.7, 22.1_
  - [x] 9.6 Write the Playwright test for the fully-lit recovery on the Recovery_Board
    - `?board=recovery`, Attempt 1, using only the normal controls and the exact script of Requirement 22.21: place row 1 col 3, row 2 col 4, row 3 col 2, row 3 col 5, row 4 col 1 (1-indexed); assert "All windows lit · 1 seal open" and the Plate caption "2 of 3 candles beside this seal. An existing candle needs to move."
    - Select the Candle at row 1 col 3; assert "Snuff candle · costs 1 attempt"; cancel with Escape and assert no cost; select it again and confirm; assert "Attempt 2 of 3" with one spent Door_Mark
    - Place row 1 col 5; assert "Porchlight Reference · Escaped 2/3", no rejected placement and no third attempt on the whole route
    - _Requirements: 3.3, 4.15, 7.1, 7.3, 22.22_
  - [x] 9.7 Write the Playwright test for the Attempt 3 snuff confirmation
    - Reference_Board after two Knocks: assert "Snuff candle · ends this night.", cancel costs nothing, confirm sets Grade X/3
    - _Requirements: 7.1, 7.10, 7.13, 22.23_
  - [x] 9.8 Write the Playwright test for the loss, reload and practice (X/3)
    - Third-Knock loss (X/3), reload and see the lost result without replay, "Finish in practice" relights retained Candles and accepts input, a Conflict blocks practice completion, a complete solve shows the solved House, and the scored result reads X/3 after practice and after a second reload
    - _Requirements: 9.4, 9.5, 9.7, 9.8, 9.14, 9.15, 14.14, 22.1, 22.24_
  - [x] 9.9 Write the Playwright test for one knock per gesture
    - Rapid double tap on one Window, a pointer event followed by a synthesized click, a repeated key, and a single placement that breaks two rules; each spends at most one attempt
    - _Requirements: 5.6, 6.9, 6.10, 6.12, 22.5, 22.6_
  - [x] 9.10 Checkpoint - Ensure all tests pass
    - Ensure all tests pass, ask the user if questions arise.

- [x] 10. Layout, motion, legacy tests and Phase 1 evidence
  - [x] 10.1 Update `porchlight.css`: layout, safe-area and viewport budget
    - Door_Marks and Plate hit targets at 320×568; document size within viewport at 1280×720, 1440×900, 390×844; Visitor_Layers kept clear of Windows and Plates; Caption_Slot of fixed height
    - _Requirements: 4.13, 9.13, 13.9, 13.10, 13.11_
  - [x] 10.2 Write Playwright tests for layout and `elementFromPoint`
    - Assert Requirements 13.9, 13.10, 13.11, 10.2 and 10.14 at 1280×720, 1440×900, 390×844 and 320×568, across every Visitor_Pose and the Lit_Unfinished_State (Recovery_Board position P)
    - _Requirements: 10.2, 10.14, 13.9, 13.10, 13.11, 22.7_
  - [x] 10.3 Write Playwright test for Reduced_Motion and muted sound across all poses
    - Each Visitor_Pose and the Lit_Unfinished_State shown as an instant still pose with no cue
    - _Requirements: 10.14, 13.5, 13.6, 22.6, 22.7_
  - [x] 10.4 Write Playwright test for the Lit_Unfinished_State at 320×568 and 1440×900
    - Recovery_Board position P, sound off, Reduced_Motion on; assert the readout, the raised-Latch silhouette, the hollow socket, the caption on Plate tap, no victory cue, no attempt lost
    - _Requirements: 3.3, 3.5, 3.6, 4.15, 22.7_
  - [x] 10.5 Update tests that assert "House N of 7", weekly repetition, free Candle removal, the old premise text, "Knock" counters, the old share text, or the old Snuff label
    - List every updated test file in the evidence write-up
    - _Requirements: 22.11_
  - [x] 10.6 Capture the sound-off recording and the Visitor_Pose/Lit_Unfinished_State screenshots
    - First Candle through the second Knock, a rejected placement, and the Lit_Unfinished_State; screenshots of each Visitor_Pose and the Lit_Unfinished_State at 320×568 and 1440×900; report only what the capture shows
    - _Requirements: 22.12, 22.13, 22.18_
  - [x] 10.7 Run the first-time playtest and record both answers
    - Put a human on the Recovery_Board position P. Ask "What is left to do?" and then "What would you try next?". Record both answers verbatim in `.kiro/specs/porchlight-three-knocks/evidence/playtest.md`, each next to its own check result: Check 1 (recognizing the missing candle) and Check 2 (understanding that a candle must move)
    - If no human is available, write `PENDING` for both questions with no text. An agent never writes an answer or a result
    - _Requirements: 22.9, 22.10_
  - [x] 10.8 Write the Phase 1 evidence write-up
    - `.kiro/specs/porchlight-three-knocks/evidence/`: recording, screenshots, playtest file, test results, list of updated tests, simulated-vs-real device behavior list; report each of the four Phase 1 results and the fully-lit recovery as observed, report any failing check, and mark checks not run as "not run"
    - _Requirements: 22.18, 22.19, 22.20, 22.25_

- [x] 11. Phase 1 gate - confirm all four results before starting Phase 2
  - Confirm from the observed test output that all FOUR results passed: clean escape 1/3, recovery 2/3, recovery 3/3, and X/3 followed by reload and practice (with X/3 unchanged afterwards)
  - Confirm the fully-lit Recovery_Board recovery (Escaped 2/3), one knock per gesture, and phone and desktop readability passed
  - Report only evidence actually observed. Ask the user before starting Phase 2. Do not connect the Calendar to the daily route before this gate (Requirements 1.7, 1.10).

- [x] 12. Phase 2: Calendar data model and Board construction
  - [x] 12.1 Implement the Calendar data module
    - Static `Calendar_Night[]` with night number, UTC date, Board_ID, Board text, Generator_Version; read with no network request
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.6, 16.7_
  - [x] 12.2 Write property test for Calendar board text round trip
    - **Validates: Requirements 16.5**
  - [x] 12.3 Write property test for Generator determinism
    - **Validates: Requirements 16.9**
  - [x] 12.4 Implement the Generator: seeded layout, Candle placement, Plate Target derivation
    - Reuses `core/solver.ts`'s `countSolutions`; versioned via `Generator_Version`
    - _Requirements: 17.1, 17.2, 17.3, 17.4, 17.5, 17.6, 17.7, 17.8_
  - [x] 12.5 Write property test for Generator output shape
    - **Validates: Requirements 17.9**
  - [x] 12.6 Checkpoint - Ensure all tests pass
    - Ensure all tests pass, ask the user if questions arise.

- [x] 13. Phase 2: Deduction solver and calendar variety
  - [x] 13.1 Implement the Deduction_Solver
    - The five Human_Deductions, no backtracking, trace output with rule name and affected Windows per step
    - _Requirements: 18.1, 18.2, 18.3, 18.4, 18.5, 18.6_
  - [x] 13.2 Write property test for trace soundness and completeness
    - **Validates: Requirements 18.7, 18.8**
  - [x] 13.3 Implement Canonical_Form, Silhouette and variety checks
    - Rotation/reflection canonicalization; Opening_Class classification; variety bounds from Requirement 19
    - _Requirements: 19.1, 19.2, 19.3, 19.4, 19.5, 19.6, 19.7, 19.8_
  - [x] 13.4 Write property test for canonicalization invariance
    - **Validates: Requirements 19.9**
  - [x] 13.5 Implement daily lookup and Puzzle_Number as a pure function
    - Date-to-night mapping, Launch_Date handling, post-Calendar fallback modulo 365; not yet connected to the daily route
    - _Requirements: 20.1, 20.2, 20.3, 20.6, 20.7, 20.8_
  - [x] 13.6 Write property tests for Puzzle_Number and injectivity
    - **Validates: Requirements 20.4, 20.5**
  - [x] 13.7 Checkpoint - Ensure all tests pass
    - Ensure all tests pass, ask the user if questions arise.

- [x] 14. Phase 2: Calendar generation, full verification, then wiring
  - [x] 14.1 Generate and commit the 365-night Calendar
    - Run the Generator and Deduction_Solver across all nights from the Launch_Date; fail closed on any attempt-limit exhaustion
    - _Requirements: 16.1, 17.7_
  - [x] 14.2 Implement the `calendar:extend` npm script
    - Append-only, atomic write, Generator_Version stamping per appended night, no change to published nights
    - _Requirements: 21.1, 21.2, 21.3, 21.4, 21.5, 21.6_
  - [x] 14.3 Write property tests for extension prefix-preservation and idempotence
    - **Validates: Requirements 21.7, 21.8**
  - [x] 14.4 Write and run the full-calendar verification suite
    - For all 365 nights: `countSolutions(board, 2) === 1`, a Deduction_Solver solution, unique Canonical_Form, unique Silhouette Canonical_Form, and the Requirement 19 variety bounds
    - Report the observed result for each check
    - _Requirements: 19.1, 19.2, 19.3, 19.4, 19.5, 19.6, 19.7, 22.14, 22.15, 22.26_
  - [x] 14.5 Checkpoint - Calendar verification gate
    - Confirm from observed output that the full-calendar verification of task 14.4 passed. Do not wire the Calendar into the daily route until it has (Requirement 1.10).
  - [x] 14.6 Wire the Calendar into the daily route
    - Replace the seven-board rotation lookup with the Calendar lookup in `main.ts` / `boot.ts`; keep the Reference_Board, Recovery_Board and Practice_House outside the Calendar
    - _Requirements: 1.10, 16.8, 20.1_
  - [x] 14.7 Write Playwright tests for distinct daily boards and Legacy_Run reopening
    - Two dates one week apart show different Boards; an unfinished v1 save reopens its Legacy_Board unscored with no cross-board Candle leakage
    - _Requirements: 22.16, 22.17_
  - [x] 14.8 Write the Phase 2 evidence write-up
    - Append to `.kiro/specs/porchlight-three-knocks/evidence/`: Calendar verification results, extension command output, Playwright results; report only what was observed
    - _Requirements: 22.18, 22.19, 22.20, 22.25_

- [x] 15. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- No task is optional. Every test task verifies a mandatory requirement or a mandatory correctness property, so none carries the `*` marker.
- Phase 1 is tasks 1 to 11. Phase 2 is tasks 12 to 15. Task 11 is a hard gate: it needs all four Phase 1 results and the fully-lit recovery observed passing before Phase 2 starts, and the Calendar is wired into the daily route only after the full-calendar verification (tasks 14.4 and 14.5).
- Implementation order: the shared input path, Pencil, Snuff_Confirmation, routes, result/practice and save/resume (task 7) come before every browser test of a route. Reload tests (9.8) come after save and resume (7.6).
- Within Phase 1, the Plate/readout milestone (tasks 1 to 2) and the escape performance (task 8) come before the rest of the Street_Scene atmosphere (task 9), matching the stated priority.
- The Recovery_Board position P is the browser fixture for the Lit_Unfinished_State. Illustration A is kept for checking how the Sockets look, in unit-level render tests (task 2.6).
- Every property test references its design-document Property number and the requirement clauses it validates.
- This plan changes no file under `.kiro/specs/porchlight/`.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "1.3", "1.4"] },
    { "id": 2, "tasks": ["1.5", "1.6", "1.7", "1.8"] },
    { "id": 3, "tasks": ["2.1", "2.2", "2.3"] },
    { "id": 4, "tasks": ["2.4", "2.5", "2.6"] },
    { "id": 5, "tasks": ["2.7"] },
    { "id": 6, "tasks": ["3.1"] },
    { "id": 7, "tasks": ["3.2", "3.3", "3.4", "3.5"] },
    { "id": 8, "tasks": ["4.1"] },
    { "id": 9, "tasks": ["4.2", "4.7"] },
    { "id": 10, "tasks": ["4.3", "4.4", "4.5", "4.6", "4.8", "4.9"] },
    { "id": 11, "tasks": ["4.10"] },
    { "id": 12, "tasks": ["4.11"] },
    { "id": 13, "tasks": ["5.1", "6.1", "6.5"] },
    { "id": 14, "tasks": ["5.2", "6.2", "6.3", "6.6"] },
    { "id": 15, "tasks": ["6.4"] },
    { "id": 16, "tasks": ["6.7"] },
    { "id": 17, "tasks": ["7.1"] },
    { "id": 18, "tasks": ["7.2", "7.3", "7.4"] },
    { "id": 19, "tasks": ["7.5", "7.7"] },
    { "id": 20, "tasks": ["7.6"] },
    { "id": 21, "tasks": ["7.8", "7.9"] },
    { "id": 22, "tasks": ["7.10"] },
    { "id": 23, "tasks": ["8.1", "8.2"] },
    { "id": 24, "tasks": ["8.3", "8.4", "8.5"] },
    { "id": 25, "tasks": ["8.6", "8.7"] },
    { "id": 26, "tasks": ["8.8"] },
    { "id": 27, "tasks": ["8.9"] },
    { "id": 28, "tasks": ["9.1"] },
    { "id": 29, "tasks": ["9.2"] },
    { "id": 30, "tasks": ["9.3", "9.4"] },
    { "id": 31, "tasks": ["9.5", "9.6", "9.7", "9.8", "9.9"] },
    { "id": 32, "tasks": ["9.10"] },
    { "id": 33, "tasks": ["10.1", "10.5"] },
    { "id": 34, "tasks": ["10.2", "10.3", "10.4"] },
    { "id": 35, "tasks": ["10.6"] },
    { "id": 36, "tasks": ["10.7"] },
    { "id": 37, "tasks": ["10.8"] },
    { "id": 38, "tasks": ["11"] },
    { "id": 39, "tasks": ["12.1"] },
    { "id": 40, "tasks": ["12.2", "12.3", "12.4"] },
    { "id": 41, "tasks": ["12.5"] },
    { "id": 42, "tasks": ["12.6"] },
    { "id": 43, "tasks": ["13.1"] },
    { "id": 44, "tasks": ["13.2", "13.3"] },
    { "id": 45, "tasks": ["13.4", "13.5"] },
    { "id": 46, "tasks": ["13.6"] },
    { "id": 47, "tasks": ["13.7"] },
    { "id": 48, "tasks": ["14.1"] },
    { "id": 49, "tasks": ["14.2"] },
    { "id": 50, "tasks": ["14.3", "14.4"] },
    { "id": 51, "tasks": ["14.5"] },
    { "id": 52, "tasks": ["14.6"] },
    { "id": 53, "tasks": ["14.7"] },
    { "id": 54, "tasks": ["14.8"] },
    { "id": 55, "tasks": ["15"] }
  ]
}
```
