# Kiro example: a test that failed against the UI and case data, and the fixes it forced

## Sourcing

The after state in this file is quoted from the current files and can be checked now. The before text comes from the task sub-agents' reports of this Kiro session (Dec 1, 2026). No git history backs it. The only commit is `e529385` ("Save the Kiroween theatre game baseline"), and `.kiro/specs/the-missing-reel/` and `src/missing-reel/` are untracked, so no `git diff` can show the earlier text.

## Headline example: the leak Audit_Test (task 4.3)

While writing the leak Audit_Test in `src/missing-reel/audit/audit.test.ts`, the test failed against the existing UI and case data. The agent fixed the UI and case data to satisfy the test and left the test's rules unchanged.

### Rule 1: no banned chronology words in player-visible text

`audit.test.ts` lines 29 to 35 define the banned list (the Requirement 3.3 list plus chronology synonyms). It includes `previous view`, `again`, `earlier`, `later`, `before`, `after`, `then`, `next`, `first`, `last`, `still`, `previously`, `already`, `meanwhile`, `following` and `preceding`. The test builds a whole-word, case-insensitive regex from it (`BANNED_RE`). It scans the rendered text and the `aria-label` values of the views (assertions around lines 283 to 298).

Fixes in `src/missing-reel/ui/strip-view.ts` (before text from the session report):

| Control | Before | Now (lines 56 to 60, 188) |
| --- | --- | --- |
| Move button label | "Move selected frame: then tap a slot" | "Move selected frame, tap a slot to place it" |
| Step back label | "one slot earlier" | "Step selected frame one slot left" |
| Step forward label | "one slot later" | "Step selected frame one slot right" |
| Undo label | "Undo last move" | "Undo the move" |
| Undo announcement | "Undid the last move." | "Undid the move." |

The before labels contained `then`, `earlier`, `later` and `last`, all in the banned list.

### Rule 2: the discovery entry must not stand out by length

`audit.test.ts` lines 347 to 372 (the test "the discovery list has 4 to 6 entries of equal form") requires that the discovery entry is not the uniquely longest or shortest entry by observation length or label length.

Fix in `src/missing-reel/cases/lobby-leak.ts` (before text from the session report):

- Before: "A faint wet print on the floor beside the umbrella stand." This was 57 characters and the uniquely longest of the discovery entries.
- Now (line 123, `SECOND_PRINT_OBS`): "A faint wet print beside the umbrella stand."

The entry no longer singles itself out by length.

## Second example: derive-facts test (task 3.3)

`derive-facts.test.ts` exposed two scenes in the lobby-leak case whose state had no declared fact (before state from the session report):

- `ladderScene` had `drop: true` with no declared fact. It was resolved by setting the ladder scene's drop to `false`. The current ladder scene has `drop: false` (`src/missing-reel/cases/lobby-leak.ts` line 107).
- `anchorScene` had a dry canopy with no declared fact. It was resolved by declaring `anchor.dry-canopy` per design D. The declaration is at `lobby-leak.ts` line 29. `src/missing-reel/scene/derive-facts.ts` line 36 emits `dry-canopy` when the scene is dry and an umbrella is present.

## Limits

- The before wording above is reported, not independently verifiable from the repository.
- Nothing here claims more than the fixes listed.
