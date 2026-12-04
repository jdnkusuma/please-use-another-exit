# Solver log: Daily_Board authoring (task 7.1)

Method: ten first-draft 5x5 boards were written by hand, then run through `countSolutions(board, 2)` (`core/solver.ts`) with a throwaway vitest file (deleted afterwards). Counts below are the actual outputs. `0` = no solution, `2` = ambiguous (two or more). Draft 1 is the Reference_Board.

## Round 1: first drafts

| # | Board | Count | Outcome |
|---|---|---|---|
| 1 | `..1../...../.0.0./...../..2..` | 1 | kept (Reference_Board) |
| 2 | `#..1./.2.../...#./.1.../..#..` | 2 | rejected, ambiguous |
| 3 | `..#../.3.1./...../.2.1./..#..` | 0 | rejected, unsolvable |
| 4 | `1...#/..#.1/.2.../#...2/.1...` | 0 | rejected, unsolvable |
| 5 | `...#./.1.../#..2./..1../.#...` | 2 | rejected, ambiguous |
| 6 | `2..#./..1../.#.../..1../.#..2` | 0 | rejected, unsolvable |
| 7 | `#.0../..#.1/.1.../1.#../..0.#` | 0 | rejected, unsolvable |
| 8 | `..#.1/.1.../#.2../...1./2.#..` | 0 | rejected, unsolvable |
| 9 | `1.#.2/...../.#.#./...../2.#.1` | 1 | kept |
| 10 | `...1./.#.../1..#2/.#.../.2...` | 0 | rejected, unsolvable |

Eight of ten first drafts were not unique: two were ambiguous (count 2), six had no solution (count 0). Only drafts #1 and #9 were unique as written.

## Round 2: fixes (one clue edit each)

| From | To | Change | Count |
|---|---|---|---|
| #2 | `#..1./.2.../...#./.1.../..#.1` | added clue 1 at (5,5) | 2, still ambiguous |
| #5 | `...#./.1.../#..2./..1../.#..1` | added clue 1 at (5,5) | 1, kept |
| #3 | `..#../.2.1./...../.2.1./..#..` | 3 changed to 2 | 2, ambiguous |
| #4 | `1...#/..#.1/.2.../#..../.1...` | removed clue 2 at (4,5) | 1, kept |
| #6 | `1..#./..1../.#.../..1../.#..1` | both corner 2s changed to 1 | 2, ambiguous |
| #7 | `#.0../..#.1/.1.../1.#../..1.#` | (5,3) 0 changed to 1 | 0 |
| #8 | `..#.1/.1.../#.2../...1./1.#..` | (5,1) 2 changed to 1 | 1, kept |
| #10 | `...1./.#.../1..#1/.#.../.2...` | (3,5) 2 changed to 1 | 0 |

## Round 3

| From | To | Change | Count |
|---|---|---|---|
| #2 | `#..1./.2.../.0.#./.1.../..#.1` | added 0 at (3,2) | 0 |
| #2 | `#..1./.2.../...#./.1.../.0#.1` | 0 at (5,2) instead | 1, kept |
| #3 | `..#../.2.1./..0../.2.1./..#..` and `..#../.2.1./.1.../.2.1./..#..` | clue added at (3,3) | 0 and 0, dropped |
| #6 | `1..#./..1../.#.1./..1../.#..1` | added clue 1 at (3,4) | 1, kept |
| #6 | `1..#./..1../.#.../..1../.#.2.` | clue moved to (5,4) as 2 | 0, dropped |
| #7 | `#.0../..#.1/.1.../1.#../.1.0#` | moved clue | 0, dropped |
| #10 | `...1./.#.../1..#1/.#.../.2.0.` and `...1./.#.../1..#1/.#.1./.2...` | added a 0 or a 1 | 0 and 0, dropped |

(The #7 board from round 2 was also re-run in this batch and gave 0 again.) Boards #7 and #10 were abandoned; the seven shipped boards come from the other drafts.

## Shipped (7)

Reference_Board, #9, #5 fixed, #4 fixed, #8 fixed, #2 fixed, #6 fixed. All count 1, re-verified by `src/porchlight/data/boards.test.ts`.

Not every first draft was unique: the solver caught 8 ambiguous or unsolvable first drafts (2 with count 2, 6 with count 0) and several ambiguous or unsolvable fixes. Difficulty order is a judgement from clue density and was not measured.

Orchestrator re-check (same day): all 21 boards in the tables above were re-run through `countSolutions(board, 2)` and every logged count matched. The summary line originally said "Nine of ten"; corrected to eight, matching the table.
