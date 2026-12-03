# Design Document

## Overview

The Last Showing is a new, self-contained Three.js escape room added beside the two existing games without touching their entry paths. It ships as its own HTML entry (`last-showing.html`) and module entry (`src/last-showing/main.ts`), built from a single scene graph, a single `requestAnimationFrame` loop, and pure (Three.js-free) logic modules for every piece of physics, gesture handling, and puzzle state. The existing games — Missing_Reel (`index.html` → `src/main.ts` → `src/missing-reel/boot.ts`) and Legacy_Three_Door (`src/legacy/three-door.html`) — are reused only as research and as a source of extractable geometry patterns; none of their files are imported or edited except where Requirement 1 explicitly allows (the Vite input list).

The design follows three patterns already proven in `src/missing-reel/scene/`:

1. **`three` arrives as an argument, never as a static import in pure modules.** `frame-scene.ts` imports `three` only via dynamic `import('three')` inside `init()`, and passes the resolved module (`T: typeof ThreeNS`) into builder functions such as `buildBoothProps(T, glass, redraw)` and `addSetWall(T, root, booth, redraw)`. Last_Showing's prop builders under `src/last-showing/props/` use the same signature, so they import and unit-test without a GPU.
2. **Pure state/parameter modules carry no Three.js and no DOM.** `scene-state.ts` is a "no three, no DOM: safe to import anywhere" module holding `resolveBoothParams`, `fitFov`, `evidenceViewOffset`. Last_Showing's `core/` directory is the same kind of module: springs, eases, the dwell timer, the gesture state machine, the alignment/focus math, the Night_Config validator, and the carried-item rules all live there, fully testable in Vitest/jsdom with no canvas.
3. **An adapter class owns the renderer, canvas, resize, context-loss and tier switching**, mirroring `FrameScene`: `init(canvas)` returns a `Promise<boolean>` and fails soft; `setVisible`, `dispose`, `setTier`, `rendererString()` are reused almost verbatim in shape. Last_Showing's `RoomScene` class follows this contract so the entry file's fallback and Quality_Tier logic can reuse the same shapes as `boot.ts` already exercises for Missing_Reel.

### Research summary and sources

- `src/missing-reel/scene/frame-scene.ts` (257 lines): dynamic `three` import, `WEBGL_debug_renderer_info` read for `rendererString()`, `webglcontextlost`/`webglcontextrestored` handling with `preventDefault()`, pixel ratio capped at `Math.min(window.devicePixelRatio||1, 1.5)`, on-demand rendering (`draw()` only called after a state change), and a `dispose()` that walks the scene disposing geometries and materials. Last_Showing's `RoomScene` reuses all of this verbatim in shape.
- `src/missing-reel/scene/scene-state.ts` (101 lines): proves the "pure parameter module" pattern (`resolveBoothParams`, `fitFov`, `evidenceViewOffset`) and gives the `FrameSceneApi` minimal-interface pattern that lets `boot.ts` depend on an interface instead of the class.
- `src/missing-reel/scene/quality-monitor.ts` (95 lines): `createQualityMonitor({ onLow, rendererString })` returns `{ tier, beginPeriod(), endPeriod(), frame(ts), discontinuity() }`. It is a one-way latch (standard → low only) driven by a trailing 500 ms window of frame deltas (slow if mean > 50 ms), started low immediately for a software renderer (`isSoftwareRenderer`), and reset on `discontinuity()` (visibility changes, context restore). This is reused directly, unmodified, by Last_Showing — Requirement 19.4's "same hysteresis idea as `QualityMonitor`" is satisfied by literally importing this module rather than reimplementing it.
- `src/missing-reel/scene/booth-props.ts` (285 lines): the `three`-as-argument builder-function contract (`buildBoothProps(T, glass?, redraw)` → `{ apply(params), root }`), and the "own-pivot door" pattern (`doorPivot` group holding a hinged lamp door) that is the template for Last_Showing's Drawer and Street_Door pivots.
- `src/missing-reel/scene/glass-reflection.ts` (356 lines): the two-tier reflection contract `createGlassReflection(T, tier, renderer?)` → `GlassReflection`, with `createLowGlass` (canvas texture, cheap) and `createStandardGlass` (small orthographic render-target scene). Pure layout math (`computeGlassLayout`, `clampLid`, `handsLayout`) is separated from drawing. This is the direct template for `Ticket_Window_Reflection` (Requirement 13.3).
- `src/missing-reel/scene/set-walls.ts` (62 lines): `sceneryTexture(T, name, redraw)` loads from `import.meta.env.BASE_URL + 'scenery/' + name` with `SRGBColorSpace` and anisotropy 4; `addSetWall` places a painted plane behind live geometry. Reused directly for far walls.
- `src/services/sound.ts` (114 lines): `TheatreSound` is a procedural Web Audio engine: one `AudioContext` created lazily on `enable()` (first gesture), a drone oscillator, an always-on motor noise loop started at `enable()` time, a `CUES: Record<CueName, CueSpec>` table of notes/noise bursts, and `visibilityChanged()` suspending/resuming the context. Its motor loop cannot be started or stopped independently of `enable()`, and its `CueName` union is closed over Missing_Reel's nine cues. Requirement 15.5 asks Last_Showing to reuse "the same unlock approach" — the design copies the unlock/mute/visibility *pattern* into a new `LastShowingSound` class with its own `CueName` union (door-knock, paper-pickup, glass-tap, drawer-stop, reel-pickup, motor-spin-up, motor-coast-down, focus-click, latch, rain-loop) and a separately controllable motor channel, rather than editing the shared file Missing_Reel depends on.
- `src/renderer/picture-house.ts`: `dressTheatre(scene, options)` shows the batching pattern (`place()` collects geometries by material, `batchInto(parent)` calls `mergeGeometries` from `three/addons/utils/BufferGeometryUtils.js` once per material) — this exact import path is reused for Last_Showing's static-scenery batching (Requirement 18.2).
- `src/renderer/webgl.ts`: shows the hinge-pivot pattern for the legacy doors (`hinge.position.set(x - .69, 0, -2.6)`, leaf offset by half-width) and a narrow-aspect FOV widening — useful as a reference pattern only. Its own `requestAnimationFrame` chains and `performance.now()` timing are explicitly **not** copied (Requirement 16.1–16.3 forbid a second loop and non-Frame_Delta timing). `webgl.ts` imports `ShiftRoom`/`DoorId` from the legacy engine, confirming Requirement 1.4's ban applies to this file.
- `vite.config.ts`, `package.json`, `tsconfig.json`: confirm Vite 8 with `rollupOptions.output.manualChunks` splitting `three` into its own chunk (kept), Vitest 5 with `jsdom` environment and `include: ['src/**/*.test.ts']` (`vitest.config.ts`), `fast-check@^4.11.0` already a devDependency (used for property tests), and `tsconfig.json`'s `include` listing `src/**/*` so no change is needed there. `playwright.config.ts` runs against `npm run build && npm run preview` on `http://localhost:4173` with two mobile viewport projects (320×568, 375×667) plus a default Pixel 5 — Last_Showing's Playwright specs reuse these projects.
- `index.html` / `src/legacy/three-door.html`: both are flat single-page HTML files with a `<script type="module" src="/src/....ts">` entry and dedicated DOM regions by id. `last-showing.html` follows the same shape with its own ids, so no id collides with either existing page (pages are never loaded together in one DOM).

## Architecture

```mermaid
flowchart TB
    subgraph Entry["last-showing.html"]
        Main["src/last-showing/main.ts"]
    end
    Main --> Boot["boot.ts: wires DOM regions, RoomScene, GameLoop, Sound, Menu"]
    Boot --> Loop["GameLoop (single rAF chain)"]
    Boot --> Scene["RoomScene (adapter, owns three.js)"]
    Boot --> Sound["LastShowingSound"]
    Boot --> Controller["RoomController (pure reducer over GameState)"]
    Loop -->|Frame_Delta| Controller
    Controller -->|RoomState| Scene
    Controller -->|RoomState| Hud["DOM HUD: held item, back button, menu, captions, announcer"]
    Controller --> Hints["HintLadder"]
    Controller --> Stuck["StuckTimer"]
    subgraph Pure["src/last-showing/core/* (no three, no DOM)"]
        Spring["spring.ts"]
        Ease["ease.ts"]
        Gesture["gesture.ts"]
        Dwell["dwell.ts"]
        NightConfig["night-config.ts"]
        Carry["carried-item.ts"]
        Align["projector-math.ts"]
        Picker["picker.ts"]
        Stations["stations.ts"]
    end
    Controller --> Pure
    subgraph Props["src/last-showing/props/* (three-as-argument builders)"]
        Door["street-door.ts"]
        Counter["light-counter.ts"]
        Cabinet["film-cabinet.ts"]
        Proj["projector.ts"]
        Reflect["ticket-window.ts"]
        Scenery["scenery.ts"]
    end
    Scene --> Props
    Scene --> Quality["quality-monitor.ts (reused from missing-reel)"]
```

### Module layout

```
src/last-showing/
  main.ts                  -- entry: imports boot.css if any, calls boot()
  boot.ts                  -- wires DOM, RoomScene, GameLoop, Sound, Menu, Picker, Controller
  types.ts                 -- RoomState, Station, CarriedItem, NightConfig, GameEvent, etc.
  config/
    night-one.ts            -- the single Night_Config record for night one
  core/                      -- PURE: no three, no DOM. Unit + property tested in jsdom/node.
    spring.ts                -- generic critically-damped spring, Frame_Delta driven
    ease.ts                  -- generic eased glide/step curves (camera, drawer stop, focus click)
    gesture.ts               -- pointer/gesture state machine (drag, cancel, multi-pointer, same-frame taps)
    dwell.ts                 -- latch dwell timer (0.6s continuous-within-tolerance)
    stuck-timer.ts            -- Stuck_Timer + Hint_Ladder step function
    night-config.ts           -- Night_Config + legend validator, clue/drawer round-trip helpers
    carried-item.ts            -- single-slot carried-item reducer (ticket/reel/none, swap rule)
    projector-math.ts          -- carriage track math, focus-collar math, alignment/focus error + tolerance
    door-swing.ts              -- door swing angle vs latch state, push-bar spring wiring
    picker.ts                  -- nearest-hit raycast reducer (pure: takes an array of hit distances)
    stations.ts                -- station graph, glide-vs-operate dispatch, back-stack, landmark frustum check
    room-controller.ts         -- the single reducer: GameState x GameEvent x Frame_Delta -> GameState
    game-loop.ts                -- requestAnimationFrame driver, dirty-flag render gate, visibility pause/resume
  scene/
    room-scene.ts              -- RoomScene adapter class (mirrors FrameScene's contract)
    picking.ts                 -- Three.js raycaster wiring that calls core/picker.ts
    camera-rig.ts              -- maps stations.ts poses onto a PerspectiveCamera using fitFov-style math
    reduced-motion.ts           -- prefers-reduced-motion listener (mirrors reconstruction-player.ts's helper)
  props/                        -- three-as-argument builders, three.js-aware but GPU-free to import
    street-door.ts               -- hinge pivot, Push_Bar pivot, Brick_Stop, Latch mesh, Exit_Sign
    ticket.ts                    -- Ticket mesh/canvas texture (two holes, clipped corner, HOLD TO LIGHT)
    light-counter.ts             -- Light_Counter glass, guide, legends, Counter_Lamp, Ticket_Light texture
    film-cabinet.ts               -- 3x3 Drawer group, Cabinet_Labels
    projector.ts                  -- Spindle, Reel, Projector_Switch, carriage/track, lens, Focus_Collar, beam
    ticket-window.ts               -- two-tier reflection (adapted from glass-reflection.ts) + Final_Figure
    scenery.ts                     -- batched static scenery via mergeGeometries (walls, brick, street)
  audio/
    last-showing-sound.ts          -- LastShowingSound (own CueName union, controllable motor channel)
  ui/
    hud.ts, menu.ts, announcer.ts, back-button.ts, held-item.ts, captions.ts, debug-overlay.ts
```

Every file under `core/` is importable in a plain Vitest `node` test without `jsdom`'s canvas shims; every file under `props/` takes `T: typeof ThreeNS` as its first argument and is importable in `jsdom` without ever constructing a `WebGLRenderer`, exactly as `booth-props.ts` is imported by `frame-scene.test.ts`-style tests today.

## Entry point and Vite multi-page wiring

`last-showing.html` is a new, flat HTML file at the workspace root, parallel to `index.html` and `src/legacy/three-door.html`:

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#171112"><title>The Last Showing</title>
</head>
<body>
<main id="showing-root">
  <div id="showing-stage"><canvas id="showing-canvas" aria-hidden="true"></canvas></div>
  <div id="showing-hud" role="region" aria-label="Game HUD"></div>
  <button id="showing-back" hidden aria-label="Back"></button>
  <div id="showing-menu-button"></div>
  <div id="showing-menu" role="dialog" aria-modal="true" hidden></div>
  <div id="showing-announcer" class="sr-only" aria-live="polite"></div>
  <div id="showing-captions" aria-hidden="true"></div>
  <div id="showing-fallback" hidden></div>
  <noscript>This game requires JavaScript.</noscript>
</main>
<script type="module" src="/src/last-showing/main.ts"></script>
</body></html>
```

`vite.config.ts` gains a second `rollupOptions.input` entry so `npm run build` emits all three pages (Requirement 1.6):

```ts
import { resolve } from 'node:path';
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        lastShowing: resolve(__dirname, 'last-showing.html'),
        legacyThreeDoor: resolve(__dirname, 'src/legacy/three-door.html'),
      },
      output: { manualChunks(id) { if (id.includes('node_modules/three/')) return 'three'; } },
    },
  },
  // ...rest unchanged
});
```

`index.html`, `src/main.ts` and `src/missing-reel/boot.ts` are not edited (Requirement 1.2); only `vite.config.ts`'s `rollupOptions.input` changes, which affects build output, not the dev-server behavior of the existing entry. `src/main.ts` stays `import './missing-reel/ui/reel.css'; import { boot } from './missing-reel/boot'; boot();` verbatim. A Playwright test (`e2e/last-showing-coexistence.spec.ts`) loads `/index.html` and asserts the Missing_Reel DOM (`#reel-root`) still renders (Requirement 1.8), and the existing `e2e/layout.spec.ts`/`playthrough.spec.ts` are left untouched (Requirement 1.7).

## Single animation loop and time-driven model

`game-loop.ts` owns the only `requestAnimationFrame` chain in `src/last-showing/`:

```ts
export interface GameLoopDeps {
  onFrame(deltaSeconds: number): boolean; // returns true if something is dirty and a render is needed
  render(): void;
  maxDelta?: number; // default 0.1s (Requirement 16.5)
}
export function createGameLoop(deps: GameLoopDeps) {
  let raf = 0, last: number | null = null, running = false;
  const tick = (ts: number) => {
    const deltaMs = last === null ? 0 : ts - last;
    last = ts;
    const delta = Math.min(deps.maxDelta ?? 0.1, Math.max(0, deltaMs / 1000));
    const dirty = deps.onFrame(delta);
    if (dirty) deps.render();
    if (running) raf = requestAnimationFrame(tick);
  };
  return {
    start() { if (running) return; running = true; last = null; raf = requestAnimationFrame(tick); },
    pause() { running = false; cancelAnimationFrame(raf); last = null; },
  };
}
```

`document.addEventListener('visibilitychange', ...)` calls `pause()`/`start()` (Requirement 16.5); resetting `last = null` on resume guarantees the next computed delta is 0 (clamped), not a multi-second jump. `onFrame` delegates to `room-controller.ts`'s pure reducer, which advances every spring, ease, timer and gesture by `delta` and returns whether anything changed (Requirement 16.6); `RoomScene.applyState(state)` is only called, and only renders, when `onFrame` returns `true` — mirroring `FrameScene`'s on-demand `draw()` after `setPose`/`applyFrameState`. The Stuck_Timer always advances inside `onFrame` regardless of the dirty result, satisfying "WHILE nothing changes, THE Game_Loop SHALL still run its Stuck_Timer" (16.6).

Every animated primitive (`spring.ts`, `ease.ts`, `door-swing.ts`, `dwell.ts`, `stuck-timer.ts`) is a pure function of `(state, deltaSeconds) -> state`, with no reference to `performance.now()`, `setTimeout`, or CSS transitions (Requirement 16.3), so a 10 × 16.6 ms-delta sequence and a single 166 ms-delta call with the same total produce the same final value within 1% (Requirement 16.8, verified by Property 15 below).

## Components and Interfaces

This section names the concrete module boundaries and their public contracts; later sections ("Camera stations and glides" through "Audio channels") describe the behavior each component implements in detail.

| Component | File | Contract |
|---|---|---|
| `GameLoop` | `core/game-loop.ts` | `createGameLoop({ onFrame, render, maxDelta? })` → `{ start(), pause() }`. The sole `requestAnimationFrame` chain. |
| `RoomController` | `core/room-controller.ts` | Pure reducer `(RoomState, GameEvent, deltaSeconds) -> RoomState`. Owns `onTap`, drawer/pickup/motor/dwell transitions. |
| `RoomScene` | `scene/room-scene.ts` | Adapter class mirroring `FrameScene`'s contract: `init(canvas): Promise<boolean>`, `applyState(state)`, `setPose`, `setTier`, `rendererString()`, `setVisible`, `dispose()`. |
| `Picker` | `scene/picking.ts` + `core/picker.ts` | `scene/picking.ts` raycasts Hit_Areas and calls the pure `nearestHit(hits): Hit | null`. |
| `GestureMachine` | `core/gesture.ts` | Pure reducer `reduceGesture(GestureState, GestureEvent) -> GestureState`. |
| `CameraRig` | `scene/camera-rig.ts` + `core/stations.ts` | `core/stations.ts` supplies station poses, `dispatchTap`, `glideDuration`; `scene/camera-rig.ts` drives the `PerspectiveCamera`. |
| `CarriedItem` | `core/carried-item.ts` | `pickUp(state, kind, atPlace): CarrySlots`. Single-slot inventory shared by all pickup sites. |
| `DoorSwing` | `core/door-swing.ts` | `stepDoorSwing(state, delta, latchReleased)`, `doorAngleLimit`, `doorGapMm`. |
| `ProjectorMath` | `core/projector-math.ts` | Motor (`stepMotor`, `doorwayVisible`), carriage (`clampToTrack`, `carriageFromPointer`, `stepCarriage`, `alignmentError`, `isAligned`), collar (`collarFromPointerAngle`, `focusError`, `isFocused`, `blurAmount`), shared `stepByFixedAmount`. |
| `Dwell` | `core/dwell.ts` | `stepDwell(state, delta, aligned, focused): DwellState`. The one-way Latch. |
| `NightConfig` | `core/night-config.ts` | `validateNightConfig`, `validateLegend`, `ticketOrientationFits`, `resolveTicketLight`, `drawerContents`. |
| `StuckTimer`/`HintLadder` | `core/stuck-timer.ts` | `stepStuckTimer`, `hintStepIndex`, plus a fixed state→response lookup table. |
| `LastShowingSound` | `audio/last-showing-sound.ts` | `enable()`, `toggleMute()`, `visibilityChanged()`, `cue(name)`, `setMotorRunning(...)`, `setRainLoop(...)`. |
| `Props builders` | `props/*.ts` | `buildX(T, ...deps): { root: Group; apply(params) }`, the `three`-as-argument pattern from `booth-props.ts`. |
| `QualityMonitor` | reused from `src/missing-reel/scene/quality-monitor.ts` | `createQualityMonitor({ onLow, rendererString })`, unmodified. |
| UI | `ui/*.ts` | DOM-only: HUD, Menu, announcer, captions, back-button, held-item silhouette, debug overlay. |

## Data Models

```ts
// src/last-showing/types.ts
export type StationId = 'door' | 'counter' | 'cabinet' | 'projector';
export type DrawerId = `${'moon'|'bell'|'star'}-${'moon'|'bell'|'star'}`; // row-column key, 9 values
export type Carried = { kind: 'ticket' } | { kind: 'reel' } | null;
export type MotorPhase = 'off' | 'spinningUp' | 'full' | 'coastingDown';

export interface Place { station: StationId; x: number; y: number; z: number; }

export interface CarrySlots {
  carried: Carried;
  ticketRestPlace: Place | null;
  reelRestPlace: Place | null;
}

export interface DoorState { angle: number; angularVelocity: number; }
export interface DwellState { elapsed: number; released: boolean; }
export interface GestureState { activePointerId: number | null; lastX: number; lastY: number; dragging: boolean; }

export interface NightConfig {
  reelDrawer: DrawerId;
  ticketHoles: { row: Symbol; column: Symbol }; // determines Ticket_Light, Requirement 20.4
  rowLegend: [Symbol, Symbol, Symbol];
  columnLegend: [Symbol, Symbol, Symbol];
  track: { min: number; max: number; alignedAt: number };
  focus: { sharpAngleDeg: number };
}
export type Symbol = 'moon' | 'bell' | 'star';

export interface RoomState {
  station: StationId;
  stationHistory: StationId[];
  carry: CarrySlots;
  door: DoorState;
  ticketSpawned: boolean;
  ticketOnCounter: boolean;
  openDrawer: DrawerId | null;
  reelSeated: boolean;
  motor: { speed: number; phase: MotorPhase };
  carriagePos: number;
  collarAngleDeg: number;
  dwell: DwellState;
  elapsedSinceProgress: number;
  reducedMotion: boolean;
  soundOn: boolean;
  captionsOn: boolean;
  menuOpen: boolean;
  nightConfig: NightConfig;
}

export type GameEvent =
  | { type: 'tap'; interactableId: string }
  | { type: 'gesture'; event: GestureEvent }
  | { type: 'keyStep'; target: 'carriage' | 'collar'; direction: -1 | 1; shift: boolean }
  | { type: 'playAgain' }
  | { type: 'menuToggle' };
```

`RoomState` is the single state tree the `GameLoop` advances and the `RoomScene`/UI read; every pure module in `core/` operates on a narrow slice of it (e.g. `stepDoorSwing` only touches `door`, `stepDwell` only touches `dwell`), and `room-controller.ts` is the only place that assembles the slices back into one `RoomState`.

## Camera stations and glides

`stations.ts` defines the four `Station`s as data (pose + required-visible Interactable ids) and the five ordered pairs' `Landmark`:

```ts
export type StationId = 'door' | 'counter' | 'cabinet' | 'projector';
export interface StationPose { position: [number, number, number]; target: [number, number, number]; fov: number; minHalfWidth: number; }
export const LANDMARK_FOR_PAIR: Record<string, string> = {
  'door:counter': 'streetDoor', 'counter:cabinet': 'lightCounter',
  'cabinet:projector': 'filmCabinet', 'projector:door': 'streetDoor',
};
export function dispatchTap(current: StationId, target: StationId): 'glide' | 'operate' {
  return current === target ? 'operate' : 'glide';
}
export function glideDuration(reduced: boolean): number {
  return reduced ? 0.25 : 0.8 + 0.6 * easingWeight(); // clamped into [0.8, 1.4]
}
```

`camera-rig.ts` is the three.js-aware half: it reuses the `fitFov`/view-offset *idea* from `scene-state.ts` (compute a vertical FOV from `minHalfWidth` and the live aspect so the Station's required Interactables stay inside the frustum at both 320 px portrait and 1920×1080 landscape — Requirement 4.10) and drives position/target with the eased glide from `ease.ts`. Mid-glide retargeting (4.8) keeps the current *position* and velocity and only replaces the *target* pose and remaining duration, so there is no position discontinuity at the retarget instant. Arrival settling (4.11) uses a slightly overdamped ease so the terminal approach never overshoots by more than 1° past the target orientation. Reduced_Motion (4.9) swaps the glide for an opacity cross-fade of at most 0.25 s with the camera snapping directly to the target pose (no travelling interpolation).

The back-stack (`stations.ts`'s `pushStation`/`popStation`) is a plain array of visited `StationId`s; the back control (Requirement 4.6) is shown whenever the top of stack is not `'door'`, and 4.7's back action pops it and starts a glide to the popped value. Picking during a glide (3.6) is handled by `camera-rig.ts` calling `camera.updateMatrixWorld()` on every frame *before* `picking.ts` raycasts, so a tap on the Nth rendered frame of a glide always ray-tests against that frame's camera matrices, not the previous one.

## Picking: raycast, Hit_Areas, picking during motion

`picker.ts` (pure) takes an array of `{ id: string; distance: number }` candidate hits — already produced by a Three.js `Raycaster.intersectObjects` call in `picking.ts` — and returns the nearest one or `null`:

```ts
export interface Hit { id: string; distance: number; }
export function nearestHit(hits: readonly Hit[]): Hit | null {
  return hits.reduce<Hit | null>((best, h) => (!best || h.distance < best.distance ? h : best), null);
}
```

`scene/picking.ts` builds one `THREE.Raycaster`, sets it from the pointer's normalized device coordinates and the live camera (post matrix-update, per the glide rule above), raycasts against a flat list of Hit_Area meshes (each a child of the same `Object3D` pivot as its visible part — Requirement 3.3), maps the resulting `Intersection[]` to `Hit[]`, and calls `nearestHit`. Every Hit_Area is built with `visible = false` and a debug wireframe toggle wired to `new URLSearchParams(location.search).get('debug') === 'hit'` (Requirement 3.8). Hit_Area sizing is authored so that the projected screen size at 320 px width and the Station's standing distance is at least 44 CSS px (verified by a layout measurement test akin to `e2e/layout.spec.ts`'s box measurements, not a generated property — this is a fixed-geometry check). An empty-hit tap (3.7) returns `null` from `nearestHit` and the controller no-ops with no UI error text.

### Gesture state machine

`gesture.ts` is a pure reducer over pointer events, independent of Three.js:

```ts
export type GestureEvent =
  | { type: 'down'; pointerId: number; x: number; y: number; t: number }
  | { type: 'move'; pointerId: number; x: number; y: number; t: number }
  | { type: 'up' | 'cancel' | 'leave'; pointerId: number; t: number };
export interface GestureState { activePointerId: number | null; lastX: number; lastY: number; dragging: boolean; }
export function reduceGesture(state: GestureState, event: GestureEvent): GestureState { /* ... */ }
```

Rules implemented purely in `reduceGesture`:
- **Single active pointer** (10.11): a `down` while `activePointerId !== null` is ignored entirely (state unchanged) until the active pointer's `up`/`cancel`/`leave`.
- **Cancel/leave ends the drag at the last known position** (3.9): `cancel`/`leave` sets `dragging = false` and leaves `lastX/lastY` exactly as last reported by a `move`; nothing snaps them elsewhere.
- **Same-frame ordering** (3.10): `boot.ts`/`picking.ts` buffers events arriving within one `requestAnimationFrame` tick and folds them into `reduceGesture` strictly in arrival order (`events.reduce(reduceGesture, state)`), so processing order is never reordered by priority or type.

Drag-to-settle for the Projector carriage and Focus_Collar is a thin layer on top: while `dragging` is true the target value tracks the pointer 1:1 (no smoothing lag beyond one frame — Requirement 17.6); on `up`/`cancel` a short settle ease (`ease.ts`'s `settle(from, clampRange, 0.25)`) runs for at most 0.25 s and clamps into range (10.3, 10.10).

## Interaction dispatch: glide vs. operate

`room-controller.ts`'s top-level tap handler is:

```ts
function onTap(state: RoomState, interactableId: string): RoomState {
  const target = interactableStation(interactableId);
  if (dispatchTap(state.station, target) === 'glide') return startGlide(state, target);
  return operate(state, interactableId); // per-object reducer below
}
```

This single `dispatchTap` call implements Requirement 4.2/4.3 for every Interactable uniformly: there is no per-object special case for "am I at the right station," which keeps the property below (Property 4) a statement about the whole game, not one object.

## Per-object designs

### Push_Bar, Street_Door, Brick_Stop, Ticket emergence (Requirement 5, 17.1–17.2)

`door-swing.ts` models the door as one spring-like ODE driven by Frame_Delta, parametrized by the Latch state:

```ts
export interface DoorState { angle: number; angularVelocity: number; }
export function stepDoorSwing(state: DoorState, delta: number, latchReleased: boolean): DoorState;
export function doorAngleLimit(latchReleased: boolean): number; // gap-angle if locked, full-open angle if released
```

`stepDoorSwing` integrates a hinge-weight model (slow start, acceleration toward the limit, a damped rebound on reaching `doorAngleLimit(latchReleased)`, then settle) for any `delta`; the resulting rest angle, converted to the Door_Gap distance at the free edge, always lands in [50 mm, 120 mm] while locked, and swings fully open with no brick strike once released (Property 2 below unifies 5.2/5.12/12.6). `door-swing.ts` exposes `doorGapMm(angle)` so the test and the prop renderer share one conversion.

The Push_Bar itself reuses the generic critically-damped `spring.ts` (`createSpring({ stiffness, damping, travel: [0, 0.03] })`) with its own travel band (20–40 mm authored per Requirement 17.1); tapping sets the spring target to "pressed," releasing sets it back to 0, and `stepDoorSwing` is only kicked into motion on the *leading edge* of a press-while-locked, not on every frame the bar is held, which is what makes repeated taps during the swing restart the bar spring without starting a second swing (Requirement 5.8).

Ticket spawning is a single `RoomState.ticketSpawned: boolean` flag set true the first time `stepDoorSwing` reaches its strike event; every subsequent Push_Bar tap is ignored for spawn purposes regardless of door/ticket animation phase (5.5–5.10, unified as Property 3). The Ticket's own slide-to-rest is `ease.ts`'s generic one-axis ease from the gap position to the floor rest position over its scripted window; tapping the Ticket at any point before it settles immediately attaches it as a `CarriedItem` and cancels the remaining slide (5.10).

The door-knock cue/caption (5.3) and the one-time light-cone pass on the Ticket (5.5's visual flourish) are fixed scripted responses triggered off the strike event, verified by example/mock tests, not properties.

### Ticket, Light_Counter, Clipped_Corner guide (Requirement 6, 7)

The Ticket prop (`props/ticket.ts`) is one authored asset: a plane with two circular cutouts (built as a shape with holes, or two overlaid "hole" discs rendered via stencil/alpha) and one clipped corner, drawn with a canvas texture for "HOLD TO LIGHT" (reusing `sceneryTexture`-style canvas drawing as `lobby-props.ts`'s ticket stock already does). Its geometry is validated once by an example test (exactly two holes, one clipped corner, no symmetry under 180° rotation or reflection — Requirement 6.2/6.3) rather than generated, since there is exactly one Ticket asset.

`light-counter.ts`'s pure half lives in `core/night-config.ts`: `ticketOrientationFits(cornerIndex, guideCornerIndex)` returns true for exactly one of the four candidate orientations (identity, 180° rotation, horizontal reflection, vertical reflection) — the one whose clipped corner lands on the guide — and false for the other three, which also yields `ticketLightVisible = false` for those three (7.1, 7.5). When it fits, `resolveTicketLight(nightConfig)` reads the Night_Config's configured row/column symbol and returns the pair to display; re-laying the Ticket any number of times after lifting it always calls the same pure function with the same `nightConfig`, so the displayed pair is idempotent across lift/replace cycles (7.9, Property 11). `core/night-config.ts`'s `validateLegend` additionally enforces Requirement 7.6 (three distinct symbols per legend, limited cross-legend sharing) as part of the single Night_Config validator described under Requirement 20 below.

The Counter_Lamp pulse (6.6), pickup cue/caption (6.7, 7.11) and fit cue/caption (7.11) are scripted one-shot responses (example/mock tests); the Progress_Event recorded on first light (7.12) is folded into the general Stuck_Timer property (Property 19).

### Film_Cabinet and Drawers (Requirement 8)

`core/room-controller.ts` holds `openDrawer: DrawerId | null` and a derived `reelDrawer = nightConfig.reelDrawer`. The reducer for a Drawer tap is:

```ts
function onDrawerTap(state: RoomState, id: DrawerId): RoomState {
  if (state.openDrawer === id) return { ...state, openDrawer: null }; // tap open front closes it
  return { ...state, openDrawer: id }; // opening any other drawer closes whichever was open
}
function drawerContents(id: DrawerId, reelDrawer: DrawerId): 'reel' | 'ordinary' {
  return id === reelDrawer ? 'reel' : 'ordinary';
}
```

Because `openDrawer` is a single nullable field (not a per-drawer boolean set), "at most one open at a time" and "opening a second closes the first" (8.8, 8.9) are structurally guaranteed by the data shape, and `drawerContents` is a pure total function of `(id, reelDrawer)` independent of open/close history, which is what makes 8.5/8.7 ("regardless of order opened") a clean property (Property 7). Each Drawer prop (`props/film-cabinet.ts`) is its own `Object3D` with a slide-axis pivot and its own Hit_Area on the front face, following the `booth-props.ts` "own pivot per moving part" pattern; the slide-to-stop uses `ease.ts`'s settle curve with a small rebound (≤ 5 mm — Requirement 17.4), the same template as the door's rebound.

### Carried_Item machinery (Requirement 6.4, 8.10–8.13, 9.2–9.3)

`core/carried-item.ts` is the single-slot inventory shared by every pickup site (Ticket on the floor or on the counter, Reel in its drawer, Spindle):

```ts
export type Carried = { kind: 'ticket' } | { kind: 'reel' } | null;
export interface CarrySlots { carried: Carried; ticketRestPlace: Place; reelRestPlace: Place; }
export function pickUp(state: CarrySlots, kind: 'ticket' | 'reel', atPlace: Place): CarrySlots {
  if (state.carried === null) return { ...state, carried: { kind }, [`${kind}RestPlace`]: null };
  if (state.carried.kind === kind) return state; // already carrying it; no-op
  // swap: return the currently carried item to its last resting place, then pick up the new one
  const restField = state.carried.kind === 'ticket' ? 'ticketRestPlace' : 'reelRestPlace';
  return { ...state, [restField]: state[`${state.carried.kind}RestPlace` as const] ?? atPlace, carried: { kind } };
}
```

Every pickup site calls `pickUp`; the Spindle specifically only *accepts* a `{ kind: 'reel' }` carry (9.2/9.3 — tapping the Spindle while carrying the Ticket or nothing is a no-op on the Spindle's own acceptance check, independent of `pickUp`'s general swap rule). The HUD's held-item silhouette (6.4, 8.10) is a direct, total mirror of `carried` (`null → hidden, 'ticket' → ticket silhouette, 'reel' → reel silhouette`), verified by an example test over the three enumerated states rather than a generated property, since the domain is exactly three values.

### Projector: Spindle, motor, Spindle seat, Reel spin (Requirement 9)

`core/projector-math.ts` models motor speed as a one-dimensional ease driven by Frame_Delta:

```ts
export type MotorPhase = 'off' | 'spinningUp' | 'full' | 'coastingDown';
export function stepMotor(speed: number, phase: MotorPhase, delta: number): { speed: number; phase: MotorPhase };
export function doorwayVisible(speed: number): boolean { return phase(speed) === 'full'; } // speed === 1
```

`stepMotor` ramps `speed` from 0 to 1 over a duration drawn from [1.2 s, 2.0 s] on spin-up and from 1 to 0 over [2.0 s, 3.5 s] on coast-down (Requirement 9.4/9.6), using two different ease curves so the two feel distinct (9.8, verified by example — curve shape is a design choice, not a falsifiable property). `Projected_Doorway` visibility and the beam are driven purely by `speed === 1` (full), true regardless of *how* that speed was reached, and false whenever the motor is `'off'` even if the collar is mid-rotation (9.7, 11.8 — unified as Property 10). The Projector_Switch only starts the motor when a Reel is seated (`reelSeated` is itself a derived boolean from the Carried_Item/Spindle acceptance rule above); toggling the switch while unseated flips its visible state but `stepMotor` never leaves `'off'` (9.3, 9.5).

### Projector carriage, track, alignment (Requirement 10)

```ts
export interface Track { min: number; max: number; }
export function clampToTrack(x: number, track: Track): number { return Math.min(track.max, Math.max(track.min, x)); }
export function carriageFromPointer(pointerAxisValue: number, track: Track): number {
  return clampToTrack(pointerAxisValue, track);
}
export function stepCarriage(pos: number, delta: number, track: Track): number; // 5% tap-step or keyboard step, eased toward target
export function alignmentError(carriagePos: number, targetPos: number): number; // mm on the wall plane
export const ALIGNMENT_TOLERANCE_MM = 25;
export function isAligned(error: number): boolean { return Math.abs(error) <= ALIGNMENT_TOLERANCE_MM; }
```

`carriageFromPointer` is called on every rendered frame while a drag is active (10.2), is a pure clamp with no special-casing anywhere in the range — including exactly at the aligned position — which is what guarantees the carriage is never locked (10.9) and is a continuous real value, not a discrete slot (10.12). Release-to-settle reuses the shared `ease.ts` settle curve, bounded to finish within 0.25 s and to stay within `[track.min, track.max]` (10.3); a `pointercancel` mid-drag calls `stepCarriage`'s settle starting exactly from the last reported pointer position, producing no jump (10.10). Tap-on-track-half and keyboard arrow steps share one `stepByFixedAmount(pos, stepSize, direction, track)` helper, instantiated with 5% of track length for taps (10.5) and 2%/10% (Shift) of track length for keyboard (10.6) — the same helper, different constants, which is the basis for Property 13 below. `isAligned` drives the edge-glow indicator directly (10.7): the glow is visible exactly when `isAligned(alignmentError(carriage, target))` is true, with no additional hysteresis, so the Player can always drag back out (10.9 again) and the glow instantly reflects the current position.

### Focus_Collar (Requirement 11)

```ts
export function collarFromPointerAngle(angle: number): number; // wraps to [0, 360)
export function focusError(collarAngle: number, sharpAngle: number): number; // absolute degrees, shortest-arc
export const FOCUS_TOLERANCE_DEG = 8;
export function isFocused(error: number): boolean { return error <= FOCUS_TOLERANCE_DEG; }
export function blurAmount(error: number): number { return Math.min(1, error / 60); } // 0 at error=0, 1 at error>=60
```

`collarFromPointerAngle` tracks the pointer 1:1 with no clamping near the sharp-focus angle, the same "never locks" shape as the carriage (11.1, 11.7). `blurAmount` is a pure, monotonic function of `focusError`, read by `props/projector.ts` to set a post-process/material blur amount on the `Projected_Doorway` texture or render target (11.2); `isFocused` drives the click cue the same way `isAligned` drives the alignment glow (11.5, Property 14). The collar accepts input at any time after the motor turns on, and the tap/keyboard steps share the same `stepByFixedAmount`-style helper (6°, 2°, 10° — Requirement 11.3/11.4), instantiated for an unbounded (wrapping) domain instead of a clamped track.

### Latch, rain, ending (Requirement 12, 13)

`core/dwell.ts` holds the one piece of state that turns continuous alignment/focus error into the discrete `Latch` event:

```ts
export interface DwellState { elapsed: number; released: boolean; }
export function stepDwell(state: DwellState, delta: number, aligned: boolean, focused: boolean): DwellState {
  if (state.released) return state; // one-way latch: never re-locks (Requirement 12.8)
  if (aligned && focused) {
    const elapsed = state.elapsed + delta;
    return elapsed >= 0.6 ? { elapsed, released: true } : { elapsed, released: false };
  }
  return { elapsed: 0, released: false }; // any excursion resets the dwell timer (12.2)
}
```

This single function is exercised by both the "reach release" property (Property 16) and, because of the `if (state.released) return state;` guard, the "stays released forever after" property (Property 17) — the guard is literally the mechanism Requirement 12.8 asks for, not an afterthought. `door-swing.ts`'s `doorAngleLimit(latchReleased)` reads `DwellState.released` to switch from the gap-limited angle to the full-open angle (12.6). Once `released` flips true, `room-controller.ts` triggers the scripted Threshold_Rain growth (2–4 s wet-patch), the latch cue/rain loop, and the camera glide/back-control highlight to Door_Station within 1 s (12.3–12.5) — all one-shot scripted responses, verified by example/integration tests, not properties, since they are not meaningfully re-parametrized by further input once triggered.

The ending (`props/ticket-window.ts`) adapts `glass-reflection.ts`'s two-tier contract (`createGlassReflection(T, tier, renderer?)`) with new drawing content: a window-glass layout and a `Final_Figure` silhouette drawn only into the reflection's canvas/render-target, never added to the main `Room_Scene` as a visible mesh (13.2, 13.3). "Play again" (13.5) calls one `resetRun(nightConfig): RoomState` pure constructor that is also what the boot path calls on first load, guaranteeing the reset state is always bit-for-bit the canonical initial `RoomState` (`openDrawer: null, carried: null, ticketSpawned: false, dwell: {elapsed:0,released:false}, ...`) regardless of how scrambled the prior state was (Property 18).

### Hint system (Requirement 14)

`core/stuck-timer.ts`:

```ts
export function stepStuckTimer(elapsedSinceProgress: number, delta: number, hadProgressEvent: boolean): number {
  return hadProgressEvent ? 0 : elapsedSinceProgress + delta;
}
export function hintStepIndex(elapsedSinceProgress: number, stepCount: number): number {
  return Math.min(Math.floor(elapsedSinceProgress / 45), stepCount - 1);
}
```

Every state-changing event that Requirement's Glossary lists as a `Progress_Event` (ticket picked up, laid, reel picked up, seated, projector started, alignment reached, focus reached, latch released, exit pushed) calls `stepStuckTimer(..., true)` once in the same reducer tick, resetting to zero (14.1); otherwise the timer accumulates Frame_Delta. `hintStepIndex` is a pure function of elapsed stuck-time and the (fixed) Hint_Ladder length, so after 45 s it advances to step 0, after 90 s to step 1, and so on, clamped at the last step for anything beyond (14.2, 14.6). Looking up *which* in-world response each `hintStepIndex` maps to (lamp pulse, glint, camera drift) is a small, fixed table keyed to the current game state and is verified by example tests against the Clue_Table (14.3–14.5, 14.8); Reduced_Motion substitutes the camera-drift step for an extra glint step by table lookup, not generation (14.7).

### Clue_Table mapping

Appendix A's fifteen rows map directly onto the modules above:

| Clue row | Module(s) | Mechanism |
|---|---|---|
| 1–2 | `door-swing.ts`, `spring.ts` | push-bar spring + door-swing angle limit |
| 3 | `door-swing.ts` ticket spawn flag, `ease.ts` slide | one-shot ticket spawn |
| 4 | `stations.ts` dispatch, `camera-rig.ts` | glide to Counter_Station |
| 5 | `night-config.ts` `ticketOrientationFits`/`resolveTicketLight` | 4-way orientation fit |
| 6–7 | `stations.ts`, `night-config.ts` reel-drawer lookup | glide + drawer content function |
| 8–9 | `carried-item.ts`, `projector-math.ts` spindle accept | pickup + seat |
| 10 | `projector-math.ts` `stepMotor`/`doorwayVisible` | switch → motor → beam |
| 11–12 | `projector-math.ts` alignment/focus | drag/tap/key + glow/sharpen |
| 13–14 | `dwell.ts`, `door-swing.ts` | dwell → latch → full door swing |
| 15 | `ticket-window.ts` | reflection-only Final_Figure |

Every "hint step if stuck" column entry is implemented by `stuck-timer.ts`'s `hintStepIndex` plus the fixed per-state lookup table described above; Reduced_Motion's substitution rule is applied at the same lookup site.

## Audio channels

`audio/last-showing-sound.ts` copies `TheatreSound`'s unlock/mute/visibility *pattern* (lazy `AudioContext` on first gesture, a `master` gain node, `visibilityChanged()` suspending/resuming) but defines its own closed `CueName` union and, unlike `TheatreSound`, exposes a **separately controllable motor channel**:

```ts
export type CueName = 'door-knock' | 'paper-pickup' | 'glass-tap' | 'drawer-stop' | 'reel-pickup'
  | 'focus-click' | 'latch' | 'rain-loop';
export interface LastShowingSound {
  enable(): Promise<boolean>;
  toggleMute(): boolean;
  visibilityChanged(): void;
  cue(name: CueName): void;
  setMotorRunning(running: boolean, phase: 'spinUp' | 'full' | 'coastDown'): void; // independent channel
  setRainLoop(on: boolean): void;
}
```

Every call site that plays a cue also drives a visible scene response in the same reducer tick (push-bar press → spring + door-knock cue + door strike visual; glass-tap cue → Ticket_Light becomes visible in the same frame; drawer-stop cue → drawer rebound animation), satisfying Requirement 15.7 by construction rather than by a separate check, and verified by an example/audit test enumerating the eight cues against their paired visual trigger. `cue(name)` and `setMotorRunning`/`setRainLoop` are no-ops on the oscillator-creation side whenever muted, but **always** also call into `ui/captions.ts`'s `showCaption(name)`, which looks up the paired `Caption_Line` and pushes it to both the visible caption overlay (when captions are on) and the `aria-live="polite"` announcer element unconditionally (15.6, 15.10) — this cue→caption pairing, independent of the mute state, is Property 20 below.

## Reduced motion and keyboard controls

`scene/reduced-motion.ts` mirrors `reconstruction-player.ts`'s existing helper shape (`prefersReducedMotion()` checks `window.matchMedia('(prefers-reduced-motion: reduce)').matches`, with a Menu override `OR`-ed in) and additionally subscribes to the media query's `change` event so a live OS-level toggle is picked up without a reload (15.12). When active: `glideDuration` returns the 0.25 s cross-fade path (4.9), `stuck-timer`'s table substitutes glint for camera-drift (14.7), and the ending's shot changes use the same cross-fade cap (13.6).

Keyboard support (15.8–15.10) is handled entirely in `ui/` (DOM-level, not Three.js): a fixed, authored `tabindex` order over the current Station's Interactable DOM proxies (invisible buttons overlaid at each Hit_Area's screen-projected position, or a persistent off-screen focus list keyed by Interactable id), Enter/Space dispatching the same `onTap`/`operate` reducer calls as a pointer tap, and a visible focus ring drawn either as a DOM outline over the projected Hit_Area box or as an in-scene highlight mesh. Moving focus to an Interactable at a different Station triggers the same `dispatchTap`-driven glide as a pointer tap would (15.9). The carriage and collar additionally accept arrow-key deltas routed straight into `stepByFixedAmount` while they hold DOM focus (10.6, 11.4).

## Quality tiers and performance measurement

`scene/room-scene.ts`'s `RoomScene` class imports `createQualityMonitor` from `src/missing-reel/scene/quality-monitor.ts` **unmodified** and wires it exactly as `FrameScene`-style code would: `beginPeriod()`/`endPeriod()` bracket full-rate periods (camera glides, drags, the ending sequence), `frame(ts)` is fed every rAF timestamp during those periods, and `onLow` calls `RoomScene.setTier('low')`. `setTier('low')` (18.11): sets pixel ratio to 1.0, disables shadow maps, and swaps `ticket-window.ts`'s reflection to its `createLowGlass`-style canvas path. `setTier('standard')` (18.12) caps pixel ratio at 1.5, matching `WebGLRenderer.init`'s existing cap. `discontinuity()` is called from the same `visibilitychange`/`webglcontextrestored` handlers `FrameScene` already demonstrates.

The `?debug=stats` overlay (19.8) reads three already-available Three.js counters (`renderer.info.render.calls`, `.triangles`, plus the Game_Loop's own rolling fps) and is a small DOM overlay toggled by the URL parameter, analogous to the `?debug=hit` wireframe toggle. Device measurement itself (median/5th-percentile fps, draw calls, triangle count, input-latency timestamps, per-device Evidence_Log fields) is **not** something the design automates with a generated test; Requirement 19's fields are explicitly Device_Measurement category and are recorded by hand in `.kiro/specs/the-last-showing/evidence/EVIDENCE.md`, following the same `PENDING`-until-measured discipline as `the-missing-reel`'s own evidence practice (visible in the open `PLAYTEST.md`/`RENDERER-PROOF.md` pattern referenced by `e2e/layout.spec.ts`'s comment: "Screenshots go to the proof folder as artifacts. They are NOT human observation"). A Playwright layout spec (parallel to `e2e/layout.spec.ts`) measures Hit_Area screen sizes and draw-call counts under the `low` tier at each Station and asserts the ≤150 draw-call cap (19.7) as an automated check; the fps/device fields stay `PENDING` until run on real hardware.

## Error Handling

- **WebGL init failure** (2.7): `RoomScene.init(canvas)` catches synchronously and returns `false` exactly as `FrameScene.init` does (`try { ... } catch { this.dispose(); return false; }`); `boot.ts` shows the single `#showing-fallback` message naming the problem and linking to `index.html`, and never starts the Game_Loop.
- **Invalid Night_Config at startup** (20.3): `night-config.ts`'s `validateNightConfig(config, legends)` runs once in `boot.ts` before the Game_Loop starts; on failure, `boot.ts` shows one text error and returns without constructing `RoomScene` or starting the loop (no partial boot).
- **WebGL context loss mid-run**: `RoomScene` wires `webglcontextlost`/`webglcontextrestored` exactly as `FrameScene` does — `preventDefault()` on loss, pause rendering, re-apply the last known `RoomState` to rebuild GPU resources on restore, and call `QualityMonitor.discontinuity()` on both edges so the following 10 frames' timing doesn't falsely trigger a tier drop.
- **Second pointer during a drag, pointercancel/pointerleave, same-frame multi-tap**: handled centrally by `gesture.ts` (see above) so no per-object code needs its own defensive branch.
- **Audio unlock failure** (e.g. `AudioContext` blocked): `LastShowingSound.enable()` returns `false` on rejection (mirroring `TheatreSound.enable`'s `catch { this.enabled = false; return false; }`); the game remains fully playable with every cue paired to a visible response regardless (15.7), so audio failure degrades gracefully with no broken puzzle path.
- **Resize / aspect change mid-glide**: `camera-rig.ts` recomputes `fitFov` on every resize using the Station's `minHalfWidth`, independent of glide progress, so an in-flight glide stays framed correctly after an orientation change.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Nearest hit wins

For all non-empty arrays of candidate hits `{id, distance}` under a single pointer, `nearestHit` returns the hit with the strictly smallest `distance`, and for an empty array it returns `null`.

**Validates: Requirements 3.5**

### Property 2: Door swing respects the latch-state angle limit

For all Frame_Delta sequences summing to any total elapsed time, and for either value of `latchReleased`, repeatedly applying `stepDoorSwing` from rest converges to a final angle whose corresponding Door_Gap is within [50 mm, 120 mm] when `latchReleased` is false, and to the full-open angle with no brick-strike event when `latchReleased` is true.

**Validates: Requirements 5.2, 5.12, 12.6**

### Property 3: The Ticket spawns at most once per run

For all sequences of Push_Bar taps and Ticket taps in any order and timing, after folding the sequence through the room reducer, at most one Ticket object has ever been created, and at most one door-swing/ticket-slide animation is ever running at the same time.

**Validates: Requirements 5.6, 5.7, 5.8, 5.9, 5.10**

### Property 4: Tap dispatch is glide-or-operate, never both

For all pairs of `(currentStation, interactable)`, `dispatchTap` returns `'operate'` if and only if the Interactable's Station equals `currentStation`; whenever it returns `'glide'`, the Interactable is not operated on that tap, and whenever it returns `'operate'`, no glide is started.

**Validates: Requirements 4.2, 4.3**

### Property 5: Glide duration is always within range

For all pairs of distinct Stations and all Reduced_Motion settings, the computed glide (or cross-fade) duration is between 0.8 s and 1.4 s when Reduced_Motion is off, or at most 0.25 s when Reduced_Motion is on.

**Validates: Requirements 4.4, 4.9**

### Property 6: Landmark stays in frustum during a glide

For all glides between an adjacent Station pair and all sampled progress fractions `t` in [0, 1], the pair's designated Landmark's projected position stays within the camera's field of view at every sampled `t`.

**Validates: Requirements 4.5**

### Property 7: Back control and back navigation are a round trip

For all station-visit histories, the back control is shown if and only if the current Station is not Door_Station; activating it glides to the Station that was current immediately before the most recent glide.

**Validates: Requirements 4.6, 4.7**

### Property 8: Mid-glide retarget never jumps the camera

For all in-progress glides and all new target Stations requested mid-glide, the camera position immediately after the retarget equals the camera position immediately before the retarget; only the target pose and remaining duration change.

**Validates: Requirements 4.8**

### Property 9: Glide arrival never overshoots by more than 1 degree

For all glides with any start/end pose and any duration in range, sampling the eased orientation near the end of the glide never exceeds the target orientation by more than 1 degree before settling.

**Validates: Requirements 4.11**

### Property 10: At most one Carried_Item, with correct swap-on-pickup

For all sequences of pickup attempts for the Ticket and the Reel at any sites (floor, counter, drawer, Spindle) in any order, after folding the sequence through `pickUp`, at most one item is carried at any point, and attempting to pick up a second item while carrying one always returns the currently carried item to its last recorded resting place before picking up the new one; the Spindle specifically never seats a Reel unless the carried item was a Reel.

**Validates: Requirements 8.12, 8.13, 9.2, 9.3**

### Property 11: Drawer content depends only on identity, not history

For all Drawer ids and all histories of previously opened and closed Drawers, opening a Drawer shows the Reel if and only if that Drawer's id equals the Night_Config's configured reel Drawer, and at most one Drawer is open after any tap in the sequence.

**Validates: Requirements 8.5, 8.7, 8.8, 8.9**

### Property 12: Ticket orientation fit is exactly one of four

For all four candidate orientations of the Ticket against the Light_Counter guide (identity, 180° rotation, horizontal reflection, vertical reflection), `ticketOrientationFits` returns true for exactly the one orientation whose clipped corner lands on the guide, and the Ticket_Light is visible if and only if that orientation is the current one.

**Validates: Requirements 7.1, 7.5**

### Property 13: Re-laying the Ticket is idempotent

For all Night_Config records and all numbers of lift/replace cycles, laying the fitted Ticket on the Light_Counter always displays the same row/column symbol pair as the first time it was laid.

**Validates: Requirements 7.9**

### Property 14: A fixed-step input moves by exactly its configured step, clamped to range

For all current carriage positions and all tap/keyboard step requests (5% track-length tap, 2%/10% keyboard with/without Shift, 6° collar tap, 2°/10° collar keyboard), the resulting position equals the starting position plus or minus the configured step amount, clamped to the track or wrapped for the collar, for any starting position in the valid domain.

**Validates: Requirements 10.5, 10.6, 11.3, 11.4**

### Property 15: Carriage position always tracks the clamped pointer projection

For all pointer positions (including positions exactly at, before, or after the aligned position) and all track ranges, the carriage position equals the pointer position projected onto the track axis and clamped to the track limits, with no special-casing that prevents dragging through or past the aligned point.

**Validates: Requirements 10.2, 10.9, 10.12**

### Property 16: Carriage settle never jumps and always finishes in range and in time

For all carriage positions at release or at a `pointercancel` event, the settle animation starts from that exact position, ends within 0.25 s, and the final position stays within `[track.min, track.max]`.

**Validates: Requirements 10.3, 10.10**

### Property 17: Alignment and focus indicators are exact threshold functions

For all carriage positions, the alignment edge-glow is visible if and only if `alignmentError <= 25mm`; for all Focus_Collar angles, the Projected_Doorway is sharp and the click cue fires if and only if `focusError <= 8 degrees`; and `blurAmount` is 0 at `focusError = 0` and at least its maximum at `focusError >= 60 degrees`.

**Validates: Requirements 10.7, 11.1, 11.2, 11.5, 11.7**

### Property 18: Projected_Doorway visibility is exactly full motor speed

For all motor phases and all Focus_Collar/carriage positions, the Projected_Doorway (and its beam) is visible if and only if the motor speed equals full (1), regardless of how that speed was reached and regardless of whether the motor is currently off.

**Validates: Requirements 9.7, 11.8**

### Property 19: The Latch dwell timer is correct for any error time series

For all time series of `(alignmentError, focusError, frameDelta)` samples, the Latch becomes released if and only if there exists a continuous span of at least 0.6 s during which both errors stayed within their tolerances, and any sample where either error exceeds its tolerance during that span resets the dwell timer to zero.

**Validates: Requirements 12.1, 12.2**

### Property 20: The Latch never re-locks

For all sequences of carriage/collar moves occurring after the Latch has released, including moves that would make either error exceed its tolerance, the Latch remains released for the rest of the run.

**Validates: Requirements 12.8**

### Property 21: Play again always resets to the canonical initial state

For all prior `RoomState` values (any carried item, any open Drawer, any Latch/alignment/focus values, any progress history), activating "Play again" always produces the exact canonical initial state: Latch locked, no Ticket spawned, the Reel in its Drawer, and every Drawer closed.

**Validates: Requirements 13.5**

### Property 22: The Night_Config validator accepts exactly valid configs

For all candidate Night_Config records, including deliberately malformed ones, the validator accepts the record if and only if its named Drawer exists in the 3x3 grid and its row and column symbols are each present in a legend containing three mutually distinct symbols; it refuses with a single error for every other case.

**Validates: Requirements 7.6, 20.3**

### Property 23: Clue-to-Drawer round trip

For all valid Night_Config records, laying the Ticket in the fitted orientation, reading the resulting Ticket_Light symbol pair, and opening the Drawer named by that row and column always yields the Drawer that contains the Reel.

**Validates: Requirements 20.4, 20.5**

### Property 24: Stuck timer resets exactly on Progress_Events

For all sequences of elapsed-time advances interleaved with Progress_Events at arbitrary points, the Stuck_Timer's value immediately after a Progress_Event is always zero, and at every other point equals the elapsed time accumulated since the most recent Progress_Event.

**Validates: Requirements 14.1**

### Property 25: Hint step index is a pure function of stuck time

For all non-negative elapsed stuck-time values `T`, the active Hint_Ladder step index equals `min(floor(T / 45), lastStepIndex)`.

**Validates: Requirements 14.2, 14.6**

### Property 26: Hidden-tab Frame_Delta is always clamped

For all durations the page spends hidden, however large, the first Frame_Delta computed after the page becomes visible again is at most 0.1 s.

**Validates: Requirements 16.5**

### Property 27: Render happens exactly when the frame is dirty

For all sequences of per-frame dirty/not-dirty flags produced by the reducer, the Game_Loop calls `render()` on a frame if and only if that frame's `onFrame` call returned a dirty result, while the Stuck_Timer advances on every frame regardless of the dirty flag.

**Validates: Requirements 16.6**

### Property 28: Spring and ease functions are frame-rate independent

For all pairs of Frame_Delta sequences that sum to the same total elapsed time, applying any of the shared spring or ease functions (push-bar spring, door swing, drawer stop, camera glide, carriage/collar settle) across either sequence ends within 1% of the same final value.

**Validates: Requirements 16.8**

### Property 29: Every cue is paired with its caption regardless of mute state

For all cue names and all combinations of sound-on/off and captions-on/off, the cue plays audio if and only if sound is on, and the cue's Caption_Line is always pushed to the `aria-live` announcer, and is shown on the visible caption overlay if and only if captions are on.

**Validates: Requirements 15.6**

### Property 30: Gesture state machine handles cancel, leave, and concurrent pointers correctly

For all sequences of pointer `down`/`move`/`up`/`cancel`/`leave` events across one or two pointer ids, folding the sequence through `reduceGesture`: a `cancel` or `leave` always ends the active drag at the exact last reported position; a `down` for a second pointer id while one is already active never changes the active pointer or its tracked position until the active pointer ends; and for events that arrive within the same animation frame, the resulting state is identical to folding them in their arrival order one at a time.

**Validates: Requirements 3.9, 3.10, 10.11**

## Testing Strategy

The three evidence categories named in Requirement 22 stay structurally separate, mirroring `the-missing-reel`'s existing `PLAYTEST.md`/proof-folder discipline (see `e2e/layout.spec.ts`'s header comment: screenshots are proof artifacts, not human observation).

### Automated checks (Vitest + Playwright, deterministic, run by `npm test` / `npm run test:e2e`)

**Unit tests** (`core/*.test.ts`, example-based, specific scenarios and edge cases):
- Push-bar press-to-depressed-on-next-frame and release-to-return (5.1).
- Door-knock cue/caption on strike (5.3); Ticket light-cone pass (5.5); counter lamp pulse period (6.6); pickup/fit cues and captions (6.7, 7.11, 8.11).
- Ticket asset structural check: exactly two holes, one clipped corner, asymmetric under rotation/reflection (6.2, 6.3) — single fixed asset, checked once.
- Held-item silhouette mirrors the three `Carried` states exactly (6.4, 8.10).
- Legend layout and guide-accepts-one-corner structural checks (7.3, 7.4).
- Spin-up/coast-down use visibly different curves and distinct sound cues (9.8, 9.10) — example/mock-based.
- Latch-release scripted sequence: rain growth duration range, cue, door-mesh move, camera glide/back-highlight within 1 s (12.3–12.5).
- "You are out." timing and Play-again control size (13.4); reduced-motion ending cross-fade cap (13.6).
- Clue_Table lookup table: each of the fifteen rows maps to its documented hint step and in-world response (14.3–14.5, 14.8); Reduced_Motion glint substitution (14.7).
- Menu open/close gating of scene interactivity (15.1–15.4); Tab order, Enter/Space activation, focus ring (15.8, 15.9); `aria-live` announcer receives every Caption_Line regardless of captions visibility (15.10).
- Reduced-motion subsystem disabling: camera travel, ambient flicker, rain streaks each report static/disabled while Reduced_Motion is active (15.11); live `prefers-reduced-motion` change is observed without reload (15.12).
- Single-`requestAnimationFrame`-chain audit: a static/import-graph check that `core/` and `scene/` contain exactly one `requestAnimationFrame` call site (16.1); no `setTimeout`/`setInterval`/CSS-transition usage inside `core/` (16.3); physical-state changes (bar, drawer, carriage, collar) are applied before the next `render()` call, verified by call-order assertion (16.4).
- `props/` import without constructing a `WebGLRenderer` (jsdom-safe, mirrors `booth-props.test.ts`-style import checks) (16.7, 18.9).
- Asset-size accounting: total new image bytes ≤ 1.5 MB, each recorded in the Evidence_Log (18.7, 18.8).
- `dispose()` walks the scene disposing every geometry/material/texture it created (18.10) — call-count assertion.
- Static-scenery batching receives only tagged-static meshes; every Interactable stays outside the batch (18.2, 18.3) — example test on a representative scene graph.
- Night_Config `?debug=stats` overlay shows fps/draw-calls/triangles when the URL parameter is present (19.8).
- Coexistence: existing Missing_Reel and Legacy_Three_Door Vitest suites are re-run unmodified and pass (1.7).

**Property tests** (`core/*.property.test.ts`, `fast-check` — already a devDependency — minimum 100 runs each, one test per design property above):
Each test is tagged with a comment in the format **Feature: the-last-showing, Property N: {property text}** immediately above the `fc.assert(fc.property(...))` call, and implements exactly one of Properties 1–30. Generators used:
- Arbitrary non-empty arrays of `{id, distance}` for Property 1.
- Arbitrary Frame_Delta arrays (each element in `[0, 0.1]`) with a fixed total, built two ways (many small steps vs. one big step) for Properties 2, 28.
- Arbitrary interleaved tap-event sequences (bar/ticket, pickup sites, drawer ids) for Properties 3, 10, 11, 30.
- Arbitrary pairs of distinct `StationId`s and boolean Reduced_Motion flags for Properties 4, 5, 7.
- Arbitrary progress fractions `t ∈ [0,1]` and station pairs for Property 6.
- Arbitrary mid-glide retarget points for Property 8; arbitrary glide parameters for Property 9.
- Arbitrary orientation index 0–3 for Property 12; arbitrary Night_Config + replace-cycle counts for Properties 13, 23.
- Arbitrary starting positions/angles and step requests for Property 14; arbitrary pointer positions and track ranges for Properties 15, 16.
- Arbitrary carriage/collar values for Property 17; arbitrary motor-phase/speed/collar tuples for Property 18.
- Arbitrary `(alignmentError, focusError, frameDelta)` time series for Properties 19, 20.
- Arbitrary scrambled prior `RoomState` objects for Property 21.
- Arbitrary (possibly corrupted) Night_Config candidates for Property 22.
- Arbitrary elapsed-time/Progress_Event interleavings for Property 24; arbitrary non-negative `T` for Property 25.
- Arbitrary hidden-duration values for Property 26; arbitrary dirty-flag sequences for Property 27.
- Arbitrary cue name × sound-on/off × captions-on/off tuples for Property 29.

**Playwright end-to-end** (`e2e/last-showing-*.spec.ts`, reusing `playwright.config.ts`'s `mobile-320`/`mobile-375` projects):
- Coexistence: `index.html` still loads and shows the Missing_Reel entry (1.8).
- Full first-night playthrough on a 360×640 portrait viewport using only taps and drags, with reduced motion emulated via `page.emulateMedia`, ending on the ending screen (22.8).
- Rapid-tap robustness: 20 Push_Bar taps in 1 s produce exactly one Ticket (22.9, Property 3's integration counterpart).
- Keyboard-only full playthrough (22.10, 15.8–15.9 integration counterpart).
- Layout measurement spec (parallel to `e2e/layout.spec.ts`): Hit_Area screen sizes ≥ 44 px at 320 px width per Station (3.4), back-control and Play-again control sizes ≥ 44×44 px (4.6, 13.4), draw-call count ≤ 150 under the `low` tier per Station (19.7).

### Device measurements (manual, recorded in `.kiro/specs/the-last-showing/evidence/EVIDENCE.md`, `PENDING` until measured)

Desktop and phone median/5th-percentile fps over a 60 s scripted playthrough, longest frame, draw-call/triangle counts, device model/OS/browser/screen/DPR/Quality_Tier, pointer-down-to-first-changed-frame latency for Push_Bar/Drawer/carriage drag, and the build commit hash (19.1–19.6). No field is estimated; every unmeasured field stays `PENDING`.

### Playtest observations (manual, recorded in the same Evidence_Log, `PENDING` until a real person is observed)

At least 5 first-time players, no explanation of controls, recording per Requirement 22.11: whether they can state the objective at the opening shot, whether they try the door, whether they follow the ticket to the lamp, whether they can explain the projector move, total time, and hesitations over 10 s with location. At least one complete escape each on a narrow portrait screen, with sound muted, and with Reduced_Motion active (22.12). No participant, quote, time or outcome is invented; anything not yet observed is marked `PENDING` (22.3, 22.4, 22.13).

## Milestone plan

- **M1** (Requirement 21.1): opening shot (Requirement 2), Push_Bar/Street_Door/Brick_Stop/Ticket emergence (5), Ticket pickup (6), Light_Counter with Ticket_Light and the clipped-corner fit (7). Exercises `spring.ts`, `ease.ts`, `door-swing.ts`, `gesture.ts`, `night-config.ts`'s orientation/legend logic, `stations.ts`/`camera-rig.ts` for the Door↔Counter glide, and `picker.ts` — the riskiest picking-during-motion and gesture-state-machine code paths are proven here first.
- **M2** (Requirement 21.2): Projector carriage sliding on the Projector_Track, the Focus_Collar, and the alignment/focus indicators (10, 11), using a placeholder Reel pickup so the signature drag/tap/keyboard interaction is tested before the rest of the room is built. Exercises `projector-math.ts` in full. The M2 playtest (21.6) runs before M3 starts.
- **M3** (Requirement 21.3): Film_Cabinet and Drawers (8), the real Reel carry/seat (9), the Latch dwell and release, rain, and the ending (12, 13). Exercises `dwell.ts`, `carried-item.ts`'s full swap rule, and `ticket-window.ts`'s reflection.
- **M4** (Requirement 21.4): sound (`last-showing-sound.ts`), captions, the Hint_Ladder (`stuck-timer.ts`), reduced-motion polish, keyboard support, and the `?debug=hit`/`?debug=stats` overlays, layered onto the interactions already proven in M1–M3 without changing their reducers.

Every milestone keeps every earlier milestone's features playable from the Last_Showing entry (21.5); each task in the implementation plan is tagged with its milestone (21.7).
