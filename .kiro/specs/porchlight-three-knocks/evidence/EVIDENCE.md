# Phase 1 evidence (task 10.8)

Requirements 22.18, 22.19, 22.20, 22.25. All counts below come from runs made while writing this file.

## Linked artifacts
- DOM-state capture record: [captures.md](captures.md) (machine-readable: [captures.json](captures.json))
- Recording (sound off, 1440x900): [recording/](recording/)
- Screenshots (320x568, 390x844, 1440x900): [screenshots/](screenshots/)
- First-time playtest: [playtest.md](playtest.md). **Status: PENDING. A human playtest was not run.** Its checks are "not run".
- Updated tests: [updated-tests.md](updated-tests.md)

## Full-suite results
| Check | Result |
|---|---|
| `npm run build` | passed (chunk-size warning only) |
| `npx tsc --noEmit` | passed (no output) |
| `npx vitest run` | passed, 676/676 tests |
| `npx playwright test` (all projects, whole e2e dir) | 333 passed, 1 failed, 55 skipped (389 total) |

The one failure is `[mobile-375] e2e/last-showing-m2.spec.ts:33 Double-punch archive to street exit at 360 px`. See "Failing check" below.

## Phase 1 results (each run individually, all projects)
| Result | Spec | Outcome |
|---|---|---|
| Clean escape 1/3 | porchlight-escape | passed (4 passed) |
| Recovery 2/3 and 3/3 | porchlight-recovery-grades | passed (4 passed) |
| X/3 loss, reload, practice | porchlight-loss-practice | passed (12 passed) |
| Fully-lit recovery | porchlight-recovery-board | passed (2 passed) |
| One knock per gesture | porchlight-one-knock | passed (14 passed) |
| Layout/readability | porchlight-layout-budget | passed (9 passed, 9 skipped) |
| Lit_Unfinished_State | porchlight-lit-unfinished | passed (4 passed) |

All four Phase 1 results and the fully-lit recovery passed as observed in automated checks.

## Failing check
`last-showing-m2.spec.ts:33` fails at line 125 (`data-escaped` expected `"true"`, received empty) in mobile-375. Re-run alone, it fails in two projects (mobile-320 and mobile-375) and passes in two. **Not related to this spec**: the spec and `last-showing.html` contain no reference to porchlight, and the code under test is `src/last-showing`, a separate project. The spec file has an uncommitted one-line change in the working tree that this task did not make. Not fixed, per instructions.

## Not run
- First-time human playtest (playtest.md): not run.
- Real-device checks (below): not run.
- Visual review of any screenshot or recording by an agent: not run.

## Simulated vs real device
Simulated (Playwright emulation only): viewport sizes 320x568, 375, 390x844, 1440x900; touch/pointer events dispatched by Playwright; Chromium and WebKit engines; Reduced_Motion via emulated media query; sound off via `porchlight.muted=1`.
Not tested on real hardware: physical phones, real touch latency and multi-touch, real browser chrome/safe-area insets, real audio output and autoplay policy, real device performance and frame rate.

## Known limitations
- Door marks are wider than the door art.
- The readout overlaps the moon/chimney at 320x568.
- Visitor_Pose collapses grades (poses do not distinguish every grade).
- No image or video was visually reviewed by an agent. Captures document DOM state only.

## Phase 2 (Requirements 22.18, 22.19, 22.20, 22.25)
Observed results from fresh runs (counts only; no logs or calendar contents recorded).

- `npm run build`: exit 0, "built in 248ms"; only the >500 kB chunk-size warning.
- `npx tsc --noEmit`: exit 0, no output.
- `npx vitest run`: 735 passed (735).
- `calendar.verify.test.ts` (verbose):
  - 365 nights, 2026-12-04..2027-12-03, date mismatches=0
  - boardIds unique=365, unstamped=0, versions=g3
  - round-trip failures: 0; countSolutions!==1 nights: none; deduction-unsolved nights: none
  - unique canonical / silhouette: 365 / 365
  - 19.1 duplicate canonical forms 0; 19.2 duplicate silhouettes 0; 19.3 reference/legacy matches 0
  - 19.4 classes with >=30: 4 (corner-clue=91, zero-clue=92, fill-clue=91, sole-source=91)
  - 19.5 longest same-class run 1; 19.6 distant sole-source nights 349; 19.7 corner-clue nights 91
  - all 7 tests in the file passed.
- `calendar:extend` demo on a temp copy (/tmp/cal.ts -> /tmp/cal-out.ts), target 2027-12-10:
  - run 1: "appended 7 nights (366-372, version g3)"; 45238 bytes, 89 ms
  - idempotence: run 2 on the output file reported "Calendar already covers 2027-12-10 (last night 372, 2027-12-10). No change." and wrote no output file. (A first repeat against the original input re-appended the same 7 nights, 45238 bytes; that is determinism, not idempotence.)
  - `git diff --stat src/porchlight/data`: empty. Note: `src/porchlight/data/` is untracked (`??`), so git diff cannot show changes there. The committed calendar-data.ts was only read (cp).
- Bundle grep of dist/assets for generateBoard, solveDeduction, countSolutions, Deduction_Solver: 0 files each. `generatorVersion`: 1 file (the stamp field in calendar data, not generator code).
- `npx playwright test --reporter=line` (whole e2e dir): 330 passed, 8 failed, 55 skipped (393 total, 5.4 min).
  Failing:
  - last-showing-m2.spec.ts:33, "Double-punch archive to street exit at 360 px" (mobile-320 and mobile-375)
  - last-showing-m2.spec.ts:33, "Daily archive to street exit at 320 px" (mobile-375)
  - porchlight-perf.spec.ts:15, p95 main-thread time per tap <= 16 ms (mobile-320)
  - layout.spec.ts:237, screenshots "lobby-leak standard" and "lobby-leak low" (mobile-375)
  - porchlight-fx.spec.ts:23, "distant Candles: the beam spans the Windows between, shown 600 to 1200 ms" (mobile-375, reducedMotion false and true)
  Causes were not investigated and the failing tests were not rerun. The perf failure may be load-sensitive; not confirmed.
- Not run: real-device checks, human playtest, visual review of images.

Known items:
- LAUNCH_DATE is 2026-12-04; dates before it map to night 1.
- Old v2 `daily:<date>` saves open a fresh night.
- Extend property test uses numRuns 30 (src/porchlight/gen/extend.property.test.ts:23), below the 100 requested by 21.15.
- CalendarNight has no per-night rule-set or trace-length field (18.6); grep of calendar*.ts for ruleSet/traceLength found nothing.
- last-showing-m2 still fails (unrelated to Porchlight). The other failures listed above are in Porchlight/layout specs and are unexplained.

## Final checkpoint (task 15)

- `npm run build`: ok. `tsc --noEmit`: exit 0. `vitest run`: 735 passed (735).
- Earlier failure 1 (porchlight-fx.spec.ts:23, distant Candles, mobile-375): passes alone, 4/4 (both motion modes, both widths). The test uses `?board=reference&review=1`, which the Calendar routing does not affect. The failure was load sensitivity of the 550 to 1400 ms timing window under parallel workers. No app defect.
- Earlier failure 2 (porchlight-perf.spec.ts:15, mobile-320): passes alone with `--repeat-each=3`, 6/6. Tap task p95 is about 1.1 ms. Load sensitive only.
- Earlier failure 3 (layout.spec.ts:237 lobby-leak, last-showing-m2.spec.ts:33): other projects (The Missing Reel, Last Showing). Failure is `#reel-entry` Enter click timing out (8000 ms) in `/missing-reel.html`. `git status` shows no changes to vite/playwright config, package.json, missing-reel.html, last-showing.html or src/. Not caused by this spec. The set of failing Missing Reel tests changes from run to run (flaky).
- Final full `npx playwright test`: 325 passed, 55 skipped, 13 failed. All 13 are in last-showing-m2, layout and playthrough (Missing Reel / Last Showing). No porchlight spec failed. A rerun of playthrough+layout alone gave 19 passed, 5 failed (layout lobby-leak only).
