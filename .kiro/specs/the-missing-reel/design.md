# Design Document: The Missing Reel

## Overview

The Missing Reel is a mobile-first, full-screen 3D daily horror puzzle set in the Orpheum Picture House. The player is the last projectionist on shift. Four frames of one incident arrive out of order. The player compares frames by tapping them, arranges them into the order they believe the incident happened, and pulls a projector lever. A wrong cut returns one truthful contradiction citing two frames. A correct cut plays a supernatural reveal in the same scene.

This revision replaces the earlier draft. Identifiers, thresholds and requirement numbers come from `requirements.md` and are reused verbatim.

| Case | Status | Frames (spoken name, glyph) | Solution order |
|---|---|---|---|
| `lobby-leak` | Launch set, tutorial and practice | `anchor` △, `comet` ○, `key` ◇, `ladder` □ | `comet`, `anchor`, `ladder`, `key` |
| `projection-booth` | Launch set, signature | `compass` ◆, `lantern` ▲, `thimble` ●, `wheel` ■ | `thimble`, `lantern`, `wheel`, `compass` |
| `foyer` | Deferred (Requirement 17) | `bell`, `mirror`, `needle`, `orchid` | Not authored |

Design decisions that shape everything below:

- **The Missing Reel owns the shipped entry.** `index.html` and `src/main.ts` are rewritten as the Missing Reel entry. The three-door game's modules stay in the repository but nothing in the shipped entry imports them.
- **One pure move function.** Drag, Move toggle, Step buttons and keyboard all call `moveFrame(cut, from, to)`. Parity (Requirement 6.1) follows from that.
- **Evidence is data.** Each frame's facts are authored once in an `EvidenceModel`. The validator, the feedback text, the accessible labels, the fallback presenter and the scene parameters all derive from it.
- **Deductions rest on irreversible physical facts.** A waterline does not retreat, a torn seal does not mend, film on a take-up reel is not given back, a spare bulb taken from its case does not return to it. No clue relies on motion in a frozen frame, timestamps, labels or file names.
- **Targets are not results.** Every performance number is a target until measured on the Reference_Phone. Every playtest result is PENDING.

## Architecture

### A1. What happens to the existing repository

| Existing item | Disposition | Detail |
|---|---|---|
| `index.html` | **Adapted (rewritten)** | Becomes the Missing Reel shell. `#scene-stage` and `#webgl-canvas` are kept as ids. `.door-targets`, `#curtain` (door-game copy), `#camera-toggle`, `#expand` are removed. New regions: `#reel-entry`, `#reel-intro`, `#reel-hud`, `#reel-feedback`, `#reel-dock`, `#reel-announcer`, `#reel-inspector`, `#reel-result`. The old file is kept as `src/legacy/three-door.html` for the legacy tests. |
| `src/main.ts` | **Replaced** | New `src/main.ts` is about 10 lines: it imports `missing-reel/ui/reel.css` (which replaces `src/style.css`) and calls `boot()` from `src/missing-reel/boot.ts`. The old content moves to `src/legacy/three-door-main.ts` with `src/main.test.ts` moving beside it. Nothing in the shipped graph imports `src/legacy`. |
| `src/style.css` | **Adapted** | Kept for the legacy game, no longer linked. Tokens reused in `reel.css`: `color-scheme:dark`, `#171112` background, `#f6eada` text, Avenir/Georgia stacks, `button:focus-visible{outline:2px solid #ffdf94;outline-offset:3px}`, `[hidden]{display:none!important}`, `#game-root{position:fixed;inset:0;height:100dvh}`, the `.sr-only` clip rule, the 44 px `min-height` HUD buttons. Retired: `.door-targets`, `.has-webgl .door-targets`, `#curtain` layout, `.is-summary`. |
| `vite.config.ts` | **Reused, one addition** | `server.open` and `target: es2020` stay. Add `build.rollupOptions.output.manualChunks` so `three` is one chunk loaded by dynamic import (the HTML-first pattern in the old `main.ts`). No external origin is referenced. |
| `src/renderer/webgl.ts` (`WebGLRenderer`) | **Retired from the shipped entry, left unchanged** | See table A2. Its tests keep passing. |
| `src/renderer/picture-house.ts` | **Adapted** | `dressTheatre(scene)` gains an optional second argument `{ tier?: 'standard' \| 'low'; projector?: boolean }`. Default behaviour is unchanged. `tier: 'low'` skips the shadow-casting `SpotLight` and the two sconce `PointLight`s. `projector: false` skips the projector group, reel wheels, lens and `filmLight` cone, which the booth builds itself. The returned animate function already tolerates an empty `wheels` array. `carpetTexture()` is reused as is. |
| `src/renderer/html.ts` | **Retired from the shipped entry** | Replaced by `src/missing-reel/ui/*` and `fallback-presenter.ts`. |
| `src/services/sound.ts` (`TheatreSound`) | **Adapted** | See section G. |
| `src/services/daily-run.ts` | **Reused** | Only `getPuzzleIndexForTimestamp(ts, length)` is used. `RunManifest`, `getRunForToday`, `SAMPLE_MANIFEST` are not imported. |
| `src/controller/run-state.ts`, `src/engine/**`, `src/rooms/**` | **Retired from the shipped entry, unchanged** | The case model has no dependency on `DoorId`, `RoomDefinition` or `ShiftRoom`. |

### A2. `webgl.ts` item by item

`WebGLRenderer` stays in the repository for the legacy game. The Missing Reel uses a new `FrameScene` (`src/missing-reel/scene/frame-scene.ts`) that ports the parts of `webgl.ts` worth keeping.

| `webgl.ts` item | Disposition in `FrameScene` |
|---|---|
| `init(canvas)`: webgl2 context, `antialias:true`, `PCFShadowMap`, `shadowMap.autoUpdate=false`, pixel ratio cap 1.5, clear colour | **Reused**. Tier `low` sets pixel ratio 1 and `shadowMap.enabled=false`. |
| `ResizeObserver` on the canvas parent, `setSize(...,false)`, `camera.aspect` update | **Reused**. |
| FOV fit `2*atan(max(tan(43°/2), .52/aspect))` and `portraitOffset = max(0, 1.4 - aspect) * 3.5` | **Adapted**. The `.52` becomes `pose.minHalfWidth` per case. The `portraitOffset` pull-back is dropped. A new `camera.setViewOffset` shift places the evidence rectangle in the band the dock leaves free (section G). |
| `buildRoom()` walls, floor, ceiling, trim, fog, `light`, fill `PointLight`, `HemisphereLight` | **Adapted**. Copied into `buildShell()` and trimmed. |
| Three hinged doors, door plates, `makeSign` plates, `directoryMaterial`, `clockMaterial`, security `desk`, `presence` | **Retired**. |
| `setRoom(room: ShiftRoom, loops)`, `signKey`, `toggleCamera()`, `securityView` | **Retired**. Replaced by `applyFrameState(frameId, state)` and `setPose(pose)`. |
| `onProjectDoor(index, points)` and `--outline` clip-path buttons | **Adapted** into `onProjectHotspot(id, rectPercent)`. The Discovery_Inspector hotspots are positioned the same way. |
| `playDoorTransition`, `resetDoors`, `animationId` | **Retired**. Replaced by `playTransition` (decorative, 120 ms) and `playReveal`. |
| `shadowMap.needsUpdate = true` after changes | **Reused**. Set after every `applyFrameState` that moves a shadow caster. |
| Ambient loop capped at 48 ms, skipped when `document.hidden` or reduced motion | **Adapted**. The rAF is cancelled while hidden and restarted on visible (Requirement 18.7). Frame-time sampling only runs during full-rate periods (transition, reveal, drag), because the 48 ms cap would otherwise read as 48 ms frames. |
| `dispose()` | **Reused**, extended to dispose render targets and mask textures. |
| `makeGrain`, `makeSign` | **Reused**. `makeGrain` is exported (one-word change). |
| `dressTheatre(scene)` and its theme sets (`lobby`, `security`, `stairwell`) | **Adapted**. Called once with `{ tier, projector: false }`. The animate function is called with theme `'lobby'` for `lobby-leak` and `'security'` for `projection-booth` (archive shelving). In portrait both sets sit outside the framing. |

### A3. File plan

```
src/
  main.ts                           thin entry: boot()
  legacy/                           old three-door entry, html copy, its test (not shipped)
  missing-reel/
    boot.ts                         wires registry, controller, views, scene (dynamic import), audio
    types.ts                        all interfaces (no import from src/engine)
    cases/
      lobby-leak.ts                 CaseDefinition
      projection-booth.ts           CaseDefinition
      index.ts                      LAUNCH_SET = [lobbyLeak, projectionBooth]
    core/
      move-frame.ts                 moveFrame(cut, from, to)
      cut-history.ts                bounded undo history (capacity 50, requirement 20)
      permutations.ts               all 24 orders
      case-evaluator.ts             evaluateCut(cut, caseDef)
      case-validator.ts             validateCase(caseDef, options)
      feedback.ts                   buildFeedback(constraint, cut, caseDef)
      describe.ts                   slot labels, accessible observation lists
      share-builder.ts              buildShareText()
    registry/
      case-registry.ts              launch set, daily, practice, review
      history-store.ts              localStorage wrapper with try/catch
    controller/
      bench-controller.ts           state, events, subscribe
      input/
        pointer-machine.ts          pure tap/drag classifier
        keyboard-map.ts             key -> intent
        strip-hit-test.ts           rect hit test, drop index
    scene/
      scene-state.ts                LobbySceneState, BoothSceneState, CameraPose
      frame-scene.ts                FrameScene (three)
      lobby-props.ts                tile floor, seam, water mask, footprint, ticket, umbrella, shoeprint
      booth-props.ts                lamphouse, door, seal, reel, bench, glass
      glass-reflection.ts           render-target path and baked path
      quality-monitor.ts            frame-time monitor
      thumbnails.ts                 runtime thumbnails (no asset files)
      derive-facts.ts               deriveFactIds(sceneState)
    ui/
      reel.css
      entry-view.ts, intro-view.ts, hud-view.ts, strip-view.ts, lever-view.ts,
      feedback-view.ts, inspector-view.ts, result-view.ts, announcer.ts
      fallback-presenter.ts         SVG and text presentation from the same parameters
    **/*.test.ts                    colocated vitest tests
    audit/audit.test.ts             Audit_Test
```

### A4. Data flow

```mermaid
flowchart LR
  P[Pointer events] --> PM[pointer-machine]
  K[Keyboard] --> KM[keyboard-map]
  PM --> BC[BenchController]
  KM --> BC
  BC -->|moveFrame| MF[core/move-frame]
  BC --> CH[cut-history]
  BC -->|Lever| EV[case-evaluator]
  EV --> FB[feedback.ts]
  CASE[CaseDefinition + EvidenceModel] --> EV
  CASE --> FB
  CASE --> VAL[case-validator at import and in tests]
  BC -->|state| VIEWS[strip, lever, feedback, hud views]
  BC -->|selected frame| FS[FrameScene.applyFrameState]
  BC -->|selected frame| FP[Fallback_Presenter]
  BC -->|events| AU[TheatreSound cues]
  BC --> SH[share-builder]
  REG[CaseRegistry] --> BC
  HS[history-store] --> REG
  FS --> QM[quality-monitor]
  QM -->|switch to low| FS
```

The controller never touches the DOM or three. Views subscribe to it. `FrameScene` and `FallbackPresenter` both read the same `SceneState` from the case, so they cannot drift apart.

## B. Bench interaction design

### B1. 320 x 568 portrait layout

The dock holds the strip, the Move toggle, the Step buttons, Undo and the Lever. The Feedback_Panel and Compare_Control sit above the dock over the scene and are not part of the 40 percent budget. All units are CSS px. `env(safe-area-inset-*)` is 0 at this reference viewport.

```
x:  0        8                         248 256        312 320
y=0 +--------------------------------------------------------+
    | [Title/date]            [Snd][ ? ][Cases]              |  HUD  y 8..52
 52 |                                                        |
    |                 SCENE (full viewport behind)           |
    |        evidence band y 60..240 (180 px tall)           |
240 |                                                        |
248 | +----------------------------------------------------+ |  Feedback_Panel
    | | role=alert text (3 lines, scrolls)                  | |  y 248..364
    | | [Show Ladder   148x44] [Show Anchor   148x44]       | |  (only after a wrong cut)
364 | +----------------------------------------------------+ |
372 |  dock top (padding 8)                                  |
380 | +------+ +------+ +------+ +------+      +----------+   |
    | | body | | body | | body | | body |      |          |   |
    | | 54x76| | 54x76| | 54x76| | 54x76|      |  LEVER   |   |
456 | +------+ +------+ +------+ +------+      |  56x180  |   |
464 | +------+ +------+ +------+ +------+      |  handle  |   |
    | | grip | | grip | | grip | | grip |      |  drops   |   |
    | | 54x44| | 54x44| | 54x44| | 54x44|      |  >=40 px |   |
508 | +------+ +------+ +------+ +------+      |          |   |
516 | +------+ +------+ +------+ +------+      |          |   |
    | | Move | |  <   | |  >   | | Undo |      |          |   |
    | | 54x44| | 54x44| | 54x44| | 54x44|      |          |   |
560 | +------+ +------+ +------+ +------+      +----------+   |
568 +--------------------------------------------------------+
```

Horizontal positions: slot k spans x = 8 + 62k to 62 + 62k (slot 1: 8..62, slot 2: 70..124, slot 3: 132..186, slot 4: 194..248). The Lever spans x 256..312.

**Arithmetic.**

| Item | Size | Gap after |
|---|---|---|
| Dock top padding | 8 | |
| Frame_Body row | 76 tall (54 wide) | 8 |
| Grip row | 44 tall (54 wide) | 8 |
| Move / Step / Undo row | 44 tall (54 wide each) | 8 (bottom padding) |
| **Dock height** | 8 + 76 + 8 + 44 + 8 + 44 + 8 = **196** | |

- 196 / 568 = 34.5 percent, within the 40 percent limit (227 px). 31 px of slack remains.
- Horizontal: 8 + 4 x 54 + 3 x 8 = 248, then an 8 px gap, then the 56 px Lever, then 8 px right padding: 248 + 8 + 56 + 8 = 320.
- Every control is at least 44 x 44: Frame_Body 54 x 76, Grip 54 x 44, Move/Step/Undo 54 x 44, Lever 56 x 180, HUD buttons 44 x 44 (Cases 64 x 44), Compare buttons 148 x 44, Discovery hotspots at least 44 x 44.
- Every gap between adjacent hit areas is at least 8: body to grip 8, row to row 8, slot to slot 8, strip to Lever 8, HUD buttons 8 apart, HUD bottom (52) to feedback top (248) far more than 8.
- With a bottom inset (for example 34 px on a 375 x 667 phone) the dock grows to 230 px, which is 34.5 percent of 667. The 40 percent rule is checked at 320 x 568 and at 375 x 667.
- Left and right padding is `max(8px, env(safe-area-inset-left/right))`. Bottom padding is `calc(8px + env(safe-area-inset-bottom))`.

The Grip is a pointer-only affordance (`aria-hidden`, `touch-action:none`). Keyboard and assistive users have pick-up, Move and Step.

**Desktop (wider than 768 px).** Same controls, dock limited to 640 px and centred.

```
+------------------------------------------------------------------+
| Title / date                             [Sound] [ ? ] [Cases]   |
|                                                                  |
|                 SCENE (full viewport behind)                     |
|                                                                  |
|            +------------------------------------------+          |
|            | Feedback_Panel (full text, no scroll)    |          |
|            +------------------------------------------+          |
|            +--------+ +--------+ +--------+ +--------+ +------+  |
|            | body   | | body   | | body   | | body   | |      |  |
|            | 134x88 | |        | |        | |        | |LEVER |  |
|            +--------+ +--------+ +--------+ +--------+ |56x196|  |
|            | grip 134x44 ...                           |      |  |
|            | [Move] [<] [>] [Undo]  (each 134x44)      |      |  |
|            +-------------------- 640 max ------------------+  |
+------------------------------------------------------------------+
```

Slot width = (640 - 16 padding - 56 lever - 8 - 3 x 8) / 4 = 134.

**Landscape phones.** When height is 480 px or less the dock moves to a right-hand column 232 px wide with the strip as a 2 x 2 grid, same controls and sizes. The Cut, Selected_Frame, Move_History and Feedback_Panel content are held in the controller, so rotation re-renders only (Requirement 7.7).

### B2. Pointer state machine

`pointer-machine.ts` is a pure reducer: `reduce(state, event) -> { state, effects }`. Events carry `t` (ms), `x`, `y` and the hit-tested target (`body:i`, `grip:i`, `none`). It uses event timestamps, not timers, so tests need no clock. `path` is the summed length of all pointer segments, which is never smaller than the displacement and so is the stricter measure for the tap rule.

| State | Event | Guard | Next | Effect |
|---|---|---|---|---|
| Idle | down on `body:i` | none | BodyDown(i) | capture pointer, store t0, p0, path=0 |
| Idle | down on `grip:i` | none | GripDown(i) | capture pointer, store t0, p0, path=0 |
| Idle | down on `none` | none | Idle | none (8 px dead zones land here) |
| BodyDown | move | path after move <= 10 | BodyDown | accumulate path |
| BodyDown | move | path after move > 10 | Ignored | none |
| BodyDown | up | path <= 10 | Idle | `preview(frameAt(i))` (a tap at or under 500 ms; a slower release with the same path also previews because Preview never changes the Cut) |
| BodyDown | cancel | none | Idle | none |
| GripDown | move | t - t0 >= 150 and displacement >= 10 | Dragging(i) | snapshot `cutAtPress`, `beginDrag(i)` |
| GripDown | move | otherwise | GripDown | accumulate |
| GripDown | up or cancel | none | Idle | none (a grip tap does nothing) |
| Dragging | move | pointer over strip | Dragging | `dragHover(indexFromX)` |
| Dragging | up | released inside strip rect | Idle | `commitDrag(i, hover)` -> `moveFrame` |
| Dragging | up | released outside strip rect | Idle | `cancelDrag` (restore `cutAtPress`) |
| Dragging | cancel or Escape | none | Idle | `cancelDrag` |
| Ignored | up or cancel | none | Idle | none |

A second pointer is tracked independently. A tap on a Frame_Body by a second pointer while one pointer is Dragging previews that frame without touching the drag, so all four frames stay one tap away (Requirement 4.2). The reveal is the end of the case; the strip is inert while `Reconstruction_Player` runs and returns to normal in the result view.

Only a press that starts on a Grip can reach `Dragging`. There is no edge from BodyDown to Dragging.

### B3. Comparing wheel, thimble, wheel with three taps and no accidental move

Initial cut of `projection-booth`: slot 1 `wheel`, slot 2 `compass`, slot 3 `thimble`, slot 4 `lantern`. A = `wheel`, C = `thimble`.

Hit rectangles at 320 x 568: Frame_Body 1 x 8..62, y 380..456. Frame_Body 3 x 132..186, y 380..456. Grips y 464..508. Rows 456..464 are a dead zone.

| Tap | Pointer sequence | Path | Duration | Target | Outcome |
|---|---|---|---|---|---|
| 1 | down (35,418); move (37,419); move (36,420); up | 2.2 + 1.4 = 3.6 | 85 ms | `body:0` | Preview `wheel` |
| 2 | down (160,410); move (166,414); up (167,415) | 7.2 + 1.4 = 8.6 | 140 ms | `body:2` | Preview `thimble` |
| 3 | down (28,430); up (28,430) | 0 | 70 ms | `body:0` | Preview `wheel` |

All three paths are at most 9 px, so they meet Requirement 6.9. Why the Cut cannot change:

1. Each down lands inside a Frame_Body rectangle, so the machine enters BodyDown. BodyDown has no edge to Dragging.
2. Pointer capture keeps move and up events on the element that took the down. A finger that drifts onto the Grip row mid-gesture is still classified by the machine, not by what is under it.
3. The only side effect of BodyDown plus up is `preview(frame)`, which sets `selected` and calls `FrameScene.applyFrameState`. It never calls `moveFrame` and never pushes to the history.
4. The Move toggle is not armed in this sequence, so a body tap is not a destination.
5. Grips sit 8 px below the bodies with a dead zone between, and hit testing uses exact rectangles with no slop.

Result: the Scene_Viewport shows `wheel`, `thimble`, `wheel`; the Cut stays `wheel, compass, thimble, lantern`; Undo stays disabled. This is a direct test (Requirement 6.9, 20.4).

### B4. Controls, parity and history

| Intent | Pointer | Keyboard | Effect on the Cut |
|---|---|---|---|
| Preview | tap Frame_Body | Enter or P on a focused slot (no pick-up) | none |
| Drag move | hold Grip 150 ms, move 10 px, release over slot j | none | `moveFrame(cut, i, j)` |
| Tap-move | Move toggle on Selected_Frame, then tap slot j | none | `moveFrame(cut, i, j)` |
| Step | Step < or > | none | `moveFrame(cut, i, i-1)` or `(i, i+1)`; no change at an end |
| Keyboard move | none | Space picks up, ArrowLeft/Right moves one slot, Space or Enter drops, Escape restores | net `moveFrame(cut, i, j)` on drop |
| Undo | Undo button | Ctrl+Z or Cmd+Z (outside a text field) | restores the previous Cut |

**Insertion semantics, defined once** in `core/move-frame.ts`:

```ts
// Remove the frame at `from`, then insert it so that it ends at index `to`.
// All other frames keep their relative order. from === to returns the same cut.
export function moveFrame(cut: readonly FrameId[], from: number, to: number): FrameId[] {
  const next = cut.slice();
  const [f] = next.splice(from, 1);
  next.splice(to, 0, f!);
  return next;
}
```

Examples: `[a,b,c,d]` from 0 to 2 gives `[b,c,a,d]`. From 3 to 1 gives `[a,d,b,c]`.

**Parity argument.** Drag and Move-then-tap call `moveFrame(cut, i, j)` directly. A Step is `moveFrame(c, k, k±1)`, and `moveFrame(moveFrame(c, k, k+1), k+1, k+2) = moveFrame(c, k, k+2)` because the moved frame is the same element and every other frame keeps its relative order, so repeated steps compose to one move. Keyboard arrows are Steps on the picked-up frame and the drop commits the net result. Each of the 12 ordered pairs of distinct slots therefore gives the same Cut by all four methods. The test does not trust this argument: it drives the real controller through each method for all 24 starting cuts and all 12 pairs and compares with an independent `splice` oracle.

**History.** `cut-history.ts` keeps a stack of previous Cuts with capacity 50, so at least 20 changes are retained (Requirement 6.5). A no-op (`from === to`, Step at an end) pushes nothing. A drag, a Step, a Move-then-tap and a keyboard drop each push one entry. Preview, Compare_Control taps and Feedback_Panel interaction push nothing. Submitting at the Lever keeps the history. A new case session clears it. Undo is disabled with `aria-disabled="true"` while the history is empty.

### B5. Scene change within one rendered frame

`preview(frameId)` runs synchronously in the pointer-up handler: controller sets `selected`, then `FrameScene.applyFrameState(frameId, state)` assigns every scene parameter and calls `draw()` immediately, not on the 48 ms ambient tick. The new state is therefore complete on the first rendered frame. The target is 100 ms or less on the Reference_Phone (a target until measured).

- A decorative film-gate flicker overlay runs 120 ms (limit 150 ms) on top of the finished state. It never hides evidence: its peak opacity is 0.25.
- A tap during a running overlay calls `transition.cancel()`, applies the new state and restarts the overlay.
- With `prefers-reduced-motion: reduce` the overlay is skipped.
- Nothing opens a modal layer, dialog or overlay for a preview. The Feedback_Panel and the Discovery_Inspector are not modal.
- Selecting the same frame again applies identical parameters, so the render is identical (Requirement 4.10).

### B6. Lever

The Lever is a vertical column 56 x 180 with a brass handle that rests at the top (raised) and travels 56 px down (lowered), drawn in CSS with a pivot arm.

| Input | Condition | Result |
|---|---|---|
| Tap | down and up on the Lever | evaluate the Cut |
| Drag | pointer moves down 40 px or more from the press point | evaluate the Cut on release or when 40 px is crossed |
| Keyboard | Enter or Space while focused | evaluate the Cut |

- Ready: `aria-label="Pull lever to submit your cut"`.
- Playback: `disabled` plus `aria-label="Lever disabled — playback in progress"`.
- Each activation increments `submittedCuts` by exactly one, including a repeated submission of the same Cut.
- After a wrong result the handle returns to raised and the Lever is ready. Reduced motion changes position with no travel animation.

### B7. Keyboard map and announcements

| Context | Key | Action |
|---|---|---|
| Strip, no pick-up | ArrowLeft / ArrowRight | move focus between slots (roving tabindex) |
| Strip, slot focused | Space | pick up the frame |
| Strip, slot focused | Enter or P | Preview |
| Picked up | ArrowLeft / ArrowRight | move one slot, stop at ends, no wrap |
| Picked up | Space or Enter | drop |
| Picked up | Escape | restore the Cut at pick-up |
| Anywhere outside a text field | Ctrl+Z / Cmd+Z | Undo |
| Lever focused | Enter / Space | submit |
| Help (HUD `?`) | activate | opens an accessible help list of these keys |

Tab order: HUD (Sound, Help, Cases), slot strip, Move, Step <, Step >, Undo, Lever. The `aria-live="assertive"` announcer says, for example, "Picked up Thimble from slot 3 of 4.", "Thimble moved to slot 2 of 4.", "Dropped Thimble in slot 2 of 4.", "Cancelled. Thimble returned to slot 3 of 4." Previews use a polite region: "Showing Wheel." Each slot's `aria-label` is "Slot N of 4: [spoken name]. [Observations]" and is rebuilt on every Cut change.


## Components and Interfaces

### C. Case data model

```ts
// src/missing-reel/types.ts  (no imports from src/engine or src/rooms)
export type FrameId = string;           // lowercase spoken name, e.g. 'thimble'
export type FactId = string;            // e.g. 'ladder.waterline-past-seam'
export interface Stamp { glyph: string; spokenName: string }   // spokenName 'Thimble'

export interface Fact {
  id: FactId;
  observation: string;   // one sentence, observable fact about this one frame, no chronology words
  clause: string;        // noun phrase used in feedback: "the waterline past the tile seam"
}

export interface EvidenceModel {       // keyed by FrameId
  [frame: FrameId]: { directFacts: Fact[]; glassFacts: Fact[] };
}

export interface Constraint {
  id: string;
  priority: number;                     // 0 wins when several are violated
  before: FrameId;
  after: FrameId;
  derivedFrom: [FactId, FactId];        // [fact of `before`, fact of `after`]
  rule: string;                         // "A waterline does not retreat across a seam"
  needsGlass: boolean;                  // true when either fact is a glass fact
}

export interface CameraPose {           // one pose per case, shared by every frame
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  minHalfWidth: number;                 // replaces the hard-coded .52 in webgl.ts
  evidenceRect: { x: number; y: number; w: number; h: number }; // % of free band
}

export interface InspectEntry { id: string; label: string; observation: string }

export interface OptionalDiscovery {
  id: string;                           // 'second-shoeprint' | 'scorch-mark'
  inspectFrame: FrameId;                // frame shown in the inspector
  entries: InspectEntry[];              // 4 to 6, equal form, includes `id`
  hotspots: Record<string, { x: number; y: number; w: number; h: number }>; // % of scene
}

export interface RevealBeat { atMs: number; durationMs: number; event: string }
export interface RevealDefinition {
  holdMs: number;                       // per solved-order frame, >= 400
  beats: RevealBeat[];                  // total with holds <= 5000
  reducedMotionFinal: SceneState;
}

export interface CaseDefinition {
  caseId: 'lobby-leak' | 'projection-booth';
  title: string;
  stamps: Record<FrameId, Stamp>;
  frameOrder: FrameId[];                // authored array order (leak-checked)
  evidence: EvidenceModel;
  constraints: Constraint[];
  scenes: Record<FrameId, SceneState>;  // geometry and mask parameters, not opacity
  lowGlass?: Record<FrameId, GlassParams>; // quality-tier equivalent (same facts)
  camera: CameraPose;
  accessibleDescription: Record<FrameId, string>;
  initialShuffle: FrameId[];
  solution: FrameId[];
  reveal: RevealDefinition;
  discovery: OptionalDiscovery;
}
```

A scene state is a discriminated union. The renderer fully assigns every field on each call, so no frame depends on the one shown before it.

```ts
export type SceneState = LobbySceneState | BoothSceneState;

export interface LobbySceneState {
  kind: 'lobby-leak';
  water: { outline: [number, number][] };                 // floor-space metres (x, z); polygon
  dry: { kind: 'ellipse'; cx: number; cz: number; rx: number; rz: number } | null; // footprint mask
  umbrella: { present: boolean; height: number } ;        // canopy ellipse equals `dry` when present
  ticket: { curl: number };                               // 0 flat .. 1 curled, drives a vertex morph
  drop: boolean;                                          // ceiling drop mesh visible
  shoeprint: { progress: number } | null;                 // decal mask wipe 0..1 (reveal only)
  secondPrint: boolean;                                   // discovery detail, `key` only
}

export interface GlassParams {
  shelfCase: { lidDeg: number; bulbInside: boolean };     // 0 closed, 70 open
  hands: { pose: 'none' | 'lift' | 'carry' | 'seat' | 'withdraw'; t: number };
}

export interface BoothSceneState {
  kind: 'projection-booth';
  doorDeg: number;                  // 0, 45, 90
  seal: 'whole' | 'torn';
  beam: boolean;                    // lens glow and light cone
  packRadius: number;               // take-up film pack, fraction of flange: .28 .55 .9
  socketBulb: boolean;              // bulb base seated (glass hidden by reflector hood)
  hexKeyOnBench: boolean;
  glass: GlassParams;               // single source for the standard and low-quality paths
}
```

**Adding a case.** A routine new case is one file under `cases/` plus one line in `cases/index.ts`. It reuses an existing `kind`, so `FrameScene`, the controller and the views are untouched. A new `kind` needs one props module and one entry in `SCENE_KINDS: Record<kind, ScenePropsFactory>`. The registry throws at import if validation fails.

**Validator.** `validateCase(caseDef, { dropGlass })` is a pure function of the case data, with no DOM, renderer or AudioContext.

```
validateCase(c, {dropGlass=false}):
  constraints = c.constraints.filter(k => !(dropGlass && k.needsGlass))
  for k in constraints:
     assert fact k.derivedFrom[0] in facts(c.evidence[k.before])   // direct or glass
     assert fact k.derivedFrom[1] in facts(c.evidence[k.after])
  sat = [p for p in permutations(c.frameOrder) if all(idx(p,k.before) < idx(p,k.after) for k in constraints)]
  if dropGlass: return sat                       // caller asserts the expected candidate set
  assert len(sat) == 1 and sat[0] == c.solution
  assert distinct frame ids, distinct stamp names, distinct glyphs
  leak checks: c.solution != each of
     alphabetical asc/desc by frameId, glyph code point asc/desc,
     c.frameOrder, c.initialShuffle, thumbnail order at first display (= initialShuffle),
     filename order asc/desc (frame assets have no digits and are sorted by name)
     -> on a match, fail naming the case and the ordering
  assert c.initialShuffle != c.solution
  assert initialShuffle is not one swap and not one moveFrame away from the solution
  for each of the 23 wrong p:
     r = evaluateCut(p, c)                       // exactly one constraint (lowest priority index)
     text = buildFeedback(r.constraint, p, c)
     assert slots in text equal index(p, frame) + 1 for both cited frames
     assert each cited clause belongs to the cited frame's facts
     assert the cited frame in the lower submitted slot is the constraint's `after` frame
       (the violated direction is the one the sentence describes)
  assert deriveFactIds(c.scenes[f]) covers every fact id of f   // data really encodes the facts
```

**Feedback template** (`feedback.ts`). Frames are cited in submitted slot order, lower slot first.

```
"In your cut, slot {s1} ({Name1}) shows {clause1} and slot {s2} ({Name2}) shows {clause2}. {rule}, so these two slots cannot stand in that arrangement."
```

The template states ordering only about the submitted slots. It never states the correct order or a destination slot. Rules and clauses avoid the banned chronology words (Requirement 3.3).

**Evaluator.** `evaluateCut` locates the two frames of each constraint independently with `indexOf`, iterates constraints by ascending `priority`, and returns the first violated one. It takes only the cut and the case, so discovery state cannot influence it (Requirement 11.10).

### D. Case `lobby-leak` (tutorial)

**Frames:** `anchor` △, `comet` ○, `key` ◇, `ladder` □. **Solution:** `comet`, `anchor`, `ladder`, `key`. **Initial shuffle:** `ladder`, `key`, `anchor`, `comet` (no frame in its solution slot, two moves from the solution, not one swap).

**Scene.** One camera, about 1.35 m above the floor, looking down at a tiled lobby floor patch (x -1.8..1.8 m, z -1.6..1.9 m, tiles 0.4 m). A brass strip, the tile seam, runs across the patch at z = 0. The camera is on the positive z side, so the seam is a horizontal line across the middle of the evidence band. The umbrella stand is at the left edge. The ceiling stain with a drop hangs above the patch. Water leaves the patch from the near side and spreads away from the camera toward and across the seam.

```
Common layout (not to scale)         far wall
  +--------------------------------------+
  |  ceiling stain       (drop)          |
  |   [stand]        umbrella canopy      |   canopy hangs 1.35 m up
  |                                      |
  |  . . . . . . . . . . . . . . . . .  |   far tile rows (z < 0)
  |  . . . . . . . . . . . . . . . . .  |
  |  ===== brass tile seam (z = 0) =====  |
  |  . . . . . . . . . . . . . . . . .  |   near tile rows (z > 0)
  |  . . .   dry footprint ellipse . . .  |
  |  . . . . . . .  [ticket]  . . . . .  |
  +--------------------------------------+  camera
```

```
comet                                   anchor
+--------------------------------+      +--------------------------------+
| ceiling stain  (o) drop        |      | ceiling stain  (o) drop        |
| [stand]                        |      | [stand]        _.-==-._ canopy |
|                                |      |                                |
| . . . . . . . . . . . . . . .  |      | . . . . . . . . . . . . . . .  |
| . . . . . . . . . . . . . . .  |      | . . . . . . . . . . . . . . .  |
| ======= brass seam ==========  |      | ======= brass seam ==========  |
| . . . . . . . . . . . . . . .  |      | . ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ . .  |
| . . . . . . . . . . . . . . .  |      | ~ ~ (. . . . .) ~ ~ ~ ~ ~ ~ ~  |
| . . . . . [=] ticket flat      |      | ~ ~ ( . dry . ) ~ ~ ~ [=/] curl |
+--------------------------------+      +--------------------------------+

ladder                                  key
+--------------------------------+      +--------------------------------+
| ceiling stain  (o) drop        |      | ceiling stain   (no drop)      |
| [stand]        _.-==-._ canopy |      | [stand]  :  faint 2nd print    |
|                                |      |                                |
| . . . . . . . . . . . . . . .  |      | . . . ~ ~ ~ ~ ~ ~ ~ ~ . . . .  |
| . . . . ~ ~ ~ ~ ~ ~ . . . . .  |      | . ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ . .  |
| ======= brass seam ==========  |      | ======= brass seam ==========  |
| . ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ . .  |      | ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~  |
| ~ ~ (. . . . .) ~ ~ ~ ~ ~ ~ ~  |      | ~ ~ (. . . . .) ~ ~ ~ ~ ~ ~ ~  |
| ~ ~ ( . dry . ) ~ ~ ~ [=/] curl |      | ~ ~ ( . dry . ) ~ ~ ~ [=/] curl |
+--------------------------------+      +--------------------------------+
```

The ASCII is an author's sketch. `~` is wet floor, `( . )` is the dry footprint, the canopy is drawn only where the umbrella is present. In `key` the dry ellipse remains with no umbrella above it.

**Decisive visible differences between pairs.**

| Pair | Difference the player can see |
|---|---|
| `comet` / `anchor` | `comet` has a flat ticket and a dry floor with no waterline. `anchor` has a curled ticket corner and a pool that stops short of the seam. |
| `anchor` / `ladder` | The waterline in `anchor` stops short of the seam. In `ladder` it lies one tile row past the seam. |
| `ladder` / `key` | Both lie past the seam. `ladder` reaches one tile row past. `key` reaches three tile rows past, and has no umbrella above the dry footprint. |
| `comet` / `ladder`, `comet` / `key` | Dry, unmarked floor versus a waterline past the seam. |
| `anchor` / `key` | Short of the seam versus three tile rows past it. |

**Mechanisms (no opacity-of-a-rectangle tricks).**

- **Water extent.** `water.outline` is a polygon in floor space. `lobby-props.ts` rasterises it into a 512 x 512 `CanvasTexture` mask on every `applyFrameState`: fill the polygon, subtract the dry ellipse with the even-odd rule, add a bright rim stroke along the outer edge so the waterline reads as a line. The decal plane sits at y = 0.004 over the tile floor. The outlines differ in vertices and area per frame.
- **Seam crossing.** The seam is a static brass mesh at z = 0. Outlines: `anchor` minimum z = 0.30 (short by 0.30 m), `ladder` minimum z = -0.45 (one tile row past), `key` minimum z = -1.25 (three tile rows past).
- **Dry canopy footprint.** `dry` is an ellipse (cx 0.1, cz 1.0, rx 0.55, rz 0.34). It is the umbrella's canopy outline on the floor. It is a geometry parameter of the scene state, so in `key` it is still cut out of the water mask after `umbrella.present` is false.
- **Ticket curl.** One `PlaneGeometry(0.16, 0.09, 8, 4)`. `ticket.curl` (0 for `comet`, 0.8 otherwise) drives a vertex displacement of the corner. No second mesh, no swap of opacity.
- **Shoeprint.** A decal mask drawn from a shoe outline. `progress` wipes it from heel to toe. It is used only in the reveal.
- **Reset.** `applyFrameState` assigns water mask, dry mask, ticket morph, umbrella visibility and height, drop mesh, shoeprint decal, second print, light intensities and the pose on every call.

**Evidence table (direct facts only).** Observations are one-sentence facts about a single frame.

| Frame | Fact id | Observation | Clause for feedback |
|---|---|---|---|
| `comet` | `comet.floor-dry` | The tile floor is dry and carries no waterline. | a dry floor with no waterline |
| `comet` | `comet.ticket-flat` | The ticket lies flat on the floor. | the ticket lying flat |
| `comet` | `comet.drop` | A water drop hangs from the ceiling stain above the floor patch. | a drop hanging from the ceiling stain |
| `comet` | `comet.no-umbrella` | No umbrella is in view. | no umbrella in view |
| `anchor` | `anchor.ticket-curled` | The ticket has a corner curled upward. | the ticket corner curled upward |
| `anchor` | `anchor.umbrella` | An open umbrella hangs over the floor patch. | an open umbrella over the patch |
| `anchor` | `anchor.waterline-short` | The waterline stops short of the tile seam. | the waterline short of the tile seam |
| `anchor` | `anchor.drop` | A water drop hangs from the ceiling stain above the umbrella. | a drop hanging from the ceiling stain |
| `ladder` | `ladder.umbrella` | An open umbrella hangs over the floor patch. | an open umbrella over the patch |
| `ladder` | `ladder.waterline-past` | The waterline lies past the tile seam, one tile row beyond it. | the waterline past the tile seam |
| `ladder` | `ladder.dry-canopy` | The floor under the umbrella canopy is dry. | a dry floor under the canopy |
| `ladder` | `ladder.ticket-curled` | The ticket has a corner curled upward. | the ticket corner curled upward |
| `key` | `key.no-umbrella` | No umbrella is in view. | no umbrella in view |
| `key` | `key.waterline-deep` | The waterline lies past the tile seam, three tile rows beyond it. | the waterline three tile rows past the seam |
| `key` | `key.dry-footprint` | A dry patch with a rounded canopy-shaped outline marks the wet floor. | a dry patch shaped like a canopy |
| `key` | `key.ticket-curled` | The ticket has a corner curled upward. | the ticket corner curled upward |

The `ladder` clause reads "the waterline past the tile seam" and the `anchor` clause reads "the waterline short of the tile seam", so the template produces the feedback quoted in Requirement 15.8 verbatim.

**Constraints (each derived from a stated pair of facts).**

| Priority | Id | before | after | derivedFrom | Rule sentence |
|---|---|---|---|---|---|
| 0 | `lobby-seam` | `anchor` | `ladder` | `anchor.waterline-short`, `ladder.waterline-past` | A waterline does not retreat across a seam |
| 1 | `lobby-ticket` | `comet` | `anchor` | `comet.ticket-flat`, `anchor.ticket-curled` | A ticket curled by water does not flatten itself |
| 2 | `lobby-extent` | `ladder` | `key` | `ladder.waterline-past`, `key.waterline-deep` | A waterline does not retreat across tile rows |
| 3 | `lobby-dry` | `comet` | `key` | `comet.floor-dry`, `key.waterline-deep` | A floor does not shed a waterline once water has spread across it |

The chain `comet < anchor < ladder < key` leaves exactly one of the 24 orders.

**Wrong cut with quoted feedback.** The player submits `ladder`, `comet`, `key`, `anchor` (slots 1 to 4).

| Constraint | Locations in the cut | Satisfied |
|---|---|---|
| `lobby-seam` anchor before ladder | anchor slot 4, ladder slot 1 | **violated** |
| `lobby-ticket` comet before anchor | comet slot 2, anchor slot 4 | yes |
| `lobby-extent` ladder before key | ladder slot 1, key slot 3 | yes |
| `lobby-dry` comet before key | comet slot 2, key slot 3 | yes |

Exactly one constraint is violated, so it is returned. The cited frames are in slot 1 and slot 4, which are not adjacent (`comet` and `key` sit between them). Feedback shown:

> In your cut, slot 1 (Ladder) shows the waterline past the tile seam and slot 4 (Anchor) shows the waterline short of the tile seam. A waterline does not retreat across a seam, so these two slots cannot stand in that arrangement.

Direction check: slot 1 holds the frame with the waterline past the seam and slot 4 holds the frame with the waterline short of it, so the submitted order has the waterline retreating. The underlying observations are `ladder.waterline-past` and `anchor.waterline-short`. The highlighted slots are 1 and 4, and Compare_Control offers "Show Ladder" and "Show Anchor". Alternation between the two frames takes one tap each, with no preview cycle and no modal layer. This Cut is a regression case in the Case_Validator (Requirement 15.9).

**Solve reveal (legible muted, 4.8 s).** The four frames play in the solved order for 400 ms each (1600 ms), then:

| Time in reveal | What geometry and light do |
|---|---|
| 0 to 600 ms | The scene holds the `key` state. Key light drops to 40 percent. The dry footprint ellipse gets a bright rim line. |
| 600 to 2200 ms | A wet shoeprint forms inside the dry footprint, wiped from heel to toe by the decal mask, with a specular sheen. The room stays empty. |
| 2200 to 3200 ms | A drop falls from the ceiling stain into the print and a ripple ring spreads. Hold. |

Reduced motion shows the four frames with no transition, then the final state (print complete) as a still. The reveal needs no audio to be understood.

**Optional discovery `second-shoeprint`.** After the solve the inspector shows the `key` frame. The discovery is a faint second wet print beside the umbrella stand, visible in `key` only. It is not in any constraint, feedback string or solving observation. The inspector offers hotspots and an equal-form accessible list of five entries: `second-shoeprint` ("A faint wet print on the floor beside the umbrella stand."), `ceiling-stain` ("A damp stain on the ceiling above the floor patch."), `brass-seam` ("A brass strip across the tile floor."), `umbrella-stand` ("An empty umbrella stand at the left edge."), `ticket` ("A paper ticket on the floor near the patch."). Selecting `second-shoeprint` records the discovery for the session. Selecting a decoy shows that detail's observation and changes nothing. Leaving with no discovery shows "Look more carefully and play again." without naming a frame or detail. Hotspot centres are at least 52 px apart at 320 px width so each 44 px target keeps an 8 px gap.


### E. Case `projection-booth` (signature)

**Frames:** `compass` ◆, `lantern` ▲, `thimble` ●, `wheel` ■. **Solution:** `thimble`, `lantern`, `wheel`, `compass`. **Initial shuffle:** `wheel`, `compass`, `thimble`, `lantern` (no frame in its solution slot, two moves from the solution).

Stamp glyph order by code point is `wheel` ■ U+25A0, `lantern` ▲ U+25B2, `compass` ◆ U+25C6, `thimble` ● U+25CF, so neither glyph order matches the solution. Alphabetical order is `compass`, `lantern`, `thimble`, `wheel`, reverse alphabetical is `wheel`, `thimble`, `lantern`, `compass`. Neither matches.

**The incident.** The projector lamp is swapped by an unseen figure. The shelf case holding the spare bulb has a clear lid, so a bulb inside a closed case is visible. The camera stands in front of the projector and looks at its lamphouse and its front housing glass. The shelf is on the wall behind the camera, so it is never in the direct view at any aspect ratio. The housing glass shows it by authored reflection.

#### E1. The two candidate timelines

| | Order | Why it fits the direct view |
|---|---|---|
| **True timeline** | `thimble`, `lantern`, `wheel`, `compass` | The door goes closed, wide open, half open, closed. The seal goes whole, then torn throughout. The film pack goes small, medium, medium, large. |
| **Strongest false timeline** | `thimble`, `wheel`, `lantern`, `compass` | The door goes closed, half open, wide open, closed, which is the natural way to open a door. The hex key is taken out for the wide-open frame. The seal and pack are identical to the true timeline because `lantern` and `wheel` share them. |

Direct facts cannot separate the two: the only direct differences between `lantern` and `wheel` are the door angle and the hex key on the bench, and both change in either direction.

#### E2. Four-frame evidence table

| Frame | Seen directly | Seen in the housing glass | Ambiguous |
|---|---|---|---|
| `thimble` | Lamphouse door closed. Paper seal whole across the door edge. Beam lit. Take-up film pack small. Bench clear. | Shelf case closed, bulb inside. | Nothing about the glass in this frame separates it from `lantern`. |
| `lantern` | Door wide open. Seal torn and hanging. Beam off. Pack medium. Bulb base seated in the socket (glass hidden by the reflector hood). Hex key on the bench. | Shelf case closed, bulb inside. | Whether the door was opened or closed from here. Whether the key is being fetched or put away. |
| `wheel` | Door half open. Seal torn and hanging. Beam off. Pack medium. Bulb base seated in the socket. Bench clear. | Shelf case open and empty. | Same as `lantern`: door angle and key are reversible. |
| `compass` | Door closed. Seal torn and hanging. Beam lit. Pack large. Bench clear. | Shelf case open and empty. | None needed. |

Fact ids and observations (all chronology-free):

| Fact id | Observation | Clause |
|---|---|---|
| `thimble.seal-whole` | The paper seal lies whole across the lamphouse door edge. | the paper seal whole across the door edge |
| `thimble.door-closed`, `thimble.beam-on`, `thimble.pack-small`, `thimble.bench-clear` | The lamphouse door is closed. The beam is lit. The take-up reel holds a small pack of film. The bench is clear. | n/a |
| `thimble.glass-case-closed-bulb` (glass) | The shelf case is closed with its bulb inside, seen in the housing glass. | the shelf case closed with its bulb inside in the housing glass |
| `lantern.seal-torn` | The paper seal hangs torn from the lamphouse door edge. | the paper seal torn and hanging |
| `lantern.pack-medium` | The take-up reel holds a medium pack of film. | a medium film pack on the take-up reel |
| `lantern.door-wide`, `lantern.beam-off`, `lantern.socket-bulb`, `lantern.hex-key` | The door stands wide open. The beam is off. A bulb base sits in the lamp socket. A hex key lies on the bench. | n/a |
| `lantern.glass-case-closed-bulb` (glass) | The shelf case is closed with its bulb inside, seen in the housing glass. | the shelf case closed with its bulb inside in the housing glass |
| `wheel.seal-torn` | The paper seal hangs torn from the lamphouse door edge. | the paper seal torn and hanging |
| `wheel.pack-medium` | The take-up reel holds a medium pack of film. | a medium film pack on the take-up reel |
| `wheel.door-half`, `wheel.beam-off`, `wheel.socket-bulb`, `wheel.bench-clear` | The door stands half open. The beam is off. A bulb base sits in the lamp socket. The bench is clear. | n/a |
| `wheel.glass-case-open-empty` (glass) | The shelf case is open and empty, seen in the housing glass. | the shelf case open and empty in the housing glass |
| `compass.seal-torn` | The paper seal hangs torn from the lamphouse door edge. | the paper seal torn and hanging |
| `compass.pack-large` | The take-up reel holds a large pack of film. | a large film pack on the take-up reel |
| `compass.door-closed`, `compass.beam-on`, `compass.bench-clear` | The door is closed. The beam is lit. The bench is clear. | n/a |
| `compass.glass-case-open-empty` (glass) | The shelf case is open and empty, seen in the housing glass. | the shelf case open and empty in the housing glass |

The housing-glass observations are labelled "seen in the housing glass" in the accessible list and the Fallback_Presenter (Requirement 16.8).

#### E3. Constraints and the reflection-disabled check

| Priority | Id | before | after | derivedFrom | needsGlass | Rule sentence |
|---|---|---|---|---|---|---|
| 0 | `booth-seal-lantern` | `thimble` | `lantern` | `thimble.seal-whole`, `lantern.seal-torn` | no | A torn seal does not mend |
| 1 | `booth-seal-wheel` | `thimble` | `wheel` | `thimble.seal-whole`, `wheel.seal-torn` | no | A torn seal does not mend |
| 2 | `booth-pack-lantern` | `lantern` | `compass` | `lantern.pack-medium`, `compass.pack-large` | no | Film wound onto a take-up reel is not given back while the projector runs forward |
| 3 | `booth-pack-wheel` | `wheel` | `compass` | `wheel.pack-medium`, `compass.pack-large` | no | Film wound onto a take-up reel is not given back while the projector runs forward |
| 4 | `booth-glass-case` | `lantern` | `wheel` | `lantern.glass-case-closed-bulb`, `wheel.glass-case-open-empty` | **yes** | A spare bulb removed from its case does not return to the case during a bulb swap |

**Evidence-model test (runs without a DOM).**

1. With `dropGlass: true`, only priorities 0 to 3 apply. `thimble` must precede `lantern` and `wheel`, and `compass` must follow both. The satisfying orders are exactly `thimble, lantern, wheel, compass` and `thimble, wheel, lantern, compass`. The other 22 orders each break at least one of the four constraints. The two orders differ in the relative position of exactly two frames, `lantern` and `wheel`.
2. With glass facts restored, priority 4 requires `lantern` before `wheel`, which removes `thimble, wheel, lantern, compass`. Exactly one order remains, and it equals the solution.

The solution depends on the glass fact. A player who ignores the housing glass is left with a fair 50 percent guess on the one pair the direct view cannot decide.

#### E4. The four frames from the single camera

The camera is at about (0.2, 1.45, 2.4) looking at the lamphouse and front glass. The glass is a brass-framed panel on the front of the projector housing, about 34 percent of the screen width.

```
thimble                                  lantern
+----------------------------------+     +----------------------------------+
| +-----------+      ,-"""-.       |     | +--+                ,-"""-.     |
| | LAMPHOUSE |     / (o) pack \    |     | |/ |  door wide    / ((o)) \    |
| | door shut |     \  small  /     |     | |  | open (90deg)  \ medium/    |
| |=seal whole|      `-.___.-'      |     | +--+ seal torn ~~   `-.___.-'   |
| +-----------+                      |     |  [socket: bulb base]            |
| [housing]==lens>>> BEAM LIT        |     | [housing]==lens   (beam off)    |
| +------ glass -------+            |     | +------ glass -------+          |
| | [ case closed ]     |  bench     |     | | [ case closed ]     | bench    |
| |   (*) bulb inside   |  ______    |     | |   (*) bulb inside   | _hexkey_ |
| +---------------------+            |     | +---------------------+          |
+----------------------------------+     +----------------------------------+

wheel                                    compass
+----------------------------------+     +----------------------------------+
| +-----------+      ,-"""-.       |     | +-----------+      ,-"""-.       |
| |LAMPHOUSE /|     / ((o)) \      |     | | LAMPHOUSE |     /((((o)))\     |
| | door half/ open  \ medium /     |     | | door shut |     \ large  /     |
| |  seal torn~~      `-.___.-'     |     | | seal torn~|      `-.___.-'     |
| +-----------+ [socket: bulb base] |     | +-----------+                     |
| [housing]==lens   (beam off)      |     | [housing]==lens>>> BEAM LIT       |
| +------ glass -------+            |     | +------ glass -------+            |
| | [ case OPEN, empty ]|  bench     |     | | [ case OPEN, empty ]|  bench    |
| |   \_ lid up _/      |  ______    |     | |   \_ lid up _/      |  ______   |
| +---------------------+            |     | +---------------------+           |
+----------------------------------+     +----------------------------------+
```

Labels in the sketch are for authors. The game shows no text in the scene.

#### E5. How the glass works in the renderer

| Path | Mechanism |
|---|---|
| **Standard tier** | The glass material samples a 256 x 256 `WebGLRenderTarget`. A small reflection scene holds the shelf, the case with a clear lid, the bulb and the hands. It is rendered once per `applyFrameState` and once per reveal step, not every frame, because a frame is a frozen exposure. The reflection scene is authored, not a true mirror, so the unseen figure can appear in the glass only. A 20 percent tint and a brass frame sit on top. |
| **Low tier** | The same `GlassParams` are drawn into a 256 x 256 2D canvas (case outline, lid angle, glowing bulb disc, hands) and used as a `CanvasTexture`. No render target and no second scene. |
| **Fallback_Presenter** | The same `GlassParams` render an SVG panel next to the HTML frame. |
| **Accessible presentation** | The glass observation is listed as a separate line labelled "seen in the housing glass". |

All four paths read one `GlassParams` object per frame, so they carry the same facts. `deriveFactIds` turns `lidDeg` and `bulbInside` into `glass-case-closed-bulb` or `glass-case-open-empty` and the audit compares that set with the evidence model for every path.

**Legibility at phone size.** At 320 px the glass is at least 100 x 64 px. The case occupies at least 56 x 36 px of it. The two states differ by three cues: lid angle (0 versus 70 degrees, an obvious tilt), a bright amber bulb disc at least 12 px across against dark velvet (contrast 7:1 or better), and the empty velvet where the bulb was. The glass tint is held to 20 percent so the bulb keeps its contrast. The camera places the glass inside the evidence band (y 60 to 240 at 320 x 568), above the Feedback_Panel. These are design budgets. They need a real-device capture to confirm (section I).

**Decisive fact survives the three stress cases.** (1) Portrait framing: `evidenceRect` includes the glass and `minHalfWidth` keeps the lamphouse and glass in frame at 0.56 aspect. (2) Muted audio: no clue is carried by sound. (3) Low tier: same `GlassParams`, drawn by the baked path. Each is an automated screenshot check on `projection-booth` (section H) plus a manual check on the Reference_Phone.

#### E6. Wrong cuts with quoted feedback

**Strongest false timeline.** The player submits `thimble`, `wheel`, `lantern`, `compass`. Only `booth-glass-case` is violated (`lantern` is at slot 3 and `wheel` at slot 2). Slots 2 and 3 are adjacent in this Cut:

> In your cut, slot 2 (Wheel) shows the shelf case open and empty in the housing glass and slot 3 (Lantern) shows the shelf case closed with its bulb inside in the housing glass. A spare bulb removed from its case does not return to the case during a bulb swap, so these two slots cannot stand in that arrangement.

Direction check: slot 2 holds the open, empty case and slot 3 holds the closed case with its bulb. The submitted order has the bulb back in the case, which the rule says cannot happen. The observations are `wheel.glass-case-open-empty` and `lantern.glass-case-closed-bulb`. This is the regression case for Requirement 16.11.

**A non-adjacent example.** The player submits `lantern`, `wheel`, `compass`, `thimble`. Violations: `booth-seal-lantern` (`thimble` slot 4, `lantern` slot 1), `booth-seal-wheel` (slot 4, slot 2), `booth-pack-lantern` is satisfied (`lantern` slot 1, `compass` slot 3), `booth-pack-wheel` is satisfied. Priority 0 wins:

> In your cut, slot 1 (Lantern) shows the paper seal torn and hanging and slot 4 (Thimble) shows the paper seal whole across the door edge. A torn seal does not mend, so these two slots cannot stand in that arrangement.

Slots 1 and 4 are not adjacent. Direction check: the torn seal sits in the lower slot and the whole seal in the higher slot, so the submitted order has a torn seal mending.

#### E7. Solve reveal (5 s total, legible muted)

The four solved-order frames play for 400 ms each (1600 ms). The reveal then runs 3400 ms in the same camera pose, as one continuous shot, starting from the `lantern` state (door wide open, seal torn, socket holding a bulb base).

| Time in reveal | Direct view | Housing glass |
|---|---|---|
| 0 to 500 ms | Key light dims to 35 percent. Door wide open. | The glass brightens to full. Case closed with its bulb. |
| 500 to 1500 ms | Nothing moves. No person. | Two pale hands rise into the glass, lift the lid (0 to 70 degrees) and take the glowing bulb. The case is now open and empty, the `wheel` glass fact. |
| 1500 to 2500 ms | The socket base glows amber and a bulb seats itself, with no hand in view. | The hands carry the bulb to a reflected socket and turn it home. |
| 2500 to 3400 ms | The door swings from wide to closed. The beam ignites: lens glow plus light cone. | The hands withdraw. The lid stays up, the case stays empty. |

The event acts on the thing the player deduced: the spare bulb leaves its case, so the closed case with its bulb really came first. The figure exists only in the glass. Geometry (lid, door) and light (socket glow, beam) carry every event, so a muted five-second clip tells the story. Requirement 16.12 asks for the hands to lift the bulb and seat it in the socket in the glass while the direct view shows no person. This design shows the lifting and carrying in the glass and the seating in both (a reflected socket in the glass, the real socket in the direct view). With reduced motion the frames play in solved order with no transition, then the final still (door closed, beam lit, case open and empty).

#### E8. Optional discovery `scorch-mark`

After the solve the inspector shows the `compass` frame. The discovery is a thumb-sized scorch mark on the bench top at the far end, visible in `thimble`, `wheel` and `compass` and covered by the key only in `lantern`. It appears in no constraint, solving observation or feedback string. Entries (five, equal form): `scorch-mark` ("A dark scorch mark on the bench top."), `reel-flange` ("A brass flange on the take-up reel."), `lens-barrel` ("A black lens barrel on the housing."), `door-hinge` ("A steel hinge on the lamphouse door."), `bench-clamp` ("An iron clamp on the bench edge."). Selection rules, hotspot spacing and the not-found prompt are as in section D.

#### E9. Paper-testable sheet

Print at A4. Cut out the glass flap so it can be covered.

```
THE MISSING REEL  projection-booth   paper test sheet            Player: ____
+------------------+------------------+------------------+------------------+
| (A) stamp ■ WHEEL| (B) stamp ◆ COMPASS| (C) stamp ● THIMBLE| (D) stamp ▲ LANTERN|
| [direct drawing] | [direct drawing] | [direct drawing] | [direct drawing] |
| ...door half...  | ...door shut...  | ...door shut...  | ...door wide...  |
| +--GLASS FLAP--+ | +--GLASS FLAP--+ | +--GLASS FLAP--+ | +--GLASS FLAP--+ |
| | case open/    | | | case open/    | | | case closed/  | | | case closed/  | |
| | empty (hidden)| | | empty (hidden)| | | bulb (hidden) | | | bulb (hidden) | |
| +---------------+ | +---------------+ | +---------------+ | +---------------+ |
+------------------+------------------+------------------+------------------+
Round 1: flaps CLOSED (glass covered). Arrange the four cards in the order you
  believe it happened. Write it: __ __ __ __   Confidence 1-5: __
Round 2: lift the flaps. Rearrange if you want. Write it: __ __ __ __
Questions (write the player's own words):
 1. Which two cards could you not put in order at first? Why?
 2. What did you notice in the glass? What did it change?
 3. Did you order by stamp, by position on the table, or by guessing?
 4. Say the contradiction you would give a friend who got it wrong.
Result: ________  (leave PENDING until a player is observed)
```

Round 1 should end with two orders in play, which confirms the two-candidate design on paper before any art is made.

### F. Case `foyer`: deferred

`foyer` is **deferred**. It is not in the Launch_Set, the Case_Intro or the Review_Selector. The `foyer` frames (`bell`, `mirror`, `needle`, `orchid`) have no authored solution.

**Admission checklist (Requirement 17.2).**

- [ ] A deduction different from irreversible-state ordering (lobby) and reflection (booth).
- [ ] Passes `validateCase`: exactly one of 24 orders, no leak orderings, fair shuffle.
- [ ] Passes the Audit_Test and the reflection/low-tier parity check where it applies.
- [ ] Does not sort by timestamp or clock time (Requirement 17.3).
- [ ] Does not depend on motion within a frozen frame (Requirement 17.4).
- [ ] Every wrong-cut feedback agrees with the evidence of the two cited frames (Requirement 17.5).
- [ ] One feedback example in the Requirement 9 form and one reveal legible with sound muted.
- [ ] A supernatural payoff accepted in review.

**Candidate sketch (not authored).** A layering deduction in the foyer: confetti, a dragged velvet rope, a dropped bell and a dusting of orchid petals lie on the floor, and each frame shows a different subset where objects overlap. A footprint lying on top of confetti means the confetti was there for the footprint; a rope that drags through petals leaves a swept lane the petals do not refill. Each constraint is a stack order visible in one frame, with no clock, no timestamp and no motion. The previous draft's clock, rope and full-house display clues are removed.

**Decision (task 4.15, December 1, 2026).** `foyer` stays deferred. The user chose not to admit it. No admission checklist item above is claimed, no `cases/foyer.ts` is authored and nothing is added to `LAUNCH_SET`. The Launch_Set stays `[lobby-leak, projection-booth]` and the Case_Intro states 2 cases.

**Launch set statement.** The Launch_Set is `[lobby-leak, projection-booth]`, two cases, in that fixed order. The daily case is index `utcDay mod 2`, where `utcDay = Math.floor(sessionStartMs / 86_400_000)` and `sessionStartMs = Date.now()` is read once at session start (the existing `getPuzzleIndexForTimestamp`). A session continues its case across midnight UTC. The Case_Intro reads "The Missing Reel launches with 2 cases" and adds "You have played this case before." when browser-local history holds a solve of the same `caseId`, before the strip is live. If `localStorage` throws, history is empty. Practice always serves `lobby-leak`. Practice, review and `?case=<caseId>` sessions write nothing to the daily history. An unknown `case` value is ignored and the daily case starts. The Review_Selector lists every finished case by title and id. If time runs short, polish of `lobby-leak` and `projection-booth` is protected and `foyer` stays cut.


### G. Renderer, quality tiers, audio and accessibility

**Single reusable scene.** `FrameScene` builds the shell once, builds the props of the active case once (`SCENE_KINDS[kind]`) and never rebuilds geometry between frames. `applyFrameState(frameId, state)` assigns, in full, every item below, so no frame depends on the one shown before:

| Reset item | Lobby | Booth |
|---|---|---|
| Masks | water mask canvas redrawn, dry ellipse redrawn | none |
| Morphs | ticket curl vertex displacement | lamphouse door angle, reel pack radius |
| Visibility | umbrella, drop, second print, shoeprint decal | seal state, socket bulb, hex key, beam cone and lens glow |
| Light | key and fill intensity, rim light | key and fill intensity, lens glow |
| Glass reflection source | none | `GlassParams` into render target or baked canvas |
| Camera | `setPose(case.camera)`, `setViewOffset` for the dock | same |
| Shadow map | `needsUpdate = true` after any caster moves | same |

**Camera framing.** Every frame of a case uses the one `CameraPose`. `minHalfWidth` replaces the `.52` in the existing FOV fit so the case's evidence stays in frame across aspect ratios. `camera.setViewOffset` shifts the render so `evidenceRect` is centred in the free band between the HUD and the Feedback_Panel (y 60 to 240 at 320 x 568). Thumbnails are rendered at runtime from the same state, so there are no frame image files and no asset names to leak order.

**Quality tiers.**

| | Standard | Low |
|---|---|---|
| Pixel ratio | min(devicePixelRatio, 1.5) | 1 |
| Shadows | `PCFShadowMap`, `autoUpdate=false` | off |
| `dressTheatre` lights | full | no shadow `SpotLight`, no sconce `PointLight` |
| Glass | render target | baked canvas, same `GlassParams` |
| Water, dry, ticket, shoeprint | canvas masks | identical |

`quality-monitor.ts` samples requestAnimationFrame deltas during full-rate periods only (transition, reveal, drag). If the average exceeds 50 ms for more than 500 ms, the scene switches to Low for the rest of the session (Requirement 19.3). The first 10 frames after a visibility change or restored context are ignored. A software renderer string (SwiftShader, llvmpipe) starts the session in Low. Targets: time to interactive 4 s or less on 4G, 30 fps or better sustained, preview change within one rendered frame (100 ms or less). These are targets until measured on the Reference_Phone; case notes mark them PENDING (Requirement 19.9).

**Context loss.** On `webglcontextlost` the handler calls `preventDefault()`, stops the loop and switches to the Fallback_Presenter at once. The Cut, Selected_Frame, Move_History and submitted-cut count live in the controller and are untouched. On `webglcontextrestored` the scene re-uploads masks and the glass texture and switches back. The old `{ once: true }` handler is replaced.

**Fallback_Presenter.** Pure SVG plus HTML drawn from the same `SceneState` and `GlassParams`: water polygon, dry ellipse, umbrella, ticket, door angle, seal, pack ring, bench, glass panel, plus the observation list. Fact parity is checked by `deriveFactIds`.

**Audio.** `TheatreSound.cue(sound)` is a switch with a `notes` array and ternaries for type and length. It becomes a table `{ notes, type, length, stagger, endRatio }`; the five existing entries keep their exact values. Added entries:

| Cue | Used for | Sound |
|---|---|---|
| `film-touch` | each Preview | sine about 2800 Hz, 60 ms burst, fast decay |
| `splice` | each completed move | triangle 740 Hz click, 40 ms, then a short filtered-noise rustle 20 ms later |
| `projection-start` | lever with a correct cut | drone ramps to 61.74 Hz over 0.8 s |
| `reveal` | start of the reveal | 55 Hz plus 82.5 Hz chord, 1.0 s, with an 880 Hz bell |

`enable()` is called from the entry button, the first user gesture, and returns false on failure, which shows a retry control in the HUD. `visibilityChanged()` gains `context.suspend()` on hidden and `resume()` on visible, and `FrameScene` stops and restarts its rAF with it. `toggle()` is the mute control. No clue or event is carried by audio alone. Reduced motion removes the flicker overlay, lever travel, door swing, drift and the reveal motion.

**Accessible presentation.** Every frame has an observation list: direct facts first, glass facts as separate lines labelled "seen in the housing glass". The accessible name begins with the stamp's spoken name. No line contains a chronology word. A reader of the lists alone can solve the case. Discovery details are not in the solving lists; they live in the post-solve inspector list. Focus indicator on every control is the 2 px `#ffdf94` outline from `style.css`. Observation and feedback text is `#f6eada` on `#171112` (above 4.5 to 1).

## Data Models

The case model is section C. Runtime state and storage:

```ts
export interface BenchState {
  phase: 'entry' | 'intro' | 'playing' | 'revealing' | 'solved' | 'inspecting';
  caseId: CaseDefinition['caseId'];
  mode: 'daily' | 'practice' | 'review';
  cut: FrameId[];                              // length 4
  selected: FrameId;                           // frame the scene shows
  moveArmed: boolean;                          // Move_Control pressed
  pickup: { from: number; cutAtPickup: FrameId[] } | null;
  history: FrameId[][];                        // bounded stack, capacity 50
  submittedCuts: number;
  feedback: null | { constraintId: string; cited: [FrameId, FrameId]; text: string };
  discoveryFound: boolean;
}

export interface ShareInput { caseId: string; cuts: number; discoveryFound: boolean }
// buildShareText -> "The Missing Reel · lobby-leak · 3 cuts · discovery found"
// discovery not found -> "The Missing Reel · lobby-leak · 3 cuts"

// localStorage key "missing-reel.history.v1": { solved: { [caseId]: { utcDay: number; cuts: number } } }
```

The share text contains the case id, the cut count and the discovery phrase only. Stamps, observations, feedback and hints are never added to it.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

Where an input domain is finite and small (24 cuts, 12 slot pairs, 23 wrong cuts), the test enumerates it instead of sampling it. Only Property 5 uses a property-testing library (fast-check, at least 100 runs).

### Property 1: Move inserts the frame at the destination

For any cut of four distinct frames and any two distinct slot indices `from` and `to`, `moveFrame(cut, from, to)` is a permutation of the cut in which the moved frame is at index `to` and every other frame keeps its relative order. For `from === to` the cut is unchanged.

**Validates: Requirements 5.4, 5.6, 5.7, 5.9**

### Property 2: All input methods produce the same Cut

For any starting cut and any ordered pair of distinct slots, drag, Move-then-tap, repeated Step activation and keyboard pick-up with arrow moves and drop all produce the same final cut, and it equals the splice oracle result.

**Validates: Requirements 6.1, 5.4, 5.6, 5.7, 5.9, 5.10**

### Property 3: Preview never changes the Cut

For any starting cut and any frame, previewing that frame by a tap with at most 10 px of pointer movement leaves the cut and the Move_History unchanged.

**Validates: Requirements 4.8, 5.1, 5.2, 6.2, 6.9**

### Property 4: Evaluator accepts exactly the solution and returns the lowest-priority violated constraint

For any case in the Launch_Set and any of the 24 orders, `evaluateCut` returns a correct result if and only if the order equals the solution. For every other order it returns the violated constraint with the lowest priority index, and the same input gives the same result.

**Validates: Requirements 8.9, 8.10, 8.11, 13.3**

### Property 5: Validator reports solution count correctly

For any four distinct frame ids and any generated set of ordering constraints over them, `validateConstraintSet` returns valid if and only if exactly one of the 24 orders satisfies every constraint, and reports over-constrained for zero satisfying orders and ambiguous for more than one.

**Validates: Requirements 13.3, 13.4, 13.8**

### Property 6: Feedback is truthful about the submitted cut

For any case in the Launch_Set and any of its 23 wrong orders, the feedback names exactly the two frames of the returned constraint with their actual submitted slot numbers, cites a clause that belongs to each cited frame's evidence, and describes the violated direction: the frame of the constraint's `after` side is in the lower submitted slot. It does not state the correct order or any slot a frame belongs in.

**Validates: Requirements 9.1, 9.2, 9.3, 9.4, 9.5, 9.10**

### Property 7: Glass facts are the deciding facts in the booth

For the `projection-booth` evidence model, the set of satisfying orders with glass facts removed is exactly `thimble, lantern, wheel, compass` and `thimble, wheel, lantern, compass`, and with glass facts restored it is exactly the solution.

**Validates: Requirements 16.2, 16.3, 16.6**

### Property 8: No ordering leak in authored cases

For any case in the Launch_Set, the solution differs from the alphabetical, reverse alphabetical, glyph code point, reverse glyph code point, authored array, initial shuffle, filename and first-display thumbnail orders, and no observation, label or feedback string contains a banned chronology word.

**Validates: Requirements 2.4, 2.6, 3.1, 3.3, 9.11**

### Property 9: Share text carries no puzzle content

For any case, cut count and discovery flag, the share text contains the case id and cut count, contains the discovery phrase if and only if the discovery was found, and contains no stamp name, frame id or observation.

**Validates: Requirements 14.1, 14.2, 14.3**

## Error Handling

| Failure | Behaviour |
|---|---|
| Case fails validation | `CaseRegistry` throws at import with the case id and reason (zero or many satisfying orders, a leak ordering, a missing fact). The test suite and the first browser load both fail loudly. |
| WebGL unavailable at start or lost | Fallback_Presenter, every control and every case still playable (section G). |
| AudioContext missing or fails to resume | `enable()` returns false, HUD shows a retry control, the game runs silently. |
| `localStorage` throws | History is empty, the game plays, nothing is written. |
| Clipboard write rejected or missing | Result view shows a read-only `<textarea>` holding the share text. |
| Unknown `?case=` value | Ignored, the daily case starts. |
| Pointer cancelled mid-drag | The Cut is restored to `cutAtPress`. |
| Tab hidden | Audio suspended, render loop stopped, both resume on visible. |
| Rotation | Views re-render from controller state. |

## Testing Strategy

PBT applies to the pure core (`moveFrame`, validator, evaluator, feedback). It does not apply to the three.js scene, CSS layout, audio or DOM wiring. Those use example, snapshot and browser checks.

**Test runner.** The repository uses vitest with jsdom. All pure and DOM-wiring tests stay there. The complete playthrough needs a real layout engine and WebGL fallback behaviour, so it uses **Playwright** with a Chromium mobile profile at 320 x 568. Playwright is a new dev dependency and a separate task (`npm run test:e2e`); the vitest suite does not depend on it. The three.js scene is not asserted in jsdom beyond `applyFrameState` assigning parameters.

| Test | What it covers | Kind |
|---|---|---|
| Exhaustive evaluation per case | All 24 orders: exactly one correct, 23 wrong each return one constraint, feedback slots and clauses match the cut and the direction | direct enumeration |
| Regression from real contradictions | The two quoted cuts in D and E6 (and the non-adjacent booth cut) return the quoted text verbatim | example |
| Move parity | 24 cuts x 12 pairs through drag, Move+tap, Steps and keyboard against a `splice` oracle | direct enumeration (288 cases) |
| Step at an end, history | no-op leaves cut and history unchanged; 20+ undo; Undo disabled when empty; new session clears | example |
| Pointer machine | tap 500 ms and 10 px, grip 150 ms and 10 px, cancel rules, second pointer tap during a drag | example table |
| wheel, thimble, wheel | B3 sequences: cut unchanged, scene frames in order, history empty | example |
| Audit_Test | banned chronology words in observations and feedback; filenames and DOM attributes with no digit or ordinal; no attribute encodes solution position; thumbnails and labels have the same form for all frames; water outlines differ in shape and extent; Glass_Facts equal across standard, low, fallback and accessible; the discovery id appears in no constraint, feedback or solving observation | direct scan of every case |
| Evidence-model reflection test | `dropGlass`: booth gives exactly `thimble, lantern, wheel, compass` and `thimble, wheel, lantern, compass`; restored gives one | direct |
| `deriveFactIds` | Scene parameters encode the declared facts for every frame | direct |
| Share builder | both case ids, discovery true and false, several counts; no stamp or frame name appears | example |
| Registry | `utcDay mod 2`, practice, review, unknown `?case=`, storage failure, midnight crossing | example |
| Entry and Lever | entry screen content, strip inert before entry, Lever labels, disabled in playback, count increments | example (jsdom) |
| Complete playthrough | Entry, intro, one wrong cut, a solve, the inspector, the share text, for each case in the Launch_Set, at 320 x 568 | Playwright |
| Layout | each control at least 44 x 44, gaps at least 8, dock 227 px or less at 320 x 568 and 375 x 667 | Playwright |
| Screenshot checks | decisive clue visible in portrait, in low tier, and with audio muted (booth glass, lobby seam) | Playwright |
| Property test | `validateConstraintSet` over generated frame ids and generated constraint sets (1 fast-check test, 100+ runs) | PBT |

**Dropped from the earlier draft.** Properties and tests that were randomized checks of fixed strings or fixed authored cases, or that test removed features:

| Dropped | Why |
|---|---|
| Preview open/close leaves cut unchanged | No open/close cycle exists. Replaced by the A, C, A test. |
| Preview camera follows frame id | One camera pose per case. |
| Keyboard move wraps at boundaries | Requirement 5.9 says no wrapping. Replaced by an end-stop example. |
| Initial shuffle is never the correct order | Checked for the two authored cases inside `validateCase`. |
| Validator is pure (same inputs, same output) | Trivial for a pure function and covered by the other validator tests. |
| `evaluateCut` correct only for the unique solution | Replaced by the exhaustive 24-order test on each case. |
| Minimum-priority constraint returned | Replaced by the exhaustive 24-order test, which checks the returned constraint for every wrong cut. |
| Contradiction message contains both frame ids | Replaced by the exhaustive feedback check (stamp names and slot numbers). |
| Submission count increments by one | Example test. |
| Discovery does not affect evaluation | `evaluateCut` takes no discovery argument. Example test. |
| Discovery not in constraint feedback | Audit_Test over the authored data. |
| Share string emoji count and no frame id | The share format changed. Example tests cover it. |
| One contradiction per wrong submission | Example test. |
| Move parity as a fast-check test | Requirement 20.7 names move parity as a property test. The input domain is 24 cuts x 12 pairs, so it is enumerated exactly instead of sampled, which is stronger. |

## Delivery Notes and Risks

### I. Needs proof

**Renderer proof (on the Reference_Phone or an equivalent emulator).**

- Housing glass reflection reads at 320 px: case state, lid angle and bulb disc, in standard and low tiers.
- Low-tier baked glass shows the same facts with the same legibility.
- The water mask visibly crosses the brass seam in `ladder` and `key` and visibly stops short in `anchor`, in portrait.
- The take-up reel pack radii (0.28, 0.55, 0.9) are distinguishable at phone size.
- Frame time stays under the 50 ms switch threshold in standard tier. Time to interactive and fps are PENDING targets.
- The dock sits at or below 227 px at 320 x 568 and the evidence band stays clear of the HUD and Feedback_Panel.

**Human blind playtest (up to three fresh players, if available).**

- Can a fresh player say what changed their mind?
- Did anyone solve by label, stamp order, position or repeated guessing?
- Does the housing glass get noticed unprompted?
- Are the thumbnails legible at slot size, or does the stamp carry the identification?

All playtest results are **PENDING**. Nothing here records an invented result.

**Open design interpretations.** The strip is inert only during the reveal, not during the case (Requirement 4.2 reads "during a case"). Requirement 20.7 names a second property test and this design covers it by exhaustive enumeration. Requirement 16.12 is read as lifting and carrying in the glass and seating in both views. If any of these is not acceptable, they are the first things to revisit.

### Attribution

Kiro created the initial game and its spec (`.kiro/specs/please-use-another-exit`, left unchanged as development history). Codex later contributed the theatre presentation, the Three.js scenery, the projector animation and the sound. The README Kiroween section keeps that attribution (Requirement 21.10).

## J. The signature puzzle as a judge will experience it

**Entry.** The judge opens the submitted URL, or `?case=projection-booth`, or picks "The Projection Booth" in the case selector. The Entry_Screen shows the title, "Put the four frames in the order they happened. Pull the lever to play your cut.", unlabelled placeholder frames and one enter button. Tapping it starts audio and opens the Case_Intro.

**Case_Intro.** "The Projection Booth. The Missing Reel launches with 2 cases." If they have played it, "You have played this case before." appears here.

**The shuffled cut.** Slot 1 Wheel (■), slot 2 Compass (◆), slot 3 Thimble (●), slot 4 Lantern (▲). The scene shows the Wheel frame: door half open, beam off, a bulb base in the socket.

**Taps.** They tap each frame in turn. Thimble shows a closed door, a whole seal across the door edge and a lit beam. Compass shows the closed door, a torn seal and a lit beam with a large film pack. They conclude Thimble is first and Compass is last. Wheel and Lantern both have the door open, the beam off and the same film pack. Wheel has a half-open door and a clear bench. Lantern has a wide-open door and a hex key. Opening a door by degrees looks natural, so they put Wheel before Lantern.

**Strongest false solution.** `thimble`, `wheel`, `lantern`, `compass`.

**The lever.** They pull it. The panel reads:

> In your cut, slot 2 (Wheel) shows the shelf case open and empty in the housing glass and slot 3 (Lantern) shows the shelf case closed with its bulb inside in the housing glass. A spare bulb removed from its case does not return to the case during a bulb swap, so these two slots cannot stand in that arrangement.

**What disproves it.** One visible fact: in the housing glass, Lantern shows the shelf case closed with its bulb inside, and Wheel shows it open and empty. They tap "Show Wheel" and "Show Lantern" to see it. The theory changes at that moment: the bulb leaves the case, it does not return.

**The splice.** They move Lantern ahead of Wheel and pull the lever. Four frames play in solved order, then in the same shot the glass brightens, two pale hands lift the lid and take the bulb, the socket glows, the door swings shut and the beam ignites.

**Trailer shot (silent, 5 seconds).** Locked-off camera on the projector from the player's position. 0.0 to 1.6 s: four stills cut quickly, door shut, wide, half, shut. 1.6 to 2.1 s: lights dim, the brass-framed glass brightens to show the shelf case closed with its glowing bulb. 2.1 to 3.1 s: two pale hands rise inside the glass, open the lid and lift the bulb out, leaving an empty case, while the room itself holds no one. 3.1 to 4.1 s: the real socket glows amber, the door swings shut. 4.1 to 5.0 s: the beam flares across the booth. Payoff: the only person in the booth exists only in the glass the player nearly ignored.

**Still needs proof.**

- Renderer: glass legibility at 320 px, low-tier parity, film-pack size contrast, frame time, time to interactive, dock height at 320 x 568, and the reveal reading in a silent capture.
- Human playtest (all PENDING): whether fresh players are misled by the door-angle story, whether the glass is noticed, what changed their mind, and whether anyone solved by label, stamp or repeated guessing.
- Authoring check on paper: round 1 with the glass covered should leave two plausible orders.
