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
