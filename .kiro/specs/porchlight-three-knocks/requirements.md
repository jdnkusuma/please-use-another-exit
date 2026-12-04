# Requirements Document

## Introduction

This spec extends the finished Porchlight spec (`.kiro/specs/porchlight/`). Porchlight keeps its illustrated street, house, responsive desktop and phone layouts, Akari rules and traveling candlelight. Three connected changes are added:

1. **Legible plates.** A numbered plate counts actual candles in the windows touching its top, bottom, left or right edges. A window can be lit from far away, so lit windows and plate counts are two separate readings. Each plate shows one socket per required candle and a latch. A one-line readout shows windows lit and seals finished. A house with every window lit and one plate unfinished is visibly unfinished and is never a win.
2. **One attempt record.** The daily run is a scored night with three attempts. A knock ends the current attempt. The first two knocks advance the attempt number. The third ends the night. The result is the attempt on which the player escaped (1/3, 2/3 or 3/3), or X/3 for a loss. There is exactly one attempt counter. It is the single source of truth for play, saving, the door marks, the Visitor, the result and the share text.
3. **Generated daily houses.** A deterministic, versioned generator produces a 365-night launch calendar of 5×5 houses. Each house is unique, solvable by human deduction without guessing, and shipped as pre-verified data. This replaces the seven-board weekly rotation, in which 4 December and 11 December 2026 currently show the same puzzle.

The first-use premise is "Light every window. Match each seal with candles beside it. Candles that see each other bring a knock." It states the sightline rule in one short line and leaves the house playable at once. The Visitor's movement, not more text, communicates the threat. A persistent Visitor in the street outside the grid shows the attempt on screen, for a player who has the sound off. The knock is the audiovisual event that ends an attempt. It is not a second counter.

### Delivery phases

Work is delivered in two phases, in this order. The phase gate is unchanged.

- **Phase 1: Reference-board loop.** The plate, readout, attempt-record, Visitor, save and share work runs on the Reference_Board through `index.html`. The first deliverables are a readable numbered plate and one memorable door-handle performance. Atmosphere layers come after them. Four scripted results pass before Phase 2 starts: a clean escape (1/3), a recovery (2/3), a recovery (3/3), and a loss (X/3) followed by reload and practice. The fully-lit recovery on the Recovery_Board is checked in the same gate.
- **Phase 2: Generated calendar.** The Generator, the 365-night Calendar, the extension command and the verification of all 365 houses are connected to the same loop. The Generator and its deduction-path verification are unchanged by this amendment.

Each requirement below is tagged **[Phase 1]** or **[Phase 2]**.

### Changes to behavior in the finished Porchlight spec

| Existing behavior (`.kiro/specs/porchlight/`) | New behavior in this spec |
|---|---|
| Req 5.1, 5.2, 4.4: each UTC date maps to one of seven boards in a fixed cycle, shown as "House N of 7". | Each UTC date maps to one Calendar_Night. The imprint shows "Porchlight #N". Requirements 16 to 21. |
| Req 3.2 and 2.7: tapping a candle removes it for free, and any sequence of placements and removals is accepted, including conflicts. | Removal of a burning candle costs one attempt behind a confirmation. A placement that causes a Contradiction is rejected and costs one attempt. Pencil marks are the free way to think. Requirements 5 to 8. |
| Req 7.10 to 7.12: a Conflict persists on the board until the player resolves it. | A Contradiction never persists. It is shown briefly, then the board is restored. |
| Req 4 (clue digits are plain numerals on bricks, and the solved check is the only place a clue is judged). | A numbered brick is a Plate with sockets, a latch and a readout. Requirements 2 to 4. |
| Req 5.3 and Save_Store: save holds date, candles and completion flag (`porchlight:v1`). | Save holds board ID, generator version, candles, pencil marks, the Attempt_Record and a practice flag (`porchlight:v2`). Requirement 14. |
| Req 5.8, 5.9: finishing an earlier-date puzzle loads today's puzzle next. | A lost scored night counts as finished for this rule. Requirement 14. |
| Req 6.1: premise lines "Light every window." and "Keep the candles out of sight of each other." | The premise is "Light every window. Match each seal with candles beside it. Candles that see each other bring a knock." Requirement 9. |
| Req 8.4: share text names the house in the rotation and the date. | Share text is one line, "Porchlight #NNN · Escaped N/3" or "Porchlight #NNN · Let in X/3". Requirement 15. |
| Req 2 (engine, Properties 1 to 5 and 16): the pure engine accepts any toggle sequence. | Unchanged. The engine stays permissive. A new pure Judge decides whether a placement is allowed, so the engine properties and their tests stay valid. |

Tests that assert weekly repetition, "House N of 7", free removal of a candle, or the old premise text are updated by this spec (Requirement 22).

### Wording reconciliation

This amendment replaces every earlier phrase that implied a second lives, guess or submission system. The table below is the full list. Where a row has a new term, the old term appears nowhere in the requirements, the design, the interface text or the share text.

| Earlier wording | Replaced by |
|---|---|
| Knock_Count, "knocks spent", "Knocks" as a counter | Attempt_Record (`attempt` 1 to 3 and `outcome`). A Knock remains only as the audiovisual event that ends an attempt. |
| "Each flame you lose", "lost flame", "lives" | "attempt", "Attempt 2 of 3" |
| Knock_Marks "Knock N of 3" beside the house number | Door_Marks on the door hardware, labelled "Attempt N of 3" |
| Snuff_Confirmation "Snuff · 1 knock" | Snuff_Confirmation "Snuff candle · costs 1 attempt" on Attempt 1 and 2, and "Snuff candle · ends this night." on Attempt 3 |
| Scored_Outcome `escaped` with "K knocks" | Outcome `escaped` with Grade N/3 |
| Share "Escaped · K knocks", "Let in · 3 knocks" | "Escaped N/3", "Let in X/3" |
| Scored_Run | Scored_Night |
| Chalk_Mark | Pencil_Mark |
| Exceeded_Brick, "clue", "clue digit" | Overfilled_Plate, Plate, Plate numeral |
| Visitor_Pose derived from Knock_Count | Visitor_Pose derived from the Attempt_Record and whether any Candle is lit |

## Glossary

- **Porchlight**: The browser game served at `index.html`, built from `src/porchlight/`.
- **House**: The illustrated building that is also the board.
- **Window**: A playable cell of the House. In the interface a Window is called a sill.
- **Brick**: A non-playable cell, plain or numbered.
- **Plate**: A numbered Brick. Its engraved numeral is the Plate's Target.
- **Target**: The digit engraved on a Plate, from 0 to 4.
- **Adjacent_Windows**: The playable Windows that share an edge with a Plate (above, below, left or right). A Plate has between 1 and 4 of them. Bricks and cells outside the board are not Adjacent_Windows. Diagonal cells are not Adjacent_Windows.
- **Candle**: A piece placed on a Window. Also called a flame.
- **Lit**: A Window is Lit when it holds a Candle or lies in an unobstructed row or column of a Candle. Lit describes a Window only. It never describes a Plate.
- **Candle_Count**: For one Plate, the number of Candles on its Adjacent_Windows. It reads Candles only and never reads Lit state.
- **Socket**: A small receptacle on a Plate. A Plate has exactly Target Sockets. A Socket is filled (brass disc) or hollow (open ring). The number of filled Sockets equals the Candle_Count.
- **Latch**: A small mechanical bar on a Plate. It is closed when the Candle_Count equals the Target and raised otherwise.
- **Seal**: The requirement a Plate states. A Seal is finished when its Latch is closed and open otherwise.
- **Overfilled_Plate**: A Plate whose Candle_Count is greater than its Target.
- **Zero_Plate**: A Plate with a Target of 0. It has no Sockets and starts with a closed Latch.
- **Progress_Readout**: The one-line text "Windows L/W · Seals S/P" described in Requirement 3.
- **Lit_Unfinished_State**: The state in which every Window is Lit and at least one Seal is open. It is not a win and costs no attempt. In a scored board that holds no Conflict, every empty Window is Lit by a Candle that sees it, so a Candle placed on any empty Window creates a Conflict. Only moving an existing Candle can finish the open Seal.
- **Plate_Inspection**: The free, optional way to read a Plate's count, described in Requirement 4.
- **Caption_Slot**: A single reserved text line directly below the Progress_Readout that shows the Plate_Inspection caption. The caption has one sentence ("N of T candles beside this seal.") and, for an open Plate in the Lit_Unfinished_State, a second fixed sentence ("An existing candle needs to move.").
- **Conflict**: Two Candles that see each other along an uninterrupted row or column.
- **Contradiction**: The result of a Candle placement that creates at least one Conflict or at least one Overfilled_Plate, judged only from the Candles currently on the board and the visible Plate numerals.
- **Judge**: The pure function that decides whether a placement creates a Contradiction. It reads only the Board and the current Candles, never the hidden solution.
- **Victory**: The state in which every Window is Lit, every Seal is finished and the board holds no Conflict.
- **Attempt_Record**: The single run record `{ attempt, outcome }`. `attempt` is 1, 2 or 3. `outcome` is `playing`, `escaped` or `lost`. It is the only attempt counter in Porchlight.
- **Attempt_Number**: The value of `attempt`. Attempt 1 is the first attempt of a night. Attempt N+1 begins after the Nth Knock.
- **Knock**: The audiovisual event that ends the current attempt. A Knock is not a counter. The Nth Knock moves the Attempt_Number from N to N+1 for N of 1 or 2. The third Knock ends the night.
- **Costly_Action**: A rejected placement or a confirmed Snuff. Each Costly_Action causes exactly one Knock.
- **Spent_Marks**: The number of Knocks that have occurred, derived from the Attempt_Record. It is `Attempt_Number − 1` while `outcome` is `playing` or `escaped`, and 3 when `outcome` is `lost`.
- **Door_Marks**: Three small marks on the existing door hardware that show the Spent_Marks. A spent mark differs from an unspent mark by shape and fill, not by color alone.
- **Grade**: The result of a finished Scored_Night. N/3 for `escaped` on Attempt_Number N. X/3 for `lost`.
- **Scored_Night**: The daily run that spends attempts and has a locked outcome.
- **Practice_Run**: A continuation on the same Board after a lost Scored_Night, started with "Finish in practice". It relights the retained Candles, accepts free play, spends no attempts and does not change the Attempt_Record. Its completion is judged by the engine's complete solved condition.
- **Snuff**: Removal of a burning Candle by the player.
- **Snuff_Confirmation**: The small anchored control that appears when the player selects a burning Candle. It is labelled "Snuff candle · costs 1 attempt" on Attempt 1 and 2, and "Snuff candle · ends this night." on Attempt 3. Cancelling it is always free.
- **Pencil_Mode**: A mode, switched by one compact Pencil toggle, in which a tap on an empty Window places or erases a Pencil_Mark.
- **Pencil_Mark**: A small pencil cross on an empty Window. A Pencil_Mark gives no light, is not a Candle, and never takes part in Victory, Plate or Judge checks.
- **Visitor**: The figure outside the grid whose position shows the Attempt_Record.
- **Visitor_Pose**: The persistent scene state of the Visitor, one of `pose-quiet`, `pose-shoes`, `pose-gate`, `pose-glass`, `pose-inside`, `pose-locked-out`. Defined in Requirement 10.
- **Street_Scene**: The existing baked Backdrop plus the Visitor_Layers.
- **Visitor_Layers**: The aligned foreground layers that draw the Visitor_Pose: lamp pool, gate, shoes, coat, porch glass with handprint, and porch handle.
- **Reference_Board**: The 5×5 Board `..1../...../.0.0./...../..2..`, unchanged from the finished spec.
- **Recovery_Board**: The 5×5 Board `...../....3/..1../...../..0..` with Board_ID `recovery`, entered at `index.html?board=recovery`. It has exactly one solution, and it has a reachable Lit_Unfinished_State from which exactly one confirmed Snuff and legal placements reach Victory. Its verified move script is in Requirement 22.21. It is a review and test board, like the Reference_Board, and is outside the Calendar.
- **Practice_House**: The 3×3 teaching Board `#1#/.../#.#`, unchanged from the finished spec. It is unscored. It shows Plates and the Progress_Readout but no Door_Marks and no Visitor_Pose.
- **Generator**: The deterministic, versioned program that builds Boards for the Calendar.
- **Generator_Version**: A positive integer that identifies the Generator algorithm used to produce a Board. The first version is 1.
- **Calendar**: The published list of Calendar_Nights, shipped as static data.
- **Calendar_Night**: One entry of the Calendar: night number, UTC date, Board_ID, Board text and Generator_Version.
- **Board_ID**: A stable string that identifies one Board for saves and sharing. Calendar Boards, `reference` and the seven legacy boards have distinct IDs.
- **Puzzle_Number**: The 1-based night number of a Calendar_Night, shown as "#N" in the interface and as "#NNN" (zero-padded to at least 3 digits) in the share text.
- **Launch_Date**: The UTC date of night 1. It is a single constant in the Calendar data.
- **Legacy_Boards**: The seven Boards in `DAILY_BOARDS` of the finished spec, ordered as they are today.
- **Legacy_Run**: An unfinished v1 save reopened, unscored, against its original Legacy_Board.
- **Deduction_Solver**: A development tool that solves a Board using only the Human_Deductions below, with no guessing and no backtracking.
- **Human_Deduction**: One of these rules, applied to the current knowledge of each Window (unknown, Candle, or ruled out):
  - **Zero_Rule**: A Plate of 0 rules out every neighboring Window.
  - **Fill_Rule**: A Plate whose Target equals the count of its Candle neighbors plus its unknown neighbors puts a Candle on every unknown neighbor.
  - **Full_Rule**: A Plate whose Target equals its Candle neighbors rules out every unknown neighbor.
  - **Sight_Rule**: A Candle rules out every other Window it sees.
  - **Sole_Source_Rule**: An unlit Window that has exactly one Window that could still light it (including itself) gets a Candle there.
- **Opening_Class**: The kind of first Human_Deduction available on a Board, one of `corner-clue`, `zero-clue`, `fill-clue`, `sole-source`. A Board's Opening_Class is the class of the earliest-listed rule in the order Zero_Rule, Fill_Rule on a corner Plate, Fill_Rule elsewhere, Sole_Source_Rule that has any application on the empty Board.
- **Canonical_Form**: The lexicographically smallest board text among the eight rotations and reflections of a Board.
- **Silhouette**: A Board with every Plate numeral replaced by a plain Brick marker.
- **Save_Store**: Browser local storage that holds the saved run.
- **Reduced_Motion**: The user's `prefers-reduced-motion: reduce` setting.
- **Phone_Viewport**: A viewport narrower than 1024 px or shorter than 600 px, including 320×568 and 390×844.
- **Desktop_Viewport**: A viewport at least 1024 px wide and 600 px tall, including 1280×720 and 1440×900.
- **Gesture**: One tap, click or keyboard activation. A synthesized click that follows a touch on the same target counts with that touch as one Gesture. A key auto-repeat event is not a Gesture.

## Requirements

### Requirement 1: Phased delivery and entry point [Phase 1]

**User Story:** As the project owner, I want the plate and attempt loop proven on the Reference_Board before the generated calendar is connected, so that the feel of the run is settled before 365 houses depend on it.

#### Acceptance Criteria

1. WHEN a player opens `index.html?board=reference`, THE Porchlight SHALL start a Scored_Night on the Reference_Board with the Attempt_Record `{ attempt: 1, outcome: playing }` and the Visitor_Pose `pose-quiet`.
2. THE Porchlight SHALL store a Reference_Board run under a Save_Store key separate from the daily run, so that a Reference_Board run never overwrites or reads the daily run.
3. WHEN a player opens `index.html` without `?board=reference` during Phase 1, THE Porchlight SHALL open the daily board of the finished spec as a Scored_Night with the same rules as the Reference_Board run.
4. THE Porchlight SHALL keep The Missing Reel, The Last Showing and the legacy three-door game reachable at their own pages, with their Vite inputs unchanged.
5. THE Porchlight SHALL keep the Practice_House reachable from Help and unscored.
6. THE Porchlight SHALL keep `?board=reference` as a review and practice entry after Phase 2 ships.
7. THE project SHALL NOT connect the generated Calendar to the daily entry point until all four Phase 1 results in Requirement 22.1 (clean escape 1/3, recovery 2/3, recovery 3/3, and X/3 followed by reload and practice) and the fully-lit recovery in Requirement 22.22 have been observed passing.
8. THE Phase 1 work SHALL deliver the readable Plate (Requirement 2) with the Progress_Readout (Requirement 3), and the escape and loss door-handle performances (Requirements 11 and 12), before it delivers any further Street_Scene atmosphere of Requirement 13.
9. WHEN a player opens `index.html?board=recovery`, THE Porchlight SHALL start a Scored_Night on the Recovery_Board with the Attempt_Record `{ attempt: 1, outcome: playing }`, store the run under a Save_Store key separate from the daily run and the Reference_Board run, and show the result share text with "Reference" in place of "#NNN".
10. THE project SHALL NOT connect the generated Calendar to the daily entry point until the full-calendar verification in Requirement 22.14 (unique solution, Deduction_Solver solution, unique Canonical_Form, unique Silhouette and the variety bounds for all 365 nights) has been observed passing.
11. THE Phase 1 work SHALL make the Reference_Board route, the Recovery_Board route and the daily route playable through one shared input path before any browser test uses them, and SHALL deliver save and resume before any test that reloads the page.

### Requirement 2: Plates, sockets and latches [Phase 1]

**User Story:** As a player, I want each numbered plate to show how many candles it still needs beside it, so that I never confuse a lit window with a finished plate.

#### Acceptance Criteria

1. THE Porchlight SHALL derive each Plate's Candle_Count only from the Candles on that Plate's Adjacent_Windows, and SHALL derive each Window's Lit state only from Candle sightlines, with neither value computed from the other.
2. THE Porchlight SHALL keep each Plate's engraved numeral at the same position, size and weight in every state, with a contrast ratio of at least 4.5:1 against the Plate face.
3. THE Porchlight SHALL draw exactly Target Sockets on each Plate, with the number of filled Sockets equal to the Candle_Count and the remaining Sockets hollow.
4. WHEN a Candle is placed on an Adjacent_Window of a Plate, THE Porchlight SHALL fill one more Socket of that Plate.
5. WHEN the Candle_Count of a Plate becomes equal to its Target, THE Porchlight SHALL fill the last Socket and close the Latch of that Plate with one mechanical motion of at most 300 ms.
6. WHEN a Candle on an Adjacent_Window of a Plate is removed, THE Porchlight SHALL hollow one Socket of that Plate and, if the Latch was closed, raise the Latch.
7. THE Porchlight SHALL draw a Zero_Plate with a closed Latch, no Sockets and a Zero_Glyph (a numeral 0 inside a ring, which cannot be mistaken for the letter O), from the first frame of a night.
8. WHERE a Candle lights an Adjacent_Window of a Plate from a distance without being on any Adjacent_Window of that Plate, THE Porchlight SHALL leave that Plate's Sockets and Latch unchanged.
9. THE Porchlight SHALL make filled Socket versus hollow Socket and closed Latch versus raised Latch differ in shape and silhouette, so that the four states are distinguishable in a grayscale screenshot.
10. THE Porchlight SHALL show every Plate state change visually with the same information with the sound on and off.
11. WHEN a Latch closes and the sound is on, THE Porchlight SHALL play one short latch click that differs from every other cue.
12. THE Porchlight SHALL give each Plate a touch target of at least 44×44 CSS px at 320×568.
13. THE Porchlight SHALL count only existing, playable, orthogonal neighbours for edge and corner Plates, so that a corner Plate has at most 2 Adjacent_Windows and an edge Plate at most 3.
14. FOR ALL Boards and Candle sets, the Candle_Count of every Plate SHALL equal the number of Candles on its Adjacent_Windows, and SHALL be unchanged by adding or removing any Candle that is not on its Adjacent_Windows (property).
15. FOR ALL Boards and Candle sets that contain no Overfilled_Plate, the number of filled Sockets of every Plate SHALL equal its Candle_Count, and the Latch SHALL be closed if and only if the Candle_Count equals the Target (property).

### Requirement 3: Progress readout and the lit-but-unfinished state [Phase 1]

**User Story:** As a player, I want a single line that says how many windows are lit and how many seals are finished, so that a fully lit house with an unfinished plate clearly reads as not done.

#### Acceptance Criteria

1. THE Porchlight SHALL show one Progress_Readout in the form "Windows L/W · Seals S/P" in every Scored_Night and Practice_Run, where L is the number of Lit Windows, W is the number of Windows, S is the number of Seals whose Candle_Count equals the Target exactly, and P is the number of Plates.
2. THE Porchlight SHALL count every Zero_Plate as a finished Seal from the first frame of a night.
3. WHEN every Window becomes Lit and at least one Seal is open, THE Porchlight SHALL enter the Lit_Unfinished_State, keep the House and the Plates on screen, and change the Progress_Readout to "All windows lit · K seal open" for K equal to 1, or "All windows lit · K seals open" for K greater than 1.
4. WHEN the Lit_Unfinished_State is entered and Reduced_Motion is not set, THE Porchlight SHALL tick each open Plate once and lift its Latch once within 600 ms, and play one soft tick cue if the sound is on.
5. WHERE Reduced_Motion is set, THE Porchlight SHALL show the same Progress_Readout text and a steady raised-Latch silhouette on each open Plate, with no tick animation.
6. WHILE the Lit_Unfinished_State holds, THE Porchlight SHALL play no victory cue, show no ending beat and no result, and leave the Attempt_Record unchanged.
7. WHILE the Lit_Unfinished_State holds, THE Porchlight SHALL accept Gestures as normal and SHALL NOT start a timer, show an unprompted hint, or name any Window. The only added guidance is the second caption sentence of Requirement 4.15, which appears only when the player taps or focuses an open Plate.
8. WHEN a Gesture ends the Lit_Unfinished_State, THE Porchlight SHALL restore the numeric Progress_Readout form.
9. THE Porchlight SHALL declare Victory if and only if every Window is Lit, every Seal is finished and the board holds no Conflict.
10. IF every Seal is finished and at least one Window is dark, THEN THE Porchlight SHALL NOT declare Victory and SHALL show the numeric Progress_Readout.
11. WHEN the Lit_Unfinished_State is entered, THE Porchlight SHALL announce "All windows lit. K seal open." or "All windows lit. K seals open." once in the polite live region.
12. THE Porchlight SHALL fit the Progress_Readout on one line at 320×568 and 390×844 without truncation and without moving the board.
13. FOR ALL Boards and Candle sets, the Progress_Readout SHALL satisfy 0 ≤ S ≤ P and 0 ≤ L ≤ W, SHALL show the "All windows lit" form if and only if L equals W and S is less than P, and SHALL be a function of the Board and the Candle set alone (property).
14. FOR ALL Boards and Candle sets with no Conflict and no Overfilled_Plate, Victory SHALL hold if and only if L equals W and S equals P (property).

### Requirement 4: Plate inspection [Phase 1]

**User Story:** As a player, I want to tap a plate to see how many candles it has beside it, so that I can learn the rule without a tutorial and without being told the next move.

#### Acceptance Criteria

1. WHEN the player taps a Plate or moves keyboard focus onto it, THE Porchlight SHALL outline exactly the Adjacent_Windows of that Plate and show the caption "N of T candles beside this seal." in the Caption_Slot, where N is the Candle_Count and T is the Target, and "candle" replaces "candles" when T is 1. In the Lit_Unfinished_State an open Plate adds the second sentence of Requirement 4.15.
2. THE Plate_Inspection SHALL work by touch without hover, and SHALL NOT open a modal, an inspect panel or a tutorial overlay.
3. THE Plate_Inspection SHALL cost no attempt and SHALL leave the Candles, Pencil_Marks, Attempt_Record and saved record unchanged.
4. THE Plate_Inspection SHALL outline every Adjacent_Window in one uniform style, whether or not it holds a Candle, is Lit, or holds a Pencil_Mark, and SHALL outline no other Window.
5. THE caption SHALL state only N, T and, for an open Plate in the Lit_Unfinished_State, the fixed sentence of Requirement 4.15, and SHALL NOT name, point to or rank any Window or Candle.
6. WHEN the Plate_Inspection was started by a tap, THE Porchlight SHALL remove the outline and caption after 3000 ms, on the next Gesture elsewhere, on Escape, or on blur, whichever comes first.
7. WHILE a Plate has keyboard focus, THE Porchlight SHALL keep its outline and caption until focus leaves it or the player presses Escape.
8. THE Porchlight SHALL make each Plate a focusable control that Enter and Space activate, with an accessible name that states the position, the Target and the Candle_Count, for example "Seal 3, row 1 column 3: 2 of 3 candles beside this seal."
9. WHEN a Plate_Inspection starts, THE Porchlight SHALL announce the same caption in the polite live region.
10. WHILE Pencil_Mode is on, WHEN the player taps a Plate, THE Porchlight SHALL run the Plate_Inspection.
11. WHILE a Snuff_Confirmation is open, WHEN the player taps a Plate, THE Porchlight SHALL close the Snuff_Confirmation without cost and run the Plate_Inspection.
12. WHILE the Scored_Night outcome is `lost` and the Practice_Run has not started, THE Porchlight SHALL still run the Plate_Inspection.
13. THE Caption_Slot SHALL have a fixed reserved height so that showing or removing a caption moves no other element, at 320×568, 390×844, 1280×720 and 1440×900.
14. FOR ALL Boards, Candle sets and Plates, the outlined set SHALL equal the Plate's Adjacent_Windows exactly, and the number N in the caption SHALL equal the Candle_Count (property).
15. WHILE the Lit_Unfinished_State holds, WHEN the player taps or focuses an open Plate, THE Porchlight SHALL show in the Caption_Slot "N of T candles beside this seal. An existing candle needs to move." with N and T replaced by the actual Candle_Count and Target (for example "2 of 3 candles beside this seal. An existing candle needs to move."), and "candle" in place of "candles" when T is 1.
16. WHILE the Lit_Unfinished_State holds, THE Porchlight SHALL give each open Plate an accessible name that ends with the same two sentences as the caption, and SHALL announce the same two sentences in the polite live region when the Plate_Inspection starts, so that a screen reader user receives the same information as a sighted user.
17. THE outline of the Plate_Inspection SHALL show which Windows the Seal counts and SHALL NOT look like a recommended move: it SHALL use the same uniform static style in the Lit_Unfinished_State as in every other state, with no animation, glow, arrow, number or emphasis on any single Window.
18. THE caption, the accessible name and the live region SHALL NOT identify which Candle should be removed or which Window should receive a Candle.
19. WHILE the Lit_Unfinished_State holds, WHEN the player inspects a finished Plate, THE Porchlight SHALL show only the first sentence of the caption.
20. FOR ALL Boards and Candle sets in the Lit_Unfinished_State that contain no Conflict and no Overfilled_Plate, the caption of every open Plate SHALL equal "N of T candles beside this seal. An existing candle needs to move." with N equal to its Candle_Count and T equal to its Target, SHALL contain no Window position, and SHALL be unchanged by the Board's solution (property).

### Requirement 5: Placement judgment [Phase 1]

**User Story:** As a player, I want a placement judged only by the rules I can see, so that a legal candle is never punished and the game never tells me the answer.

#### Acceptance Criteria

1. WHEN the player lights an empty Window in a Scored_Night and the placement creates no Conflict and no Overfilled_Plate, THE Porchlight SHALL keep the Candle, play the Light_Wave of the finished spec, and leave the Attempt_Record unchanged.
2. THE Judge SHALL decide a placement from the Board, the visible Plate numerals and the Candles currently on the Board, and SHALL NOT read, receive or derive the Board's solution.
3. IF a placement creates a Conflict, an Overfilled_Plate, or both, THEN THE Porchlight SHALL reject the placement, restore the board to its state before the Gesture, and cause exactly one Knock.
4. WHEN a placement is rejected because of a Conflict, THE Porchlight SHALL show the exact sightline from the new Candle to each Candle that sees it, for at least 600 ms and at most 1200 ms.
5. WHEN a placement is rejected because of an Overfilled_Plate, THE Porchlight SHALL mark each Overfilled_Plate caused by the placement, with an indicator that does not depend on color or sound, for at least 600 ms and at most 1200 ms.
6. WHEN a placement is rejected because of both a Conflict and an Overfilled_Plate, THE Porchlight SHALL show every sightline and every Overfilled_Plate together and cause exactly one Knock.
7. WHEN a placement is rejected, THE Porchlight SHALL show the new flame guttering out within 400 ms, and SHALL leave every other Candle, Pencil_Mark and light state unchanged on screen.
8. WHERE a placement is legal but does not match the hidden solution, THE Porchlight SHALL keep the Candle and cause no Knock.
9. WHEN a placement is rejected, THE Porchlight SHALL announce the cause in a polite live region, naming the two Windows of each sightline or the Overfilled_Plate position.
10. IF the player lights a Window that holds a Pencil_Mark and the placement is legal, THEN THE Porchlight SHALL replace the Pencil_Mark with the Candle.
11. IF the player lights a Window that holds a Pencil_Mark and the placement is rejected, THEN THE Porchlight SHALL restore the Pencil_Mark.
12. THE Porchlight SHALL cause no Knock for an open Seal, a legal move that later proves inconvenient, a Plate_Inspection, a Pencil_Mark placement or erasure, reaching the Lit_Unfinished_State, or idle time.
13. FOR ALL Boards and all Candle sets that contain no Conflict and no Overfilled_Plate, THE Judge SHALL accept a placement if and only if the resulting Candle set contains no Conflict and no Overfilled_Plate, independent of the Board's solution (property).
14. FOR ALL rejected placements, THE Porchlight SHALL leave the Candle set and Pencil_Mark set equal to the values before the Gesture and cause exactly one Knock (property).
15. FOR ALL Boards and Candle sets in the Lit_Unfinished_State that contain no Conflict and no Overfilled_Plate, THE Judge SHALL reject a placement on every empty Window, because each empty Window is Lit by a Candle that sees it (property).

### Requirement 6: The attempt record [Phase 1]

**User Story:** As a player, I want one clear record of which attempt I am on, so that the cost of a mistake is always visible and never ambiguous.

#### Acceptance Criteria

1. WHEN a Scored_Night starts, THE Porchlight SHALL set the Attempt_Record to `{ attempt: 1, outcome: playing }` and show the accessible label "Attempt 1 of 3".
2. THE Porchlight SHALL hold exactly one attempt counter, the Attempt_Record, and SHALL read it for gameplay, saving, the Door_Marks, the Visitor_Pose, the end screen and the share text, with no second counter, life count, guess count or submission count anywhere in code or interface.
3. WHEN a Costly_Action occurs while `outcome` is `playing` and `attempt` is 1 or 2, THE Porchlight SHALL cause one Knock, set `attempt` to the next value, and keep every Candle and Pencil_Mark that the Costly_Action did not remove.
4. WHEN a Costly_Action occurs while `outcome` is `playing` and `attempt` is 3, THE Porchlight SHALL cause the third Knock, set `outcome` to `lost` and lock the Attempt_Record.
5. WHEN Victory is reached while `outcome` is `playing` and `attempt` is N, THE Porchlight SHALL set `outcome` to `escaped`, lock the Attempt_Record and award the Grade N/3, so that a win before any Knock earns 1/3, after one Knock earns 2/3 and after two Knocks earns 3/3.
6. WHEN the Grade of a lost night is shown, THE Porchlight SHALL show X/3.
7. THE Porchlight SHALL define "Attempt 3 of 3" as the attempt that begins after the second Knock, in which a mistake is the third Knock and ends the night, and a winning move earns 3/3.
8. WHEN a Gesture would reach Victory on the final attempt, THE Porchlight SHALL award the win immediately and cause no Knock.
9. THE Porchlight SHALL cause at most one Knock per Gesture.
10. WHEN the player makes several Gestures in rapid succession, THE Porchlight SHALL judge each Gesture in order against the board left by the previous Gesture.
11. WHILE the contradiction display of a rejected placement is visible on a Window, THE Porchlight SHALL ignore further Gestures on that Window, and SHALL accept Gestures on other Windows.
12. WHEN a Gesture produces a pointer event and a synthesized click on the same target, or a key auto-repeat, THE Porchlight SHALL treat them as one Gesture.
13. IF a Costly_Action would cause a Knock within 300 ms after the previous Knock, THEN THE Porchlight SHALL ignore that Gesture, leave the board and the Attempt_Record unchanged, and cost nothing.
14. WHEN a Knock occurs, THE Porchlight SHALL save the new Attempt_Record before the Knock animation starts.
15. WHILE `outcome` is `escaped` or `lost`, THE Porchlight SHALL cause no Knock and SHALL NOT change the Attempt_Record.
16. THE Porchlight SHALL derive the number of Spent_Marks from the Attempt_Record and show that many Door_Marks as spent.
17. FOR ALL sequences of Gestures on any Board, `attempt` SHALL equal 1 plus the number of Costly_Actions, capped at 3, `outcome` SHALL be `lost` if and only if three Costly_Actions have occurred before any Victory, and `attempt` SHALL never decrease (property).
18. FOR ALL Attempt_Records reachable from a new night, `outcome` of `lost` SHALL imply `attempt` of 3, and the Grade SHALL be N/3 only when `outcome` is `escaped` with `attempt` N (property).

### Requirement 7: Snuffing a candle [Phase 1]

**User Story:** As a player, I want removing a burning candle to ask me first, so that a stray tap cannot cost me an attempt.

#### Acceptance Criteria

1. WHEN the player selects a burning Candle in a Scored_Night, THE Porchlight SHALL show the Snuff_Confirmation anchored to that Window, labelled "Snuff candle · costs 1 attempt" while `attempt` is 1 or 2 and "Snuff candle · ends this night." while `attempt` is 3, and leave the Candle burning and the Attempt_Record unchanged.
2. WHEN the player activates the Snuff_Confirmation, THE Porchlight SHALL remove the Candle, send darkness through the Windows that stop being Lit, update the Sockets and Latches of the affected Plates, and cause exactly one Knock.
3. WHEN the player taps outside the Snuff_Confirmation, presses Escape, or selects a different Window, THE Porchlight SHALL close the Snuff_Confirmation, cause no Knock, and leave the board unchanged, so that cancellation is free.
4. WHEN the player selects a different burning Candle while a Snuff_Confirmation is open, THE Porchlight SHALL move the Snuff_Confirmation to that Candle.
5. WHEN the player activates the Snuff_Confirmation several times in rapid succession, THE Porchlight SHALL cause exactly one Knock.
6. WHEN the player selects a burning Candle with the keyboard, THE Porchlight SHALL move focus to the Snuff_Confirmation, and WHEN the player presses Escape, THE Porchlight SHALL return focus to that Window.
7. THE Snuff_Confirmation SHALL have a touch target of at least 44×44 CSS px and SHALL stay fully inside the viewport at 320×568, 390×844, 1280×720 and 1440×900 for a Candle in any Window.
8. THE Snuff_Confirmation SHALL NOT cover the Plates adjacent to the selected Window, and SHALL keep every playable Window and Plate numeral readable.
9. WHILE Pencil_Mode is on, WHEN the player selects a burning Candle, THE Porchlight SHALL open the Snuff_Confirmation as it does when Pencil_Mode is off.
10. IF the confirmed Snuff happens on `attempt` 3, THEN THE Porchlight SHALL cause the third Knock and set `outcome` to `lost`.
11. WHEN a canceled Snuff_Confirmation closes, THE Porchlight SHALL announce the cancellation in the polite live region.
12. THE Snuff_Confirmation SHALL carry the same text as its visible label in its accessible name.
13. WHILE `attempt` is 3, WHEN the player cancels the Snuff_Confirmation, THE Porchlight SHALL cause no Knock, leave the board and the Attempt_Record unchanged, and return focus to the selected Window when the cancel came from the keyboard.

### Requirement 8: Pencil marks [Phase 1]

**User Story:** As a player, I want to mark sills I have ruled out without any penalty, so that I can think on the board.

#### Acceptance Criteria

1. THE Porchlight SHALL provide one compact Pencil toggle with `aria-pressed`, a touch target of at least 44×44 CSS px, and a visible on and off state that does not depend on color.
2. WHEN the player activates the Pencil toggle by touch, mouse click, or the keyboard (Enter, Space, or the key `P`), THE Porchlight SHALL switch Pencil_Mode.
3. WHILE Pencil_Mode is on, WHEN the player taps an empty Window without a Pencil_Mark, THE Porchlight SHALL place a Pencil_Mark and cause no Knock.
4. WHILE Pencil_Mode is on, WHEN the player taps a Window that holds a Pencil_Mark, THE Porchlight SHALL erase the Pencil_Mark and cause no Knock.
5. WHILE Pencil_Mode is off, WHEN the player taps a Window that holds a Pencil_Mark, THE Porchlight SHALL treat the tap as a Candle placement under Requirement 5.
6. THE Porchlight SHALL give a Pencil_Mark no light, count it in no Plate, and exclude it from the Victory check.
7. THE Porchlight SHALL NOT check the answer or show feedback about correctness when a Pencil_Mark is placed or erased.
8. WHILE Pencil_Mode is on, WHEN the player taps a burning Candle, THE Porchlight SHALL leave the Window unchanged except for opening the Snuff_Confirmation under Requirement 7.9.
9. THE Porchlight SHALL give each Pencil_Mark an accessible description that states the Window position and that the Window is marked.
10. WHILE `outcome` is `lost` and the Practice_Run has not started, THE Porchlight SHALL leave Pencil_Marks unchanged and the Pencil toggle inactive.
11. THE Porchlight SHALL keep every Pencil_Mark across each Knock.
12. FOR ALL Boards, Candle sets and Pencil_Mark sets, placing and then erasing the same Pencil_Mark SHALL restore the Candle set, Lit Windows, Victory state, Sockets and Attempt_Record (round-trip property).

### Requirement 9: Premise, door marks, loss and practice [Phase 1]

**User Story:** As a player, I want to see the cost before my first costly move and to keep playing after I lose, so that the risk is clear and a loss still teaches me.

#### Acceptance Criteria

1. THE Porchlight SHALL show three Door_Marks on the existing door hardware at all times in a Scored_Night, including before the first Gesture, with the accessible label "Attempt N of 3" for the current Attempt_Number N.
2. WHEN a Knock occurs, THE Porchlight SHALL change the next unspent Door_Mark to its spent shape and update the accessible label to the new "Attempt N of 3".
3. WHEN the player opens Porchlight for the first time, THE Porchlight SHALL show the premise "Light every window. Match each seal with candles beside it. Candles that see each other bring a knock." once, as plain text that blocks no input and needs no dismissal, so that the House is playable at once, and SHALL retire the premise on the first Gesture. The Visitor's movement, not further text, SHALL communicate the threat.
4. WHEN `outcome` becomes `lost`, THE Porchlight SHALL show the line "You let it in.", and then show the result "Porchlight #NNN · Let in X/3" with a "Finish in practice" control.
5. WHEN the player activates "Finish in practice", THE Porchlight SHALL start a Practice_Run on the same Board, keep the Candles and Pencil_Marks on the board, relight every retained Candle and the Windows it lights, make the Windows accept input again, and allow free placement, free removal and free Pencil_Marks with no Knocks.
6. WHILE a Practice_Run is active, THE Porchlight SHALL show a persistent text label "Practice" and SHALL keep the Door_Marks showing three spent marks.
7. WHEN the board of a Practice_Run satisfies the engine's complete solved condition (every Window Lit, every Seal finished and no Conflict between Candles), THE Porchlight SHALL show the solved House and a result stating that the night remains lost, and SHALL leave the Attempt_Record unchanged.
8. WHEN the page reloads after `outcome` is `lost`, THE Porchlight SHALL show the lost result immediately, without replaying the third-Knock animation, and offer "Finish in practice" if the Practice_Run has not started.
9. THE Porchlight SHALL update the Help dialog to describe Plates, Sockets, the Progress_Readout, attempts, Snuff, Pencil, Practice and the Visitor.
10. WHILE `outcome` is `lost` and the Practice_Run has not started, THE Porchlight SHALL leave Windows inert to Candle placement and removal.
11. THE "Finish in practice" control SHALL have a touch target of at least 44×44 CSS px and SHALL be fully inside the viewport at 320×568 without scrolling.
12. WHERE the player uses the Practice_House from Help, THE Porchlight SHALL run it unscored with the Plates and Progress_Readout, with no Door_Marks and no Visitor_Pose.
13. THE Porchlight SHALL keep the Door_Marks inside the viewport and at least 24×24 CSS px each at 320×568, and SHALL draw spent and unspent marks with different shapes.
14. WHILE a Practice_Run board holds a Conflict, THE Porchlight SHALL show no practice completion, even when every Window is Lit and every Seal is finished, and SHALL keep each Conflict visible as the finished spec does.
15. WHEN a Practice_Run is finished and when the page reloads afterwards, THE Porchlight SHALL keep the Grade at X/3 and the share text at "Let in X/3".
16. FOR ALL Boards and Candle sets in a Practice_Run, practice completion SHALL hold if and only if the engine's solved condition holds (property).

### Requirement 10: The Visitor's persistent presence [Phase 1]

**User Story:** As a player, I want to see where the Visitor is at all times, so that I understand the cost of my mistakes without reading or listening.

#### Acceptance Criteria

1. THE Porchlight SHALL derive the Visitor_Pose from the Attempt_Record and whether any Candle is on the board, and SHALL render it as a persistent state, not as a transient effect.
2. THE Porchlight SHALL draw the Visitor_Layers in the street and porch outside the puzzle grid, with no Visitor_Layer overlapping the bounding box of any playable Window or any Plate, at 320×568, 390×844, 1280×720 and 1440×900.
3. WHILE `attempt` is 1, `outcome` is `playing` and no Candle is lit, THE Porchlight SHALL show `pose-quiet`: the streetlamp across the road lit, the iron gate closed, and no shoes.
4. WHEN the first Candle is lit in a Scored_Night, THE Porchlight SHALL darken the streetlamp across the road and reveal two shoes behind the gate, forming `pose-shoes`, in at most 600 ms, even if the run is otherwise perfect.
5. WHILE `pose-shoes` holds, THE Porchlight SHALL keep the shoes visible without blocking input.
6. WHILE `attempt` is 2 and `outcome` is `playing`, THE Porchlight SHALL show `pose-gate`: the iron gate standing open, no shoes, and a tall coat just visible inside the garden.
7. WHILE `attempt` is 3 and `outcome` is `playing`, THE Porchlight SHALL show `pose-glass`: the gate open, the coat gone from the garden, and a wet handprint on the porch side of the glass that stays until the night ends.
8. WHILE `outcome` is `lost`, THE Porchlight SHALL show `pose-inside`: the front handle turned from inside and the House Windows dark.
9. WHILE `outcome` is `escaped`, THE Porchlight SHALL show `pose-locked-out`: the deadbolt in its thrown position and the still silhouette outside the door, as described in Requirement 12.
10. THE Porchlight SHALL give a silent player the same information as the Knock sounds through the Visitor_Pose and the Door_Marks, so that during Attempt 3 the handprint, the missing coat and two spent Door_Marks are all visible.
11. WHEN `attempt` becomes 2 on a run that has no lit Candle, THE Porchlight SHALL show the streetlamp dark in `pose-gate`.
12. WHEN the page reloads, THE Porchlight SHALL show the Visitor_Pose for the saved state immediately, without replaying earlier transitions.
13. THE Porchlight SHALL keep every Window and Plate numeral readable, with a numeral contrast of at least 4.5:1, in every Visitor_Pose.
14. WHILE the viewport is a Phone_Viewport, THE Porchlight SHALL place the part of the Street_Scene that carries the Visitor silhouette change inside the viewport, within 64 CSS px of the board's bounding box, with a silhouette at least 48 CSS px tall, so that every Visitor_Pose is distinguishable in a screenshot at 320×568.
15. THE Porchlight SHALL announce each change of Visitor_Pose in the polite live region as plain text, for example "Attempt 2 of 3. The gate is open."
16. THE Porchlight SHALL keep every Plate numeral steady, lit and tappable in every Visitor_Pose and throughout every Knock sequence.
17. FOR ALL Attempt_Records and both values of "any Candle lit", the Visitor_Pose function SHALL return exactly one Visitor_Pose, and no two Attempt_Records that differ in `attempt` or `outcome` SHALL yield the same Visitor_Pose, except that `pose-quiet` and `pose-shoes` differ only by "any Candle lit" (property).

### Requirement 11: Ending an attempt [Phase 1]

**User Story:** As a player, I want to feel each attempt end in an order I can follow, so that I first understand my mistake and then see what moved outside.

#### Acceptance Criteria

1. WHEN a Costly_Action occurs, THE Porchlight SHALL show, in this order: the cause on the board (Requirement 5.4 to 5.7, or the darkening of a Snuffed Candle), then one Knock, then the change of the Visitor_Pose and the Door_Marks.
2. WHEN a placement is rejected because two Candles see each other, THE Porchlight SHALL trace the beam between them and let the new wick gutter before the Knock.
3. WHEN the first Knock occurs, THE Porchlight SHALL play one low, distant knock cue, set the gate to standing open with a transform and opacity change of at most 300 ms, remove the shoes, and place the coat in the garden, with no highlight, pan or zoom on the gate.
4. WHEN the second Knock occurs, THE Porchlight SHALL play one nearer knock cue, make a wet handprint appear on the porch side of the glass, remove the coat from the garden, and keep the handprint visible from then on.
5. WHEN the third Knock occurs, THE Porchlight SHALL play one knock cue from the inside of the door, turn the front handle from inside, darken the House Windows one floor at a time from the top floor down, show the single line "You let it in.", and then show the result and the "Finish in practice" control.
6. WHEN a Knock occurs, THE Porchlight SHALL change the Door_Marks and the accessible label to the new Attempt_Number within 100 ms of the cause display ending.
7. THE Porchlight SHALL keep the Plate numerals steady, lit and tappable during every Knock sequence, and SHALL accept Gestures during the sequence.
8. THE Porchlight SHALL NOT use camera shake, a full-screen flash, a visible timer, timed pressure or a forced cutaway in any Knock sequence.
9. IF a Gesture arrives while a Knock sequence is playing, THEN THE Porchlight SHALL jump the scene to the Visitor_Pose of the current Attempt_Record and keep the cause display of the earlier rejection visible for its full duration.
10. WHERE Reduced_Motion is set, THE Porchlight SHALL keep the cause marks visible for the full 600 ms to 1200 ms, then show the new Visitor_Pose as an instant still pose, and show the third Knock as the final still pose: handle turned and Windows dark.
11. WHILE the sound is off, THE Porchlight SHALL show each Knock with the same visual changes as with the sound on.
12. THE sequence of Requirement 11 SHALL NOT delay the response to the next Gesture by more than 100 ms.

### Requirement 12: The escape performance [Phase 1]

**User Story:** As a player, I want the win to feel like I locked the Visitor out from the other side of the door, so that a clean run earns a horror payoff too.

#### Acceptance Criteria

1. WHEN Victory is reached, THE Porchlight SHALL show the final Seal latching (or the last Window lighting, whichever completed Victory), and show the deadbolt in its thrown position within 300 ms of that move.
2. WHEN the deadbolt is in its thrown position, THE Porchlight SHALL hold one quiet beat of at least 800 ms and at most 1500 ms.
3. WHEN the quiet beat ends, THE Porchlight SHALL depress the porch handle once from the outside and let it return, show that the deadbolt does not move, and then show the result "Porchlight #NNN · Escaped N/3".
4. WHEN the result appears after a win, THE Porchlight SHALL keep the solved House with every Window lit and every Latch closed visible on screen.
5. WHILE the sound is off and Reduced_Motion is set, THE Porchlight SHALL show the deadbolt's final thrown position and the still silhouette outside the door as the final still pose, which conveys the same outcome as the animated sequence.
6. THE Porchlight SHALL offer a control that skips the ending beats, and WHEN the player skips, THE Porchlight SHALL show the final still pose and the result.
7. THE Porchlight SHALL NOT replace the win with the curtain-close and attic-hand sequence of the finished spec while the new ending plays, and SHALL keep the existing result block, share action and midnight switch control working.
8. THE Porchlight SHALL play the escape performance with the same structure for Grades 1/3, 2/3 and 3/3, and SHALL show the Grade in the result text.
9. WHILE the Lit_Unfinished_State holds, THE Porchlight SHALL NOT play any part of the escape performance.

### Requirement 13: Motion, sound, framing and layout [Phase 1]

**User Story:** As a player on any device, I want the scene to be tense but calm, so that slow thinking is never punished and I can see everything.

#### Acceptance Criteria

1. THE Porchlight SHALL build the Visitor_Layers from the existing baked Backdrop plus at most six aligned foreground layers, keep the Door_Marks and Plate art as live vector graphics outside those six layers, and keep the total baked Scene image size at or below 1.5 MB.
2. THE Porchlight SHALL animate only transform and opacity of the gate, porch glass or handprint, porch handle, lamp pool, Plate Latches and the existing Windows during a Visitor beat or Plate state change.
3. THE Porchlight SHALL NOT show a full-screen flash, a loud jumpscare, a visible countdown, a timer, or any Visitor movement caused by elapsed time.
4. THE Porchlight SHALL NOT change the luminance of more than 25% of the viewport area by more than 50% within 100 ms, and SHALL NOT flash more than 3 times in any one second.
5. WHERE Reduced_Motion is set, THE Porchlight SHALL show each Visitor_Pose change and each Plate state change as an instant still pose, and SHALL replace the floor-by-floor darkening and the handle motion with their final still poses.
6. WHILE the sound is off or the page is hidden, THE Porchlight SHALL play no cue and SHALL show every Knock, contradiction cause, Plate state and Visitor_Pose visually.
7. THE Porchlight SHALL provide original procedural audio cues for three knocks (distant, nearer, inside), the handle turn, the handle press, the deadbolt, the latch click and the soft tick, and SHALL start audio only after the first user interaction.
8. IF audio fails to initialize, THEN THE Porchlight SHALL continue the run silently.
9. THE Porchlight SHALL keep every Window at 44×44 CSS px or more at 320×568, and keep all controls, including the Pencil toggle, inside the safe-area insets.
10. THE Porchlight SHALL keep the document at or below the viewport size (`scrollHeight` ≤ `innerHeight`, `scrollWidth` ≤ `innerWidth`) at 1280×720, 1440×900, 390×844 in every Visitor_Pose and in the Lit_Unfinished_State, including the result with the Share or Practice action.
11. THE Porchlight SHALL keep `document.elementFromPoint` at the center of each Window returning that Window's button, and at the center of each Plate returning that Plate's control, in every Visitor_Pose.
12. WHEN the player toggles Candles on the Reference_Board in Chromium, THE Porchlight SHALL keep main-thread work for a legal placement within 16 ms per frame at the 95th percentile, with the Visitor_Layers and Plate art mounted.
13. THE Porchlight SHALL keep the Visitor beats from delaying the response to a Gesture by more than 100 ms.

### Requirement 14: Saving, resuming and midnight [Phase 1]

**User Story:** As a player, I want a refresh to change nothing, and an old save to keep its original puzzle, so that I can never gain or lose an attempt by reloading.

#### Acceptance Criteria

1. WHEN the player makes a Gesture that changes the run, THE Porchlight SHALL save a v2 record under the key `porchlight:v2` holding `v`, `boardId`, `generatorVersion`, `date`, `candles`, `marks`, `attempt`, `outcome`, `practice`, `premiseSeen` and `muted`, with no other attempt, knock or lives field.
2. WHEN the page loads and the Save_Store holds a valid unfinished v2 record, THE Porchlight SHALL reopen the Board named by `boardId` with its Candles, Pencil_Marks, Attempt_Record and Visitor_Pose, so that a refresh resumes the same board, the same attempt and the same Visitor position.
3. WHILE a Scored_Night is unfinished and the UTC date changes, THE Porchlight SHALL keep the run on its original Board for as long as the run is open, and offer a control to switch to today's puzzle.
4. WHEN a v2 record names a `boardId` that the Porchlight build does not contain, THE Porchlight SHALL start a fresh run for the current UTC date and continue without error.
5. IF a v2 record holds a Candle or Pencil_Mark outside the Windows of the Board named by `boardId`, THEN THE Porchlight SHALL treat the record as invalid and start a fresh run.
6. IF a v2 record has an `attempt` outside 1 to 3, an unknown `outcome`, `outcome` of `lost` with an `attempt` other than 3, `practice` true without `outcome` of `lost`, a Candle that shares a Window with a Pencil_Mark, or (while `practice` is false) a Candle set that contains a Conflict or an Overfilled_Plate, or `outcome` of `escaped` with a board that is not Victory, THEN THE Porchlight SHALL treat the record as invalid and start a fresh run.
7. THE Porchlight SHALL NOT apply the Candles or Pencil_Marks of one Board to any other Board.
8. WHEN the page loads and the Save_Store holds an unfinished v1 record, THE Porchlight SHALL reopen the Legacy_Board that the seven-board rotation assigned to that record's date, with the saved Candles, as an unscored Legacy_Run.
9. WHILE a Legacy_Run is open, THE Porchlight SHALL apply the rules of the finished spec (no Knocks, no Snuff_Confirmation, Conflicts allowed), show no Door_Marks, show no Visitor_Pose, and keep writing the v1 record.
10. WHEN a Legacy_Run is finished, THE Porchlight SHALL replace the v1 record and open today's puzzle as a Scored_Night.
11. WHEN the page loads and the Save_Store holds a completed v1 record, THE Porchlight SHALL open today's puzzle as a Scored_Night.
12. IF the Save_Store is unavailable or holds invalid data, THEN THE Porchlight SHALL start a fresh Scored_Night for today and continue without error.
13. WHEN the player reloads after a rejected placement, THE Porchlight SHALL show the restored board with the advanced Attempt_Number.
14. WHEN `outcome` is `escaped` or `lost` and the page reloads, THE Porchlight SHALL show the same Attempt_Record and the same Grade.
15. WHEN a lost Scored_Night from an earlier date has started its Practice_Run or shows the lost result, THE Porchlight SHALL offer the control to switch to today's puzzle.
16. FOR ALL valid v2 records, serializing then deserializing SHALL produce an equivalent record (round-trip property).
17. FOR ALL malformed v2 inputs, THE deserializer SHALL return null without throwing (error-condition property).

### Requirement 15: Spoiler-free share [Phase 1]

**User Story:** As a player, I want to share my result in one line without revealing the answer, so that friends can compare without spoilers.

#### Acceptance Criteria

1. WHEN `outcome` is `escaped`, THE Porchlight SHALL produce the single-line share text "Porchlight #NNN · Escaped N/3", where NNN is the Puzzle_Number zero-padded to at least 3 digits and N is the Attempt_Number of the win.
2. WHEN `outcome` is `lost`, THE Porchlight SHALL produce the single-line share text "Porchlight #NNN · Let in X/3".
3. WHEN the run is on the Reference_Board, THE Porchlight SHALL replace "#NNN" with "Reference".
4. THE share text SHALL contain no Candle position, no Pencil_Mark position, no Plate numeral, no Door_Mark picture and no Board text.
5. WHEN a Practice_Run finishes, THE Porchlight SHALL keep the share text of the locked Attempt_Record unchanged.
6. IF the platform share or clipboard API is unavailable or fails, THEN THE Porchlight SHALL show the share text for manual copy.
7. THE result block SHALL show the same Grade line as the share text, and SHALL read it from the Attempt_Record.
8. FOR ALL Puzzle_Numbers and Attempt_Records with `outcome` of `escaped` or `lost`, the share text SHALL match `^Porchlight (#\d{3,}|Reference) · (Escaped [123]/3|Let in X/3)$` and SHALL contain no other digit (property).

### Requirement 16: Calendar data and versioning [Phase 2]

**User Story:** As a player, I want today's house to open instantly and match everyone else's, so that the daily game is shared and fast.

#### Acceptance Criteria

1. THE Porchlight SHALL ship the Calendar as static data bundled with the build, with 365 Calendar_Nights on consecutive UTC dates starting at the Launch_Date.
2. THE Porchlight SHALL read the Calendar without a network request and without running the Generator in the browser.
3. WHEN two players open Porchlight on the same UTC date, THE Porchlight SHALL give both the same Board.
4. THE Calendar SHALL store, for each Calendar_Night, the night number, UTC date, Board_ID, Board text and Generator_Version.
5. THE Calendar SHALL store its Board texts so that parsing, printing and parsing again produces an equivalent Board (round-trip property for every Board).
6. THE Calendar SHALL give each Calendar_Night a Board_ID that is unique, stable and unchanged by later extensions.
7. THE Calendar data SHALL stay at or below 100 KB before compression.
8. THE Porchlight SHALL keep the Reference_Board and the Practice_House outside the Calendar, available for review and practice.
9. WHEN the Generator is run twice with the same Generator_Version, seed and settings, THE Generator SHALL produce identical output on every supported platform (determinism property), using no `Math.random`, clock or locale input.

### Requirement 17: Board construction [Phase 2]

**User Story:** As a puzzle designer, I want each house built from a legal solution and trimmed to a clean set of clues, so that every house is fair by construction.

#### Acceptance Criteria

1. WHEN the Generator builds a Board, THE Generator SHALL start from a seeded 5×5 Brick layout.
2. THE Generator SHALL place a set of Candles on that layout so that every Window is lit and no two Candles see each other.
3. THE Generator SHALL derive each Plate's Target from the count of Candles in its orthogonally adjacent Windows.
4. WHEN the Generator has a full-clue Board, THE Generator SHALL try removing Plate numerals one at a time, in a seeded order, and keep a removal only if the resulting Board still meets Requirement 18.
5. THE Generator SHALL call `countSolutions(board, 2)` from `src/porchlight/core/solver.ts` and reject any Board for which the result is not 1.
6. THE Generator SHALL give each accepted Board exactly one solution, and that solution SHALL equal the arrangement from criterion 2.
7. IF the Generator exhausts its attempt limit for a night without an accepted Board, THEN THE Generator SHALL exit with an error that names the night and seed, and SHALL NOT write a partial Calendar.
8. THE Generator SHALL record its Generator_Version in the output and the Generator SHALL be versioned so that a change to the algorithm increments the Generator_Version.
9. FOR ALL seeds, any Board the Generator accepts SHALL be 5×5 and have at least one Plate and at least 5 Windows (property).

### Requirement 18: Solvable by human deduction [Phase 2]

**User Story:** As a player whose mistake can cost an attempt, I want every daily house to be solvable by reasoning alone, so that I never need to guess.

#### Acceptance Criteria

1. THE Deduction_Solver SHALL solve a Board using only the Human_Deductions, starting from the Board with no Candles and no ruled-out Windows, and ending with the Board's unique solution.
2. THE Generator SHALL accept a Board only if the Deduction_Solver solves it.
3. THE Deduction_Solver SHALL NOT use trial placement, backtracking, or the Solver's search to reach any step.
4. THE Deduction_Solver SHALL produce a trace for each Board listing each step with the rule used and the Window or Windows affected.
5. WHEN the Deduction_Solver stops with unresolved Windows, THE Generator SHALL reject the Board.
6. THE Calendar SHALL store, for each Calendar_Night, the Opening_Class, the set of rule names used, and the trace length, for review.
7. FOR ALL Boards in the Calendar, every step of the trace SHALL be implied by the Plate numerals and the previous steps, and the final knowledge state SHALL equal the Board's unique solution (property).
8. FOR ALL Boards and any Human_Deduction, a step that places a Candle SHALL place it only on a Window that appears as a Candle in every solution of the Board (soundness property).

### Requirement 19: Uniqueness and variety across the Calendar [Phase 2]

**User Story:** As a daily player, I want each night to feel different, so that I do not recognize old puzzles in new clothes.

#### Acceptance Criteria

1. THE Calendar SHALL contain no two Boards with the same Canonical_Form, so that rotations and reflections of a Board count as the same Board.
2. THE Calendar SHALL contain no two Boards with the same Canonical_Form of their Silhouette, so that two nights never share a brick layout with different Plate numerals.
3. THE Calendar SHALL contain no Board whose Canonical_Form equals that of the Reference_Board or of any Legacy_Board.
4. THE Calendar SHALL have at least four distinct Opening_Classes, each used by at least 30 Calendar_Nights.
5. THE Calendar SHALL contain no more than 2 consecutive Calendar_Nights with the same Opening_Class.
6. THE Calendar SHALL contain at least 40 Calendar_Nights whose trace uses the Sole_Source_Rule on a Window that is not adjacent to any Plate, so that a distant sill is the only way to light a corridor.
7. THE Calendar SHALL contain at least 40 Calendar_Nights whose Opening_Class is `corner-clue`.
8. WHEN a candidate Board duplicates an earlier Calendar Board under any of the eight rotations and reflections, THE Generator SHALL reject the candidate.
9. FOR ALL Boards, the Canonical_Form of a rotated or reflected copy SHALL equal the Canonical_Form of the Board (invariance property).

### Requirement 20: Daily lookup and puzzle number [Phase 2]

**User Story:** As a player, I want a stable puzzle number, so that I can refer to a night and trust that it stays the same.

#### Acceptance Criteria

1. WHEN Porchlight opens a new daily run, THE Porchlight SHALL select the Calendar_Night whose UTC date equals the current UTC date.
2. THE Porchlight SHALL show "Porchlight #N" in the imprint beneath the title, where N is the Puzzle_Number, replacing "House N of 7".
3. THE Porchlight SHALL define the Puzzle_Number of a Calendar_Night as its night number, with night 1 on the Launch_Date.
4. FOR ALL Calendar_Nights, the Puzzle_Number SHALL equal the number of days from the Launch_Date to its UTC date, plus one (property).
5. FOR ALL two distinct UTC dates inside the Calendar range, THE Porchlight SHALL select two distinct Boards (injectivity property).
6. IF the current UTC date is before the Launch_Date, THEN THE Porchlight SHALL open night 1.
7. IF the current UTC date is after the last Calendar_Night, THEN THE Porchlight SHALL open the Calendar_Night at the same offset modulo 365 and keep the date on the imprint, as a documented fallback until the Calendar is extended.
8. THE Porchlight SHALL keep Windows playable and the Door_Marks readable when the Puzzle_Number has four digits.

### Requirement 21: Extending the Calendar [Phase 2]

**User Story:** As the maintainer, I want one command that adds more nights without changing published ones, so that saved runs and shared numbers stay valid.

#### Acceptance Criteria

1. THE project SHALL provide an npm script `calendar:extend` that accepts a target UTC end date.
2. WHEN `calendar:extend` runs with an end date after the last Calendar_Night, THE command SHALL append Calendar_Nights through that date and leave every existing Calendar_Night byte-for-byte unchanged.
3. WHEN `calendar:extend` runs with an end date that is not after the last Calendar_Night, THE command SHALL make no change and report that the Calendar already covers the date.
4. THE command SHALL verify every appended Board under Requirements 17 to 19 against the whole Calendar before writing, and SHALL NOT write if any check fails.
5. IF the Generator_Version has increased since the last night, THEN THE command SHALL mark appended nights with the new Generator_Version, and SHALL leave earlier nights with their original Generator_Version.
6. THE command SHALL write the Calendar atomically, so that an interrupted run leaves the previous Calendar intact.
7. FOR ALL extensions, the first N Calendar_Nights after the extension SHALL equal the N Calendar_Nights before it (prefix-preservation property).
8. FOR ALL end dates, running `calendar:extend` twice with the same end date SHALL produce the same Calendar as running it once (idempotence property).

### Requirement 22: Verification and evidence [Phase 1 and Phase 2]

**User Story:** As the project owner, I want proof that the plates read clearly, the attempt loop works and every house is fair, so that I can trust the daily game.

#### Acceptance Criteria

1. [Phase 1] THE Playwright suite SHALL play the Reference_Board through `index.html?board=reference` in four scripted playthroughs through the normal controls: a clean win (Grade 1/3), a one-Knock recovery (Grade 2/3), a two-Knock recovery (Grade 3/3), and a third-Knock loss (Grade X/3) followed by a reload and "Finish in practice", after which the scored result SHALL still read X/3, including after a second reload. The Phase 1 gate SHALL require all four results.
2. [Phase 1] THE test suite SHALL include a fixture in which every Window is Lit and one Plate shows 2 of 3, and SHALL verify the one hollow Socket, the Seal count "S/P" with S less than P, the readout "All windows lit · 1 seal open", no Victory, no ending beat, no victory cue, an unchanged Attempt_Record, and, after focusing that Plate, an outline on exactly its orthogonal playable neighbors and the caption "2 of 3 candles beside this seal. An existing candle needs to move." This fixture checks how the Sockets look. It is not the recovery test, which uses the Recovery_Board (Requirement 22.21 and 22.22).
3. [Phase 1] THE test suite SHALL include a board in which a distant Candle lights an Adjacent_Window of a Plate, and SHALL verify that the Lit count changes while that Plate's Candle_Count and filled Sockets stay unchanged.
4. [Phase 1] THE test suite SHALL cover Zero_Plates, edge Plates, corner Plates, and a board in which every Seal is finished and one Window is dark, and SHALL verify that Victory requires every Window Lit, every Seal finished and no Conflict.
5. [Phase 1] THE Playwright suite SHALL verify that one Gesture cannot spend two attempts, including a rapid double tap on one Window, a pointer event followed by a synthesized click, and a repeated key.
6. [Phase 1] THE Playwright suite SHALL cover a single placement that breaks two rules and causes exactly one Knock, a canceled Snuff_Confirmation, a confirmed Snuff, free Pencil_Marks, muted sound, Reduced_Motion, and the Visitor_Pose at each Attempt_Number.
7. [Phase 1] THE Playwright suite SHALL check the Lit_Unfinished_State on a 320×568 phone viewport and on a 1440×900 desktop viewport (the Mac laptop viewport) with the sound off and Reduced_Motion on, asserting the readout text, the raised-Latch silhouette, the hollow Socket and the absence of any victory cue, and SHALL run on desktop (1280×720 and 1440×900) and phone (390×844 and 320×568) for Requirements 10.2, 10.14, 13.9, 13.10 and 13.11.
8. [Phase 1] THE vitest suite SHALL include the properties of Requirements 2.14, 2.15, 3.13, 3.14, 4.14, 5.13, 5.14, 6.17, 6.18, 8.12, 10.17, 14.16, 14.17 and 15.8 together with 4.20, 5.15 and 9.16, each with at least 100 generated cases.
9. [Phase 1] THE Porchlight team SHALL run a first-time playtest on the Recovery_Board that shows the Lit_Unfinished_State, asks "What is left to do?", and then asks "What would you try next?", and SHALL score two separate usability checks. Check 1 (recognizing the missing candle) passes when the answer to the first question says that the open Plate still needs a candle beside it, for example "That plate still needs one candle beside it". Check 2 (understanding that a candle must move) passes when the answer to the second question says that an existing candle has to be moved, removed or rearranged. The player does not have to name which Candle or which Window.
10. [Phase 1] THE evidence file for the playtest SHALL record both actual answers verbatim at playtest time, each next to its own check result (pass, fail or unclear), SHALL NOT contain a response or a result written by an agent, and SHALL be marked "PENDING" for both questions with no response text if no human is available.
11. [Phase 1] THE Porchlight team SHALL update the tests that explicitly expect "House N of 7", weekly repetition, a free removal of a Candle, the old premise text, "Knock" counters, or the old share text, and SHALL list them in the evidence write-up.
12. [Phase 1] THE Porchlight team SHALL capture a short recording, with the sound off, that runs from the first Candle through the second Knock, shows a rejected placement, and shows the Lit_Unfinished_State.
13. [Phase 1] WHEN the recording is watched with the sound off, THE recording SHALL let a viewer tell which Candle caused the mistake, which sightline or Plate was involved, which Attempt_Number is current, and the Visitor_Pose.
14. [Phase 2] THE vitest suite SHALL verify, for all 365 Calendar_Nights, `countSolutions(board, 2) === 1`, a Deduction_Solver solution, a unique Canonical_Form, a unique Silhouette Canonical_Form, and the variety bounds of Requirement 19.
15. [Phase 2] THE vitest suite SHALL include the properties of Requirements 16.5, 16.9, 17.9, 18.7, 18.8, 19.9, 20.4, 20.5, 21.7 and 21.8, each with at least 100 generated cases where a generator input exists.
16. [Phase 2] THE Playwright suite SHALL open Porchlight on two dates one week apart, for example 2026-12-04 and 2026-12-11, and assert that the two Boards differ.
17. [Phase 2] THE Playwright suite SHALL assert that an unfinished v1 save reopens its Legacy_Board unscored with its saved Candles, and that no Candle of any save appears on a Board with a different Board_ID.
18. THE Porchlight team SHALL produce an evidence write-up in `.kiro/specs/porchlight-three-knocks/evidence/` that holds the recording, the screenshots of each Visitor_Pose and of the Lit_Unfinished_State at 320×568 and 1440×900, the playtest file, the test results, and a list of device behavior that was only simulated.
19. THE evidence write-up SHALL describe only what happened, and SHALL say so where no real example of a problem occurred.
20. THE Porchlight build SHALL pass the TypeScript compile, the vitest suite and the Playwright suite before the evidence write-up is finalized, and the write-up SHALL report any failure.
21. [Phase 1] THE test suite SHALL include the Recovery_Board and SHALL verify automatically that: (a) `countSolutions(board, 2)` equals 1; (b) the position P with Candles at (0,2), (1,3), (2,1), (2,4) and (3,0) (row, column, counted from 0) has every Window Lit, no Conflict, no Overfilled_Plate, exactly one open Seal (the Plate at (1,4), Target 3, Candle_Count 2) and is not Victory; (c) every placement in the order (0,2), (1,3), (2,1), (2,4), (3,0) is accepted by the Judge, so that P is reachable with no Knock; (d) the Judge rejects a placement on every empty Window of P; (e) after the Snuff of (0,2) the placement of (0,4) is accepted and the result is Victory, and that Candle set equals the unique solution (0,4), (1,3), (2,1), (2,4), (3,0). The verified move script is: place (0,2), (1,3), (2,1), (2,4), (3,0); Snuff (0,2); place (0,4). The script contains exactly one Snuff and no rejected placement, so it costs one attempt and earns Grade 2/3.
22. [Phase 1] THE Playwright suite SHALL play the verified Recovery_Board script of Requirement 22.21 through `index.html?board=recovery` using only the normal controls (Window taps, the Snuff_Confirmation, the Plate control), starting at Attempt 1 and ending at "Porchlight Reference · Escaped 2/3", and SHALL assert: the readout "All windows lit · 1 seal open" after the fifth placement; the Plate caption "2 of 3 candles beside this seal. An existing candle needs to move."; the Snuff_Confirmation label "Snuff candle · costs 1 attempt" and a free cancel; the Attempt_Record at "Attempt 2 of 3" with one spent Door_Mark after the confirmed Snuff; and no rejected placement on the whole route.
23. [Phase 1] THE Playwright suite SHALL assert, after two Knocks on the Reference_Board, that the Snuff_Confirmation reads "Snuff candle · ends this night.", that cancelling it costs nothing, and that confirming it sets the Grade to X/3.
24. [Phase 1] THE Playwright suite SHALL assert that each of the clean win, the Knock recoveries, the loss, the reload cases and the practice case runs on a route that was wired before the test (Requirement 1.11), and SHALL assert that after "Finish in practice" the retained Candles are lit, Windows accept input, a board with all Windows Lit, all Seals finished and one Conflict shows no practice completion, and the scored result reads X/3 after practice completion and after reload.
25. THE evidence write-up and every report of a gate SHALL list only checks that were actually run and observed, SHALL state the observed result of each of the four Phase 1 results of Requirement 22.1 and of Requirement 22.22, and SHALL mark any check that has not been run as "not run".
26. [Phase 2] THE project SHALL run the full-calendar verification of Requirement 22.14 before it wires the Calendar into the daily entry point.

## Illustrations (non-normative)

These two illustrations show the states in Requirements 3, 6, 10, 11 and 12 as text. Illustration A is a fixture board chosen to show how the Sockets, Latch and readout look. It is not a daily board, its solvability is not required, and it is not the recovery test. Illustration C shows the Recovery_Board used for recovery.

### Illustration A: the fully lit but unfinished state

Fixture board `..3../...../...../...../.....` with Candles at row 0 column 1, row 0 column 3, row 1 column 0, row 2 column 4 and row 4 column 2. Key: `*` Candle, `~` lit empty Window, `[3]` Plate.

```
 col:  0    1    2    3    4
 r0    ~    *   [3]   *    ~
 r1    *    ~    ~    ~    ~       <- (1,2) is lit by the candle at (1,0), and holds no candle
 r2    ~    ~    ~    ~    *
 r3    ~    ~    ~    ~    ~
 r4    ~    ~    *    ~    ~

 Plate at (0,2), Target 3, Adjacent_Windows: (0,1) (0,3) (1,2)
   sockets:  (●) (●) (○)      two brass discs, one hollow ring
   latch:    raised            bar lifted, not across the plate
   numeral:  3                 engraved, unchanged in every state

 Candles beside the plate: 2   -> "2 of 3 candles beside this seal." on tap or focus
 Window (1,2) is lit by a distant beam from (1,0): no effect on the plate's sockets

 Readout:  All windows lit · 1 seal open      (numeric form before the last window lit, e.g. "Windows 23/24 · Seals 0/1")
 Attempt:  Attempt 1 of 3, Door_Marks 0 spent
 Visitor:  pose-shoes (Candles are lit, gate closed, shoes behind the gate), still outside
 Sound:    one soft tick when the state is entered, no victory cue, no deadbolt
 Result:   none. The board stays on screen. No attempt is lost.
```

The reduced-motion and muted version shows the same text and the same raised-latch silhouette with no tick animation. Placing a candle at (1,2) from here conflicts with the candle at (1,0) along row 1 and with the candle at (4,2) along column 2, so it would be rejected and cost one attempt. Tapping the Plate shows "2 of 3 candles beside this seal. An existing candle needs to move." The illustration does not claim to show which Candle to move or where.

### Illustration C: the Recovery_Board

Board `...../....3/..1../...../..0..` (rows separated by `/`). Key: `*` Candle, `~` lit empty Window, `[n]` Plate.

```
Position P (Attempt 1 of 3, no Knock yet)       Unique solution S
 col:  0    1    2    3    4                      col:  0    1    2    3    4
 r0    ~    ~    *    ~    ~                      r0    ~    ~    ~    ~    *
 r1    ~    ~    ~    *   [3]                     r1    ~    ~    ~    *   [3]
 r2    ~    *   [1]   ~    *                      r2    ~    *   [1]   ~    *
 r3    *    ~    ~    ~    ~                      r3    *    ~    ~    ~    ~
 r4    ~    ~   [0]   ~    ~                      r4    ~    ~   [0]   ~    ~
```

In P every Window is Lit, no two Candles see each other, and the Plate at (1,4) shows 2 of 3 (the Candles at (1,3) and (2,4); its third neighbour (0,4) is Lit by the Candle at (0,2)). The readout is "All windows lit · 1 seal open". A Candle on (0,4) would see the Candle at (0,2), so the move is rejected. The Candle at (0,2) must go. The player Snuffs (0,2) ("Snuff candle · costs 1 attempt"), reaching Attempt 2 of 3, and places (0,4), which is Victory. The result is "Porchlight Reference · Escaped 2/3".

### Illustration B: from Attempt 2 to Attempt 3, and the next mistake

Before the move: Attempt 2 of 3, one Door_Mark spent, `pose-gate` (gate standing open, coat visible in the garden, lamp dark). The board holds only valid Candles and some Pencil_Marks.

1. **Triggering move.** The player lights window W. The Judge finds that the new Candle sees the Candle at X along row r. The move is a Contradiction. The Attempt_Record is saved as `{ attempt: 3, outcome: playing }` before any animation starts.
2. **What went wrong on my board.** A thin beam is traced from W to X and held for 600 to 1200 ms. The new wick at W gutters out within 400 ms. W returns to empty. Every other Candle and Pencil_Mark stays put. The live region says "Candles at W and X see each other."
3. **The second Door_Mark.** The second Door_Mark changes to its spent shape. The accessible label changes from "Attempt 2 of 3" to "Attempt 3 of 3".
4. **One knock.** One nearer knock plays. With the sound off, the Door_Mark and the Visitor change tell the same story.
5. **What moved outside.** A wet handprint appears on the porch side of the glass and stays. The coat leaves the garden. The scene is now `pose-glass`. The gate stays open. Plate numerals stay steady, lit and tappable throughout. The live region says "Attempt 3 of 3. A handprint is on the glass."

This is the last attempt. A valid winning move now earns 3/3 immediately. The next mistake, whether a rejected placement or a confirmed Snuff, is the third Knock:

6. The cause is shown on the board in the same way (beam trace and gutter, or the Snuffed Candle's darkness). The Attempt_Record is saved as `{ attempt: 3, outcome: lost }`.
7. One knock plays from the inside of the door. The front handle turns from inside.
8. The House Windows go dark one floor at a time from the top floor down. Door_Marks show three spent.
9. The single line "You let it in." appears.
10. The result appears: "Porchlight #042 · Let in X/3", with a "Finish in practice" control. Board input is inert until "Finish in practice" is activated.

With Reduced_Motion on and the sound off, step 5 is an instant handprint, and steps 7 to 8 are the final still pose: handle turned, Windows dark.

## Confirmed assumptions

These choices were confirmed earlier and are carried over unchanged, except where this amendment changes the wording.

1. **Launch_Date.** A single constant in the Calendar data. The workspace clock reads 2026-12-04, and night 1 is the first UTC date on which the generated Calendar ships.
2. **Legacy runs are unscored (Requirement 14.8 and 14.9).** A v1 save may already hold Conflicts, which a scored night cannot represent. A v1 save reopens on its original one of the seven boards and never starts scoring.
3. **After the Calendar ends (Requirement 20.7).** The fallback repeats earlier nights at the same offset modulo 365 until the Calendar is extended.
4. **Variety bounds (Requirement 19.4 to 19.7).** The thresholds (at least four classes, 30 nights per class, 40 corridor nights, 40 corner nights) are starting values. The Generator may show that they need adjustment.
5. **Distinct silhouettes (Requirement 19.2).** Two nights never share the same brick layout with different Plate numerals.
6. **Loss wording (Requirement 15.2).** The share text for a lost night is "Porchlight #NNN · Let in X/3".

## Open assumptions made in this amendment

These choices are new in this amendment and can be changed at review.

1. The Attempt_Record stores `attempt` and `outcome` only. Spent_Marks, the Grade and the Visitor_Pose are derived and never stored.
2. The 300 ms guard of Requirement 6.13 and the 3000 ms Plate_Inspection time-out of Requirement 4.6 are starting values.
3. The Door_Marks are live vector graphics drawn on the existing door hardware, so they do not count against the six baked Visitor_Layers.
4. On "Finish in practice" the Windows light again from the Candles that stayed on the board. The dark Windows of the third Knock are a presentation of the lost state only.
5. Darkening on the third Knock goes from the top floor down.
6. The phone silhouette limits of Requirement 10.14 (within 64 CSS px of the board and at least 48 CSS px tall) are starting values for the design to confirm.
7. The Pencil_Mark name replaces Chalk_Mark, matching the wording of the request.
8. The Recovery_Board's search and verification was run once, outside the project, with the project's own `countSolutions`, and gave one solution and the position P of Requirement 22.21. The implementation task re-verifies it in code and does not trust this note.
9. A Practice_Run keeps the finished spec's behavior of showing Conflicts, because it has no Judge. Practice completion needs no Conflict.
10. The Recovery_Board share text reads "Reference" like the Reference_Board.
11. "Snuff candle · ends this night." is shown only while `attempt` is 3. A Snuff on Attempt 1 or 2 is not described as ending the night.
