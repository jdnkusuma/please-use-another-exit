# Design Document

## Overview

Please Use Another Exit is a three-room mobile-first browser escape game. The player solves one puzzle per room to advance. Rooms are defined as typed data; two evaluators (TruthCountEvaluator, RouteEvaluator) handle all initial puzzle types. A shared room interface handles clue inspection, door selection, confirmation, loop tracking, and room advancement. The WebGL_Layer is optional; the HTML_Layer is always fully playable.

## Architecture

```mermaid
graph TD
    index.html --> main.ts
    main.ts --> GameController
    GameController --> RoomEngine
    GameController --> RunStateManager
    GameController --> HTMLRenderer
    GameController --> WebGLRenderer
    HTMLRenderer --> DOM/CSS
    WebGLRenderer -->|WebGL unavailable| DOM/CSS
    RoomEngine --> TruthCountEvaluator
    RoomEngine --> RouteEvaluator
    RoomEngine --> validateRoom
    RoomEngine --> RoomCatalogue
```

## Components and Interfaces

### GameController

Owns RunState, dispatches to RoomEngine for evaluation, and calls renderers. Implements:
- `start()` — initializes RunState and renders the first room
- `selectDoor(door: DoorId)` — transitions phase from `clue-inspect` to `confirm`
- `confirmDoor()` — evaluates the selected door and transitions to `transitioning`
- `cancelConfirmation()` — returns phase to `clue-inspect`
- `resetRun()` — resets RunState to initial and re-renders Room 1

### RunStateManager

Manages RunState. Tracks current room index, per-room loop counts, attempt history (list of `{roomId, door, correct}` entries), and phase. Phases: `clue-inspect`, `confirm`, `transitioning`, `run-summary`.

Methods:
- `selectDoor(door)` → transitions to `confirm` phase
- `confirmDoor(room, evaluator)` → evaluates, transitions to `transitioning(correct|wrong)`
- `cancelConfirmation()` → returns to `clue-inspect`
- `completeTransition()` → advances room or transitions to `run-summary`; on wrong, increments loop count
- `resetRun()` → resets to initial state
- `getCurrentAtmosphericDetail(room)` → returns `room.atmosphericDetails[loopCount]` clamped to array length

### RoomEngine

Pure module with no side effects. Implements:
- `evaluateDoor(room, door)` — dispatches to the room's evaluator by `room.evaluatorType`
- `validateRoom(room)` — iterates all three doors and returns `{valid: boolean, correctDoor: DoorId, error?: string}`
- `validateAllRooms(catalogue)` — calls `validateRoom` on every room in the catalogue

### HTMLRenderer

Reads RunState and renders the DOM. Called after every state change. Responsible for rendering: room title, clues panel, door buttons, confirmation modal, loop counter, wrong-door banner, run-summary screen, and error screen.

### WebGLRenderer

Optional. `init(container): boolean` — attempts `webgl2` then `webgl` context; returns false if null. Sets up Three.js WebGLRenderer, Scene, and a fixed PerspectiveCamera. Creates three BoxGeometry doors per room spaced on the X axis. HTML door buttons overlay the geometry via CSS absolute positioning. `playDoorTransition(door, outcome)` — animates door open; respects `prefers-reduced-motion` and falls back silently if WebGL is unavailable.

### TruthCountEvaluator

`evaluate(params: TruthCountParams, candidate: DoorId): boolean`

Counts how many statement functions in `params.statements` return true for `candidate`. Returns true if and only if that count equals `params.requiredTrueCount`.

### RouteEvaluator

`evaluate(params: RouteParams, candidate: DoorId): boolean`

Returns true if and only if `params.routes[candidate].closed !== true && params.routes[candidate].destination === params.exitDestination`.

## Data Models

```typescript
type DoorId = 'A' | 'B' | 'C';
type EvaluatorType = 'truth-count' | 'route';

interface Clue {
  id: string;
  label: string;
  content: string;       // always readable as plain text
  altText?: string;      // for map/diagram clues
}

interface DoorOption {
  label: DoorId;
  description: string;
}

interface TruthCountParams {
  statements: Array<{ text: string; evaluate: (c: DoorId) => boolean }>;
  requiredTrueCount: number;
}

interface RouteParams {
  routes: Record<DoorId, { description: string; destination: string; closed?: boolean }>;
  exitDestination: string;
}

type EvaluatorParams = TruthCountParams | RouteParams;

interface RoomDefinition {
  id: string;
  title: string;
  theme: string;
  clues: Clue[];
  doors: Record<DoorId, DoorOption>;
  evaluatorType: EvaluatorType;
  evaluatorParams: EvaluatorParams;
  solutionExplanation: string;
  atmosphericDetails: string[];  // index 0 = first visit, 1 = after first wrong, etc.
}

interface AttemptRecord {
  roomId: string;
  door: DoorId;
  correct: boolean;
}

type RunPhase =
  | { kind: 'clue-inspect' }
  | { kind: 'confirm'; door: DoorId }
  | { kind: 'transitioning'; door: DoorId; outcome: 'correct' | 'wrong' }
  | { kind: 'run-summary' };

interface RunState {
  phase: RunPhase;
  roomIndex: number;
  loopCounts: Record<string, number>;   // roomId → loop count
  attemptHistory: AttemptRecord[];
}
```

## State Machine

Phases and transitions:

- `clue-inspect` → `confirm` : player selects a door
- `confirm` → `clue-inspect` : player cancels
- `confirm` → `transitioning(correct)` : player confirms, evaluator returns true
- `confirm` → `transitioning(wrong)` : player confirms, evaluator returns false
- `transitioning(correct)` → `clue-inspect` (next room) : transition ends, more rooms remain
- `transitioning(correct)` → `run-summary` : transition ends, was final room
- `transitioning(wrong)` → `clue-inspect` (same room, loop incremented, atmospheric detail changed) : transition ends

```mermaid
stateDiagram-v2
    [*] --> clue-inspect : start()
    clue-inspect --> confirm : selectDoor(door)
    confirm --> clue-inspect : cancelConfirmation()
    confirm --> transitioning_correct : confirmDoor() [evaluator = true]
    confirm --> transitioning_wrong : confirmDoor() [evaluator = false]
    transitioning_correct --> clue-inspect : completeTransition() [rooms remain]
    transitioning_correct --> run-summary : completeTransition() [final room]
    transitioning_wrong --> clue-inspect : completeTransition() [loop++, detail changes]
    run-summary --> clue-inspect : resetRun()
```

## Authored Rooms

### Room 1 — The Lobby

```typescript
{
  id: 'lobby',
  title: 'The Lobby',
  theme: 'lobby',
  clues: [
    { id: 'notice', label: 'Wall Notice', content: 'Exactly one of the three door signs is telling the truth.' },
    { id: 'sign-a', label: 'Door A', content: 'The exit is behind Door B.' },
    { id: 'sign-b', label: 'Door B', content: 'The exit is not behind Door C.' },
    { id: 'sign-c', label: 'Door C', content: 'The exit is not behind Door B.' },
  ],
  doors: {
    A: { label: 'A', description: 'A plain door with a printed sign.' },
    B: { label: 'B', description: 'A door with a smudged sign.' },
    C: { label: 'C', description: 'A door with a hand-written sign.' },
  },
  evaluatorType: 'truth-count',
  evaluatorParams: {
    statements: [
      { text: 'The exit is behind Door B.',    evaluate: (c) => c === 'B' },
      { text: 'The exit is not behind Door C.', evaluate: (c) => c !== 'C' },
      { text: 'The exit is not behind Door B.', evaluate: (c) => c !== 'B' },
    ],
    requiredTrueCount: 1,
  },
  solutionExplanation: 'Only Sign C is true when Door C is the exit (Sign C: "not behind B" is true; Sign A and Sign B are both false). Door C is correct.',
  atmosphericDetails: [
    'The clock on the wall reads 9:14.',
    'The clock on the wall reads 8:47.',
    'The clock on the wall reads 11:02.',
    'The clock has stopped.',
  ],
}
```

Truth table for Room 1:

| Candidate | Sign A | Sign B | Sign C | Count |
|-----------|--------|--------|--------|-------|
| A | false | true | true | 2 |
| B | true | true | false | 2 |
| C | false | false | true | 1 ✓ |

### Room 2 — The Security Desk

```typescript
{
  id: 'security-desk',
  title: 'The Security Desk',
  theme: 'security',
  clues: [
    { id: 'notice', label: 'Wall Notice', content: 'Exactly one intercom statement is true.' },
    { id: 'transcript-1', label: 'Intercom Statement 1', content: 'The way forward is through A.' },
    { id: 'transcript-2', label: 'Intercom Statement 2', content: 'The way forward is through A or B.' },
  ],
  doors: {
    A: { label: 'A', description: 'A heavy fire door.' },
    B: { label: 'B', description: 'A corridor marked with a faded exit sign.' },
    C: { label: 'C', description: 'A door to a service area.' },
  },
  evaluatorType: 'truth-count',
  evaluatorParams: {
    statements: [
      { text: 'The way forward is through A.',      evaluate: (c) => c === 'A' },
      { text: 'The way forward is through A or B.', evaluate: (c) => c === 'A' || c === 'B' },
    ],
    requiredTrueCount: 1,
  },
  solutionExplanation: 'When Door B is the exit: Statement 1 ("through A") is false, Statement 2 ("through A or B") is true. Exactly one statement is true. Door B is correct.',
  atmosphericDetails: [
    'The intercom light is green.',
    'The intercom light is amber.',
    'The intercom light is red.',
    'The intercom light is off.',
  ],
}
```

Truth table for Room 2:

| Candidate | S1 | S2 | Count |
|-----------|----|----|-------|
| A | true | true | 2 |
| B | false | true | 1 ✓ |
| C | false | false | 0 |

### Room 3 — The Stairwell

```typescript
{
  id: 'stairwell',
  title: 'The Stairwell',
  theme: 'stairwell',
  clues: [
    {
      id: 'floor-map',
      label: 'Floor Map',
      content: '[Floor map diagram]',
      altText: 'A simple floor map. Door A leads north to the stairwell. Door B leads down to the basement. Door C leads east through a service passage to the street.',
    },
    { id: 'maintenance-notice', label: 'Maintenance Notice', content: 'North stair closed for maintenance.' },
  ],
  doors: {
    A: { label: 'A', description: 'Leads to the north stair.' },
    B: { label: 'B', description: 'Leads down to the basement.' },
    C: { label: 'C', description: 'Leads through the service passage.' },
  },
  evaluatorType: 'route',
  evaluatorParams: {
    routes: {
      A: { description: 'North stair', destination: 'north-stair', closed: true },
      B: { description: 'Basement',    destination: 'basement',    closed: false },
      C: { description: 'Service passage → street', destination: 'street', closed: false },
    },
    exitDestination: 'street',
  },
  solutionExplanation: 'Door A leads to the closed north stair. Door B leads to the basement, not the street. Door C leads through the open service passage to the street. Door C is correct.',
  atmosphericDetails: [
    'A distant door echoes shut.',
    'The echo comes again, closer.',
    'Silence.',
    'The lights flicker once.',
  ],
}
```

RouteEvaluator truth table for Room 3:

| Candidate | Route | Closed? | Destination | Correct? |
|-----------|-------|---------|-------------|---------|
| A | North stair | true | north-stair | false |
| B | Basement | false | basement | false |
| C | Service passage | false | street | true ✓ |

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Every authored room has exactly one correct door

For every room in RoomCatalogue and all doors d ∈ {A, B, C}: exactly one d satisfies `evaluateDoor(room, d) === true`. Encoded as `validateAllRooms` called at startup.

**Validates: Requirements 8.1, 8.2**

### Property 2: `validateRoom` derives the correct door consistently

For any room r: the door returned by `validateRoom(r).correctDoor` satisfies `evaluateDoor(r, door) === true`, and all other doors return false.

**Validates: Requirements 8.4**

### Property 3: Run reset returns canonical initial state

For any RunState reachable during play: `resetRun()` produces RunState where `roomIndex === 0`, all loop counts are 0, attemptHistory is empty, and `phase.kind === 'clue-inspect'`.

**Validates: Requirements 5.4**

### Property 4: Loop count increments exactly once per wrong selection

For any initial loop count n for a room and k consecutive wrong selections in that room: the loop count after all k selections equals n + k.

**Validates: Requirements 4.1**

### Property 5: RouteEvaluator returns true for exactly one door per valid route config

For any RouteParams where exactly one door has `closed !== true && destination === exitDestination`: `RouteEvaluator.evaluate` returns true for that door and false for all others.

**Validates: Requirements 7.2, 8.2**

### Property 6: TruthCountEvaluator returns true iff count matches requiredTrueCount

For any TruthCountParams and candidate d: `TruthCountEvaluator.evaluate` returns true if and only if the count of true statements equals `requiredTrueCount`.

**Validates: Requirements 7.1**

## Error Handling

| Scenario | Handling |
|----------|----------|
| `validateAllRooms` fails | Throws at startup; `main.ts` renders error screen and halts |
| WebGL context creation fails | `WebGLRenderer.init()` returns false; GameController skips WebGL |
| Door selected during transition | Input ignored until phase is `clue-inspect` |
| RouteParams has zero open routes to exitDestination | `validateRoom` throws descriptive error at startup |
| RoomCatalogue is empty | `validateAllRooms` throws before any rendering |

## Testing Strategy

Library: `fast-check` for property tests, `vitest` for all tests. Minimum 100 iterations per property test. Each property test references its property with a comment: `// Feature: please-use-another-exit, Property N: <text>`

**Unit tests:**
- TruthCountEvaluator: all 9 sign/candidate combinations for Rooms 1 and 2.
- RouteEvaluator: all 3 routes for Room 3.
- validateRoom: all three authored rooms.
- RunStateManager: every phase transition.
- HTMLRenderer: each RunPhase variant — DOM visibility and content.

**Property tests:**
- Property 1: validateAllRooms for ROOM_CATALOGUE.
- Property 2: validateRoom derived door consistency.
- Property 3: resetRun idempotence with generated RunState values.
- Property 4: loop count monotonicity with generated wrong-selection sequences.
- Property 5: RouteEvaluator correctness with generated RouteParams.
- Property 6: TruthCountEvaluator correctness with generated TruthCountParams.

**Integration tests:**
- Full three-room run: correct doors all three rooms → RunSummary.
- Wrong guess loop: wrong door, atmospheric detail changes, clues preserved.
- Confirmation cancel: cancel confirmation, loop count unchanged.
- WebGL fallback: mock getContext null, HTML_Layer fully functional.
- Keyboard navigation: A/B/C keys trigger confirmation, Enter/Escape confirm/cancel.
- Touch input: touchend on door buttons.
