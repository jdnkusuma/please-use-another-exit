# Implementation Plan: Please Use Another Exit

## Overview

Four milestones: Milestone 1 delivers a fully playable HTML Lobby (Room 1 only). Milestone 2 adds all three rooms. Milestone 3 adds the Three.js visual layer. Milestone 4 adds the daily run and share string.

## Tasks

- [x] 1. Set up project structure and core types
  - [x] 1.1 Scaffold Vite + TypeScript project
    - Create `src/` with `engine/`, `controller/`, `renderer/`, `services/`, `rooms/` subdirectories. Configure `vite.config.ts`, `tsconfig.json`, `vitest.config.ts`. Add `fast-check` and `vitest` as dev dependencies. Create `index.html` with `#game-root` and base DOM skeleton.
    - _Requirements: 1.6_
  - [x] 1.2 Define shared TypeScript types
    - Create `src/engine/types.ts` with `DoorId`, `Clue`, `DoorOption`, `TruthCountParams`, `RouteParams`, `EvaluatorParams`, `RoomDefinition`, `AttemptRecord`, `RunPhase`, `RunState`.
    - _Requirements: 6.1, 6.2, 6.3_

- [x] 2. Implement evaluators
  - [x] 2.1 Implement TruthCountEvaluator
    - Create `src/engine/evaluators/truth-count.ts`. Function signature: `evaluate(params: TruthCountParams, candidate: DoorId): boolean`. Count true statements and compare to `requiredTrueCount`.
    - _Requirements: 7.1, 7.3_
  - [x] 2.2 Implement RouteEvaluator
    - Create `src/engine/evaluators/route.ts`. Function signature: `evaluate(params: RouteParams, candidate: DoorId): boolean`. Return true iff route is not closed and destination equals exitDestination.
    - _Requirements: 7.2, 7.3_
  - [x] 2.3 Write property tests for both evaluators
    - File: `src/engine/evaluators/evaluators.test.ts`. Test Property 5 and Property 6 using fast-check with generated params. Comment: `// Feature: please-use-another-exit, Property 5` and `// Feature: please-use-another-exit, Property 6`.
    - _Requirements: 7.1, 7.2_

- [x] 3. Implement RoomEngine and validation
  - [x] 3.1 Implement RoomEngine
    - Create `src/engine/room-engine.ts`. Implement `evaluateDoor(room, door)` dispatching to the correct evaluator by `room.evaluatorType`. Implement `validateRoom(room)` iterating all three doors and returning `{valid, correctDoor, error?}`. Implement `validateAllRooms(catalogue)`.
    - _Requirements: 7.4, 8.1, 8.2, 8.4_
  - [x] 3.2 Write property tests for RoomEngine
    - File: `src/engine/room-engine.test.ts`. Test Property 1 and Property 2 using the full ROOM_CATALOGUE. Comment: `// Feature: please-use-another-exit, Property 1` and `// Feature: please-use-another-exit, Property 2`.
    - _Requirements: 8.1, 8.2, 8.4_

- [x] 4. Author Room 1 and create catalogue
  - [x] 4.1 Author Room 1 — The Lobby
    - Create `src/rooms/lobby.ts` with the full RoomDefinition: notice clue, three door-sign clues, TruthCountEvaluator params (three statements with evaluate functions), four atmospheric detail strings, door descriptions, and solution explanation.
    - _Requirements: 9.1, 9.2, 9.3, 9.4_
  - [x] 4.2 Create ROOM_CATALOGUE with Lobby
    - Create `src/rooms/catalogue.ts` with `ROOM_CATALOGUE` initially containing only the lobby room. Call `validateAllRooms(ROOM_CATALOGUE)` at module load.
    - _Requirements: 8.1, 8.3_

- [x] 5. Implement RunStateManager
  - [x] 5.1 Implement RunStateManager
    - Create `src/controller/run-state.ts`. Manage `RunState`. Implement `selectDoor(door)` → transitions to `confirm` phase. Implement `confirmDoor(room, evaluator)` → evaluates, transitions to `transitioning(correct|wrong)`. Implement `cancelConfirmation()` → returns to `clue-inspect`. Implement `completeTransition()` → advances room or transitions to `run-summary`; on wrong, increments loop count. Implement `resetRun()` → resets to initial state. Implement `getCurrentAtmosphericDetail(room)` → returns `room.atmosphericDetails[loopCount]` clamped to array length.
    - _Requirements: 3.1, 3.2, 3.3, 4.1, 4.2, 4.3, 5.4_
  - [x] 5.2 Write property tests for RunStateManager
    - File: `src/controller/run-state.test.ts`. Test Property 3 (resetRun) and Property 4 (loop count monotonicity). Comment: `// Feature: please-use-another-exit, Property 3` and `// Feature: please-use-another-exit, Property 4`.
    - _Requirements: 4.1, 5.4_

- [x] 6. Implement HTMLRenderer (Milestone 1 — Lobby only)
  - [x] 6.1 Implement HTMLRenderer
    - Create `src/renderer/html.ts`. Implement `render(state: RunState, rooms: RoomDefinition[])`. Render room title, clue list, three door buttons, loop counter, atmospheric detail. Show confirmation modal when phase is `confirm`. Show wrong-door banner during `transitioning(wrong)`. Show run-summary screen when phase is `run-summary`. All clue content renders as text. Tutorial badge shown when `room.id === 'lobby'`. Assign ARIA roles and labels, maintain logical tab order, and update ARIA live regions on state change.
    - _Requirements: 1.1, 1.2, 1.3, 1.5, 2.2, 4.3, 5.1, 5.2, 5.3, 10.1, 10.2, 10.3, 10.4_
  - [x] 6.2 Write unit tests for HTMLRenderer
    - File: `src/renderer/html.test.ts`. Render each RunPhase variant and assert DOM visibility and content. Assert ARIA roles and live regions. Assert tutorial badge shows only for lobby room.
    - _Requirements: 1.1, 1.2, 10.1, 10.4_

- [x] 7. Wire main.ts and input handlers (Milestone 1)
  - [x] 7.1 Wire everything in main.ts
    - Create `src/main.ts`. Call `validateAllRooms` before any rendering; halt with error message on failure. Instantiate `RunStateManager`, `RoomEngine`, `HTMLRenderer`. Attach click/touchend handlers on door buttons. Attach keydown handler: A/B/C select a door, Enter confirms, Escape cancels. Attach "Play Again" button to `resetRun()`. Subscribe `HTMLRenderer.render` to RunStateManager state changes.
    - _Requirements: 2.1, 2.3, 2.4, 2.5, 8.3_
  - [x] 7.2 Write integration tests for Milestone 1
    - File: `src/main.test.ts`. Simulate full correct run through lobby → run-summary. Simulate wrong guess → atmospheric detail changes, clues preserved. Simulate confirmation cancel → loop count unchanged. Simulate A/B/C keyboard input.
    - _Requirements: 2.1, 2.3, 2.4, 4.1, 4.3_

- [x] 8. Checkpoint — Lobby room playable end-to-end
  - Run `vitest --run` and confirm all tests pass. Manually verify: notice visible, three door buttons accessible via touch and keyboard, confirmation modal works, wrong-door loop increments counter and changes atmospheric detail, correct door (C) shows run-summary. Ask user before proceeding.

- [x] 9. Author Room 2 — The Security Desk
  - [x] 9.1 Create src/rooms/security-desk.ts
    - Full RoomDefinition: wall notice clue, two intercom transcript clues, TruthCountEvaluator params (two statements with evaluate functions, requiredTrueCount: 1), four atmospheric detail strings, door descriptions, solution explanation.
    - _Requirements: 9.5, 9.6, 9.7, 9.8_

- [x] 10. Author Room 3 — The Stairwell
  - [x] 10.1 Create src/rooms/stairwell.ts
    - Full RoomDefinition: floor-map clue with altText, maintenance notice clue, RouteEvaluator params (routes for A/B/C with closed flag and destinations, exitDestination: 'street'), four atmospheric detail strings, door descriptions, solution explanation.
    - _Requirements: 9.9, 9.10, 9.11, 9.12, 9.13_

- [x] 11. Expand ROOM_CATALOGUE and wire all rooms
  - [x] 11.1 Update catalogue.ts to include all three rooms
    - Import security-desk and stairwell rooms. Update `ROOM_CATALOGUE` to include all three rooms in order: lobby, security-desk, stairwell. `validateAllRooms` already runs at module load — adding rooms automatically validates them.
    - _Requirements: 8.1, 8.2, 9.1_
  - [x] 11.2 Verify multi-room transitions and altText rendering
    - Verify `RunStateManager.completeTransition` advances through all three rooms correctly and transitions to `run-summary` after the stairwell. Update `HTMLRenderer` to render the altText for the floor-map clue alongside its label.
    - _Requirements: 3.1, 3.2, 1.2, 10.5_

- [x] 12. Checkpoint — All three rooms playable end-to-end
  - Run `vitest --run`. Manually verify: each room's clues visible, correct doors (Lobby C, Security Desk B, Stairwell C) advance to next room, wrong doors loop with atmospheric change, run-summary shows total loops and spoiler-free string. Ask user before proceeding.

- [x] 13. Implement WebGLRenderer
  - [x] 13.1 Create WebGLRenderer with Three.js scene
    - Create `src/renderer/webgl.ts` implementing `WebGLRenderer`. In `init(container)`: attempt `webgl2` then `webgl` context; return false if null. Set up Three.js WebGLRenderer, Scene, fixed PerspectiveCamera. Create three BoxGeometry doors per room, spaced on X axis. HTML door buttons overlay the geometry via CSS absolute positioning.
    - _Requirements: 11.1, 11.3, 11.4, 11.6_
  - [x] 13.2 Implement door transition animations
    - `playDoorTransition(door, outcome)`: correct door rotates to 90° on Y axis; wrong door rotates to 45° and returns to 0°. Check `prefers-reduced-motion` and skip animation if active.
    - _Requirements: 11.2, 11.5_
  - [x] 13.3 Integrate WebGLRenderer into main.ts
    - After constructing HTMLRenderer, attempt `webGLRenderer.init(container)` in a try/catch. If false or throws, skip WebGL. On success, subscribe `playDoorTransition` to GameController door-selection events. On reset, restore all doors to idle state.
    - _Requirements: 11.1, 11.3, 11.6_
  - [x] 13.4 Write integration test for WebGL fallback
    - Mock `HTMLCanvasElement.prototype.getContext` to return null. Assert `WebGLRenderer.init()` returns false. Assert HTMLRenderer still renders all three door buttons accessible. File: `src/renderer/webgl.test.ts`.
    - _Requirements: 11.3, 11.6_

- [x] 14. Checkpoint — Three.js scene renders in WebGL-capable browser
  - Verify WebGL scene visible alongside HTML puzzle. Verify graceful fallback with WebGL disabled. Verify reduced motion skips animations. Ask user before proceeding.

- [x] 15. Implement DailyRunService
  - [x] 15.1 Create DailyRunService
    - Create `src/services/daily-run.ts`. Define `RunManifest` as an array of `{id: string, rooms: string[]}`. Implement `getPuzzleIndexForTimestamp(ts, length)` using `Math.floor(ts / 86_400_000) % length`. Implement `getRunForToday(manifest)` using `Date.now()`. Include a 'sample' run always available.
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5_
  - [x] 15.2 Write property tests for DailyRunService
    - File: `src/services/daily-run.test.ts`. Property: for any non-negative timestamp and manifest length ≥ 1, returned index is in [0, length). Comment: `// Feature: please-use-another-exit, Property 7: DailyRunService index always in bounds`.
    - _Requirements: 12.2, 12.4_

- [x] 16. Implement share string and clipboard
  - [x] 16.1 Implement spoiler-free share string generation
    - Implement share string generation in `RunStateManager`. Build the string from `attemptHistory`: group by room, encode wrong guesses as 🚪, correct guess as ✅, separate rooms with a space.
    - _Requirements: 5.3_
  - [x] 16.2 Wire clipboard copy in HTMLRenderer
    - On run-summary share button click: attempt `navigator.clipboard.writeText`; on failure, show a text fallback the player can copy manually.
    - _Requirements: 5.5_

- [ ] 17. Final checkpoint
  - Run `vitest --run`. Verify daily run selects consistent puzzle for a given date. Verify share string is spoiler-free. Verify clipboard copy works or degrades gracefully. Ask user to confirm spec is complete.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation at each milestone boundary
- Property tests validate universal correctness properties; unit tests validate specific examples and edge cases
- Milestone 1: Tasks 1–8 (Lobby only)
- Milestone 2: Tasks 9–12 (all three rooms)
- Milestone 3: Tasks 13–14 (Three.js atmosphere)
- Milestone 4: Tasks 15–17 (daily run and sharing)

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2"] },
    { "id": 1, "tasks": ["2.1", "2.2"] },
    { "id": 2, "tasks": ["2.3", "3.1"] },
    { "id": 3, "tasks": ["3.2", "4.1"] },
    { "id": 4, "tasks": ["4.2"] },
    { "id": 5, "tasks": ["5.1"] },
    { "id": 6, "tasks": ["5.2", "6.1"] },
    { "id": 7, "tasks": ["6.2", "7.1"] },
    { "id": 8, "tasks": ["7.2"] },
    { "id": 9, "tasks": ["8"] },
    { "id": 10, "tasks": ["9.1", "10.1"] },
    { "id": 11, "tasks": ["11.1"] },
    { "id": 12, "tasks": ["11.2"] },
    { "id": 13, "tasks": ["12"] },
    { "id": 14, "tasks": ["13.1"] },
    { "id": 15, "tasks": ["13.2", "13.3"] },
    { "id": 16, "tasks": ["13.4", "14"] },
    { "id": 17, "tasks": ["15.1", "16.1"] },
    { "id": 18, "tasks": ["15.2", "16.2"] },
    { "id": 19, "tasks": ["17"] }
  ]
}
```
