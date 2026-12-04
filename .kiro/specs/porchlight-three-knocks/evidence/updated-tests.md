# Task 10.5: tests updated for the three-knocks spec (Requirement 22.11)

Appended as work proceeds. Counts at the end are from observed runs only.

Baseline before this task (mobile-320 project, full e2e dir): 66 passed, 56 failed, 23 skipped. vitest: 124 files / 673 tests pass. `tsc --noEmit`: clean.
Note: at task start `git status` showed every porchlight file as untracked (nothing committed), so no partial edits from the dead attempt could be told apart from earlier work; the e2e files were all in the baseline state that produced the failures above.

## e2e/porchlight-play.spec.ts (updated)
- Old: waited for `data-win-phase="result"`, asserted `.result` contains "House N of 7", asserted `[data-share-slot]` Share button.
- New: asserts `data-outcome="escaped"`, `data-attempt="1"`, and `.result-text` = `Porchlight #NNN · Escaped 1/3` (Req 15.1). Imprint now asserts the date only: Phase 1 still keeps the seven-board lookup on the daily route (boot.ts), so the imprint still reads "House N of 7 · date" until Phase 2 wires the Calendar. That is current behavior, not asserted.
- Share control not asserted: see "App defects" below.

## e2e/porchlight-ending.spec.ts (rewritten)
- Old: curtain-close / attic-hand ending (`data-win-phase` hold/curtains/hand/result, `.skip-btn`, `.fx-art .curtain-fx`, `.hand-fx`, "House N of 7" in the result, `.share-btn`).
- Deleted behavior: curtains, hand and win-phase sequence. Requirement 12.7 removes it ("SHALL NOT replace the win with the curtain-close and attic-hand sequence").
- New: escape performance on the Reference_Board: `data-perf` bolt -> hold -> handle, hold beat 700..1700 ms measured, result hidden until the end, `.perf-skip` and Escape skip to `pose-locked-out` plus `Porchlight Reference · Escaped 1/3`, reduced motion shows the still pose with no Skip, result in viewport at 320x568, no document scroll at 1280x720 and 1440x900.
- Share-click test kept as `test.fixme` (two desktop describe blocks): the Share control does not exist (see App defects).

## e2e/porchlight-edge.spec.ts (rewritten)
- Old (free toggling): "N back-to-back taps toggle exactly N times", pointer/Enter toggle, intersecting conflicts that persist and clear on removal, "removing one outer candle leaves the other pair in conflict", exceeded clue mark `.clue-x`/`data-exceeded`, daily refresh with a persisted conflict, `porchlight:v1` save, `.skip-btn` / `data-win-phase`, Sound toggle button.
- Deleted behavior: persisting Conflicts and exceeded marks, free removal by second tap (Requirements 5.3, 6, 7 and the "Changes" table: a Contradiction never persists). The "outer candle removal" test was deleted with it.
- New: rapid taps on a legal Window never spend an attempt or snuff without confirmation (save `porchlight:v2:reference`); pointer + Enter each place one Candle; a placement seeing two Candles shows `.cause-fx`, announces both sightlines, restores the board, one Knock; an Overfilled_Plate placement is rejected, announced, one Knock; refresh resumes Candles, attempt 2, one spent mark, no premise; reload past midnight keeps the old date, accepts moves, shows `.switch-today` after the win and switches; muted/unmuted/no-AudioContext wins (muted via the `porchlight.muted` preference).
- Sound button no longer exists in this build (see App defects).

## e2e/porchlight-midnight.spec.ts (updated)
- Old: `.switch-btn` "Switch to today's puzzle", in-page `visibilitychange` midnight detection.
- New: `.switch-today` "Today's puzzle" after reload past midnight. The in-page detection test is `test.fixme` (see App defects).

## e2e/porchlight-help.spec.ts (updated)
- Old: premise "Keep the candles out of sight of each other.", `Practice`/`Skip` links on the premise, "House N of 7" imprint, `porchlight:v1`, a Help check that used a Window that is now an illegal placement.
- Deleted: "Skip retires the premise without a move". Requirement 9.3 makes the premise plain text that "blocks no input and needs no dismissal"; no Skip or Practice link exists. Replaced by a daily-route imprint test (date only; Phase 1 still shows "House N of 7 · date" on the daily route, which is current behavior).
- New: premise text of Requirement 9.3 asserted exactly, with no controls inside it, first tap retires it, `premiseSeen` read from `porchlight:v2:reference`, Help and Practice leave the v2 save unchanged.

## e2e/porchlight-full-flow.spec.ts (rewritten; runs in desktop-chromium and webkit)
- Old: `porchlight:v1`, `dispatchEvent('pointerdown')` toggles, free removal, `.skip-btn`/`data-win-phase`/`.share-btn`, conflict marks persisting, Space removing a candle, `data-state=solved`.
- New: escape performance and `Porchlight #NNN · Escaped 1/3`; skip via `.perf-skip`; rapid taps never snuff; overlapping light sources use confirmed Snuff (costs attempts 2 and 3); v2 save/resume and corrupt-save; reduced-motion run with a rejected placement, cancelled and confirmed Snuff, grade 3/3 and no Skip; keyboard-only play with Space opening the Snuff_Confirmation and Escape cancelling for free.
- Why 46 skipped in full-flow and layout: both files call `test.skip` for projects other than desktop-chromium/webkit (`beforeEach`), and playwright.config.ts has `testMatch` entries that make the phone projects also match them. Intended, not a hidden failure. Final skip count is reported below.

## e2e/porchlight-fx.spec.ts (rewritten)
- Old: persistent `.conflict-fx` curtain figure and `.scratch-fx` marks that clear on removal, `.clue-x` exceeded mark, `data-state="conflict"`.
- Deleted behavior: persistent Conflict and exceeded marks in scored play (Requirement 5.3; Changes table "A Contradiction never persists").
- New: `.cause-fx` with `.cause-sightline` and `.cause-gutter` for neighbouring and distant Candles, shown 550..1400 ms measured, same under Reduced_Motion; `.cause-overfilled` at plate (0,2); the light-wave stagger test is unchanged apart from input method.

## e2e/porchlight-fx-capture.spec.ts (rewritten)
- Old: conflict and win-hold captures (`data-win-phase`), conflict marks cleared by removal within 400 ms, curtain final frame under Reduced_Motion.
- New: cause-display and escape-hold/result captures into evidence/screenshots, cause display appears within 400 ms and is gone within 1500 ms, no `.conflict-fx`/`.scratch-fx`; Reduced_Motion cause display opacity 1 and `pose-locked-out` final frame. Ambient test unchanged.

## e2e/porchlight-keyboard.spec.ts (updated)
- Old: premise `Skip` link, deliberate persistent Conflict and `data-state=conflict`, Space/Enter removing a Candle, `.sr-live` "Conflict"/"Solved", `data-win-phase`, curtain animation check, "exceeded clue is announced".
- New: keyboard places a legal Candle; a window that sees it (found with the engine) is refused, announced in `.readout-live` ("see each other") and costs attempt 2; Space on a burning Candle opens the Snuff_Confirmation and Escape cancels free; keyboard solve gives `Escaped 2/3` with no Skip under Reduced_Motion; "exceeded clue is announced" became "an overfilling placement is announced" (plate message, one Knock). Focus-frame check unchanged.

## e2e/porchlight-light.spec.ts (updated; mobile-320 and webkit)
- Old: free toggle off by a second tap (wave removal tests, warm-up toggling), second tap mid-wave retarget by removing, conflict marks cleared within 400 ms of removal, `.clue-x` exceeded mark.
- Deleted behavior: persistent Conflict marks and removal-by-tap (Requirements 5.3, 7). Two tests replaced rather than ported: conflict/resolution -> "a refused placement leaves no residue" (cause display gone within 1200 ms, attempt 3); exceeded clue -> Plate indicator then clean.
- Ported: removal waves now run through a confirmed Snuff (`.snuff-confirm`), shared-window steadiness, retarget test now places a second source mid-wave, rapid taps (later taps only select the Candle), keyboard-vs-pointer wave parity, Reduced_Motion immediate removal. `warmUp` places and snuffs a Window, so runs are at attempt 2 afterwards.

## e2e/porchlight-layout.spec.ts (updated; desktop-chromium and webkit, 28 pass)
- Old: counted hidden controls (`.switch-today` is `hidden` until needed), `.premise-link`, `data-win-phase`/`.result`, "windows inert during ending" comment, bottom-row click expected a Candle.
- New: only visible title-block buttons are checked, `.plate` added to the 44x44 check at 320x568, win helper waits for `data-outcome=escaped` and `.result-text`, a real click on a bottom-row Window is accepted either as a Candle or as a judged refusal (attempt 2), since the board's legal moves depend on the day's house.
- The 46 "skipped" tests: `test.beforeEach` skips this file in every project except desktop-chromium and webkit, and the phone projects still match it by `testMatch`.

## e2e/porchlight-review.spec.ts (updated)
- Old: `data-state` (unlit/half-lit/conflict/solved), `data-win-phase=result`, `dispatchEvent('pointerdown')` toggles, evidence under `.kiro/specs/porchlight/evidence/redesign/after`.
- Deleted behavior: the persistent `conflict` capture (Requirement 5.3). Replaced by a `refused` capture (second Candle in the same row is refused, board restored).
- New: real clicks, `data-outcome` (`playing`/`escaped`), `.result-text` visible for the solved capture and the 320x568 playthrough, captures written to `evidence/review`.

## e2e/porchlight-touch-coexistence.spec.ts (updated)
- Old: Title_Block `.skip-btn`, `.switch-btn`, `.share-btn`, `data-win-phase`, controls counted including the hidden switch, hit layer allowed only `.win-btn`, WebGL test toggled `data-state` via pointerdown on a window that is now an illegal placement.
- New: visible controls only (Help, Sound), `.perf-skip`, `.switch-today` (after an in-page date change) and the result-block `.share-btn` each checked at 44x44; hit layer allows `.win-btn` and `.plate`; WebGL-disabled test places a legal Candle at (0,0).

## App defects fixed in this task (previously logged)
- Share: `ui/result.ts` now mounts `mountShare` (navigator.share, then clipboard, then readonly textarea) under the `.result-text` line. CSS in porchlight.css. Fixme removed in porchlight-ending.spec.ts (both desktop blocks).
- Sound: `boot.ts` adds `.sound-toggle` ("Sound on"/"Sound off") wired to `audio.setMuted`, the `porchlight.muted` preference and the run save; the initial state reads the preference. New e2e test in porchlight-edge.spec.ts.
- Midnight: `boot.ts` visibilitychange handler shows `.switch-today` when the clock's UTC date differs from the opened day; the switch writes a fresh record for the live date. Fixme removed in porchlight-midnight.spec.ts.
- Unit tests: `src/porchlight/ui/boot-controls.test.ts` (6 tests).
- Dead code: `legacyShareText` and its only user `core/share.property.test.ts` (an old date-based share property) removed; no other references.

## Final results (observed)
- `npm run build`: ok. `npx tsc --noEmit`: clean.
- `npx vitest run`: 124 files, 676 tests passed (before: 673; +6 new, -3 old legacy share property tests).
- `npx playwright test e2e/porchlight --reporter=line` (all projects): 277 passed, 0 failed, 46 skipped. Baseline was 66 passed / 56 failed / 23 skipped on mobile-320 only.
- Skips: all 46 are the intentional per-project `test.skip` in porchlight-layout and porchlight-full-flow (desktop-chromium and webkit only). No `test.fixme` remains.

## Task 14.6: Calendar wired into the daily route (Requirements 1.10, 16.8, 20.1)
- `boot.ts`: daily route uses `nightFor`/`puzzleNumber` (data/daily.ts) with `CALENDAR` and `LAUNCH_DATE`. Daily save `boardId` is the Calendar night's Board_ID (e.g. `n001v1`); `resolveStart` resumes by `nightForBoardId`. Old `daily:<date>` v2 ids are unknown to this build and open a fresh night (14.4). Staleness compares Board_IDs. v1 Legacy_Run still reopens on `DAILY_BOARDS[dayIndex]` (`legacyBoardFor`) with its old "House N of 7" imprint. Imprint is now `Porchlight #N · <date>`. Reference, Recovery and Practice are unchanged.
- Bundle: `npm run build`, then grep of dist/assets for gen/solver markers (Sole_Source_Rule, Zero_Rule, Fill_Rule, corner-clue, sole-source): 0 files each.
- Unit: `boot.resume.test.ts` moved to dates inside the Calendar (2027), ids via `dailyNightFor`, legacy test uses `legacyBoardFor`, +1 test (night Board_ID, puzzle, `Porchlight #N` imprint).
- e2e `porchlight-play`: plays Calendar nights 1..7 from LAUNCH_DATE; imprint asserted as `Porchlight #N · `; result number from the new `puzzleNumber`.
- e2e `porchlight-help`: daily imprint asserted as `^Porchlight #\d+ · 5 March 2027$`.
- e2e `porchlight-edge`, `-midnight`, `-touch-coexistence`, `-full-flow`, `-layout`, `-keyboard`: dates moved to 2027 (before launch every date is night 1, so midnight tests saw no board change); boards come from the Calendar. New helper `e2e/porchlight-solve.ts` finds a night's solution with the engine. Keyboard spec uses 2027-03-09 because earlier nights have no window that sees the first target Candle.
