# Requirements Document

## Introduction

*Please Use Another Exit* is a mobile-first browser escape game. The player stands in a sequence of three rooms and must deduce which door in each room leads forward. Each room has a set of inspectable clues and three candidate doors (A, B, C). Opening the correct door advances to the next room. Opening a wrong door returns the player to the same room, increments a loop counter for that room, and changes one atmospheric detail. All clues and their meanings are preserved across loops. There is no timer, no timed penalty, and no game-over state: the player may retry indefinitely.

After clearing the final room, the player sees a run summary: rooms cleared, total loops, a spoiler-free share string, and a replay button.

The game is built with Vite + TypeScript + Three.js but must be fully playable via HTML/CSS/TypeScript alone if WebGL is unavailable. Everything needed to solve each puzzle must be available as text. The game must be playable muted. Reduced motion must be respected.

## Glossary

- **Room**: A single puzzle screen. The player is always in exactly one room.
- **Clue**: An inspectable item in a room (a sign, transcript, map, notice, etc.) that provides information needed to solve the puzzle.
- **Door**: One of three interactive elements (A, B, C) the player may select as their answer in a room.
- **Loop**: An incorrect door selection in a given room. Each room tracks its own loop count independently.
- **Atmospheric detail**: A minor visual or textual element that changes after each wrong-door loop to reinforce the unsettling tone without altering clue meanings.
- **Evaluator**: A pure rule-checking function that takes room content and a candidate door, determines whether that choice satisfies the room's exit condition, and returns a boolean. Each room uses exactly one evaluator type.
- **RoomDefinition**: A typed data structure encoding one room's id, title, visual theme, clues, three candidate doors, evaluator type, evaluator parameters, and solution explanation. The correct door is derived by the evaluator, not stored directly.
- **RoomCatalogue**: The static array of all authored RoomDefinitions, validated at startup.
- **RunState**: The runtime state of a single play-through: current room index, per-room loop counts, attempt history, and phase.
- **RunSummary**: The win screen shown after clearing the final room: rooms cleared count, total loops, spoiler-free share string, and replay button.
- **DailyRunService**: The module that selects a run configuration (ordered list of room IDs) for the current UTC day from a static manifest. Used in a later milestone.
- **HTML_Layer**: The accessible HTML/CSS/TypeScript rendering layer that functions without WebGL.
- **WebGL_Layer**: The optional Three.js scene rendered on top of the HTML_Layer when WebGL is available.
- **TruthCountEvaluator**: An evaluator that counts how many statements in the room are true for a given candidate door. A candidate is correct if the count equals the room's `requiredTrueCount`.
- **RouteEvaluator**: An evaluator that checks whether a candidate door's route reaches the target destination without passing through any closed route. A candidate is correct if its route is open and leads to the designated exit.

## Requirements

### Requirement 1: Room display

**User Story:** As a player, I want to read a room's clues and see three labelled doors, so I have everything I need to solve the puzzle.

#### Acceptance Criteria

1. THE HTML_Layer SHALL display the current room's title.
2. THE HTML_Layer SHALL display all clues for the current room. Each clue SHALL be readable as plain text.
3. THE HTML_Layer SHALL display three door buttons labelled A, B, and C.
4. WHEN the player returns to a room after a wrong-door loop, THE HTML_Layer SHALL keep all clues visible and preserve their content and meaning.
5. THE HTML_Layer SHALL display the current room's loop count.
6. THE room SHALL be fully readable on a mobile portrait screen without horizontal scrolling.

### Requirement 2: Door selection and confirmation

**User Story:** As a player, I want to select a door and confirm my choice before it is evaluated, so I don't trigger a transition by accident.

#### Acceptance Criteria

1. THE HTML_Layer SHALL render each door as a focusable button accessible via touch, mouse click, and keyboard.
2. WHEN a player selects a door (by tap, click, or pressing A/B/C), THE HTML_Layer SHALL show a confirmation prompt before evaluating the choice.
3. WHEN a player confirms their door selection, THE HTML_Layer SHALL pass the selection to the room's evaluator.
4. WHEN a player cancels the confirmation prompt, THE HTML_Layer SHALL return to the door-selection state without incrementing the loop count.
5. WHEN a door is being evaluated or a transition animation is playing, THE HTML_Layer SHALL disable all door buttons to prevent duplicate input.

### Requirement 3: Correct door — room advance

**User Story:** As a player, I want opening the correct door to move me to the next room (or end the run), so I feel progress.

#### Acceptance Criteria

1. WHEN the evaluator returns true for the selected door, THE HTML_Layer SHALL transition the player to the next room if one exists.
2. WHEN the player clears the final room, THE HTML_Layer SHALL display the RunSummary screen.
3. THE transition SHALL preserve the player's accumulated loop counts across rooms.

### Requirement 4: Wrong door — loop and atmospheric change

**User Story:** As a player, I want wrong guesses to return me to the same room with a subtle change, so the game feels unsettling without blocking progress.

#### Acceptance Criteria

1. WHEN the evaluator returns false for the selected door, THE HTML_Layer SHALL increment the loop count for the current room by 1.
2. AFTER incrementing the loop count, THE HTML_Layer SHALL return the player to the same room.
3. WHEN the player returns after a wrong-door loop, THE HTML_Layer SHALL change exactly one atmospheric detail (e.g., clock time, notice wording, lighting descriptor). Clue meanings SHALL NOT change.
4. All three door buttons SHALL remain available for selection after a wrong-door loop.

### Requirement 5: Run summary

**User Story:** As a player, I want a run summary after clearing all three rooms, so I can see how I did and share it without spoiling the puzzle.

#### Acceptance Criteria

1. THE RunSummary screen SHALL display the number of rooms cleared (always 3 for a complete run).
2. THE RunSummary screen SHALL display the total loop count across all rooms.
3. THE RunSummary screen SHALL display a spoiler-free share string using only neutral characters. The string SHALL NOT include door letters or other information that reveals a solution. Each wrong guess for a room is encoded as one character (e.g. 🚪) and the correct choice as another (e.g. ✅), with room groups separated by a space.
4. THE RunSummary screen SHALL provide a "Play Again" button that resets the run to Room 1 with all loop counts at 0.
5. WHEN the player activates the share string, THE HTML_Layer SHALL copy it to the clipboard or offer a text fallback.

### Requirement 6: Room content as typed data

**User Story:** As a developer, I want each room's puzzle defined as a typed data structure, so I can author new rooms by editing content without touching evaluator logic.

#### Acceptance Criteria

1. EACH room SHALL be defined as a `RoomDefinition` object with: `id` (string), `title` (string), `theme` (string), `clues` (array of `Clue` objects), `doors` (record of door label to `DoorOption`), `evaluatorType` (string key), `evaluatorParams` (typed object matching the evaluator), and `solutionExplanation` (string).
2. THE `Clue` type SHALL include at minimum: `id`, `label`, `content` (the readable text), and an optional `altText` for non-text clues (e.g. maps).
3. THE `DoorOption` type SHALL include at minimum: `label` (the door letter), and `description` (what the door leads to or says).
4. THE correct door SHALL be derived by the evaluator at validation time, not stored as a field in `RoomDefinition`.
5. Authoring a new room of an existing evaluator type SHALL require only adding a new `RoomDefinition` to the catalogue and re-running validation.

### Requirement 7: Evaluators

**User Story:** As a developer, I want a small set of well-defined evaluator types, so each puzzle type's logic is isolated and testable.

#### Acceptance Criteria

1. THE `TruthCountEvaluator` SHALL accept a list of boolean-valued statement functions and a `requiredTrueCount`. It SHALL return true for a candidate door if and only if the count of true statements equals `requiredTrueCount`.
2. THE `RouteEvaluator` SHALL accept a map of door labels to route descriptors and a list of closed routes. It SHALL return true for a candidate door if and only if that door's route is not in the closed list and reaches the designated exit destination.
3. EACH evaluator SHALL be a pure function with no side effects.
4. ADDING a new evaluator type SHALL require implementing one new evaluator function and one new `evaluatorParams` type, with no changes to `RoomDefinition`, the catalogue, or existing evaluators.

### Requirement 8: Room validation

**User Story:** As a developer, I want every authored room validated at startup, so a misconfigured room never reaches the player.

#### Acceptance Criteria

1. AT app startup, THE system SHALL call `validateRoom(room)` for every room in the RoomCatalogue.
2. `validateRoom` SHALL apply the room's evaluator to all three candidate doors and confirm exactly one returns true.
3. IF any room fails validation, THE HTML_Layer SHALL display an error message and halt the game before rendering any puzzle content.
4. `validateRoom` SHALL return the derived correct door (the one for which the evaluator returns true) so it can be used at runtime without re-deriving.

### Requirement 9: Authored rooms

**User Story:** As a player, I want three distinct rooms with different puzzle types and atmospheres, so the escape feels like a journey.

#### Acceptance Criteria

**Room 1 — The Lobby (TruthCountEvaluator, requiredTrueCount: 1):**

1. THE room title SHALL be "The Lobby".
2. THE room clues SHALL include a wall notice reading "Exactly one of the three door signs is telling the truth" and the three door signs:
   - Door A: "The exit is behind Door B."
   - Door B: "The exit is not behind Door C."
   - Door C: "The exit is not behind Door B."
3. THE TruthCountEvaluator SHALL confirm that exactly one statement is true when Door C is the candidate (Sign C "The exit is not behind Door B" is true; Sign A and Sign B are both false). Door C SHALL be derived as correct.
4. The truth table SHALL hold: candidate A → 2 true signs, candidate B → 2 true signs, candidate C → 1 true sign ✓.

**Room 2 — The Security Desk (TruthCountEvaluator, requiredTrueCount: 1):**

5. THE room title SHALL be "The Security Desk".
6. THE room clues SHALL include a wall notice reading "Exactly one intercom statement is true" and two intercom transcript clues:
   - Statement 1: "The way forward is through A."
   - Statement 2: "The way forward is through A or B."
7. THE TruthCountEvaluator SHALL confirm that exactly one statement is true when Door B is the candidate (Statement 1 is false, Statement 2 is true). Door B SHALL be derived as correct.
8. The truth table SHALL hold: candidate A → 2 true statements, candidate B → 1 true statement ✓, candidate C → 0 true statements.

**Room 3 — The Stairwell (RouteEvaluator):**

9. THE room title SHALL be "The Stairwell".
10. THE room clues SHALL include a floor-map clue (with an equivalent text description for accessibility) and a maintenance notice reading "North stair closed for maintenance."
11. THE door routes SHALL be:
    - Door A: leads to the north stair (closed).
    - Door B: leads to the basement.
    - Door C: leads through the service passage to the street.
12. THE RouteEvaluator SHALL confirm Door C is correct: Door A's route is closed, Door B does not reach the street, and Door C's route is open and reaches the street.
13. THE floor-map clue SHALL have an `altText` field describing the same spatial information as plain text.

### Requirement 10: Accessibility

**User Story:** As a player using assistive technology, I want all interactive elements to be accessible, so I can play without relying on visual or pointer-only input.

#### Acceptance Criteria

1. THE HTML_Layer SHALL assign ARIA roles and labels to all interactive elements.
2. THE HTML_Layer SHALL maintain visible keyboard focus on all interactive elements.
3. THE HTML_Layer SHALL maintain a logical tab order through clues, door buttons, and confirmation controls.
4. WHEN any game state changes, THE HTML_Layer SHALL update ARIA live regions so screen readers announce the change.
5. THE game SHALL be fully solvable with no audio. All clues SHALL be text or have text equivalents.
6. THE game SHALL respect the `prefers-reduced-motion` media query and skip or shorten all transition animations when active.

### Requirement 11: Three.js visual layer (optional enhancement)

**User Story:** As a player on a WebGL-capable device, I want a Three.js rendered room, so the game has richer atmosphere.

#### Acceptance Criteria

1. WHERE WebGL is available, THE WebGL_Layer SHALL render a fixed-camera scene of the current room with door geometry for A, B, and C.
2. WHERE WebGL is available, WHEN a player opens a door, THE WebGL_Layer SHALL play a door transition animation.
3. WHERE WebGL is unavailable, THE HTML_Layer SHALL remain fully functional with the complete puzzle experience.
4. THE WebGL_Layer SHALL render on top of the HTML_Layer without disabling any HTML interactive elements.
5. THE WebGL_Layer SHALL respect `prefers-reduced-motion` and skip animations when active.
6. WHEN WebGL context creation fails, THE system SHALL fall back to the HTML_Layer without error.

### Requirement 12: Daily run (later milestone — do not implement in Milestone 1 or 2)

**User Story:** As a returning player, I want a shared daily run, so I can compare results with others.

#### Acceptance Criteria

1. A static run manifest SHALL define named runs as ordered lists of room IDs with a documented UTC reset time.
2. THE DailyRunService SHALL select a run from the manifest based on the current UTC date using a deterministic formula.
3. ALL players on the same UTC calendar day SHALL receive the same run.
4. THE DailyRunService SHALL have no network dependency.
5. A sample run named "sample" SHALL always be available for testing regardless of the current date.
6. ALL runs in the manifest SHALL be validated at build time against the RoomCatalogue.
