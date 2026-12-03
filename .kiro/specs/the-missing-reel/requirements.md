# Requirements Document

## Introduction

The Missing Reel is a mobile-first, full-screen 3D daily horror puzzle set in the Orpheum Picture House. The player is the last projectionist on shift. Four frames of one incident arrive out of order. The player compares the frames by tapping them, arranges them into the order they believe the incident happened, and pulls the projector lever to play the cut. A wrong cut returns one truthful contradiction that cites two frames. A correct cut plays an in-engine supernatural reveal.

The submitted game URL opens directly into The Missing Reel. The Missing Reel replaces the earlier three-door game as the entry point of `index.html` and `src/main.ts`. The modules of the earlier game may be retired from the shipped entry. The earlier spec at `.kiro/specs/please-use-another-exit` remains unchanged as development history.

This document is the single source of case identifiers, frame identifiers, interaction thresholds, and delivery order. The design document and the task list reuse these identifiers verbatim.

### Case and Frame Identifier Set

Case identifiers: `lobby-leak` (tutorial and practice case), `projection-booth` (signature case), and `foyer` (status: deferred).

Each frame carries a film-edge stamp. A stamp consists of a glyph and a spoken name. The frame identifier is the lowercase spoken name. No stamp set is sorted into the solution order by identifier, spoken name, glyph code point, authored array order, filename, or thumbnail order.

| Case | Frame identifiers (spoken names) | Solution (chronological) order |
|---|---|---|
| `lobby-leak` | `anchor` (Anchor), `comet` (Comet), `key` (Key), `ladder` (Ladder) | `comet`, `anchor`, `ladder`, `key` |
| `projection-booth` | `compass` (Compass), `lantern` (Lantern), `thimble` (Thimble), `wheel` (Wheel) | `thimble`, `lantern`, `wheel`, `compass` |
| `foyer` (deferred) | `bell` (Bell), `mirror` (Mirror), `needle` (Needle), `orchid` (Orchid) | Authored in design only if the case is admitted under Requirement 17 |

The solution order appears only in authored case data and in tests. The player-facing interface never displays it.

## Glossary

- **Missing_Reel**: The complete browser application served at the submitted game URL.
- **Entry_Screen**: The full-viewport screen displayed before any case interaction is available.
- **Case_Intro**: The screen displayed after the Entry_Screen and before the Film_Strip becomes interactive. The Case_Intro states the case title, the launch-set size, and any repeat notice.
- **Scene_Viewport**: The full-viewport 3D scene that renders the state of the selected frame.
- **Film_Strip**: The slim foreground strip containing exactly four Frame_Slots.
- **Frame_Slot**: One of four positions in the Film_Strip, displayed as slot number 1 to 4.
- **Slot_Number**: The displayed integer 1 to 4 that describes only the current position of a frame in the player's cut.
- **Frame_Body**: The tappable region of a Frame_Slot that shows the stamp glyph and thumbnail.
- **Grip**: The dedicated drag handle region at the edge of a Frame_Slot.
- **Stamp**: The pair of a distinct film-edge glyph and a spoken name that identifies one frame.
- **Frame_Id**: The stable lowercase identifier of a frame, equal to the lowercase spoken name of its Stamp.
- **Cut**: The ordered sequence of four Frame_Id values that the player has arranged.
- **Selected_Frame**: The frame whose state the Scene_Viewport currently renders.
- **Preview**: The act of changing the Scene_Viewport to the state of one frame without modifying the Cut.
- **Move_Control**: The explicit "Move" toggle shown on the Selected_Frame, used with a destination Frame_Slot tap.
- **Step_Buttons**: The Move-left and Move-right buttons shown for the Selected_Frame.
- **Undo_Control**: The dedicated Undo button.
- **Move_History**: The ordered list of Cut changes that Undo_Control and the Undo shortcut revert.
- **Lever**: The physical projector lever shown in the foreground that submits the Cut.
- **Case_Evaluator**: The pure module that evaluates a Cut against a case's constraints.
- **Case_Validator**: The module and test that checks case data, including exhaustive evaluation of all 24 orders.
- **Case_Registry**: The module that holds all finished cases, the launch order, and the daily selection.
- **Launch_Set**: The ordered list of finished cases shipped in the build.
- **Review_Selector**: The visible case selector and the `?case=<caseId>` URL parameter used for judging.
- **Evidence_Model**: The per-case data listing, for every frame, direct facts and glass facts, plus the constraints derived from those facts.
- **Direct_Fact**: An observable fact visible in the frame without the housing glass.
- **Glass_Fact**: An observable fact visible only through the reflection in the projector housing glass of `projection-booth`.
- **Observation**: A one-sentence Direct_Fact or Glass_Fact description used in labels, fallback text, and feedback.
- **Feedback_Panel**: The `role="alert"` region that displays wrong-cut feedback.
- **Compare_Control**: The pair of linked controls in the Feedback_Panel that switch the Scene_Viewport between the two cited frames with one tap each.
- **Reconstruction_Player**: The subsystem that plays the solve reveal.
- **Discovery_Inspector**: The post-solve mode in which the player identifies an optional detail.
- **Optional_Discovery**: One authored detail per case that is not needed to solve the case.
- **Share_Builder**: The pure function that builds the share text.
- **Fallback_Presenter**: The HTML presentation used when WebGL is unavailable or lost.
- **Graphics_Mode**: Either the standard path or the lower-quality path of the Scene_Viewport.
- **Audit_Test**: The automated test that scans case data, the DOM, and assets for answer leaks and banned chronology wording.
- **Design_Document**: `.kiro/specs/the-missing-reel/design.md`.
- **Delivery_Plan**: The ordered production plan defined in Requirement 21.
- **Reference_Phone**: A mid-range Android phone, target Moto G Power 2021, or a browser emulator of equivalent profile.

## Requirements

### Requirement 1: Direct Entry and Onboarding

**User Story:** As a judge or player, I want the submitted URL to open directly into The Missing Reel, so that I reach the puzzle without passing through any other game.

#### Acceptance Criteria

1. WHEN the page at the submitted game URL loads, THE Missing_Reel SHALL display the Entry_Screen as the first screen.
2. THE Missing_Reel SHALL serve `index.html` and `src/main.ts` as the entry point of The Missing Reel and SHALL NOT load the earlier three-door game from the shipped entry.
3. THE Entry_Screen SHALL display the title, the onboarding sentence "Put the four frames in the order they happened. Pull the lever to play your cut.", and one enter button.
4. THE Entry_Screen SHALL present onboarding illustrations that use unlabelled placeholder frames and SHALL NOT show any Stamp, Frame_Id, or ordering from any case.
5. WHEN the player activates the enter button, THE Missing_Reel SHALL request AudioContext resume as the first user gesture and SHALL display the Case_Intro.
6. IF the AudioContext fails to resume, THEN THE Missing_Reel SHALL display a retry control for sound in the HUD and SHALL keep every case playable.
7. WHILE the Entry_Screen is visible, THE Missing_Reel SHALL keep the Film_Strip and the Lever inert.
8. THE Missing_Reel SHALL provide unlimited thinking time with no countdown, timer, or move limit.

### Requirement 2: Nonchronological Frame Identifiers

**User Story:** As a player, I want frame labels that carry no order information, so that the labels cannot solve the case for me.

#### Acceptance Criteria

1. THE Missing_Reel SHALL identify each frame by its Stamp and SHALL NOT identify any frame by an ordinal number, letter-and-number code, or timestamp.
2. THE Missing_Reel SHALL use the Frame_Id sets defined in the Case and Frame Identifier Set table, with one distinct Stamp per frame.
3. THE Missing_Reel SHALL display a Slot_Number that describes only the current position of a frame in the Cut, and the Slot_Number SHALL change when the frame moves.
4. THE Case_Validator SHALL verify, for every case in the Launch_Set, that the solution order differs from each of the following orders: ascending and descending Frame_Id alphabetical order, ascending and descending Stamp glyph code point order, authored frame array order, initial shuffle order, ascending and descending asset filename order, and the thumbnail order at first display.
5. THE Case_Validator SHALL verify that the Frame_Id of each frame is distinct and that the spoken name of each Stamp is distinct within its case.
6. WHEN the Case_Validator detects that any ordering listed in criterion 4 equals the solution order, THE Case_Validator SHALL fail with a message that names the case and the matching ordering.
7. THE Missing_Reel SHALL provide each Stamp spoken name as the accessible name of its frame, announced before the Observations.

### Requirement 3: Answer-Leak Audit and Chronology-Free Wording

**User Story:** As a player, I want every label, description, and asset to omit order information, so that chronology comes only from my own deduction.

#### Acceptance Criteria

1. THE Audit_Test SHALL scan thumbnails, labels, Observations, fallback descriptions, feedback strings, onboarding text, alt text, `aria-label` values, DOM attributes, URLs, asset filenames, and asset paths exposed in the interface for ordering information.
2. THE Audit_Test SHALL fail IF any asset filename or asset path exposed in the interface contains a numeral, an ordinal word, or a segment that sorts into the solution order.
3. THE Audit_Test SHALL fail IF any Observation contains one of the words or phrases "previous view", "again", "earlier", "later", "before", "after", "then", "next", "first", "last", "still" used as continuation, or another phrase that implies chronology.
4. THE Missing_Reel SHALL write each Observation as an observable fact about the single frame it describes.
5. THE Missing_Reel SHALL state ordering only inside feedback, and only as a statement about the Slot_Numbers of the player's submitted Cut and the cited Observations.
6. THE Audit_Test SHALL verify that every thumbnail image, label, and fallback description exposes the same information in the same form for all four frames of a case regardless of the Cut.
7. THE Audit_Test SHALL verify that no DOM attribute, including `id`, `class`, `data-*`, and `alt`, encodes the solution position of a frame.

### Requirement 4: Instant Frame Comparison

**User Story:** As a player, I want to tap any frame and see its scene immediately, so that I can compare frames without opening and closing previews.

#### Acceptance Criteria

1. THE Scene_Viewport SHALL fill the viewport, and THE Film_Strip and THE Lever SHALL be integrated into the foreground of the same view.
2. THE Missing_Reel SHALL keep all four frames reachable by one tap at all times during a case, including during feedback, animation, and drag.
3. WHEN the player taps a Frame_Body, THE Scene_Viewport SHALL change to the state of that frame without opening a modal layer, overlay, or dialog.
4. THE Scene_Viewport SHALL change to the tapped frame within one rendered frame, with a target of 100 ms or less on the Reference_Phone, labelled as a target until measured.
5. WHEN the player taps a Frame_Body while a scene transition is running, THE Scene_Viewport SHALL accept the tap, abandon the running transition, and show the newly tapped frame.
6. THE Scene_Viewport SHALL limit any transition between frames to 150 ms and SHALL display the new frame state as complete at the end of that interval.
7. WHERE `prefers-reduced-motion: reduce` is active, THE Scene_Viewport SHALL change frame state with no transition animation.
8. WHEN the player previews a frame, THE Missing_Reel SHALL leave the Cut unchanged.
9. THE Scene_Viewport SHALL present every frame of a case from the same player-facing camera pose in `lobby-leak` and in `projection-booth`.
10. WHEN the same frame is selected for the second or any later time, THE Scene_Viewport SHALL render a state identical to the first rendering of that frame.

### Requirement 5: Separate and Unambiguous Frame Controls

**User Story:** As a player, I want preview, drag, tap-move, keyboard move, and undo to be separate controls, so that I never move a frame when I only meant to look at it.

#### Acceptance Criteria

1. THE Frame_Body SHALL perform Preview only, and pointer movement on a Frame_Body SHALL NOT change the Cut.
2. WHEN a pointer is released on a Frame_Body within 500 ms of press and with 10 px or less of total pointer movement, THE Missing_Reel SHALL treat the gesture as a tap and SHALL Preview that frame.
3. WHEN a pointer is pressed on a Grip, held for at least 150 ms, and then moved by at least 10 px, THE Film_Strip SHALL begin a drag of that frame.
4. WHEN a drag is released over a Frame_Slot, THE Film_Strip SHALL remove the dragged frame from its position and insert the frame at the position of that Frame_Slot, shifting the other frames to fill the gap.
5. IF a drag is released outside the Film_Strip, THEN THE Film_Strip SHALL cancel the drag and restore the Cut that existed at press.
6. WHEN the player activates the Move_Control on the Selected_Frame and then taps a destination Frame_Slot, THE Film_Strip SHALL insert the Selected_Frame at the position of that Frame_Slot with the same insertion semantics as a drag.
7. WHEN the player activates a Step_Button, THE Film_Strip SHALL move the Selected_Frame one position in the indicated direction, and THE Film_Strip SHALL leave the Cut unchanged IF the Selected_Frame is already in the end position in that direction.
8. WHEN a Frame_Slot has keyboard focus and the player presses Space, THE Film_Strip SHALL pick up the frame in that Frame_Slot.
9. WHILE a frame is picked up by keyboard, THE Film_Strip SHALL move the frame one position per ArrowLeft or ArrowRight press and SHALL stop at the end positions without wrapping.
10. WHEN a frame is picked up by keyboard and the player presses Space or Enter, THE Film_Strip SHALL drop the frame in its current position.
11. WHEN a frame is picked up by keyboard and the player presses Escape, THE Film_Strip SHALL restore the Cut that existed at pick-up.
12. WHEN a Frame_Slot has keyboard focus, no frame is picked up, and the player presses Enter or the P key, THE Missing_Reel SHALL Preview that frame, and THE Missing_Reel SHALL document these two keys on-screen in an accessible help control.
13. THE Film_Strip SHALL announce each pick-up, move, drop, and cancel through an `aria-live="assertive"` region that names the frame Stamp and the Slot_Number.

### Requirement 6: Move-Method Parity and Undo

**User Story:** As a player, I want every move method to produce the same result and to be undoable, so that I can experiment without fear of losing my arrangement.

#### Acceptance Criteria

1. FOR ALL 12 ordered pairs of distinct source slot and destination slot over four Frame_Slots, THE Film_Strip SHALL produce an identical final Cut for drag, Move_Control with destination tap, repeated Step_Buttons activation, and keyboard pick-up with arrow moves and drop.
2. THE Film_Strip SHALL treat Preview, scene selection, and Feedback_Panel interaction as having no effect on the Cut.
3. WHEN the player activates the Undo_Control, THE Film_Strip SHALL revert the most recent Cut change in the Move_History.
4. WHEN the player presses Ctrl+Z or Cmd+Z outside a text field, THE Film_Strip SHALL perform the same revert as the Undo_Control.
5. THE Move_History SHALL retain at least 20 Cut changes per case session.
6. THE Undo_Control SHALL appear disabled and SHALL expose `aria-disabled="true"` WHILE the Move_History is empty.
7. WHEN the player submits a Cut at the Lever, THE Move_History SHALL remain available for revert.
8. WHEN the player starts a new case session, THE Missing_Reel SHALL clear the Move_History.
9. WHEN the player performs the tap sequence frame A, frame C, frame A on Frame_Bodies with up to 9 px of pointer movement per tap, THE Film_Strip SHALL leave the Cut unchanged and THE Scene_Viewport SHALL show frames A, C, and A in that sequence.

### Requirement 7: 320 px Portrait Layout and Touch Targets

**User Story:** As a player on a small phone, I want the strip and controls to stay usable at 320 px width, so that I can play one-handed in portrait.

#### Acceptance Criteria

1. THE Missing_Reel SHALL render a usable layout at a 320 px wide by 568 px tall portrait viewport.
2. THE Missing_Reel SHALL render every interactive control, including each Frame_Body, each Grip, the Move_Control, each Step_Button, the Undo_Control, the Lever, the Compare_Control, the HUD controls, and each Discovery_Inspector hotspot, with a hit area of at least 44 by 44 CSS px.
3. THE Missing_Reel SHALL keep at least 8 CSS px of empty gap between the hit areas of any two adjacent interactive controls, including a Frame_Body and its Grip.
4. THE Film_Strip, the Move_Control, the Step_Buttons, the Undo_Control, and the Lever SHALL together occupy no more than 40 percent of the viewport height at 320 by 568 px, with the remainder given to the Scene_Viewport.
5. THE Missing_Reel SHALL apply `env(safe-area-inset-bottom)`, `env(safe-area-inset-left)`, and `env(safe-area-inset-right)` as padding to the foreground controls.
6. WHERE the viewport is wider than 768 px, THE Missing_Reel SHALL keep the same control set and SHALL limit the Film_Strip width to 640 px, centred.
7. WHEN the viewport changes between portrait and landscape, THE Missing_Reel SHALL preserve the Cut, the Selected_Frame, the Move_History, and the Feedback_Panel content.
8. THE Design_Document SHALL include a sketch of the 320 px portrait layout showing the placement and hit areas of every control listed in criterion 2.

### Requirement 8: Lever and Cut Evaluation

**User Story:** As a player, I want a physical lever that plays my cut, so that submission is a deliberate and tactile act.

#### Acceptance Criteria

1. THE Lever SHALL be depicted as a physical projector lever in the foreground whose handle moves from a raised position to a lowered position when pulled.
2. WHEN the player activates the Lever by tap, by a downward drag of at least 40 px, or by Enter or Space while the Lever has focus, THE Case_Evaluator SHALL evaluate the current Cut.
3. WHEN the Case_Evaluator returns a correct result, THE Reconstruction_Player SHALL start the solve reveal without further input.
4. WHEN the Case_Evaluator returns a wrong result, THE Feedback_Panel SHALL display the feedback defined in Requirement 9, and THE Lever SHALL return to its raised position and ready state.
5. WHILE the Reconstruction_Player is running, THE Lever SHALL be disabled and SHALL expose the `aria-label` "Lever disabled — playback in progress".
6. WHEN the Lever is ready, THE Lever SHALL expose the `aria-label` "Pull lever to submit your cut".
7. WHEN the player activates the Lever, THE Missing_Reel SHALL increment the submitted-cut count by exactly one.
8. WHERE `prefers-reduced-motion: reduce` is active, THE Lever SHALL change between raised and lowered positions with no motion.
9. THE Case_Evaluator SHALL locate the two frames of each constraint independently in the submitted Cut and SHALL NOT assume that the two frames occupy adjacent slots.
10. WHEN a wrong Cut violates more than one constraint, THE Case_Evaluator SHALL return the violated constraint with the lowest priority index.
11. WHEN the same Cut is submitted twice, THE Case_Evaluator SHALL return the same result both times.

### Requirement 9: Truthful Wrong-Cut Feedback

**User Story:** As a player, I want wrong-cut feedback that cites two frames and facts I can verify, so that each failed attempt helps me.

#### Acceptance Criteria

1. THE Feedback_Panel SHALL display exactly one contradiction per wrong submission and SHALL replace the contradiction of any earlier submission.
2. THE Feedback_Panel SHALL name each of the two cited frames by Stamp spoken name and by its Slot_Number in the submitted Cut.
3. THE Feedback_Panel SHALL cite one Observation for each cited frame, and each cited Observation SHALL exist in the Evidence_Model facts of that frame.
4. THE Feedback_Panel SHALL state ordering only about the submitted Cut, and the stated direction of each explanation SHALL agree with the submitted Slot_Numbers of the two cited frames.
5. THE Feedback_Panel SHALL NOT state the correct order, the Slot_Number a frame belongs in, or any fact absent from the two cited frames.
6. WHEN the Feedback_Panel displays a contradiction, THE Film_Strip SHALL highlight the two cited Frame_Slots and THE Compare_Control SHALL provide one control per cited frame.
7. WHEN the player taps a control of the Compare_Control, THE Scene_Viewport SHALL change to the corresponding cited frame with no Preview cycle and no modal layer.
8. WHEN the player reorders frames after a wrong submission, THE Film_Strip SHALL keep the cited frames highlighted until the next submission.
9. THE Feedback_Panel SHALL use `role="alert"`.
10. THE Case_Validator SHALL verify that every wrong Cut among the 23 wrong orders of each case in the Launch_Set returns exactly one constraint and that the feedback text for that constraint cites Observations present in both cited frames.
11. THE Audit_Test SHALL verify that each authored feedback string contains the Stamp spoken names of both cited frames and none of the banned chronology words listed in Requirement 3 criterion 3 outside text that describes the submitted Cut.

### Requirement 10: Solve Reveal

**User Story:** As a player, I want a short in-engine supernatural reveal when I solve a case, so that the correct order is confirmed through the scene.

#### Acceptance Criteria

1. WHEN the Case_Evaluator returns a correct result, THE Reconstruction_Player SHALL show the four frames in the solved order, each for an authored hold of at least 400 ms.
2. WHEN the frame sequence ends, THE Reconstruction_Player SHALL play the authored supernatural reveal of the case in the same camera pose as the case frames.
3. THE Reconstruction_Player SHALL keep each reveal at 5 seconds or shorter, with a target of 5 seconds, labelled as a target until measured.
4. THE Reconstruction_Player SHALL make each reveal legible with sound muted, using visible geometry or light change as the carrier of the event.
5. WHERE `prefers-reduced-motion: reduce` is active, THE Reconstruction_Player SHALL show each frame in the solved order with no transition, followed by the final reveal state as a static image.
6. WHEN the reveal ends, THE Missing_Reel SHALL display the case result with the submitted-cut count, the Discovery_Inspector entry control, and the Share_Builder output.
7. THE Reconstruction_Player SHALL play audio cues for the reveal and SHALL NOT use audio as the only carrier of any clue or event.

### Requirement 11: Deliberate Optional Discovery

**User Story:** As a player, I want to be credited with an optional discovery only when I deliberately identify the detail, so that the credit reflects what I noticed.

#### Acceptance Criteria

1. THE Missing_Reel SHALL NOT use viewing time or dwell time to award, score, or infer any Optional_Discovery.
2. WHEN a case is solved, THE Missing_Reel SHALL offer the Discovery_Inspector as an optional step.
3. WHILE the Discovery_Inspector is open, THE Missing_Reel SHALL let the player select a detail by tapping a hotspot on the Scene_Viewport or by choosing an entry from an accessible list of inspectable details.
4. THE accessible list of inspectable details SHALL contain between 4 and 6 entries per case, with the Optional_Discovery among them and with entries of equal form and length.
5. WHEN the player selects the Optional_Discovery by hotspot or by list entry, THE Missing_Reel SHALL record the discovery as found for that case session.
6. THE Missing_Reel SHALL provide keyboard focus order, `Enter` and `Space` activation, and screen-reader names for every hotspot and list entry.
7. WHEN the player selects a detail that is not the Optional_Discovery, THE Missing_Reel SHALL show that detail's Observation and SHALL leave the discovery state unchanged.
8. THE Optional_Discovery SHALL NOT appear in any constraint, feedback string, or Observation used for solving.
9. WHEN the player exits the Discovery_Inspector with no discovery found, THE Missing_Reel SHALL display a prompt to replay and look more carefully without naming the frame or the detail.
10. THE Case_Evaluator result for a Cut SHALL be independent of discovery state.

### Requirement 12: Launch Set, Daily Schedule, and Review Access

**User Story:** As a player and as a judge, I want an honest case count, a deterministic daily case, and access to every finished case, so that I can compare results and review all content.

#### Acceptance Criteria

1. THE Case_Registry SHALL hold the Launch_Set in a fixed order, and THE Launch_Set SHALL contain `lobby-leak` and `projection-booth` and SHALL contain `foyer` only IF Requirement 17 admits the case.
2. THE Case_Registry SHALL select the daily case as the Launch_Set entry at index `utcDay mod launchCount`, where `utcDay` equals `Math.floor(sessionStartMs / 86_400_000)` and `sessionStartMs` is `Date.now()` captured once at session start.
3. THE Case_Registry SHALL produce the same daily case for every player in the same UTC day and SHALL repeat the cycle WHEN the number of days exceeds the Launch_Set size.
4. WHEN midnight UTC passes during a session, THE Missing_Reel SHALL continue the case selected at session start.
5. THE Case_Intro SHALL state the number of cases in the Launch_Set, in a form such as "The Missing Reel launches with N cases", with N equal to the Launch_Set size.
6. WHEN the Case_Intro is displayed and the browser-local history holds a solve of the same `caseId`, THE Case_Intro SHALL display "You have played this case before." before the Film_Strip becomes interactive.
7. IF browser-local storage is unavailable, THEN THE Missing_Reel SHALL treat the history as empty and SHALL keep every case playable.
8. THE Case_Registry SHALL expose a practice case that always returns `lobby-leak`, and a practice session SHALL write nothing to the daily history.
9. THE Review_Selector SHALL list every finished case in the Launch_Set by title and `caseId`.
10. WHEN the page URL contains `?case=<caseId>` with a `caseId` in the Launch_Set, THE Missing_Reel SHALL start that case in review mode.
11. WHILE a session runs in review mode or practice mode, THE Missing_Reel SHALL write nothing to the daily history and SHALL leave the daily case selection unchanged.
12. IF the `case` URL parameter holds an identifier not in the Launch_Set, THEN THE Missing_Reel SHALL ignore the parameter and SHALL start the daily case.

### Requirement 13: Case Data Model and Exhaustive Validation

**User Story:** As an author, I want automatic validation of every case, so that no ambiguous or unfair case ships.

#### Acceptance Criteria

1. THE Case_Registry SHALL accept a case definition containing `caseId`, `title`, four frames each with a Stamp, a Frame_Id, Direct_Facts, Glass_Facts, one camera pose, and an `accessibleDescription`, ordering constraints each with a priority, one wrong-cut feedback string, one initial shuffle, one solution order, one reveal definition, and one Optional_Discovery definition.
2. THE case definition model SHALL have no dependency on the types of the earlier three-door game.
3. THE Case_Validator SHALL enumerate all 24 orders of the four frames for every case in the Launch_Set and SHALL confirm that exactly one order satisfies every constraint and that this order equals the authored solution order.
4. WHEN the Case_Validator finds zero or more than one satisfying orders, THE Case_Registry SHALL throw at import time with a message that names the case and the reason.
5. THE Case_Validator SHALL confirm that the initial shuffle differs from the solution order and that the initial shuffle has no frame already in its solution slot position that makes the shuffle trivially adjacent to the solution by a single swap.
6. THE Case_Validator SHALL derive each constraint from a stated pair of facts and SHALL confirm that both facts exist in the Evidence_Model of the cited frames.
7. THE Case_Validator SHALL be a pure function of the Evidence_Model so that tests run without a DOM, a renderer, or an AudioContext.
8. THE test suite SHALL include a property test of the Case_Validator over generated frame sets and generated constraint sets, because the inputs of that test genuinely vary.

### Requirement 14: Share Text

**User Story:** As a player, I want a spoiler-free share text, so that I can compare results without revealing the puzzle.

#### Acceptance Criteria

1. THE Share_Builder SHALL produce text that contains the case identifier, the number of submitted cuts, and whether the Optional_Discovery was found, for example "The Missing Reel · lobby-leak · 3 cuts · discovery found".
2. THE Share_Builder SHALL omit every Stamp, Frame_Id, Observation, feedback fragment, hint, thumbnail, and solution detail.
3. WHERE the Optional_Discovery was not found, THE Share_Builder SHALL omit the discovery phrase instead of reporting a failure.
4. WHEN the player activates "Copy result", THE Missing_Reel SHALL write the share text through `navigator.clipboard.writeText`.
5. IF the clipboard write is rejected or unavailable, THEN THE Missing_Reel SHALL display a read-only text area that contains the share text.
6. THE Share_Builder SHALL produce the same format across game versions.

### Requirement 15: Case `lobby-leak` — Tutorial and Practice

**User Story:** As a new player, I want a tutorial case whose evidence is physical and legible, so that I learn the deduction method before the signature case.

#### Acceptance Criteria

1. THE Missing_Reel SHALL use `lobby-leak` as the tutorial and practice case, with the frames `anchor`, `comet`, `key`, and `ladder` and the solution order `comet`, `anchor`, `ladder`, `key`.
2. THE Evidence_Model of `lobby-leak` SHALL state these Direct_Facts: `comet` shows a dry floor with no waterline and a flat ticket; `anchor` shows a curled ticket corner, an open umbrella over the patch, and a waterline short of the tile seam; `ladder` shows the umbrella over the patch, a waterline past the tile seam, and a dry floor area under the canopy; `key` shows no umbrella, a waterline past the tile seam, and a dry floor area with the outline of the canopy.
3. THE Scene_Viewport SHALL render a visible tile seam, shown as a recognizable grout line or patterned tile edge, in a position where the waterline crosses the seam in `ladder` and `key` and stops short of the seam in `anchor`.
4. THE Scene_Viewport SHALL render the water extent from a mask or mesh whose outline differs per frame, and SHALL NOT produce the difference between frames by changing the opacity of a fixed rectangle.
5. THE Scene_Viewport SHALL render the dry canopy footprint from a mask or mesh that remains visible after the umbrella is removed in `key`.
6. THE Design_Document SHALL name the decisive visible differences between each pair of `lobby-leak` frames.
7. THE Audit_Test SHALL verify that the water-extent outline data of `anchor`, `ladder`, and `key` differ from one another in shape and extent, and that no two frames differ only by an opacity value.
8. WHEN the player submits the Cut `ladder`, `comet`, `key`, `anchor`, THE Feedback_Panel SHALL display "In your cut, slot 1 (Ladder) shows the waterline past the tile seam and slot 4 (Anchor) shows the waterline short of the tile seam. A waterline does not retreat across a seam, so these two slots cannot stand in that arrangement."
9. THE two cited frames in criterion 8 occupy slot 1 and slot 4, which are not adjacent slots, and THE Case_Validator SHALL include this Cut as a regression case that returns the constraint cited in criterion 8.
10. WHEN the Reconstruction_Player plays the `lobby-leak` reveal, THE Scene_Viewport SHALL show a wet shoeprint forming inside the dry canopy footprint of an empty room, legible with sound muted.
11. THE Optional_Discovery of `lobby-leak` SHALL be a faint second wet shoeprint beside the umbrella stand, visible in `key` only, with the identifier `second-shoeprint`.

### Requirement 16: Case `projection-booth` — Signature Case

**User Story:** As a player, I want a case in which a single reflection overturns a plausible theory, so that the deduction feels earned.

#### Acceptance Criteria

1. THE Missing_Reel SHALL use `projection-booth` as the signature case, with the frames `compass`, `lantern`, `thimble`, and `wheel` and the solution order `thimble`, `lantern`, `wheel`, `compass`.
2. THE Evidence_Model of `projection-booth` SHALL provide that, using Direct_Facts only, exactly two orders satisfy every constraint, namely `thimble`, `lantern`, `wheel`, `compass` and `thimble`, `wheel`, `lantern`, `compass`, and that the two orders differ in the relative position of exactly two frames.
3. THE Evidence_Model of `projection-booth` SHALL provide Glass_Facts such that the shelf case is shown closed with its bulb inside in the glass of `lantern` and shown open and empty in the glass of `wheel`, and THE Glass_Facts SHALL rule out exactly one of the two Direct_Fact orders.
4. THE Evidence_Model of `projection-booth` SHALL place the shelf case outside the direct camera view so that the shelf case is observable only through the housing glass.
5. THE Design_Document SHALL include a four-frame evidence table that lists, for each of `compass`, `lantern`, `thimble`, and `wheel`, the facts the player sees directly, the facts the housing glass reveals, and the facts that remain ambiguous.
6. WHEN the Case_Validator runs on the Evidence_Model of `projection-booth` with all Glass_Facts removed, THE Case_Validator SHALL find exactly two valid orders, and WHEN the Case_Validator runs with Glass_Facts restored, THE Case_Validator SHALL find exactly one valid order equal to the solution order.
7. THE Scene_Viewport SHALL present the Glass_Facts in the lower-quality Graphics_Mode through a baked, planar, or mirrored-texture equivalent that shows the same facts with the same legibility as the standard reflection.
8. THE Fallback_Presenter and THE accessible presentation SHALL list each Glass_Fact as a separate Observation labelled as seen in the housing glass.
9. THE Audit_Test SHALL verify that the Glass_Facts present in the standard Graphics_Mode, in the lower-quality Graphics_Mode, in the Fallback_Presenter, and in the accessible presentation are the same set of facts.
10. WHEN the player submits the Cut `thimble`, `wheel`, `lantern`, `compass`, THE Feedback_Panel SHALL display "In your cut, slot 2 (Wheel) shows the shelf case open and empty in the housing glass and slot 3 (Lantern) shows the shelf case closed with its bulb inside in the housing glass. A spare bulb removed from its case does not return to the case during a bulb swap, so these two slots cannot stand in that arrangement."
11. WHEN the player submits the Cut `lantern`, `wheel`, `compass`, `thimble`, THE Feedback_Panel SHALL display "In your cut, slot 1 (Lantern) shows the paper seal torn and hanging and slot 4 (Thimble) shows the paper seal whole across the door edge. A torn seal does not mend, so these two slots cannot stand in that arrangement."
12. THE two cited frames in criterion 11 occupy slot 1 and slot 4, which are not adjacent slots, and THE Case_Validator SHALL include the Cut in criterion 10 and the Cut in criterion 11 as regression cases that each return the constraint cited in their own criterion.
13. THE `projection-booth` reveal SHALL show in the housing glass the hands of an unseen figure lifting the spare bulb from the shelf case and seating the bulb in the socket, while the direct view of the booth shows no person, within one continuous shot.
14. THE `projection-booth` reveal SHALL be understandable by a viewer who watches a silent five-second capture of the reveal.
15. THE Optional_Discovery of `projection-booth` SHALL have the identifier `scorch-mark` and SHALL be a detail that no constraint, Observation used for solving, or feedback string references.

### Requirement 17: Case `foyer` — Rewrite or Defer

**User Story:** As a producer, I want the foyer case to ship only if it is fair and compelling, so that weak content does not dilute the launch.

#### Acceptance Criteria

1. THE Missing_Reel SHALL set the status of `foyer` to deferred, and THE Launch_Set SHALL exclude `foyer`, until the admission criteria in criterion 2 are met.
2. THE Missing_Reel SHALL admit `foyer` to the Launch_Set only WHEN the case has a deduction that differs from the deductions of `lobby-leak` and `projection-booth`, passes the Case_Validator, passes the Audit_Test, and has a supernatural payoff accepted in review.
3. THE `foyer` case SHALL NOT use timestamp or clock-time sorting as a means of determining the solution order.
4. THE `foyer` case SHALL NOT depend on motion within a frozen frame.
5. THE `foyer` case SHALL NOT include feedback that contradicts the evidence of the cited frames.
6. WHERE `foyer` is admitted, THE `foyer` case SHALL use the frames `bell`, `mirror`, `needle`, and `orchid`, define one wrong-cut feedback example that follows Requirement 9, and define one reveal that is legible with sound muted.
7. IF delivery time runs short, THEN THE Delivery_Plan SHALL cut `foyer` first and SHALL protect polish of `lobby-leak` and `projection-booth`.
8. WHILE `foyer` is deferred, THE Case_Intro and THE Review_Selector SHALL omit `foyer`, and THE Case_Intro SHALL state the actual Launch_Set size.

### Requirement 18: Accessibility

**User Story:** As a player who uses a keyboard, screen reader, reduced motion, or mute, I want every case to be fully playable and solvable, so that no interaction depends on sight, sound, or a pointer.

#### Acceptance Criteria

1. THE Film_Strip SHALL expose each Frame_Slot as a focusable control with the `aria-label` form "Slot N of 4: [spoken name]. [Observations]", where N is the current Slot_Number.
2. WHEN the Cut changes, THE Film_Strip SHALL update the `aria-label` of every affected Frame_Slot in the same interaction event.
3. THE Missing_Reel SHALL provide, for every frame, an accessible Observation list that carries the same facts as the rendered Scene_Viewport, including every Glass_Fact.
4. THE Missing_Reel SHALL make every case solvable by reading the accessible Observation lists with no Scene_Viewport.
5. THE HUD SHALL include a mute control that mutes all audio, and WHEN muted, THE Missing_Reel SHALL keep every clue and reveal legible.
6. WHERE `prefers-reduced-motion: reduce` is active, THE Missing_Reel SHALL suppress all non-essential animation.
7. WHEN the document becomes hidden, THE Missing_Reel SHALL suspend audio and pause the render loop, and WHEN the document becomes visible, THE Missing_Reel SHALL resume both.
8. THE Missing_Reel SHALL keep a visible focus indicator on every focusable control.
9. THE Missing_Reel SHALL meet a text contrast ratio of at least 4.5 to 1 for Observation text and feedback text.

### Requirement 19: Performance, Graphics Modes, and Failure Recovery

**User Story:** As a player on a mid-range phone or a failing GPU, I want the game to stay playable with the same evidence, so that hardware does not decide whether I can solve the case.

#### Acceptance Criteria

1. THE Missing_Reel SHALL target time to interactive of 4 seconds or less on a 4G connection and the Reference_Phone, labelled as a target until measured.
2. THE Missing_Reel SHALL target a sustained 30 frames per second or higher on the Reference_Phone, labelled as a target until measured.
3. WHEN the average frame time exceeds 50 ms for more than 500 ms, THE Scene_Viewport SHALL switch to the lower-quality Graphics_Mode, and THE Scene_Viewport SHALL remain in the lower-quality Graphics_Mode for the rest of the session.
4. THE lower-quality Graphics_Mode SHALL present every Direct_Fact and every Glass_Fact of every case.
5. THE Missing_Reel SHALL serve all scripts, textures, models, fonts, and audio from local static assets and SHALL issue no runtime request to an external origin.
6. IF WebGL is unavailable at start, THEN THE Fallback_Presenter SHALL display each frame as an HTML presentation with the same facts as the Scene_Viewport, and every control and every case SHALL remain playable.
7. IF the WebGL context is lost during a session, THEN THE Missing_Reel SHALL switch to the Fallback_Presenter and SHALL preserve the Cut, the Selected_Frame, the Move_History, and the submitted-cut count.
8. IF the AudioContext is unavailable, THEN THE Missing_Reel SHALL keep every case playable with no audio.
9. THE Missing_Reel SHALL record the measured time to interactive and frame rate on the Reference_Phone in the case notes, and until measured THE case notes SHALL mark each value as PENDING.

### Requirement 20: Test Strategy

**User Story:** As a maintainer, I want tests that cover every possibility directly and use generated inputs only where inputs vary, so that the suite is meaningful and fast.

#### Acceptance Criteria

1. THE test suite SHALL evaluate all 24 orders of every case in the Launch_Set with the Case_Evaluator and SHALL assert that exactly one order is correct and that each of the 23 wrong orders returns one constraint with cited Observations.
2. THE test suite SHALL include regression tests derived from the real contradictions quoted in Requirements 15 and 16.
3. THE test suite SHALL test input-method parity by asserting the equality in Requirement 6 criterion 1 for all 12 source and destination pairs.
4. THE test suite SHALL test the tap-versus-drag thresholds of Requirement 5 and the A, C, A tap sequence of Requirement 6 criterion 9.
5. THE test suite SHALL test the Audit_Test rules of Requirements 2 and 3 against every case, including the reflection-disabled check of Requirement 16 criterion 6.
6. THE test suite SHALL NOT use randomized property tests over fixed strings or fixed authored cases WHEN a direct test covers every possibility.
7. THE test suite SHALL use a property test only for the Case_Validator over generated frame sets and generated constraint sets, and THE test suite SHALL test move parity by direct exhaustive enumeration over all 12 ordered source and destination pairs and every starting Cut.
8. THE test suite SHALL include one complete browser playthrough of each case in the Launch_Set that runs from the Entry_Screen through a wrong cut, a solve, and the Discovery_Inspector to the share text.

### Requirement 21: Delivery Sequence and Submission

**User Story:** As a producer, I want a fixed delivery order with honest results, so that the entry for the December 4 Kiroween Costume Contest deadline is playable, accurate, and recorded.

#### Acceptance Criteria

1. THE Delivery_Plan SHALL complete revised storyboards, a mobile interaction sketch, and a paper-testable `projection-booth` before any production art begins.
2. THE Delivery_Plan SHALL complete a playable greybox of `projection-booth` on a phone that demonstrates instant comparison, deliberate reorder, one wrong-cut response, and a solve, before polish begins.
3. THE Delivery_Plan SHALL run a blind playtest of the greybox with up to three fresh players, WHERE fresh players are available, and SHALL record each player's actual words, what changed the player's mind, and whether the player solved by labels, timestamps, or repeated guessing.
4. THE Delivery_Plan SHALL mark every playtest result as PENDING until the result is observed and SHALL NOT record an invented result.
5. THE Delivery_Plan SHALL polish `lobby-leak` and `projection-booth` after the playtest and SHALL verify that the decisive clue of each case survives portrait framing, muted audio, and the lower-quality Graphics_Mode.
6. THE Delivery_Plan SHALL complete exhaustive 24-order validation of every case, regression tests derived from real contradictions, input-method parity tests, and one complete browser playthrough before the build is published.
7. THE Delivery_Plan SHALL publish a publicly playable build at the submitted game URL.
8. THE Delivery_Plan SHALL include a demo capture plan that shows a plausible wrong theory, the detail that changes the theory, the player's splice, and the supernatural payoff.
9. THE Delivery_Plan SHALL include one genuine example of Kiro helping improve the game, recorded from an actual event such as a contradictory clue that Kiro caught and the authors revised, and SHALL NOT include an invented example.
10. THE README Kiroween development section SHALL attribute the initial game and the spec to Kiro, and SHALL attribute the later theatre presentation, the Three.js scenery, the projector animation, and the sound to Codex.
11. THE Delivery_Plan SHALL reserve time for recording the demo and for submission before the December 4 deadline.
12. THE Delivery_Plan SHALL leave the `.kiro/specs/please-use-another-exit` spec unchanged as development history.
