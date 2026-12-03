# Implementation Plan: The Last Showing

## Overview

The implementation language is TypeScript, as used in the design. The work follows the four milestones in the design and Requirement 21, and every task carries a milestone tag: **[M1]** opening door, emerging ticket, light counter; **[M2]** projector sliding, focus, alignment; **[M3]** film cabinet, reel, latch, rain, ending; **[M4]** sound, captions, hints, menu, keyboard, polish. One complete night ships. No daily-run, calendar, share-text or night-two work is included (Requirement 20.2).

Pure logic lives under `src/last-showing/core/` with no Three.js and no DOM. Three.js builders under `src/last-showing/props/` take `T` as an argument. A single `requestAnimationFrame` chain lives in `core/game-loop.ts`. Existing files `index.html`, `src/main.ts`, `src/missing-reel/boot.ts` and the legacy game are not edited. `vite.config.ts` gains one input entry.

Evidence stays in three categories in `.kiro/specs/the-last-showing/evidence/EVIDENCE.md`: Automated_Checks, Device_Measurements and Playtest_Observations. Tasks marked **HUMAN** need a real person or real hardware. A coding agent MUST NOT execute them, estimate their results, or fill in their fields. Their results stay `PENDING` until a person has actually been observed or a device has actually been measured.

Property test files use `fast-check` (already a devDependency), at least 100 runs each, with a comment `Feature: the-last-showing, Property N: <text>` above each `fc.assert`.

## Tasks

- [x] 1. [M1] Project scaffolding, entry points and evidence log
  - [x] 1.1 Create the Last_Showing entry and Vite input
    - Create `last-showing.html` (ids as in the design: `showing-root`, `showing-canvas`, `showing-hud`, `showing-back`, `showing-menu-button`, `showing-menu`, `showing-announcer`, `showing-captions`, `showing-fallback`), `src/last-showing/main.ts` and a stub `src/last-showing/boot.ts`
    - Add `last-showing.html` to `build.rollupOptions.input` in `vite.config.ts` beside `index.html` and `src/legacy/three-door.html`; keep the `three` manual chunk
    - Do not edit `index.html`, `src/main.ts` or `src/missing-reel/boot.ts`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.6_

  - [x] 1.2 Define shared types and the night one config
    - Create `src/last-showing/types.ts` (`StationId`, `DrawerId`, `Carried`, `CarrySlots`, `MotorPhase`, `DoorState`, `DwellState`, `NightConfig`, `RoomState`, `GameEvent`)
    - Create `src/last-showing/config/night-one.ts` as the single Night_Config record: moon row, bell column reel drawer, ticket holes, legends, track range and alignment target, focus target
    - _Requirements: 8.3, 8.14, 20.1, 20.4_

  - [x] 1.3 Create the Evidence_Log skeleton
    - Create `.kiro/specs/the-last-showing/evidence/EVIDENCE.md` with three separate sections: Automated_Checks, Device_Measurements, Playtest_Observations
    - Pre-fill every Device_Measurement field (device model, OS, browser, screen, DPR, Quality_Tier, median fps, 5th-percentile fps, longest frame, draw calls, triangles, commit hash, input latency for Push_Bar, Drawer, carriage) and every Playtest_Observation criterion as `PENDING`
    - Add an asset table (file, size in KB) with the three reused `public/scenery/` images
    - Do not add participants, quotes, times or outcomes
    - _Requirements: 18.7, 19.3, 19.5, 19.6, 22.1, 22.2, 22.3, 22.4, 22.13_

  - [x] 1.4 Write the coexistence Playwright test
    - Create `e2e/last-showing-coexistence.spec.ts`: load `/index.html` and confirm the Missing_Reel entry still renders
    - Leave `e2e/layout.spec.ts` and `e2e/playthrough.spec.ts` unchanged
    - _Requirements: 1.7, 1.8_

- [x] 2. [M1] Time and motion primitives
  - [x] 2.1 Implement spring and ease modules
    - Create `core/spring.ts` (critically damped spring driven by Frame_Delta, with travel band) and `core/ease.ts` (glide, settle with optional small rebound, arrival ease with no more than 1 degree overshoot)
    - No `performance.now`, `setTimeout`, `setInterval` or CSS transitions
    - _Requirements: 4.4, 4.11, 16.2, 16.3, 16.7, 17.1, 17.4_

  - [x] 2.2 Write property test for frame-rate independence
    - **Property 28: Spring and ease functions are frame-rate independent**
    - File `core/spring-ease.property.test.ts`
    - **Validates: Requirements 16.8**

  - [x] 2.3 Implement the Game_Loop
    - Create `core/game-loop.ts`: the only `requestAnimationFrame` chain, Frame_Delta clamped to 0.1 s, `pause()` resets last timestamp, render only when `onFrame` returns dirty, Stuck_Timer path runs every frame regardless
    - _Requirements: 16.1, 16.2, 16.4, 16.5, 16.6_

  - [x] 2.4 Write property test for hidden-tab Frame_Delta clamp
    - **Property 26: Hidden-tab Frame_Delta is always clamped**
    - File `core/game-loop-clamp.property.test.ts`
    - **Validates: Requirements 16.5**

  - [x] 2.5 Write property test for dirty-gated rendering
    - **Property 27: Render happens exactly when the frame is dirty**
    - File `core/game-loop-render.property.test.ts`
    - **Validates: Requirements 16.6**

- [x] 3. [M1] Input and navigation core
  - [x] 3.1 Implement the gesture state machine
    - Create `core/gesture.ts` with `reduceGesture`: single active pointer, second `down` ignored, `cancel` and `leave` end the drag at the last position, same-frame events folded in arrival order
    - _Requirements: 3.2, 3.9, 3.10, 10.10, 10.11_

  - [x] 3.2 Write property test for the gesture state machine
    - **Property 30: Gesture state machine handles cancel, leave, and concurrent pointers correctly**
    - File `core/gesture.property.test.ts`
    - **Validates: Requirements 3.9, 3.10, 10.11**

  - [x] 3.3 Implement the pure picker rule
    - Create `core/picker.ts` with `nearestHit(hits)`; empty input returns `null`
    - _Requirements: 3.1, 3.5, 3.7_

  - [x] 3.4 Write property test for nearest hit
    - **Property 1: Nearest hit wins**
    - File `core/picker.property.test.ts`, plus an example test using a stubbed raycaster
    - **Validates: Requirements 3.5**

  - [x] 3.5 Implement stations, glides and back stack
    - Create `core/stations.ts`: four station poses, `dispatchTap`, `glideDuration(reduced)` (0.8 to 1.4 s, or at most 0.25 s), `LANDMARK_FOR_PAIR`, a pure `landmarkInFrustum` helper, mid-glide retarget keeping position, back stack push and pop, fit helper for 320 px portrait and 1920 by 1080 landscape
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 4.9, 4.10, 4.11_

  - [x] 3.6 Write property test for tap dispatch
    - **Property 4: Tap dispatch is glide-or-operate, never both**
    - File `core/stations-dispatch.property.test.ts`
    - **Validates: Requirements 4.2, 4.3**

  - [x] 3.7 Write property test for glide duration
    - **Property 5: Glide duration is always within range**
    - File `core/stations-duration.property.test.ts`
    - **Validates: Requirements 4.4, 4.9**

  - [x] 3.8 Write property test for back navigation
    - **Property 7: Back control and back navigation are a round trip**
    - File `core/stations-back.property.test.ts`
    - **Validates: Requirements 4.6, 4.7**

  - [x] 3.9 Write property test for landmark framing
    - **Property 6: Landmark stays in frustum during a glide**
    - File `core/stations-landmark.property.test.ts`
    - **Validates: Requirements 4.5**

  - [x] 3.10 Write property test for mid-glide retarget
    - **Property 8: Mid-glide retarget never jumps the camera**
    - File `core/stations-retarget.property.test.ts`
    - **Validates: Requirements 4.8**

  - [x] 3.11 Write property test for arrival overshoot
    - **Property 9: Glide arrival never overshoots by more than 1 degree**
    - File `core/stations-overshoot.property.test.ts`
    - **Validates: Requirements 4.11**

- [x] 4. [M1] Night config, door swing and carried item rules
  - [x] 4.1 Implement Night_Config validation and clue helpers
    - Create `core/night-config.ts`: `validateNightConfig`, `validateLegend` (three distinct symbols, cross-legend sharing rule), `ticketOrientationFits` (four orientations, one fits), `resolveTicketLight`, `drawerContents`, and a legend-to-label generator used by Cabinet_Labels
    - _Requirements: 7.1, 7.2, 7.4, 7.5, 7.6, 7.9, 8.2, 8.14, 20.3, 20.4, 20.5_

  - [x] 4.2 Write property test for the Night_Config validator
    - **Property 22: The Night_Config validator accepts exactly valid configs**
    - File `core/night-config-validator.property.test.ts`
    - **Validates: Requirements 7.6, 20.3**

  - [x] 4.3 Write property test for ticket orientation fit
    - **Property 12: Ticket orientation fit is exactly one of four**
    - File `core/night-config-orientation.property.test.ts`
    - **Validates: Requirements 7.1, 7.5**

  - [x] 4.4 Write property test for idempotent re-laying
    - **Property 13: Re-laying the Ticket is idempotent**
    - File `core/night-config-relay.property.test.ts`
    - **Validates: Requirements 7.9**

  - [x] 4.5 Write property test for the clue-to-drawer round trip
    - **Property 23: Clue-to-Drawer round trip**
    - File `core/night-config-roundtrip.property.test.ts`; also covers the legend-to-label generator
    - **Validates: Requirements 20.4, 20.5**

  - [x] 4.6 Implement door swing
    - Create `core/door-swing.ts`: `stepDoorSwing`, `doorAngleLimit(latchReleased)`, `doorGapMm`; hinge weight, strike, small rebound, settle closed; fully open when released with no strike
    - _Requirements: 5.2, 5.11, 5.12, 12.6, 17.2_

  - [x] 4.7 Write property test for door swing limits
    - **Property 2: Door swing respects the latch-state angle limit**
    - File `core/door-swing.property.test.ts`
    - **Validates: Requirements 5.2, 5.12, 12.6**

  - [x] 4.8 Implement the carried-item reducer
    - Create `core/carried-item.ts`: `pickUp` single-slot rule with return-to-rest swap, Spindle accepts only a carried Reel
    - _Requirements: 8.12, 8.13, 9.2, 9.3_

  - [x] 4.9 Write property test for carried-item rules
    - **Property 10: At most one Carried_Item, with correct swap-on-pickup**
    - File `core/carried-item.property.test.ts`
    - **Validates: Requirements 8.12, 8.13, 9.2, 9.3**

- [x] 5. Checkpoint - Core logic
  - Ensure all tests pass, ask the user if questions arise.

- [x] 6. [M1] Three.js scene shell and props
  - [x] 6.1 Build static scenery batching
    - Create `props/scenery.ts`: `mergeGeometries` by material for tagged-static meshes only (walls, pelmets, trim, brick wall, street), `sceneryTexture` reuse from `public/scenery/`, painted far walls, interior tile using `foyer-marble.jpg`
    - Prefer canvas-drawn brick over a new image to stay under the 1.5 MB asset cap
    - _Requirements: 18.2, 18.3, 18.5, 18.7, 18.8, 18.9_

  - [x] 6.2 Build the street door props
    - Create `props/street-door.ts`: hinge pivot, leaf, Push_Bar own pivot, Latch mesh with open and closed positions, emissive Exit_Sign, Brick_Stop visible through the Door_Gap, Hit_Areas as children of the same pivots
    - Extract any hinge geometry needed into this file without importing legacy code
    - _Requirements: 1.4, 1.5, 2.1, 2.5, 3.3, 5.4, 5.11, 18.1, 18.4, 18.9_

  - [x] 6.3 Build the Ticket prop
    - Create `props/ticket.ts`: shape with exactly two holes and one clipped corner, asymmetric under rotation and reflection, canvas face with "HOLD TO LIGHT", own group and a generous Hit_Area
    - _Requirements: 6.1, 6.2, 6.3, 17.7, 18.1_

  - [x] 6.4 Build the Light_Counter prop
    - Create `props/light-counter.ts`: glass top, single corner guide, Row_Legend and Column_Legend drawn from Night_Config legend data, Counter_Lamp, runtime-changeable Ticket_Light texture, Hit_Area
    - _Requirements: 7.1, 7.3, 7.4, 7.7, 18.1, 18.6, 20.4_

  - [x] 6.5 Write unit tests for props
    - File `props/props.test.ts`: all builders import and run in jsdom with a stub `T` and no WebGLRenderer; Ticket structure (two holes, one clipped corner, asymmetry); batching receives only static meshes and leaves Interactables out; Hit_Areas are children of their pivots and invisible
    - _Requirements: 3.3, 3.8, 6.2, 6.3, 16.7, 18.2, 18.3, 18.9_

  - [x] 6.6 Implement the reduced-motion helper
    - Create `scene/reduced-motion.ts`: `prefers-reduced-motion` at startup, Menu override, `change` subscription
    - _Requirements: 15.11, 15.12_

  - [x] 6.7 Implement the camera rig
    - Create `scene/camera-rig.ts`: apply station poses to a `PerspectiveCamera` using fit-fov math, eased glide, retarget, arrival settle, reduced-motion cross-fade, `updateMatrixWorld` every frame before picking
    - _Requirements: 3.6, 4.4, 4.8, 4.9, 4.10, 4.11_

  - [x] 6.8 Implement Three.js picking
    - Create `scene/picking.ts`: Pointer Events (mouse, touch, pen), raycast against Hit_Areas, map to `Hit[]`, call `nearestHit`; `?debug=hit` wireframes; empty tap returns nothing and shows no error
    - _Requirements: 3.1, 3.2, 3.5, 3.6, 3.7, 3.8, 17.8_

  - [x] 6.9 Implement the RoomScene adapter
    - Create `scene/room-scene.ts` mirroring `FrameScene`: `init(canvas)` returns false on failure, `applyState`, `setTier`, `rendererString`, `setVisible`, `dispose` (geometries, materials, textures); context loss handling; reuse `createQualityMonitor` from `src/missing-reel/scene/quality-monitor.ts` unmodified; `low` tier removes shadow maps and caps pixel ratio at 1.0, `standard` caps at 1.5
    - _Requirements: 2.7, 18.10, 18.11, 18.12, 19.4_

- [x] 7. [M1] Controller, HUD and M1 wiring
  - [x] 7.1 Implement the M1 slice of the room controller
    - Create `core/room-controller.ts`: `RoomState` reducer with `onTap` using `dispatchTap`; Push_Bar spring and door swing on the leading edge only; one-time Ticket spawn and slide; Ticket pickup (including mid-slide); lay Ticket on the counter with fit and Ticket_Light; lift Ticket; Progress_Event tracking; `resetRun` canonical state
    - _Requirements: 4.2, 4.3, 5.1, 5.2, 5.5, 5.6, 5.7, 5.8, 5.9, 5.10, 6.4, 7.1, 7.2, 7.5, 7.8, 7.9, 7.10, 7.12_

  - [x] 7.2 Write property test for single ticket spawn
    - **Property 3: The Ticket spawns at most once per run**
    - File `core/room-controller-ticket.property.test.ts`
    - **Validates: Requirements 5.6, 5.7, 5.8, 5.9, 5.10**

  - [x] 7.3 Implement the HUD, back button and held item
    - Create `ui/hud.ts`, `ui/back-button.ts` (44 by 44 CSS px, shown when station is not Door), `ui/held-item.ts` (silhouette mirrors `carried`); add `src/last-showing/last-showing.css` and link it from `last-showing.html`; 320 px portrait fills viewport with no scroll
    - _Requirements: 2.3, 2.4, 4.6, 6.4, 8.10_

  - [x] 7.4 Wire boot for M1
    - Update `boot.ts`: validate Night_Config before starting, show the single text fallback with a link to `index.html` on WebGL failure or invalid config, create RoomScene, GameLoop, picking and controller; opening text "Find a way out of the cinema." hidden after 6 s of Game_Loop time or first tap; opening shot at Door_Station
    - _Requirements: 2.1, 2.2, 2.6, 2.7, 16.1, 20.3_

  - [x] 7.5 Write unit tests for the M1 controller
    - File `core/room-controller.m1.test.ts`: bar press on next frame and release, strike then settle closed, ticket slide and mid-slide pickup, wrong orientation shows no Ticket_Light, lift hides it, empty tap no-op, opening text timing, held-item mirror of three states
    - _Requirements: 2.2, 5.1, 5.10, 6.4, 7.5, 7.8, 7.10, 16.4_

  - [x] 7.6 Write the M1 Playwright test
    - File `e2e/last-showing-m1.spec.ts` on a 360 by 640 portrait viewport: opening shot, tap bar, pick up ticket, glide to counter, lay ticket, two symbols appear
    - _Requirements: 21.1, 21.5_

- [x] 8. Checkpoint - M1 playable
  - Ensure all tests pass, ask the user if questions arise.

- [x] 9. [M2] Projector, sliding, focus and alignment
  - [x] 9.1 Implement projector math
    - Create `core/projector-math.ts`: `stepMotor` (spin-up 1.2 to 2.0 s, coast-down 2.0 to 3.5 s, different curves), `doorwayVisible`, `clampToTrack`, `carriageFromPointer`, `stepCarriage` settle (at most 0.25 s), `stepByFixedAmount` (5 percent tap, 2 and 10 percent keys; 6, 2 and 10 degrees for the collar), `alignmentError` and 25 mm tolerance, `collarFromPointerAngle`, `focusError` and 8 degree tolerance, `blurAmount`
    - _Requirements: 9.4, 9.6, 9.7, 9.8, 10.2, 10.3, 10.5, 10.6, 10.7, 10.9, 10.12, 11.1, 11.2, 11.3, 11.4, 11.5, 11.7, 11.8_

  - [x] 9.2 Write property test for fixed steps
    - **Property 14: A fixed-step input moves by exactly its configured step, clamped to range**
    - File `core/projector-step.property.test.ts`
    - **Validates: Requirements 10.5, 10.6, 11.3, 11.4**

  - [x] 9.3 Write property test for carriage tracking
    - **Property 15: Carriage position always tracks the clamped pointer projection**
    - File `core/projector-carriage.property.test.ts`
    - **Validates: Requirements 10.2, 10.9, 10.12**

  - [x] 9.4 Write property test for carriage settle
    - **Property 16: Carriage settle never jumps and always finishes in range and in time**
    - File `core/projector-settle.property.test.ts`
    - **Validates: Requirements 10.3, 10.10**

  - [x] 9.5 Write property test for alignment and focus indicators
    - **Property 17: Alignment and focus indicators are exact threshold functions**
    - File `core/projector-indicators.property.test.ts`
    - **Validates: Requirements 10.7, 11.1, 11.2, 11.5, 11.7**

  - [x] 9.6 Write property test for doorway visibility
    - **Property 18: Projected_Doorway visibility is exactly full motor speed**
    - File `core/projector-doorway.property.test.ts`
    - **Validates: Requirements 9.7, 11.8**

  - [x] 9.7 Build the Projector prop
    - Create `props/projector.ts`: one factory for the Projector with Spindle, Reel (own spin pivot), Projector_Switch pivot, Projector_Track, carriage (carries lens, beam and Focus_Collar), lens, Focus_Collar; Projected_Doorway with blur driven by `blurAmount` and edge glow; Real_Doorframe; high-contrast outlines legible at 320 px; Hit_Areas including track halves and collar sides; track range within 60 percent of viewport width at 320 px
    - _Requirements: 9.1, 9.9, 9.11, 10.1, 10.4, 10.8, 11.8, 17.8, 18.1, 18.4_

  - [x] 9.8 Extend the controller for the projector
    - Update `core/room-controller.ts`: placeholder Reel pickup at Projector_Station (to be replaced in M3), Spindle seat rule, switch toggle with and without a seated Reel, motor stepping each frame, carriage drag via gesture, tap-step and keyboard steps, collar drag, tap and keyboard steps, a second pointer ignored while dragging
    - _Requirements: 4.2, 4.3, 9.2, 9.3, 9.4, 9.5, 9.6, 10.2, 10.5, 10.6, 10.9, 10.10, 10.11, 11.1, 11.3, 11.4, 11.6, 11.7_

  - [x] 9.9 Wire the projector into the scene and boot
    - Update `scene/room-scene.ts` and `boot.ts`: add projector builder, apply motor, beam, doorway, carriage and collar state each frame, route drag events from picking into the controller
    - _Requirements: 10.2, 10.7, 11.2, 16.4, 17.6_

  - [x] 9.10 Write unit tests for the projector controller slice
    - File `core/room-controller.m2.test.ts`: Spindle stays empty for Ticket or nothing, switch without Reel toggles but motor stays off, spin-up then coast-down durations, drag past aligned and back, second pointer ignored
    - _Requirements: 9.2, 9.3, 9.5, 9.6, 10.9, 10.11_

  - [x] 9.11 Write the M2 Playwright test
    - File `e2e/last-showing-m2.spec.ts`: seat placeholder reel, switch on, drag carriage and tap-step collar until aligned and sharp, confirm the aligned indicator state
    - _Requirements: 21.2, 21.5_

- [x] 10. Checkpoint - M2 playable
  - Ensure all tests pass, ask the user if questions arise.

- [x] 10.5 [M2 fix] Playtest legibility and guidance fixes
  - [x] 10.5.1 Make projector props readable and give the player a clear goal
    - Playtest finding: reel, spindle, switch and carriage work, but players cannot tell what objects are, do not know what to do after sliding, the collar does not appear to focus, the cabinet "big box" seems useless, and the objective is vague.
    - Make every projector part visually distinct with high-contrast outlines, larger size and a short in-world label or icon (Reel, Spindle, Switch, Track, Focus ring, Cabinet)
    - Hit areas at least 44 CSS px at 320 px width
    - Visible wall target (Real_Doorframe) with a clear aligned cue, and a visible sharp/blurry cue on the Projected_Doorway tied to the Focus_Collar, with the collar visibly turning
    - Replace the vague objective with a clear opening line, and add a short context prompt for the current step (seat reel, switch on, slide until the doorway fits the frame, turn the ring until sharp), shown without blocking play
    - Give the Film_Cabinet a visible role (labelled drawers, or hidden until M3 so it does not mislead)
    - Verify with a screenshot at 360x640 and keep existing tests green
    - _Requirements: 3.4, 9.1, 10.1, 10.7, 11.1, 11.7, 17.8, 18.1, 21.6_

- [ ] 11. [M2 gate] HUMAN: M2 playtest before M3 starts
  - [~] 11.1 HUMAN - Run the M2 playtest with a person who has not seen the game
    - HUMAN task. A coding agent MUST NOT perform, simulate or fill in this task.
    - An observer watches at least one person try the projector slide and focus interaction with no explanation, and records the result under Playtest_Observations in `evidence/EVIDENCE.md`
    - Result stays `PENDING` until a person has actually been observed. Do not invent participants, quotes, times or outcomes.
    - _Requirements: 21.6, 22.3, 22.4, 22.13_

- [ ] 12. [M3] Latch, cabinet, reel, rain and ending
  - [~] 12.1 Implement the dwell timer
    - Create `core/dwell.ts`: `stepDwell` with 0.6 s continuous within both tolerances, reset on excursion, one-way release
    - _Requirements: 12.1, 12.2, 12.8_

  - [~] 12.2 Write property test for the dwell timer
    - **Property 19: The Latch dwell timer is correct for any error time series**
    - File `core/dwell.property.test.ts`
    - **Validates: Requirements 12.1, 12.2**

  - [~] 12.3 Write property test for the latch staying released
    - **Property 20: The Latch never re-locks**
    - File `core/dwell-never-relock.property.test.ts`
    - **Validates: Requirements 12.8**

  - [~] 12.4 Build the Film_Cabinet prop
    - Create `props/film-cabinet.ts`: 3x3 Drawers each with its own slide pivot, stop, Hit_Area and rebound of at most 5 mm; ordinary contents (film cans, cloths) and the Reel in the configured drawer; Cabinet_Labels generated from the legend data
    - _Requirements: 8.1, 8.2, 8.4, 8.5, 8.7, 17.4, 18.1, 18.4, 20.4_

  - [~] 12.5 Build the ticket window reflection and threshold rain
    - Create `props/ticket-window.ts` (two-tier reflection adapted from `glass-reflection.ts`; Final_Figure drawn only into the reflection, never as a visible scene mesh) and `props/threshold-rain.ts` (rain streaks, wet-tile patch growing over 2 to 4 s, static wet state under Reduced_Motion)
    - _Requirements: 12.3, 12.9, 13.1, 13.2, 13.3, 13.7, 15.11, 18.11_

  - [~] 12.6 Extend the controller for M3
    - Update `core/room-controller.ts`: Drawer tap rules (`openDrawer` single field), real Reel pickup replacing the placeholder, `stepDwell` each frame, Latch release with rain trigger, glide back to Door_Station within 1 s, full door swing and exit when released, ending state, `playAgain` using `resetRun`
    - _Requirements: 8.4, 8.5, 8.6, 8.7, 8.8, 8.9, 8.10, 8.13, 12.1, 12.3, 12.5, 12.6, 12.7, 12.8, 13.1, 13.5_

  - [~] 12.7 Write property test for drawer contents
    - **Property 11: Drawer content depends only on identity, not history**
    - File `core/room-controller-drawers.property.test.ts`
    - **Validates: Requirements 8.5, 8.7, 8.8, 8.9**

  - [~] 12.8 Write property test for Play again
    - **Property 21: Play again always resets to the canonical initial state**
    - File `core/room-controller-reset.property.test.ts`
    - **Validates: Requirements 13.5**

  - [~] 12.9 Wire M3 into the scene, ending UI and boot
    - Create `ui/ending.ts` ("You are out." for at least 3 s, "Play again" at least 44 by 44 CSS px); update `scene/room-scene.ts` and `boot.ts` to add the cabinet, rain, window reflection, open-latch and wet-tile visuals, and the ending shot with reduced-motion cross-fade of at most 0.25 s; dispose on reset
    - _Requirements: 12.4, 12.9, 13.3, 13.4, 13.6, 13.7, 18.10_

  - [~] 12.10 Write unit tests for latch and ending
    - File `core/room-controller.m3.test.ts`: rain growth duration range, latch stays open after moving the projector, door opens past the old gap angle with no strike, ending text and Play again, reset yields Latch locked, no Ticket, Reel in drawer, drawers closed
    - _Requirements: 12.3, 12.6, 12.8, 13.4, 13.5_

  - [~] 12.11 Write the full first night Playwright test
    - File `e2e/last-showing-playthrough.spec.ts`: 360 by 640 portrait, taps and drags only, `reducedMotion` emulated, plays from the opening shot to the ending screen
    - _Requirements: 21.3, 21.5, 22.8_

  - [~] 12.12 Write the rapid Push_Bar tap Playwright test
    - File `e2e/last-showing-rapid-tap.spec.ts`: 20 taps on the Push_Bar within 1 s, exactly one Ticket exists
    - _Requirements: 5.8, 22.9_

- [~] 13. Checkpoint - M3 complete night
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 14. [M4] Sound, captions, hints, menu, keyboard and polish
  - [~] 14.1 Implement LastShowingSound
    - Create `audio/last-showing-sound.ts`: own `CueName` union (door-knock, paper-pickup, glass-tap, drawer-stop, reel-pickup, focus-click, latch, rain-loop plus motor spin-up and coast-down), lazy `AudioContext` on first gesture, mute, visibility suspend, separately controllable motor channel and rain loop; do not edit `src/services/sound.ts`
    - _Requirements: 9.8, 9.10, 15.5, 15.6, 17.5_

  - [~] 14.2 Implement captions and announcer
    - Create `ui/captions.ts` and `ui/announcer.ts`: a cue-to-Caption_Line table covering every cue, always pushed to the `aria-live="polite"` element, shown visibly only when captions are on
    - _Requirements: 5.3, 6.7, 7.11, 8.11, 9.10, 15.6, 15.7, 15.10_

  - [~] 14.3 Write property test for cue and caption pairing
    - **Property 29: Every cue is paired with its caption regardless of mute state**
    - File `ui/captions.property.test.ts`
    - **Validates: Requirements 15.6**

  - [~] 14.4 Implement the Stuck_Timer and Hint_Ladder
    - Create `core/stuck-timer.ts` (`stepStuckTimer`, `hintStepIndex`) and `core/hints.ts` (per-state lookup table from Appendix A, in-world responses only, Reduced_Motion swaps camera drift for glint, one short text hint for the Menu help item)
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7, 14.8_

  - [~] 14.5 Write property test for Stuck_Timer reset
    - **Property 24: Stuck timer resets exactly on Progress_Events**
    - File `core/stuck-timer.property.test.ts`
    - **Validates: Requirements 14.1**

  - [~] 14.6 Write property test for hint step index
    - **Property 25: Hint step index is a pure function of stuck time**
    - File `core/hint-step.property.test.ts`
    - **Validates: Requirements 14.2, 14.6**

  - [~] 14.7 Implement the Menu
    - Create `ui/menu.ts`: 44 by 44 CSS px button, help, captions, sound, reduced motion, link to the Missing_Reel entry; the scene is interactive only through the Menu while open and again on the next frame after close; the Game_Loop keeps rendering
    - _Requirements: 14.5, 15.1, 15.2, 15.3, 15.4_

  - [~] 14.8 Implement keyboard operation
    - Create `ui/keyboard-proxy.ts`: defined Tab order over current-Station Interactables, Enter and Space route to the same tap handler, visible focus ring, focus on another Station's Interactable triggers the glide, arrow keys with Shift for carriage and collar
    - _Requirements: 4.2, 10.6, 11.4, 15.8, 15.9_

  - [~] 14.9 Implement the debug overlay
    - Create `ui/debug-overlay.ts`: `?debug=stats` shows fps, draw calls and triangles
    - _Requirements: 19.8_

  - [~] 14.10 Integrate M4 features into the controller, scene and boot
    - Update `core/room-controller.ts`, `scene/room-scene.ts` and `boot.ts`: play a cue with a paired visible response and caption in the same tick, tick the Stuck_Timer every frame, trigger hint responses (lamp pulse, glints, camera drift), live reduced-motion changes, Menu state, keyboard proxy and debug overlay, and `QualityMonitor` periods around glides, drags and the ending
    - _Requirements: 6.6, 12.4, 14.2, 15.5, 15.7, 15.11, 15.12, 16.6, 19.4_

  - [~] 14.11 Write unit tests for M4 UI
    - File `ui/m4.test.ts`: Menu open and close gating, Tab order and Enter or Space activation, announcer receives every caption with captions hidden, hint table matches Appendix A rows, reduced-motion glint substitution, debug overlay shows fields only with `?debug=stats`
    - _Requirements: 14.8, 15.3, 15.4, 15.8, 15.10, 19.8_

  - [~] 14.12 Write the keyboard-only Playwright test
    - File `e2e/last-showing-keyboard.spec.ts`: plays the first night with the keyboard only
    - _Requirements: 15.8, 15.9, 22.10_

  - [~] 14.13 Visual polish pass
    - Update `props/*.ts`: ticket slide flutter and light-cone catch, counter lamp glow and pulse, distinct motion profiles for camera arrival, motor start and drawer stop, ambient flicker (disabled under Reduced_Motion), readable open latch, wet tile and rain without audio
    - _Requirements: 5.5, 6.6, 12.9, 15.11, 17.5, 17.7_

- [~] 15. Checkpoint - M4 complete
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 16. Automated verification and evidence
  - [~] 16.1 Write audit tests
    - File `core/audit.test.ts`: exactly one `requestAnimationFrame` call chain in `src/last-showing/`; no `setTimeout`, `setInterval` or CSS transitions moving scene objects; Last_Showing does not import `three-door-main.ts`, `run-state.ts`, `room-engine.ts` or `webgl.ts`; Night_Config is the only place naming the reel Drawer; new image assets total at most 1.5 MB; `dispose()` call counts
    - _Requirements: 1.4, 8.14, 16.1, 16.3, 18.8, 18.10_

  - [~] 16.2 Write the layout and draw-call Playwright spec
    - File `e2e/last-showing-layout.spec.ts`: Hit_Area projected size at least 44 CSS px at 320 px width per Station, back and Play again controls at least 44 by 44, no scrolling at 320 px, draw calls at most 150 per Station on the `low` tier
    - _Requirements: 2.3, 3.4, 4.6, 13.4, 19.7_

  - [~] 16.3 Run the automated suite and record it
    - Run `npm run build`, `npm test` and the Playwright suite; confirm the existing Missing_Reel and Legacy_Three_Door tests pass with none edited or removed
    - Record each command, date, commit hash and actual result under Automated_Checks in `evidence/EVIDENCE.md`; do not touch the Device_Measurements or Playtest_Observations sections
    - _Requirements: 1.6, 1.7, 22.1, 22.2, 22.5, 22.6, 22.7, 22.8, 22.9, 22.10_

- [ ] 17. HUMAN: device measurements and observed playtests
  - [~] 17.1 HUMAN - Measure desktop performance
    - HUMAN task. A coding agent MUST NOT estimate or fill in these numbers.
    - Name the desktop machine, run the 60 s scripted playthrough, and record device, OS, browser, screen, DPR, Quality_Tier, median fps, 5th-percentile fps, longest frame, draw calls, triangles and commit hash under Device_Measurements. Target: median at least 60 fps.
    - Fields stay `PENDING` until measured.
    - _Requirements: 19.1, 19.3, 19.6_

  - [~] 17.2 HUMAN - Measure phone performance and input latency
    - HUMAN task. A coding agent MUST NOT estimate or fill in these numbers.
    - Name the phone, run the 60 s scripted playthrough on a cached load, and record the same fields plus time to first rendered frame, and pointer-down to first changed frame for Push_Bar, Drawer and carriage drag. Target: median at least 30 fps, render start within 3 s.
    - Fields stay `PENDING` until measured.
    - _Requirements: 2.6, 19.2, 19.3, 19.4, 19.5, 19.6_

  - [~] 17.3 HUMAN - Observe at least 5 first-time players
    - HUMAN task. A coding agent MUST NOT invent participants, quotes, times or outcomes.
    - With no explanation of controls, an observer records for each player: whether they can say what they want to do at the opening shot, whether they try the door, whether they follow the ticket to the lamp, whether they can explain why they move the projector, total time, and hesitations over 10 s with where they occurred.
    - Each criterion stays `PENDING` until a person has been observed.
    - _Requirements: 22.3, 22.4, 22.11, 22.13_

  - [~] 17.4 HUMAN - Observe the narrow portrait, muted and reduced-motion escapes
    - HUMAN task. A coding agent MUST NOT invent these results.
    - Observe at least one complete escape on a narrow portrait screen, one with sound muted, and one with Reduced_Motion active, and record each under Playtest_Observations.
    - Each result stays `PENDING` until observed.
    - _Requirements: 22.3, 22.4, 22.12, 22.13_

- [~] 18. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 19. HUMAN: deployment
  - [~] 19.1 HUMAN - Deploy the build and smoke-check the three entries
    - HUMAN task. A coding agent MUST NOT deploy or claim a deployment.
    - After the final checkpoint, a person deploys the `npm run build` output and confirms `index.html`, `last-showing.html` and `src/legacy/three-door.html` each load. Record the result in the Evidence_Log as `PENDING` until done.
    - _Requirements: 1.3, 1.6_

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP.
- Tasks marked HUMAN are not coding tasks. They exist so that device measurements and observed playtests stay separate from automated checks and are never filled in by estimate.
- Each task names its milestone and references specific requirements for traceability.
- Property tests validate the 30 universal properties in the design, one sub-task per property. Unit tests cover specific examples and the cue, caption and scripted-response cases.
- M3 must not start until the M2 playtest task (11.1) has been carried out by a person, per Requirement 21.6.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3"] },
    { "id": 1, "tasks": ["1.4", "2.1", "3.1", "3.3", "4.1", "4.8"] },
    { "id": 2, "tasks": ["2.2", "2.3", "3.2", "3.4", "3.5", "4.2", "4.3", "4.4", "4.5", "4.6", "4.9"] },
    { "id": 3, "tasks": ["2.4", "2.5", "3.6", "3.7", "3.8", "3.9", "3.10", "3.11", "4.7"] },
    { "id": 4, "tasks": ["5"] },
    { "id": 5, "tasks": ["6.1", "6.2", "6.3", "6.4", "6.6", "6.7", "6.8", "7.1", "7.3"] },
    { "id": 6, "tasks": ["6.5", "6.9", "7.2", "7.5"] },
    { "id": 7, "tasks": ["7.4"] },
    { "id": 8, "tasks": ["7.6"] },
    { "id": 9, "tasks": ["8"] },
    { "id": 10, "tasks": ["9.1"] },
    { "id": 11, "tasks": ["9.2", "9.3", "9.4", "9.5", "9.6", "9.7", "9.8"] },
    { "id": 12, "tasks": ["9.9", "9.10"] },
    { "id": 13, "tasks": ["9.11"] },
    { "id": 14, "tasks": ["10"] },
    { "id": 15, "tasks": ["11.1"] },
    { "id": 16, "tasks": ["12.1", "12.4", "12.5"] },
    { "id": 17, "tasks": ["12.2", "12.3", "12.6"] },
    { "id": 18, "tasks": ["12.7", "12.8", "12.9", "12.10"] },
    { "id": 19, "tasks": ["12.11", "12.12"] },
    { "id": 20, "tasks": ["13"] },
    { "id": 21, "tasks": ["14.1", "14.2", "14.4", "14.7", "14.8", "14.9"] },
    { "id": 22, "tasks": ["14.3", "14.5", "14.6", "14.10"] },
    { "id": 23, "tasks": ["14.11", "14.12", "14.13"] },
    { "id": 24, "tasks": ["15"] },
    { "id": 25, "tasks": ["16.1", "16.2"] },
    { "id": 26, "tasks": ["16.3"] },
    { "id": 27, "tasks": ["17.1"] },
    { "id": 28, "tasks": ["17.2"] },
    { "id": 29, "tasks": ["17.3"] },
    { "id": 30, "tasks": ["17.4"] },
    { "id": 31, "tasks": ["18"] },
    { "id": 32, "tasks": ["19.1"] }
  ]
}
```
