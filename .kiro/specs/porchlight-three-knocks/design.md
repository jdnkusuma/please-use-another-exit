# Design Document

## Overview

This design implements `requirements.md` in this folder on top of the finished Porchlight code in `src/porchlight/`. It adds four things and leaves the house, the responsive composition, the engine and the daily generator plan in place.

1. **Plate model.** A pure module derives, for every numbered Brick (Plate), the count of Candles on its four orthogonal neighbours, the Sockets, the Latch and the Seal state. Window illumination stays in `computeState`. The two readings never feed each other.
2. **Progress readout and Lit_Unfinished_State.** A pure function turns the Board and the Candles into the one-line readout and a `phase` of `building`, `litUnfinished` or `victory`.
3. **Attempt record.** One reducer owns `{ attempt, outcome }`. The Judge decides whether a placement is a Contradiction. The reducer turns Costly_Actions into Knocks. Save, Door_Marks, Visitor_Pose, result and share text all read the same record.
4. **Door-handle performances.** The win (handle depresses once from outside, bolt holds) and the loss (handle turns from inside) are scene states with a short animated transition each. Their final still poses carry the same information with the sound off and Reduced_Motion on.

### Findings from the current code

- `core/engine.ts` already computes a per-clue `count`, `satisfied` and `exceeded` from Candles only, and a separate `lit` grid. The separation the requirements ask for already exists in the engine. What is missing is the *presentation* (sockets, latch, readout) and a Plate-level adjacency list for inspection.
- `computeState().solved` equals Victory in Requirement 3.9 (all lit, all clues exact, no conflicts). Victory reuses it.
- `core/save.ts` is v1 only (`porchlight:v1`, no board ID, no marks). v2 is a new module and v1 stays read-only for Legacy_Runs.
- The engine's `toggle` is permissive and its tests (Properties 1 to 5 and 16 of the finished spec) stay valid. The new Judge calls `computeState` and does not change it.
- No v2 code exists yet, so v2 has no migration burden from earlier drafts. Only v1 (finished spec) must be read.
- The Reference_Board has no fully-lit-but-unfinished state with no Overfilled_Plate (checked by enumerating its 2^N subsets once while writing this design). The socket-appearance checks therefore use a purpose-built fixture board (Illustration A of the requirements), which is kept for how the Sockets look and is not used to test recovery.
- In a scored board with no Conflict, every empty Window in the Lit_Unfinished_State is Lit by a Candle that sees it, so a Candle placed on any empty Window is a Conflict. This follows from the rules alone. It is why the caption can say "An existing candle needs to move." without reading the solution.
- A second fixture, the Recovery_Board `...../....3/..1../...../..0..` (Requirement 22.21), has a unique solution and a reachable Lit_Unfinished_State that one confirmed Snuff and legal placements resolve. Before writing this design, the board was searched outside the project and checked with the project's own `countSolutions` (result 1) and `computeState` (position P: all Windows Lit, no Conflict, not solved; after Snuff (0,2) and place (0,4): solved). The implementation re-verifies it in code.

### Decisions

| Decision | Choice | Reason |
|---|---|---|
| Where the attempt counter lives | One pure reducer in `core/run.ts`. State is `RunState`. | One source of truth. UI, save, share and scene read it. Nothing else counts. |
| Stored fields | `attempt` and `outcome` only | Spent marks, Grade and Visitor_Pose are derived, so they cannot disagree with the record. |
| Judge | Pure function over `computeState` | Reuses engine rules. Has no import path to the solver or board solution. |
| Plate state | Derived on every render from `(board, candles)` | A candle on a distant window cannot change it. Nothing is cached that can go stale. |
| Input de-bounce | A small `GestureGate` in the UI plus the reducer's own "one action, at most one Knock" rule | One physical gesture yields one action. The reducer cannot spend two Knocks from one action. |
| Visual effects | Event list returned by the reducer, played by `ui/` | Pure logic is testable without a DOM. The scene never decides game state. |
| Plates are controls | Each Plate is a `<button>` with an `aria-label` | Touch, keyboard and screen readers all reach Plate_Inspection with no hover. |
| Lit-unfinished caption | `inspectCaption(plate, phase)` adds a fixed second sentence for an open Plate when `phase === 'litUnfinished'` | The sentence is a consequence of the rules (every empty Window is Lit, so placement conflicts). It names no Window and no Candle, and the outline is the same neutral style in every state, so it cannot read as a recommended move. |
| Snuff label by attempt | `snuffLabel(record)` returns "Snuff candle · costs 1 attempt" for `attempt` 1 and 2 and "Snuff candle · ends this night." for `attempt` 3 | Derived from the single Attempt_Record. The accessible name equals the visible label. |
| Recovery_Board | A data module with the board text, the move script and a verification test | The recovery path is checked through the real reducer and the real controls, not only described. |
| One input path | `ui/controller.ts` is the only code that turns taps, clicks and keys into `Action`s, for the Reference_Board, Recovery_Board and daily routes | A browser test of any route exercises the same handling as the others. |
| Practice completion | `computeState().solved` after "Finish in practice" | Counts Conflicts, so a practice board with a Conflict cannot show completion. |

## Architecture

```mermaid
flowchart LR
  subgraph core [core/ pure, no DOM]
    B[board.ts] --> E[engine.ts computeState]
    E --> P[plates.ts derivePlates, progress]
    E --> J[judge.ts judgePlacement]
    P --> R[run.ts step reducer]
    J --> R
    R --> V[visitor.ts visitorPose]
    R --> S[run-save.ts v2 save]
    R --> SH[share.ts]
    L1[save.ts v1 read] --> LG[Legacy_Run]
  end
  subgraph ui [ui/ DOM, audio, motion]
    G[gesture-gate.ts] --> R
    R --> EV[events]
    EV --> FX[fx.ts and wave.ts]
    EV --> SC[scene.ts Visitor_Layers]
    P --> PV[plate-view.ts]
    V --> SC
    R --> DM[door-marks.ts]
    P --> RO[readout.ts]
    PV --> IN[inspect.ts]
  end
```

The reducer is the only writer of `RunState`. The UI sends `Action` values through the `GestureGate`, receives the new state and a list of `GameEvent` values, saves the state, and then plays the events. The save happens before any animation (Requirement 6.14).

### Files

| File | New or changed | Purpose |
|---|---|---|
| `core/plates.ts` | new | `derivePlates`, `progress`, adjacency |
| `core/judge.ts` | new | `judgePlacement`, `judgeSnuff` |
| `core/run.ts` | new | `RunState`, `Action`, `GameEvent`, `step`, `grade`, `spentMarks`, `attemptLabel` |
| `core/visitor.ts` | new | `visitorPose` |
| `core/run-save.ts` | new | v2 schema, `serializeRun`, `deserializeRun`, `loadRun`, `writeRun`, `legacyFromV1` |
| `core/share.ts` | changed | new one-line format |
| `data/recovery-board.ts` | new | Recovery_Board text, Board_ID `recovery`, the verified move script |
| `core/save.ts` | unchanged | v1 reader and writer for Legacy_Runs |
| `ui/gesture-gate.ts` | new | one physical gesture → at most one `Action` |
| `ui/plate-view.ts` | new | sockets, latch, zero glyph, state classes |
| `ui/readout.ts` | new | Progress_Readout and the `litUnfinished` flourish |
| `ui/inspect.ts` | new | Plate_Inspection outline and Caption_Slot, including the lit-unfinished second sentence |
| `ui/controller.ts` | new | shared input path: Window taps, clicks and keys, the gesture gate, the reducer, save, events |
| `ui/pencil.ts` | new | Pencil toggle, visible marks, `P` shortcut, keyboard state |
| `ui/snuff.ts` | new | anchored Snuff_Confirmation, free cancel, focus return, label by attempt |
| `ui/result.ts` | new | result block, share text, "Finish in practice", practice completion message |
| `ui/door-marks.ts` | new | three marks on the door hardware, `Attempt N of 3` |
| `ui/scene.ts` | new | Visitor_Layers from `VisitorPose`, transitions, door-handle performances |
| `ui/audio.ts`, `ui/fx.ts`, `ui/view.ts`, `ui/help.ts`, `main.ts`, `porchlight.css` | changed | wire the above, new cues, new Help text |

## Components and Interfaces

### Plate model (`core/plates.ts`)

Adjacent candle count and illumination are two derived values. Both come from `(board, candles)`. Neither is an input to the other.

```ts
export interface PlateState {
  key: string;                // "r,c"
  pos: Pos;
  target: number;             // engraved numeral, 0..4
  adjacent: Pos[];            // playable orthogonal neighbours only (Requirement 2.13)
  candleCount: number;        // Candles on `adjacent`. Never reads lit.
  filledSockets: number;      // min(candleCount, target)
  hollowSockets: number;      // target - filledSockets (0 for a Zero_Plate)
  latched: boolean;           // candleCount === target
  overfilled: boolean;        // candleCount > target
}

export function adjacentWindows(b: Board, p: Pos): Pos[];
export function derivePlates(b: Board, candles: ReadonlySet<string>): PlateState[];
```

`derivePlates` iterates the four orthogonal neighbours of each numbered Brick, keeps those that `isWindow`, and counts how many are in `candles`. It never touches `computeState().lit`. A test compares `derivePlates` with `computeState().clues` so the two stay in agreement (`count`, `satisfied`, `exceeded`).

Visual states per Plate (Requirement 2.9, shape and silhouette first, color second):

| State | Sockets | Latch | Silhouette |
|---|---|---|---|
| Open, count < target | `candleCount` brass discs and the rest hollow rings | raised: bar lifted at about 35° from the plate | ring row, bar angled up |
| Latched, count = target (target ≥ 1) | all brass discs | closed: bar flat across the plate and a small bolt head | disc row, bar flat |
| Zero_Plate | none | closed from the first frame | numeral drawn as a 0 inside a ring, bar flat |
| Overfilled (transient, shown only inside the contradiction display) | one disc more than sockets, drawn as a cracked disc outside the socket row | raised | cracked disc and a cross mark, not color alone |

The numeral is engraved text with constant position, size and weight across all four states. Sockets sit in a row under the numeral. Latch and sockets never overlap the numeral. The Zero_Glyph is the numeral 0 inside a ring, drawn so it cannot be read as the letter O. Plate faces use at least 4.5:1 contrast between numeral and face.

Plates are rendered as `<button class="plate">` with `aria-label="Seal {target}, row {r+1} column {c+1}: {n} of {t} candle(s) beside this seal."`. The button is 44×44 CSS px or larger at 320×568 because a Plate occupies one board cell. The Latch and Sockets are SVG inside the button, so no extra hit target is added.

### Progress readout (`core/plates.ts`)

```ts
export type Phase = 'building' | 'litUnfinished' | 'victory';

export interface Progress {
  litWindows: number;        // L
  windows: number;           // W
  sealsFinished: number;     // S
  plates: number;            // P
  openSeals: number;         // P - S
  phase: Phase;
  text: string;
}

export function progress(b: Board, candles: ReadonlySet<string>): Progress;
```

Derivation, using `computeState` for `lit` and `solved` and `derivePlates` for seals:

- `L` is the count of `true` cells in `lit`. `W` is the count of Windows. `S` is the count of Plates with `latched`. `P` is the count of Plates.
- `phase = 'victory'` iff `computeState().solved`. This is "every Window Lit, every clue exact, no Conflict" and equals `L === W && S === P && no conflicts`.
- `phase = 'litUnfinished'` iff `L === W && S < P && not victory`. Because accepted boards hold no Conflict, this is `L === W && S < P`.
- Otherwise `phase = 'building'`.
- `text` is `Windows ${L}/${W} · Seals ${S}/${P}` in `building`. In `litUnfinished` it is `All windows lit · ${K} seal open` for K = 1 and `All windows lit · ${K} seals open` otherwise. In `victory` it is the numeric form (the result takes over after the ending beats).

`readout.ts` renders `text` into one `<p class="readout">` with `white-space: nowrap`. The line's `font-size` is chosen so the longest string, "All windows lit · 3 seals open" and "Windows 24/24 · Seals 12/12", fits 288 px (320 minus padding) without truncation. The element is not a live region. A separate polite live region announces "All windows lit. K seal(s) open." once when `litUnfinished` is entered (Requirement 3.11).

Entering `litUnfinished` raises a `litUnfinished` event. For each open Plate, `plate-view.ts` plays one tick: the Latch bar moves 4° up and back, then settles raised, within 600 ms (transform only). With Reduced_Motion there is no tick, and the raised-Latch silhouette is simply the steady state. No timer is started and no Window is named (Requirements 3.6 and 3.7).

### Plate inspection (`ui/inspect.ts`)

```ts
export function inspectCaption(p: PlateState, phase: Phase): string;
// building / victory, or a finished Plate:  "2 of 3 candles beside this seal."
// litUnfinished and an open Plate:          "2 of 3 candles beside this seal. An existing candle needs to move."
export function inspectTargets(p: PlateState): Pos[];     // exactly p.adjacent
```

Interaction:

- **Touch and mouse.** The Plate button handles `click`. On activation: `outlineSet(p.adjacent)`, write `inspectCaption(p)` to the Caption_Slot, and send the same text to the polite live region. Start a 3000 ms timer that clears both. Any later Gesture on a different control, Escape or `blur` clears them early. There is no `:hover` styling that carries the information.
- **Keyboard.** On `focus` of a Plate the same outline and caption show and the timer is not started. They persist until `blur` or Escape (Requirement 4.7). Enter and Space activate the same path as a tap.
- **Outline.** Each outlined Window receives a `data-inspected` attribute and one uniform dashed outline. Occupied, lit and marked Windows are outlined in the same way, so the outline never differs between candidate Windows. Windows that are not adjacent are not touched.
- **Caption wording.** `N of T candles beside this seal.` with `candle` for T = 1. While `phase === 'litUnfinished'`, an open Plate (`candleCount < target`) adds the fixed sentence ` An existing candle needs to move.` with the real N and T substituted, for example "2 of 3 candles beside this seal. An existing candle needs to move." A finished Plate in that phase shows only the first sentence. The caption names no Window and no Candle and ranks nothing. The second sentence is a rule consequence: with no Conflict, every empty Window is Lit by a Candle that sees it, so a placement there is a Contradiction. It does not read the solution.
- **Neutral outline.** The outline is one static dashed style for every state, including the Lit_Unfinished_State. It has no animation, glow, arrow or emphasis on one Window. It tells the player which Windows the Seal counts and nothing else.
- **Screen readers.** In the Lit_Unfinished_State the accessible name of each open Plate ends with the same two sentences, for example "Seal 3, row 2 column 5: 2 of 3 candles beside this seal. An existing candle needs to move." The polite live region announces the same two sentences on activation. The name is rebuilt from `PlateState` and `phase` after every state change.
- **Layout.** The Caption_Slot is a reserved line below the readout. It has the same height empty or full, so nothing shifts (Requirement 4.13).
- **State.** `inspect.ts` holds only view state (which Plate is inspected). It never calls the reducer, so no attempt can be spent and nothing is saved.
- **Interplay.** Tapping a Plate closes an open Snuff_Confirmation without cost. Pencil_Mode does not affect the Plate. The lost, pre-practice state does not disable it.
- **Screen readers.** The accessible name of every Plate is rebuilt from `PlateState` after each state change, so the count is always current. The polite live region announces the caption on activation. A screen reader user hears the same count a sighted user reads.

### Judge (`core/judge.ts`)

```ts
export interface Sightline { a: Pos; b: Pos }
export interface Judgement {
  accepted: boolean;
  sightlines: Sightline[];        // from the new candle to each candle that sees it
  overfilled: Pos[];              // Plates that exceed their target because of the new candle
  next: Set<string>;              // the candle set if accepted, else the unchanged set
}

export function judgePlacement(b: Board, candles: ReadonlySet<string>, p: Pos): Judgement;
```

`judgePlacement` adds `p` to a copy of `candles`, calls `computeState`, and collects the sightlines that include `p` and the Plates in `clues` with `exceeded`. It is accepted iff both lists are empty. The module imports only `board`, `engine` and `plates`. It has no import of `solver`, no Board solution and no `countSolutions`. A static test asserts that `judge.ts` and `run.ts` contain no import path to `solver` or to the Calendar data (Requirement 5.2).

Because every accepted board has no Conflict and no Overfilled_Plate, any violation in the resulting set involves the new Candle. The Judge therefore needs no history. One rejected placement yields one `Judgement` even when it breaks several rules, and the reducer causes one Knock for it (Requirement 5.3, 5.6).

### Attempt record and reducer (`core/run.ts`)

```ts
export type Outcome = 'playing' | 'escaped' | 'lost';
export interface AttemptRecord { attempt: 1 | 2 | 3; outcome: Outcome }

export interface RunState {
  boardId: string;
  candles: ReadonlySet<string>;
  marks: ReadonlySet<string>;
  record: AttemptRecord;         // the ONLY attempt counter
  practice: boolean;             // only true when record.outcome === 'lost'
}

export type Action =
  | { t: 'place'; pos: Pos }                // light an empty Window (pencil off)
  | { t: 'snuff'; pos: Pos }                // the confirmed Snuff
  | { t: 'pencil'; pos: Pos }               // toggle a Pencil_Mark (pencil on)
  | { t: 'startPractice' };

export type GameEvent =
  | { t: 'placed'; pos: Pos }
  | { t: 'rejected'; pos: Pos; sightlines: Sightline[]; overfilled: Pos[] }
  | { t: 'snuffed'; pos: Pos }
  | { t: 'knock'; n: 1 | 2 | 3 }                       // the audiovisual event
  | { t: 'plateLatched'; key: string }
  | { t: 'plateUnlatched'; key: string }
  | { t: 'litUnfinished'; openSeals: number }
  | { t: 'litUnfinishedEnded' }
  | { t: 'escaped'; grade: 1 | 2 | 3 }
  | { t: 'lost' }
  | { t: 'practiceStarted' }
  | { t: 'practiceSolved' };           // practice only. The record is never changed.

export function step(run: RunState, a: Action, b: Board): { run: RunState; events: GameEvent[] };

export const spentMarks = (r: AttemptRecord): 0 | 1 | 2 | 3 =>
  r.outcome === 'lost' ? 3 : ((r.attempt - 1) as 0 | 1 | 2);
export const grade = (r: AttemptRecord): '1/3' | '2/3' | '3/3' | 'X/3' | null =>
  r.outcome === 'escaped' ? (`${r.attempt}/3` as '1/3' | '2/3' | '3/3')
  : r.outcome === 'lost' ? 'X/3' : null;
export const attemptLabel = (r: AttemptRecord): string =>
  r.outcome === 'playing' ? `Attempt ${r.attempt} of 3`
  : r.outcome === 'escaped' ? `Escaped on attempt ${r.attempt} of 3`
  : 'Night over: 3 of 3 attempts used';
```

Transition rules of `step` (the only place an attempt is spent):

| Situation | Result |
|---|---|
| `outcome !== 'playing'` and not practice | no change, no events (Requirements 6.15, 9.10). `startPractice` is the one allowed action when `outcome` is `lost`. It sets `practice: true`, keeps `candles` and `marks`, and raises `practiceStarted`. Light is derived from `candles`, so every retained Candle and the Windows it lights are lit again with no extra state. |
| `practice` is true | free play. Candles, marks and removal are applied with `toggle`. No Knock. `escaped` is never set. After each action, `computeState().solved` (every Window Lit, every Seal exact, no Conflict) raises `practiceSolved`. A board with a Conflict never raises it. |
| `place` accepted | add Candle, remove a Pencil_Mark on that Window, emit `placed`, `plateLatched` or `plateUnlatched` for each Plate whose `latched` changed. Then see below. |
| `place` rejected | board unchanged, Pencil_Mark unchanged, emit `rejected`, then `knock`. |
| `snuff` | remove Candle, emit `snuffed`, `plateUnlatched` for Plates that opened, then `knock`. |
| `pencil` | toggle Pencil_Mark, no event. |
| After an accepted `place` | if `computeState().solved`: `outcome = 'escaped'`, emit `escaped{grade: attempt}`, and no `knock`. Else if the phase changed to `litUnfinished`: emit `litUnfinished`. If it left `litUnfinished`: emit `litUnfinishedEnded`. |
| `knock` at `attempt` 1 or 2 | `attempt + 1`, emit `knock{n: attempt}` where `n` is the Knock number (1 or 2). |
| `knock` at `attempt` 3 | `outcome = 'lost'`, emit `knock{n: 3}` and `lost`. |

Exactly one `Action` can produce at most one `knock` event. This is true by construction: the table has no row that emits two. The `GestureGate` ensures one physical gesture yields at most one `Action`.

A snuff followed by an immediate re-evaluation of Victory is not needed: removing a Candle cannot complete Victory.

**Terminology in code.** Names `knocks`, `lives`, `guesses`, `submissions` and `flamesLost` do not appear anywhere in code. A lint test greps `src/porchlight` for them (Requirement 6.2). `knock` appears only as a `GameEvent` and as the audio and animation cue name.

### Visitor scene state (`core/visitor.ts`)

```ts
export type VisitorPose = 'pose-quiet' | 'pose-shoes' | 'pose-gate' | 'pose-glass' | 'pose-inside' | 'pose-locked-out';
export function visitorPose(r: AttemptRecord, anyCandle: boolean): VisitorPose;
```

| `outcome` | `attempt` | `anyCandle` | Pose | What is drawn |
|---|---|---|---|---|
| playing | 1 | false | `pose-quiet` | lamp pool lit, gate closed, no shoes |
| playing | 1 | true | `pose-shoes` | lamp dark, gate closed, two shoes behind the gate |
| playing | 2 | any | `pose-gate` | gate open, no shoes, coat visible in the garden, lamp dark |
| playing | 3 | any | `pose-glass` | gate open, coat gone, handprint on the porch side of the glass |
| lost | 3 | any | `pose-inside` | front handle turned from inside, House Windows dark |
| escaped | 1 to 3 | any | `pose-locked-out` | deadbolt thrown, still silhouette outside the door, handle at rest |

The function takes only the record and one boolean. It is total, and it has no clock input. `scene.ts` renders a pose by setting one `data-pose` attribute on the Street_Scene. CSS maps the attribute to layer opacity and transform values. The six Visitor_Layers are: `lamp-pool`, `gate`, `shoes`, `coat`, `glass-print` and `handle`. The Door_Marks and Plate art are live SVG and not part of that count (Requirement 13.1).

Transitions between poses are cosmetic. `scene.ts` keeps `shownPose` and moves to
`newPose` using the matching keyframe set (300 ms transform/opacity, Requirement 13.2). When Reduced_Motion is set, `scene.ts` sets `shownPose` immediately with no keyframe. A pending transition is interrupted by jumping straight to the pose implied by the latest `RunState`, keeping any still-unexpired contradiction display on its own timer (Requirement 11.9).

### Door-handle performances (`ui/scene.ts`)

**Loss (`pose-inside`, Requirement 11.5, 12 first half of the table in the requirements).** On the `knock{n:3}` and `lost` events: play the inside knock cue; rotate the `handle` layer 35° over 200 ms; darken House Windows floor by floor, top floor first, 150 ms per floor; show "You let it in." in a one-line caption; then hand off to the result view with "Finish in practice". With Reduced_Motion the handle and Windows are shown at once in their final state and only the line and result still appear in order (text has no motion to reduce).

**Escape (`pose-locked-out`, Requirement 12).** On `escaped`: play the deadbolt sliding home (translateX 8px, 250 ms) on the `handle`/bolt sub-layer; hold 800 to 1500 ms (a fixed 1100 ms beat, configurable); depress the porch `handle` from the outside (rotate 20°, 180 ms) and let it spring back (180 ms) while the bolt layer does not move; then show the result "Porchlight #NNN · Escaped N/3". A "Skip" control (also used for the loss sequence) jumps straight to the end state and the result. With Reduced_Motion and sound off, the final frame alone (bolt thrown, handle at rest, still silhouette) is shown and conveys the same outcome, matching Requirement 12.5.

Both performances are driven by a small `runPerformance(steps, { reducedMotion, onDone })` helper in `ui/fx.ts` that chains `transform`/`opacity` keyframes with `Promise`s, already the pattern used by the finished spec's curtain-close sequence. The old curtain-close/attic-hand sequence is left untouched in the finished spec's module and is simply not invoked once the new performance is wired (Requirement 12.7).

### Door marks (`ui/door-marks.ts`)

Three marks drawn on the existing door hardware (not beside the house number, per the wording reconciliation). Each mark is an SVG knocker ring: unspent is an open outlined ring, spent is a filled ring with a short strike line, distinguished by shape and fill. `aria-label` on the group is `attemptLabel(record)`, e.g. "Attempt 2 of 3". Minimum 24×24 CSS px each at 320×568 (Requirement 9.13), placed along the door stile so they stay clear of the Visitor_Layers' porch glass and handle.

### Gesture de-bounce (`ui/gesture-gate.ts`)

```ts
export function makeGestureGate(dispatch: (a: Action) => void, guardMs = 300) {
  let lastKnockAt = 0;           // from the last `knock` GameEvent timestamp
  let lastPointerId: number | null = null;
  return {
    onPointerDown(e: PointerEvent, toAction: () => Action) { /* records pointerId, ignores a synthesized click with the same target within one frame */ },
    onKey(e: KeyboardEvent, toAction: () => Action) { if (e.repeat) return; /* dispatch */ },
    noteKnock(at: number) { lastKnockAt = at; },
    guard(at: number) { return at - lastKnockAt < guardMs; }
  };
}
```

The gate folds a pointerdown-then-synthesized-click pair on the same target into one `Action` (Requirement 6.12), drops key auto-repeat, and — as a second, independent safety net alongside the reducer's own one-row-per-action design — refuses to forward a new Costly_Action within 300 ms of the previous `knock` event (Requirement 6.13). Both the gate and the reducer are covered by the de-bounce property test, so a regression in either layer is caught.

### Shared input path (`ui/controller.ts`)

One module turns user input into `Action` values for every route. The Reference_Board route (`?board=reference`), the Recovery_Board route (`?board=recovery`) and the normal daily route differ only in which `Board`, `boardId` and Save_Store key `main.ts` passes in. The controller owns: Window click, pointer and key handling through `gesture-gate.ts`; the Pencil toggle state; the open Snuff_Confirmation; calling `step`; saving the new `RunState` before any event plays (Requirement 6.14); handing the events to `fx.ts`, `scene.ts`, `readout.ts` and `plate-view.ts`; and rendering the result block. Because the routes share it, a browser test written against one route exercises the same code as the others.

The Phase 1 daily route keeps the finished spec's seven-board lookup (Requirement 1.3). The Calendar replaces only that lookup in Phase 2, after the full-calendar verification passes (Requirement 1.10).

### Pencil mode (`ui/pencil.ts`)

- One `<button class="pencil" aria-pressed>` of at least 44×44 CSS px. The on state differs from the off state by shape (a drawn pencil with a filled body when on, an outlined body when off), not color alone.
- Click, Enter, Space and the key `P` all call the same `togglePencil()`. `P` is ignored while a text control has focus, while a dialog is open, and while `outcome` is `lost` outside practice.
- A Pencil_Mark is a small cross drawn in the Window, with an `aria-label` that states the position and "marked". The controller sends `{ t: 'pencil', pos }` only when Pencil_Mode is on and the Window is empty or already marked. A tap on a burning Candle still opens the Snuff_Confirmation (Requirement 8.8). A tap on a marked Window with Pencil_Mode off is a normal placement (Requirement 8.5).
- Keyboard state: the toggle keeps focus after activation. Arrow keys move between Windows as in the finished spec. The Window that currently has focus is visibly outlined. Pencil_Mode is shown in the toggle and in a short text label "Pencil on".
- Pencil_Marks are saved with the run and survive every Knock (Requirement 8.11).

### Snuff confirmation (`ui/snuff.ts`)

- Selecting a burning Candle opens one small control anchored to that Window. It is a `<button>` with the label from `snuffLabel(record)`: "Snuff candle · costs 1 attempt" for `attempt` 1 or 2, "Snuff candle · ends this night." for `attempt` 3. The accessible name equals the visible label.
- The control is 44×44 CSS px or more, is placed on the side of the Window that stays inside the viewport and away from the adjacent Plates (an ordered list of four candidate sides, choosing the first that fits), and never covers a Plate numeral (Requirement 7.7, 7.8).
- Cancel is free. Tapping outside, pressing Escape, selecting another Window, or tapping a Plate closes it with no `Action`, no Knock and no save, and announces "Snuff cancelled." in the polite live region. Selecting another burning Candle moves it.
- Focus: opening it from the keyboard moves focus to the control. Escape returns focus to the Window that was selected. After a confirmed Snuff, focus returns to that Window.
- Activation sends one `{ t: 'snuff', pos }` through the gesture gate. Several rapid activations produce one `Action`.
- The existing snuff animation (flame going dark and the darkness wave through the Windows that stop being Lit) is reused as the cause display. Only the confirmation control, its wording and its focus behavior are new.

### Practice run (`ui/result.ts` and `core/run.ts`)

After the lost result, "Finish in practice" sends `{ t: 'startPractice' }`. The reducer keeps `candles` and `marks`, sets `practice: true`, and the view re-derives light from `candles`, so the retained Candles and the Windows they light are lit again. Windows accept input again. The Door_Marks keep three spent marks and the label "Practice" is shown. While `practice` is true the finished spec's rules apply (no Judge, Conflicts allowed and shown). After each practice action the controller reads `computeState().solved`. Only that complete condition (every Window Lit, every Seal exact, no Conflict) shows the solved House and "The night remains lost." The Attempt_Record, the Grade X/3 and the share text are never changed, and a reload shows the same X/3 with the Practice_Run state restored from the save.

### Premise (`ui/view.ts`)

The first-use premise is one line of plain text: "Light every window. Match each seal with candles beside it. Candles that see each other bring a knock." It states the sightline rule. It is not a modal and needs no dismissal, so the House is playable at once. It is retired on the first Gesture and recorded as `premiseSeen` in the save. No text explains the Visitor. The Visitor's movement carries the threat.

### Recovery_Board (`data/recovery-board.ts`)

```ts
export const RECOVERY_BOARD_ID = 'recovery';
export const RECOVERY_BOARD_TEXT = '...../....3/..1../...../..0..';
// 0-indexed [row, column]. The Window buttons are labelled 1-indexed in the UI.
export const RECOVERY_SCRIPT = {
  reachFullyLit: [[0, 2], [1, 3], [2, 1], [2, 4], [3, 0]],   // five legal placements, Attempt 1
  openPlate: [1, 4],                                         // Target 3, Candle_Count 2
  snuff: [0, 2],                                             // one confirmed Snuff, Attempt 2
  finish: [[0, 4]],                                          // one legal placement, Victory
  expectedGrade: '2/3',
} as const;
```

Facts checked by `recovery-board.test.ts` with the project's real `parseBoard`, `countSolutions`, `computeState`, `judgePlacement` and `step` (nothing is assumed):

| Fact | Check |
|---|---|
| Unique solution | `countSolutions(board, 2) === 1`, and the solution set is {(0,4), (1,3), (2,1), (2,4), (3,0)} |
| P is Lit_Unfinished | after `reachFullyLit`: every Window Lit, no Conflict, no Overfilled_Plate, exactly one open Seal (the Plate at (1,4), 2 of 3), `solved === false`, `progress().text === 'All windows lit · 1 seal open'` |
| P is reachable with no Knock | every placement in `reachFullyLit` is accepted by `judgePlacement`, and `step` leaves the record at `{ attempt: 1, outcome: playing }` |
| No direct placement works | `judgePlacement` rejects every empty Window of P (Property 15) |
| One Snuff recovers | `step` with the Snuff of (0,2) gives `{ attempt: 2, outcome: playing }`, then `judgePlacement` accepts (0,4) and `step` ends with `outcome: 'escaped'`, `grade === '2/3'`, no `knock` event after the Snuff |
| The Snuffed Candle is the one wrong Candle | (0,2) is the only Candle of P that is not in the solution |

The Playwright test replays `RECOVERY_SCRIPT` through real controls (Requirement 22.22). It does not import the module to dispatch actions. It imports the script only for coordinates and expected text.

## Implementation Order

The order below is the dependency order of `tasks.md`. A browser test is written only after the route, the input path and (for reloads) the save it relies on exist.

1. Plate model, then Plate view, readout and inspection (components with unit and DOM tests).
2. Judge, reducer, gesture gate and Pencil core.
3. Recovery_Board data and its verification test (needs 1 and 2).
4. Run save, resume and share (pure modules).
5. The playable routes: shared controller, Pencil toggle with marks, `P` shortcut and keyboard state, anchored Snuff_Confirmation with free cancel and focus return, the minimal Reference_Board and Recovery_Board routes, the normal daily route, result block and Practice_Run, save and resume wiring, and the premise. A smoke Playwright test then loads each route.
6. Door_Marks, Visitor_Pose, Street_Scene and the escape performance, then the clean-escape and Recovery_Board browser tests.
7. Knock sequencing and the loss performance, then the recovery 2/3, recovery 3/3, rapid-gesture, and X/3 with reload and practice tests (reload tests need step 5's save).
8. Layout, motion, performance and legacy test updates, then the evidence and the Phase 1 gate (all four results and the fully-lit recovery).
9. Phase 2: Calendar model and Generator, deduction and variety, Calendar generation and `calendar:extend`, the full-calendar verification, and only then wiring the Calendar into the daily route.

## Data Models

```ts
// core/run-save.ts
export interface RunSaveV2 {
  v: 2;
  boardId: string;
  generatorVersion: number;
  date: string;                 // YYYY-MM-DD, UTC
  candles: string[];             // "r,c" keys, sorted, de-duplicated
  marks: string[];                // "r,c" keys, sorted, de-duplicated, disjoint from candles
  attempt: 1 | 2 | 3;
  outcome: 'playing' | 'escaped' | 'lost';
  practice: boolean;
  premiseSeen: boolean;
  muted: boolean;
}
```

Validation performed by `deserializeRun(raw, board)` before the record is accepted (Requirement 14.6), in addition to the structural checks already used by v1 (`core/save.ts`) adapted for v2 fields:

1. `v === 2`; `date` matches `YYYY-MM-DD` and round-trips through `Date.parse`.
2. `attempt` is 1, 2 or 3; `outcome` is one of the three literals.
3. `outcome === 'lost'` implies `attempt === 3`; `attempt` other than 3 implies `outcome !== 'lost'`.
4. `practice` true implies `outcome === 'lost'`.
5. `candles` and `marks` are arrays of valid, in-range, non-brick, de-duplicated keys (reusing the v1 key regex), and the two sets are disjoint (no key in both).
6. If `board` is supplied: every key lies on a Window of that `board`.
7. If `practice` is false: the candle set holds no Conflict and no Overfilled_Plate (via `judgePlacement`'s underlying `computeState`); `outcome === 'escaped'` implies `computeState(board, candles).solved`.

Any failed check returns `null`, and the caller starts a fresh run (Requirements 14.4, 14.5, 14.6, 14.12). `run-save.ts` reuses `board.ts` parsing and the v1 key regex; it adds no new parser.

`legacyFromV1(v1: SaveData): RunState` builds an unscored `RunState` for display inside a `Legacy_Run` wrapper that the UI renders with the finished spec's own rules module (no Judge, no reducer, Conflicts allowed) — this path is intentionally outside `run.ts`, because Legacy_Runs never spend attempts (Requirement 14.9).

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Candle_Count reads only adjacent candles

For all Boards and Candle sets, the Candle_Count of every Plate equals the number of Candles on its Adjacent_Windows, and adding or removing a Candle that is not on a Plate's Adjacent_Windows never changes that Plate's Candle_Count, its filled Sockets, or its Latch.

**Validates: Requirements 2.1, 2.4, 2.6, 2.8, 2.14**

### Property 2: Sockets and Latch agree with Candle_Count

For all Boards and Candle sets with no Overfilled_Plate, the number of filled Sockets of every Plate equals its Candle_Count, and the Latch is closed if and only if the Candle_Count equals the Target.

**Validates: Requirements 2.3, 2.5, 2.7, 2.15**

### Property 3: Progress readout is a pure function with the right phase

For all Boards and Candle sets, the Progress_Readout's `litWindows`/`windows` and `sealsFinished`/`plates` satisfy `0 ≤ sealsFinished ≤ plates` and `0 ≤ litWindows ≤ windows`; the readout shows the "All windows lit" form if and only if `litWindows === windows && sealsFinished < plates`; and the computed value depends only on the Board and the Candle set, never on history.

**Validates: Requirements 3.1, 3.13**

### Property 4: Victory is exactly the three conditions

For all Boards and Candle sets with no Conflict and no Overfilled_Plate, Victory holds if and only if every Window is Lit and every Seal is finished.

**Validates: Requirements 3.9, 3.14**

### Property 5: Plate inspection outlines exactly the adjacent set

For all Boards, Candle sets and Plates, `inspectTargets` returns exactly the Plate's Adjacent_Windows (no more, no fewer, regardless of their Candle, Lit or Pencil_Mark state), and the number in `inspectCaption` equals the Candle_Count.

**Validates: Requirements 4.1, 4.4, 4.5, 4.14**

### Property 6: The Judge agrees with "no Conflict and no Overfilled_Plate" independent of the solution

For all Boards and Candle sets that contain no Conflict and no Overfilled_Plate, and for any empty Window, `judgePlacement` accepts the placement if and only if the resulting Candle set contains no Conflict and no Overfilled_Plate — and this holds for every solution the Board may have, because the Judge never reads one.

**Validates: Requirements 5.2, 5.13**

### Property 7: A rejected placement is a no-op except for one Knock

For all rejected placements, the Candle set and the Pencil_Mark set after the Gesture equal their values before it, and the Attempt_Record reflects exactly one additional Knock.

**Validates: Requirements 5.3, 5.14**

### Property 8: The attempt record advances by exactly one Costly_Action per Knock and never decreases

For all sequences of Gestures on any Board, `attempt` equals `min(1 + costlyActionsSoFar, 3)`; `outcome` is `lost` if and only if a third Costly_Action occurred before any Victory; and `attempt` never decreases over the sequence.

**Validates: Requirements 6.9, 6.17**

### Property 9: A locked outcome fixes the attempt and the grade

For all `AttemptRecord` values reachable from a fresh night under `step`, `outcome === 'lost'` implies `attempt === 3`, and `grade(record)` is `N/3` only when `outcome === 'escaped'` and `attempt === N`.

**Validates: Requirements 6.4, 6.5, 6.7, 6.18**

### Property 10: One gesture spends at most one Knock

For any sequence of `Action`s produced by one physical Gesture (a pointerdown immediately followed by its synthesized click on the same target, or a repeated key event), passing them through the `GestureGate` and then `step` changes `attempt` by at most 1 and causes at most one `knock` event.

**Validates: Requirements 6.9, 6.10, 6.12**

### Property 11: Pencil marks round-trip with no side effect

For all Boards, Candle sets and Pencil_Mark sets, placing and then erasing the same Pencil_Mark restores the Candle set, the Lit Windows, the Victory state, every Plate's Sockets, and the Attempt_Record.

**Validates: Requirements 8.3, 8.6, 8.12**

### Property 12: The Visitor_Pose function is total and (almost) injective

For all `AttemptRecord` values and both values of "any Candle lit", `visitorPose` returns exactly one `VisitorPose`; no two `AttemptRecord`s that differ in `attempt` or `outcome` yield the same pose; and `pose-quiet` versus `pose-shoes` is the only pair that differs solely by "any Candle lit".

**Validates: Requirements 10.1, 10.17**

### Property 13: Save round trip and malformed-input safety

For all valid `RunSaveV2` records, `serializeRun` then `deserializeRun` produces an equivalent record. For all malformed inputs (arbitrary strings, truncated JSON, wrong types, out-of-range `attempt`, inconsistent `outcome`/`attempt`/`practice`, out-of-board keys, overlapping candle/mark keys), `deserializeRun` returns `null` without throwing.

**Validates: Requirements 14.16, 14.17**

### Property 14: Share text format

For all Puzzle_Numbers and `AttemptRecord`s with `outcome` of `escaped` or `lost`, the share text matches `^Porchlight (#\d{3,}|Reference) · (Escaped [123]/3|Let in X/3)$` and contains no digit other than the Puzzle_Number and the Grade digit.

**Validates: Requirements 15.1, 15.2, 15.3, 15.4, 15.8**

### Property 15: In the Lit_Unfinished_State every placement is a Contradiction

For all Boards and Candle sets in the Lit_Unfinished_State that contain no Conflict and no Overfilled_Plate, `judgePlacement` rejects a placement on every empty Window.

**Validates: Requirements 5.15**

### Property 16: The lit-unfinished caption is exact and names nothing

For all Boards and Candle sets in the Lit_Unfinished_State that contain no Conflict and no Overfilled_Plate, and for every open Plate, `inspectCaption(plate, 'litUnfinished')` equals "N of T candles beside this seal. An existing candle needs to move." with N the Candle_Count and T the Target ("candle" when T is 1), contains no Window position, and is the same for every Board solution; for every finished Plate it equals the first sentence only; and `inspectTargets` still returns exactly the Adjacent_Windows.

**Validates: Requirements 4.14, 4.15, 4.18, 4.19, 4.20**

### Property 17: Practice completion is exactly the engine's solved condition

For all Boards and Candle sets in a Practice_Run, practice completion holds if and only if `computeState(board, candles).solved` holds, so a board with all Windows Lit, all Seals exact and one Conflict never completes, and the Attempt_Record is unchanged by every practice action.

**Validates: Requirements 9.7, 9.14, 9.16**

Properties 1 to 17 above are the amendment's new properties, numbered independently of the finished Porchlight spec's Properties 1 to 16 (which remain valid and unchanged, since `engine.ts` is untouched). Phase 2 properties (Calendar, Generator, Deduction_Solver, extension) are unchanged from the finished spec's plan and are not duplicated here; they are re-validated against Requirements 16 to 21 of this document by the existing `calendar`/`generator` test suite described in the Testing Strategy below.

## Error Handling

- **Invalid or partial v2 save.** `deserializeRun` returns `null` on any structural or cross-field inconsistency (see Data Models). The caller starts a fresh Scored_Night for the current UTC date and never throws to the page (Requirement 14.12).
- **Unknown `boardId`.** Treated the same as a missing save: fresh run, no error surfaced to the player (Requirement 14.4).
- **Storage unavailable (quota, private mode, disabled).** `loadRun`/`writeRun` wrap `localStorage` access in `try/catch`, matching `core/save.ts`'s existing pattern, and return `false`/`null` rather than throwing. Gameplay continues unsaved rather than failing (Requirement 14.12).
- **Audio init failure.** `ui/audio.ts` already swallows `AudioContext` construction errors in the finished spec; the new cues (knocks, handle, latch click, tick) reuse that guarded path, so a failure silently disables sound only (Requirement 13.8).
- **Contradiction with multiple causes.** The Judge always returns both `sightlines` and `overfilled` together; the reducer never has to choose one cause over another, so there is no partial-failure branch to design around (Requirement 5.6).
- **Rapid Gestures racing a Knock sequence.** Handled by `gesture-gate.ts`'s 300 ms guard plus the reducer's structural one-row-per-action guarantee (Property 10); no exception path, just a dropped/ignored Action.
- **Legacy (v1) boundary.** `legacyFromV1` never calls `step`, `judgePlacement` or `visitorPose`, so a v1 record can never reach `outcome: 'lost'` or spend a Knock; a `Legacy_Run` is structurally incapable of writing a v2 record until it finishes and is replaced (Requirement 14.9, 14.10).

## Testing Strategy

**Unit and example tests** (`*.test.ts`, Vitest):
- `plates.test.ts`: zero-target, edge (3 neighbours), corner (2 neighbours) adjacency; Illustration A fixture (one Plate at 2 of 3 while fully lit) reproduced as a literal test case, used for how the Sockets look and for the caption "2 of 3 candles beside this seal. An existing candle needs to move."
- `recovery-board.test.ts`: the six facts of the Recovery_Board table, including `countSolutions(board, 2) === 1` and the reducer script ending at Grade 2/3.
- `snuff.test.ts`: `snuffLabel` returns "Snuff candle · costs 1 attempt" for attempt 1 and 2 and "Snuff candle · ends this night." for attempt 3, and the accessible name equals the label.
- `practice.test.ts`: after `startPractice` the kept Candles are lit; a board with all Windows Lit, all Seals exact and one Conflict raises no `practiceSolved`; the record stays X/3.
- `judge.test.ts`: a placement that breaks both a sightline and a Plate at once; a legal-but-not-the-solution placement is accepted.
- `run.test.ts`: the four scripted grades (1/3, 2/3, 3/3, X/3); "Finish in practice" keeps candles and relights them; a Knock on `attempt` 3 sets `lost`; a winning move on `attempt` 3 sets `escaped` with grade 3/3 and causes no Knock.
- `visitor.test.ts`: the six-row table above as literal cases, including the `pose-quiet`/`pose-shoes` boundary.
- `run-save.test.ts`: each listed malformed-input case from Data Models as its own example.
- `share.test.ts`: the Reference_Board substitution; the practice-does-not-change-share-text case.
- Integration-flavoured (still Vitest, no network/AWS-style cost) `legacy.test.ts`: a v1 record reopens unscored and never gains Door_Marks or a Visitor_Pose.

**Property-based tests** (Vitest + `fast-check`, already used by the finished spec's own `*.property.test.ts` files — not implemented from scratch): each test implements exactly one property above, runs at least 100 cases, and is tagged in a comment, for example:

```ts
// Feature: porchlight-three-knocks, Property 1: Candle_Count reads only adjacent candles
```

Generators reuse the finished spec's board/candle-set arbitraries where available (`engine-*.property.test.ts` already builds random legal boards and candle sets); new arbitraries are added only for `AttemptRecord`, `Action` sequences and malformed `RunSaveV2` shapes.

**Playwright (end-to-end)**: a smoke test that loads the Reference_Board, Recovery_Board and daily routes; the four scripted results (clean escape 1/3, recovery 2/3, recovery 3/3, and X/3 followed by reload and practice, with X/3 unchanged after practice and a second reload) through the real controls on `?board=reference`; the Recovery_Board script (five placements, readout, caption, free cancel of the Snuff_Confirmation, confirmed Snuff, final placement, "Escaped 2/3") on `?board=recovery`; the Attempt 3 Snuff_Confirmation wording "Snuff candle · ends this night." with free cancel; the Illustration A fixture rendered at 320×568 and 1440×900 with sound off and Reduced_Motion on, asserting the readout text, the raised Latch, no victory cue and no attempt lost; the Illustration B sequence (Attempt 2 → Attempt 3 → third-Knock loss) captured as the short recording described in Requirement 22.12-13; a rapid double-tap and a pointerdown+click pair each spending at most one attempt; Plate focus outlining only orthogonal neighbours.

**Playtest evidence (Requirement 22.9-10)**: a short written task (not a PBT) that puts a human on the Recovery_Board in its Lit_Unfinished_State, asks "What is left to do?" and then "What would you try next?", and records both answers verbatim, each with its own check result, in `.kiro/specs/porchlight-three-knocks/evidence/playtest.md`. Recognizing the missing candle (Check 1) and understanding that a candle must move (Check 2) are recorded separately. If no human is available the file says `PENDING` for both with no text. An agent never writes an answer or a result.

Mandatory acceptance and property tests are required tasks. Property-based testing is used for the Plate/readout/Judge/reducer/save/Visitor-pose/share/caption/practice logic above because each is a pure function with a large, meaningfully-varying input space (boards, candle sets, attempt sequences, malformed save payloads). It is **not** used for the door-handle animation timings, the Help dialog copy, or the baked-art byte budget — those are fixed, example-checked properties of the build and are covered by the unit and Playwright tests above instead.
