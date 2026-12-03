# Implementation Plan: The Missing Reel

## Overview

This plan implements the revised `requirements.md` and `design.md` in TypeScript on the existing stack (Vite, Three.js, vitest with jsdom, fast-check). The Missing Reel replaces the three-door game as the shipped entry. The new code lives in `src/missing-reel/` and the old entry moves to `src/legacy/`.

Launch set: `lobby-leak` (`anchor`, `comet`, `key`, `ladder`) and `projection-booth` (`compass`, `lantern`, `thimble`, `wheel`). `foyer` is deferred (Requirement 17) and is cut first if time runs short.

Today is December 1, 2026. The contest deadline is December 4. The deadline hour is not stated in the requirements, so the plan treats the whole of December 4 as buffer and aims to submit on December 3.

| Milestone | Time-box | Needs code |
|---|---|---|
| 0. Paper checkpoint | Dec 1, 09:00 to 11:00 (2 h) | No |
| 1. Playable greybox of `projection-booth` | Dec 1, 11:00 to 20:00 (about 8 h), playtest the same evening | Yes |
| 2. Polish tutorial and signature case | Dec 2, 09:00 to 18:00 (about 8 h) | Yes |
| 3. Validation, tests, schedule, sharing, accessibility | Dec 2, 18:00 to 22:00 and Dec 3, 09:00 to 13:00 (about 8 h) | Yes |
| 4. Publish and demo capture | Dec 3, 13:00 to 22:00 | Partly |
| Buffer | Dec 4, all day: fixes and resubmission only | No new work |

Conventions in this plan:

- Tasks labelled **HUMAN** cannot be completed by an agent. An agent may prepare templates for them. Every HUMAN result stays **PENDING** until a person records what was actually observed. Nobody records an invented result (Requirement 21.4).
- Performance numbers are targets until measured on the Reference_Phone (Requirements 4.4, 19.1, 19.2, 19.9).
- Tests enumerate small finite domains (24 cuts, 12 slot pairs, 23 wrong cuts). The only randomized property test is the Case_Validator test (Requirements 13.8, 20.6, 20.7).
- Playwright is a new dev dependency. It is added by task 4.12 and used only by tasks 4.13 and 4.14. The vitest suite does not depend on it.
- The agent never runs the dev server. The user runs `npm run dev -- --host` and opens the printed LAN URL on the phone.
- `.kiro/specs/the-missing-reel/.config.kiro` and `.kiro/specs/please-use-another-exit/` are left unchanged (Requirement 21.12).

## Tasks

- [x] 1. Milestone 0: Paper checkpoint (Dec 1, 09:00 to 11:00, no production art, no code)
  - Goal: prove on paper that `projection-booth` is fair before any art or code is built (Requirement 21.1).
  - [x] 1.1 Write the revised four-frame storyboards for both launch cases
    - Create `.kiro/specs/the-missing-reel/paper/storyboards.md` with one panel per frame for `lobby-leak` (`anchor`, `comet`, `key`, `ladder`) and `projection-booth` (`compass`, `lantern`, `thimble`, `wheel`), taken from design sections D and E.
    - For each frame list direct facts, glass facts and decisive differences. Include the booth reveal beats (design E7) and the lobby reveal.
    - Markdown and ASCII only. No code.
    - _Requirements: 15.2, 15.6, 16.2, 16.5, 21.1_

  - [x] 1.2 Write the 320 px mobile interaction sketch
    - Create `.kiro/specs/the-missing-reel/paper/interaction-sketch.md` that copies the 320 x 568 portrait layout from design B1, with hit areas, gaps and the 196 px dock arithmetic, plus the pointer rules from B2 and the A, C, A walkthrough from B3.
    - Confirm the arithmetic still meets 44 px targets, 8 px gaps and the 40 percent limit. Fix the sketch if it does not.
    - _Requirements: 7.2, 7.3, 7.4, 7.8, 21.1_

  - [x] 1.3 Build the printable paper test sheet for `projection-booth`
    - Create `.kiro/specs/the-missing-reel/paper/projection-booth-paper-test.html`, a print-ready A4 page with four cards carrying the stamps (wheel ■, compass ◆, thimble ●, lantern ▲), the direct drawings, a cut-out glass flap per card that hides the glass facts, and the round 1 and round 2 questions from design E9.
    - Cards must carry no order information: no numerals, no letters in solution order, and a shuffled print order.
    - Include a results block marked `Result: PENDING`.
    - _Requirements: 2.1, 3.2, 16.3, 16.5, 21.1, 21.4_

  - [x] 1.4 HUMAN: Print the sheet and run a paper test with whoever is available
    - Print the sheet, cut the glass flaps, and run round 1 (flaps closed) and round 2 (flaps open) with as many people as are available.
    - Record in `.kiro/specs/the-missing-reel/paper/PAPER-TEST.md` each tester's actual words, the orders they wrote down, and which cards they could not place. Leave the file as PENDING if no tester is available. Never write an invented result.
    - Depends on: 1.3.
    - _Requirements: 16.2, 21.3, 21.4_

  - [x] 1.5 HUMAN: Decision gate: is the booth evidence fair?
    - Read `PAPER-TEST.md`. If a tester cannot tell why one timeline is out (or round 1 does not leave two plausible orders), revise the booth evidence in `design.md` sections E2 and E3 and update the paper sheet before milestone 1 begins.
    - Record the decision and the reason in `PAPER-TEST.md`. If no tester was available, record "no observation, proceeding with the design as written" and carry the risk into task 2.15.
    - Depends on: 1.4.
    - _Requirements: 16.2, 16.6, 21.1, 21.4_

  - [x] 1.6 Checkpoint: Milestone 0 complete
    - Confirm the storyboards, the sketch, the sheet and the paper-test record exist and that every result is either observed or PENDING. Ask the user if questions arise.
    - **I can open and verify this:** I open `.kiro/specs/the-missing-reel/paper/projection-booth-paper-test.html` in a browser, print it, and see four stamped cards with covered glass flaps and a PENDING results block.

- [x] 2. Milestone 1: Playable greybox of `projection-booth` on a phone (Dec 1, 11:00 to 20:00, playtest that evening)
  - Goal: instant comparison, deliberate reorder, one wrong-cut response and a solve, all crude, working on a phone (Requirement 21.2). Only `projection-booth` is registered in this milestone. `lobby-leak` arrives in milestone 2.
  - [x] 2.1 Swap the entry: move the old game to `src/legacy/`
    - Move `index.html` to `src/legacy/three-door.html`, `src/main.ts` to `src/legacy/three-door-main.ts`, and `src/main.test.ts` beside it. Leave `src/engine/`, `src/rooms/`, `src/controller/`, `src/renderer/` and `src/services/` in place and unchanged apart from the later adaptations in tasks 3.8 and 3.9.
    - Write the new `index.html` with the regions `#reel-entry`, `#reel-intro`, `#reel-hud`, `#reel-feedback`, `#reel-dock`, `#reel-announcer`, `#reel-inspector`, `#reel-result`, and keep `#scene-stage` and `#webgl-canvas`. Write a thin new `src/main.ts` (about 10 lines) that imports `src/missing-reel/ui/reel.css` and calls `boot()` from `src/missing-reel/boot.ts`.
    - Fix imports in the moved legacy files so `npm test` passes and `npm run build` succeeds. Nothing in the shipped graph imports `src/legacy`.
    - _Requirements: 1.1, 1.2, 21.12_

  - [x] 2.2 Create `src/missing-reel/types.ts`
    - Define `FrameId`, `FactId`, `Stamp`, `Fact`, `EvidenceModel`, `Constraint`, `CameraPose`, `InspectEntry`, `OptionalDiscovery`, `RevealBeat`, `RevealDefinition`, `CaseDefinition`, `SceneState` (`LobbySceneState` and `BoothSceneState`), `GlassParams`, `BenchState`, `ShareInput` exactly as in design section C and Data Models.
    - No import from `src/engine` or `src/rooms`.
    - _Requirements: 13.1, 13.2_

  - [x] 2.3 Create the pure move core
    - `core/move-frame.ts` with `moveFrame(cut, from, to)` (remove then insert, other frames keep relative order, `from === to` returns an equal cut), `core/permutations.ts` returning all 24 orders, and `core/cut-history.ts` (bounded stack, capacity 50, no-op moves push nothing).
    - Add a small colocated test for `moveFrame` examples from design B4. The exhaustive parity test is task 4.6.
    - Depends on: 2.2.
    - _Requirements: 5.4, 5.6, 5.7, 6.1, 6.3, 6.5_

  - [x] 2.4 Create `core/case-evaluator.ts`
    - `evaluateCut(cut, caseDef)` locates each constraint's two frames independently with `indexOf`, iterates by ascending `priority`, and returns the first violated constraint or a correct result. It takes no discovery argument.
    - Depends on: 2.2.
    - _Requirements: 8.9, 8.10, 8.11, 11.10_

  - [x] 2.5 Create `core/feedback.ts` and `core/describe.ts`
    - `buildFeedback(constraint, cut, caseDef)` uses the design template: frames cited in submitted slot order, lower slot first, both Stamp names and Slot_Numbers, one clause per frame, the rule sentence, no correct order and no destination slot.
    - `describe.ts` builds slot `aria-label`s of the form "Slot N of 4: [spoken name]. [Observations]" with glass facts as separate lines labelled "seen in the housing glass".
    - Depends on: 2.2, 2.4.
    - _Requirements: 2.7, 9.1, 9.2, 9.3, 9.4, 9.5, 16.8, 18.1, 18.2, 18.3_

  - [x] 2.6 Author `cases/projection-booth.ts` and `cases/index.ts`
    - Author `projectionBooth: CaseDefinition` from design section E: stamps, the evidence tables (direct and glass facts), the five constraints with priorities 0 to 4 and `needsGlass`, `scenes` for the four frames with `BoothSceneState` parameters, `camera`, `accessibleDescription`, `initialShuffle: ['wheel','compass','thimble','lantern']`, `solution: ['thimble','lantern','wheel','compass']`, reveal definition, and the `scorch-mark` discovery data.
    - Create `cases/index.ts` exporting `LAUNCH_SET = [projectionBooth]`. Task 3.1 adds `lobbyLeak` in front.
    - Depends on: 2.2.
    - _Requirements: 13.1, 16.1, 16.2, 16.3, 16.4, 16.15, 21.2_

  - [x] 2.7 Create `core/case-validator.ts`
    - `validateCase(caseDef, { dropGlass })` and `validateConstraintSet(frameIds, constraints)` as in design section C: fact existence, exactly one satisfying order equal to the solution, distinct ids, stamps and glyphs, leak-order checks, shuffle fairness, per-wrong-cut feedback checks. Pure, no DOM, renderer or AudioContext. A case failing validation throws at registry import with the case id and the reason.
    - Add one smoke test that `projectionBooth` validates. The full test suite is in milestone 3.
    - Depends on: 2.5, 2.6.
    - _Requirements: 13.3, 13.4, 13.5, 13.6, 13.7, 2.4, 2.5, 2.6, 9.10_

  - [x] 2.8 Create the input machines under `controller/input/`
    - `pointer-machine.ts`: pure reducer with the states and edges of design B2 (BodyDown tap at 10 px or less and 500 ms or less, GripDown to Dragging at 150 ms and 10 px, release outside the strip cancels, second pointer tap during a drag previews).
    - `keyboard-map.ts`: key to intent per design B7 (Space pick-up, arrows move without wrap, Space or Enter drop, Escape restore, Enter or P preview, Ctrl or Cmd Z undo).
    - `strip-hit-test.ts`: exact rectangle hit test and drop index, no slop.
    - Depends on: 2.3.
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.8, 5.9, 5.10, 5.11, 5.12, 6.4_

  - [x] 2.9 Create `controller/bench-controller.ts`
    - Holds `BenchState`, `subscribe`, `getState`. Intents: `preview`, `commitDrag`, `cancelDrag`, `armMove` then slot tap, `step`, keyboard pick-up, move and drop, `undo`, `pull` (evaluate, increment `submittedCuts` by exactly one, set `feedback`, highlight the two cited slots, keep highlight until the next submission). Preview never touches the Cut or the history. The history survives a submission and clears on a new case session.
    - All move methods call `moveFrame`. No DOM and no three.js in this module.
    - Depends on: 2.3, 2.4, 2.5, 2.8.
    - _Requirements: 4.2, 4.8, 5.1, 5.5, 5.6, 5.7, 6.1, 6.2, 6.3, 6.6, 6.7, 6.8, 8.2, 8.4, 8.7, 9.1, 9.6, 9.8_

  - [x] 2.10 Create the greybox `scene/frame-scene.ts` and `scene/scene-state.ts`
    - `FrameScene` adapter: dynamic import of `three` (add `manualChunks` for `three` in `vite.config.ts`), `init(canvas)` ported from `webgl.ts` (webgl2, pixel ratio cap 1.5, ResizeObserver), one shared `CameraPose` per case, and `applyFrameState(frameId, state)` that assigns every parameter of the booth state and draws synchronously, not on the ambient tick.
    - Greybox only: plain boxes and cylinders for the lamphouse, door (angle), seal (two colours), take-up pack (radius), bench, hex key, beam cone, and a flat panel for the housing glass showing case closed or open as two coloured shapes. Keep this crude.
    - Selecting the same frame again renders identical state. No modal layer.
    - Depends on: 2.2, 2.6.
    - _Requirements: 4.3, 4.4, 4.9, 4.10, 16.4, 21.2_

  - [x] 2.11 Create the greybox UI and boot
    - `ui/reel.css` (tokens from `src/style.css`, dock layout from design B1, 44 px targets, 8 px gaps, `env(safe-area-inset-*)`), `ui/entry-view.ts` (title, onboarding sentence, unlabelled placeholder frames, enter button that resumes audio), `ui/intro-view.ts`, `ui/strip-view.ts` (four Frame_Body and Grip pairs, Move toggle, Step buttons, Undo with `aria-disabled`), `ui/lever-view.ts` (labels "Pull lever to submit your cut" and "Lever disabled — playback in progress", tap, 40 px drag, Enter or Space), `ui/feedback-view.ts` (`role="alert"` text plus the Compare_Control with one 44 px button per cited frame), `ui/announcer.ts` (`aria-live="assertive"` for moves, polite for previews), `ui/hud-view.ts` (mute only for now).
    - `boot.ts` wires the controller, views and `FrameScene` for `projection-booth`. The strip and the Lever stay inert until the enter button is used.
    - Depends on: 2.1, 2.9, 2.10.
    - _Requirements: 1.1, 1.3, 1.4, 1.5, 1.7, 1.8, 4.1, 4.3, 5.2, 5.6, 5.7, 5.13, 6.6, 7.1, 7.2, 7.3, 7.4, 7.5, 8.1, 8.2, 8.5, 8.6, 9.2, 9.6, 9.7, 9.9_

  - [x] 2.12 Greybox solve reveal
    - On a correct cut, play the four frames in solved order with a hold of at least 400 ms each (`reveal.holdMs`), then the crude booth beats (glass brightens, case flips to open, socket glows, door closes, beam on). Lever disabled throughout. End on the result view stub showing the submitted-cut count. Reduced motion shows the frames with no transition and the final state as a still.
    - Depends on: 2.11.
    - _Requirements: 8.3, 8.5, 10.1, 10.2, 10.5, 10.6_

  - [x] 2.13 Write the A, C, A tap test and a controller smoke test
    - jsdom test using the real `pointer-machine` and `bench-controller` with the three tap sequences from design B3 (paths of at most 9 px): the Cut stays `wheel, compass, thimble, lantern`, the scene shows `wheel`, `thimble`, `wheel` in order, Undo stays disabled.
    - Smoke test: submit the shuffle and see feedback with two cited frames, submit the solution and reach the reveal phase.
    - Depends on: 2.9.
    - _Requirements: 4.8, 5.2, 6.9, 8.7_

  - [x] 2.14 HUMAN: Phone verification of the greybox
    - Run `npm run dev -- --host` yourself in a terminal (the agent does not start the server). Open the LAN URL Vite prints on a real phone, or use a browser emulator set to 320 x 568 and 375 x 667.
    - Check: tap each frame and the scene changes with no modal; drag by the Grip; Move toggle then slot tap; Step buttons; Undo; pull the Lever with the shuffled Cut and read the contradiction; Compare_Control swaps the two cited frames in one tap each; submit the solution and watch the greybox reveal. Note anything that fails in `.kiro/specs/the-missing-reel/playtest/GREYBOX-NOTES.md` with the device name.
    - Depends on: 2.12, 2.13.
    - _Requirements: 4.2, 4.4, 5.2, 5.3, 7.1, 7.4, 21.2_

  - [x] 2.15 HUMAN: Blind playtest of the greybox (up to three fresh players)
    - Create `.kiro/specs/the-missing-reel/playtest/PLAYTEST.md` from a template (agent may prepare it). Hand the phone to up to three fresh players, if available, with no instructions beyond the entry screen.
    - For each player record their actual words, what changed their mind, whether they solved through labels, timestamps or repeated guessing, and whether they noticed the housing glass unprompted. Ask each to explain what changed their mind. Every result stays PENDING until observed.
    - Depends on: 2.14.
    - _Requirements: 21.3, 21.4_

  - [x] 2.16 HUMAN: Decision gate: record design changes caused by the playtest
    - In `PLAYTEST.md` list each observed problem and the design change it causes (evidence, wording, layout, or none), and apply changes to `requirements.md`, `design.md` or this task list before milestone 2 starts. If no player was available, record that and keep the risk open.
    - Depends on: 2.15.
    - _Requirements: 21.3, 21.4, 21.5_

  - [x] 2.17 Checkpoint: Milestone 1 complete
    - Ensure all tests pass (`npm test`) and `npm run build` succeeds. Ask the user if questions arise.
    - **I can open the game and verify this:** I run `npm run dev -- --host`, open the LAN URL on my phone, enter, tap four greybox frames to compare them, reorder them with the Grip and the Step buttons, pull the Lever to get a contradiction naming two frames, then solve the case and see the greybox reveal.

- [x] 3. Milestone 2: Polish the tutorial and the signature case (Dec 2, 09:00 to 18:00)
  - Goal: both launch cases look finished, their decisive clues survive portrait, muted audio and the low-quality path, and the HTML fallback shows the same facts. Time protection: this milestone and milestone 3 take priority over everything else (Requirement 17.7).
  - [x] 3.1 Author `cases/lobby-leak.ts` and register it
    - `lobbyLeak: CaseDefinition` from design section D: evidence table (16 facts), four constraints (`lobby-seam`, `lobby-ticket`, `lobby-extent`, `lobby-dry`), `scenes` with water outline polygons (`anchor` minimum z 0.30, `ladder` minimum z -0.45, `key` minimum z -1.25), dry ellipse, ticket curl, `initialShuffle: ['ladder','key','anchor','comet']`, `solution: ['comet','anchor','ladder','key']`, reveal definition, and the `second-shoeprint` discovery with five equal-form entries.
    - Update `cases/index.ts` to `LAUNCH_SET = [lobbyLeak, projectionBooth]`.
    - _Requirements: 12.1, 13.1, 15.1, 15.2, 15.6, 15.8, 15.11_

  - [x] 3.2 Create `scene/lobby-props.ts` and register the lobby scene kind
    - Tile floor with a visible brass tile seam at z = 0; the water decal rasterised from `water.outline` into a 512 x 512 canvas mask on every `applyFrameState` (polygon fill, dry ellipse subtracted, bright rim stroke); the dry canopy footprint mask that stays after the umbrella is removed; one ticket plane with a vertex morph driven by `ticket.curl`; umbrella and ceiling drop visibility; the shoeprint decal with a heel-to-toe wipe; the second print visible in `key` only.
    - Water extent and ticket curl are geometry or mask changes. Never change the opacity of a fixed rectangle.
    - Depends on: 3.1.
    - _Requirements: 15.3, 15.4, 15.5, 15.11, 4.10_

  - [x] 3.3 Create `scene/derive-facts.ts`
    - `deriveFactIds(sceneState)` turns scene parameters (water polygon extent against the seam, door angle, seal, pack radius, glass lid angle and bulb flag) into fact ids so tests can check that scene data encodes the declared facts for every frame, for every quality path.
    - Depends on: 3.1, 2.6.
    - _Requirements: 13.6, 15.7, 16.9_

  - [x] 3.4 Lobby silent reveal
    - Add a `Reconstruction_Player` module (`scene/reconstruction-player.ts`) that runs the four solved-order holds, then the lobby beats: key light dims and the footprint rim brightens, a wet shoeprint forms inside the dry footprint of an empty room, a drop falls and a ripple spreads. Total 5 s or shorter. Legible muted. Reduced motion plays the frames with no transition and ends on the final still.
    - Depends on: 3.2.
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 15.10_

  - [x] 3.5 Booth props in `scene/booth-props.ts`
    - Replace the greybox boxes with the lamphouse, hinged door (0, 45, 90 degrees), paper seal (whole or torn), take-up reel pack (radius 0.28, 0.55, 0.9), bulb base in the socket, hex key, bench, lens glow and beam cone. The shelf case is outside the direct camera view at every aspect ratio.
    - Depends on: 2.10.
    - _Requirements: 16.3, 16.4, 4.9_

  - [x] 3.6 Create `scene/glass-reflection.ts`
    - Standard tier: a 256 x 256 `WebGLRenderTarget` and a small authored reflection scene (shelf, clear-lid case, bulb, hands) rendered once per `applyFrameState` and per reveal step. Low tier: the same `GlassParams` drawn to a 256 x 256 canvas texture with no render target. Both paths read one `GlassParams` object per frame, with the glass tint held to 20 percent and the bulb disc at least 12 px across.
    - Depends on: 3.5.
    - _Requirements: 16.3, 16.4, 16.7, 19.4_

  - [x] 3.7 Booth signature reveal
    - Implement the beats of design E7 in the Reconstruction_Player: 0 to 500 ms glass brightens, 500 to 1500 ms two pale hands lift the lid and take the bulb in the glass while the direct view shows no person, 1500 to 2500 ms the real socket glows and the hands seat the bulb in the reflected socket, 2500 to 3400 ms the door swings shut and the beam ignites. Total with the 1600 ms of frame holds is 5 s or shorter. Geometry and light carry every event so a muted capture reads. Reduced motion shows the final still (door closed, beam lit, case open and empty).
    - Depends on: 3.6, 3.4.
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 16.13, 16.14_

  - [x] 3.8 Adapt `src/renderer/picture-house.ts`
    - Give `dressTheatre(scene, { tier?, projector? })` the optional second argument from design A1. `tier: 'low'` skips the shadow `SpotLight` and the sconce `PointLight`s. `projector: false` skips the projector group, wheels, lens and `filmLight` cone. Export `makeGrain`. Default behaviour is unchanged so existing callers and tests still pass. Use it for the shell lighting and materials of both cases, keeping only close-up props worth keeping.
    - _Requirements: 19.3, 19.4_

  - [x] 3.9 Extend `src/services/sound.ts`
    - Convert `cue()` to a table `{ notes, type, length, stagger, endRatio }` keeping the five existing entries exactly. Add `film-touch` (about 2800 Hz, 60 ms), `splice` (740 Hz click then filtered noise), `projection-start` (drone ramps to 61.74 Hz over 0.8 s), `reveal` (55 and 82.5 Hz chord with an 880 Hz bell). `visibilityChanged()` suspends the context when hidden and resumes when visible. `enable()` returns false on failure so the HUD can show a retry control. No clue is carried by sound alone.
    - Wire the cues: preview, completed move, correct Lever, reveal start.
    - _Requirements: 1.5, 1.6, 10.7, 18.5, 18.7, 19.8_

  - [x] 3.10 Lever visual and strip thumbnails
    - Polish `ui/lever-view.ts`: brass handle that travels 56 px from raised to lowered, returns to raised after a wrong cut, no travel under reduced motion. Add `scene/thumbnails.ts` that renders runtime thumbnails from the same state so no frame image files exist and no filename leaks order. All thumbnails and labels share one form for all frames.
    - _Requirements: 3.2, 3.6, 8.1, 8.4, 8.8, 18.6_

  - [x] 3.11 Create `scene/quality-monitor.ts`
    - Sample requestAnimationFrame deltas only during full-rate periods (transition, reveal, drag). If the average exceeds 50 ms for more than 500 ms, switch to the low tier for the rest of the session (latched, ignoring the first 10 frames after a visibility change or restored context). Start in low tier when the renderer string is a software renderer. Low tier: pixel ratio 1, shadows off, baked glass, same masks.
    - Depends on: 3.6, 3.2.
    - _Requirements: 19.2, 19.3, 19.4_

  - [x] 3.12 Create `ui/fallback-presenter.ts` and context loss recovery
    - SVG and HTML presentation from the same `SceneState` and `GlassParams`: water polygon, dry ellipse, umbrella, ticket, door angle, seal, pack ring, bench, glass panel, plus the observation list with glass facts as separate lines labelled "seen in the housing glass". Used when WebGL is unavailable at start and on `webglcontextlost` (call `preventDefault`, switch at once). On `webglcontextrestored` re-upload masks and the glass texture and switch back. The Cut, Selected_Frame, Move_History and submitted-cut count live in the controller and are preserved.
    - Depends on: 3.3, 3.11.
    - _Requirements: 16.8, 18.3, 18.4, 19.6, 19.7_

  - [x] 3.13 Camera framing and the pause on hidden
    - Use `CameraPose.minHalfWidth` in the FOV fit and `camera.setViewOffset` so `evidenceRect` sits in the free band between the HUD and the Feedback_Panel at 320 x 568 and 375 x 667. Stop and restart the render loop with document visibility. Preserve Cut, selection, history and feedback across rotation.
    - Depends on: 3.12.
    - _Requirements: 4.9, 7.1, 7.7, 18.7_

  - [x] 3.14 HUMAN: Renderer proof pass (results PENDING until observed)
    - Run `npm run dev -- --host`. At 320 x 568 and 375 x 667, in both standard and forced low quality, with sound muted, capture a screenshot of each frame of both cases. Save them under `.kiro/specs/the-missing-reel/proof/`.
    - Check and record yes or no per item in `proof/RENDERER-PROOF.md`: the waterline visibly crosses the seam in `ladder` and `key` and stops short in `anchor`; the dry canopy footprint remains in `key`; the ticket curl reads; the housing-glass case state, lid angle and bulb disc read at phone size in both tiers; the pack radii are distinguishable; the dock is 227 px or less at 320 x 568; a silent capture of each reveal tells the story. Glass facts must match across standard, low, fallback and the accessible list.
    - If a decisive clue fails to read, record it and file a fix task before milestone 3 ends.
    - Depends on: 3.7, 3.13.
    - _Requirements: 7.4, 15.3, 15.5, 16.7, 16.9, 16.14, 19.4, 21.5_

  - [x] 3.15 Checkpoint: Milestone 2 complete
    - Ensure all tests pass and `npm run build` succeeds. Ask the user if questions arise.
    - **I can open the game and verify this:** I open the game on my phone, play both cases with textured props, see the waterline cross the brass seam and the dry footprint remain, find the case state in the housing glass, hear the four new cues, watch both reveals (muted they still read), and force the low-quality path and see the same facts.

- [x] 4. Milestone 3: Validation, tests, schedule, sharing, accessibility (Dec 2, 18:00 to 22:00 and Dec 3, 09:00 to 13:00)
  - Goal: every launch case validated exhaustively, every rule tested by direct enumeration, the daily schedule and sharing working, and the interface accessible. Tests that cover a finite domain enumerate it. Do not add randomized tests over fixed strings or fixed cases (Requirement 20.6).
  - [x] 4.1 Exhaustive 24-order tests for every case in `LAUNCH_SET`
    - For each case, evaluate all 24 orders with `evaluateCut`. Assert exactly one is correct and equals the solution, and that each of the 23 wrong orders returns exactly one constraint (lowest priority index) whose feedback cites the two frames at their real submitted slots, a clause that belongs to each cited frame, and the violated direction.
    - **Property 4: Evaluator accepts exactly the solution and returns the lowest-priority violated constraint**
    - **Property 6: Feedback is truthful about the submitted cut**
    - **Validates: Requirements 8.9, 8.10, 8.11, 9.1, 9.2, 9.3, 9.4, 9.5, 9.10, 13.3, 20.1**

  - [x] 4.2 Write the single property test for the Case_Validator
    - One fast-check test (at least 100 runs): generate four distinct frame ids and a set of ordering constraints, compute the satisfying orders independently in the test, and assert `validateConstraintSet` reports valid only for exactly one, over-constrained for zero and ambiguous for more than one.
    - **Property 5: Validator reports solution count correctly**
    - **Validates: Requirements 13.3, 13.4, 13.8, 20.7**

  - [x] 4.3 Write the leak Audit_Test (`src/missing-reel/audit/audit.test.ts`)
    - Scan every case in `LAUNCH_SET`: the solution differs from alphabetical and reverse, glyph code point and reverse, authored array, initial shuffle, filename and first-display thumbnail orders; frame ids, spoken names and glyphs are distinct; observations, feedback, labels, onboarding text, `aria-label` values, DOM attributes (`id`, `class`, `data-*`, `alt`) and exposed asset filenames and paths contain none of the banned chronology words and no numerals or ordinals that sort into the solution; thumbnails, labels and fallback descriptions have the same form for all four frames; each feedback string contains both Stamp spoken names; water outline data of `anchor`, `ladder`, `key` differs in shape and extent and no two lobby frames differ only by an opacity value; glass facts are the same set across the standard path, low path, Fallback_Presenter and accessible list; the discovery id appears in no constraint, feedback or solving observation; the discovery entry lists have 4 to 6 equal-form entries.
    - **Property 8: No ordering leak in authored cases**
    - **Validates: Requirements 2.4, 2.5, 2.6, 3.1, 3.2, 3.3, 3.6, 3.7, 9.11, 11.4, 11.8, 15.7, 16.9**

  - [x] 4.4 Reflection-disabled evidence test
    - With `dropGlass: true`, `projection-booth` yields exactly `thimble, lantern, wheel, compass` and `thimble, wheel, lantern, compass`, differing in the relative position of exactly two frames. With glass facts restored it yields exactly the solution. Also assert `deriveFactIds` covers every declared fact for every frame of both cases.
    - **Property 7: Glass facts are the deciding facts in the booth**
    - **Validates: Requirements 16.2, 16.3, 16.6, 13.6**

  - [x] 4.5 Regression tests for the real quoted contradictions
    - `lobby-leak`: the Cut `ladder, comet, key, anchor` returns `lobby-seam` and the feedback text equals the Requirement 15.8 text verbatim; slots 1 and 4 are not adjacent.
    - `projection-booth`: the Cut `thimble, wheel, lantern, compass` returns `booth-glass-case` with the Requirement 16.10 text verbatim (slots 2 and 3); the Cut `lantern, wheel, compass, thimble` returns `booth-seal-lantern` with the Requirement 16.11 text verbatim (slots 1 and 4, not adjacent).
    - _Requirements: 15.8, 15.9, 16.10, 16.11, 16.12, 20.2_

  - [x] 4.6 Exhaustive move-parity test
    - For every one of the 24 starting Cuts and every one of the 12 ordered pairs of distinct slots, drive the real controller through drag, Move toggle with slot tap, repeated Step activation and keyboard pick-up with arrow moves and drop. Assert all four equal an independent `splice` oracle. Also assert a Step at an end leaves the Cut and history unchanged, keyboard arrows stop at ends without wrapping, Escape restores the Cut, and Undo retains at least 20 changes.
    - **Property 1: Move inserts the frame at the destination**
    - **Property 2: All input methods produce the same Cut**
    - **Validates: Requirements 5.4, 5.6, 5.7, 5.9, 5.10, 5.11, 6.1, 6.3, 6.5, 6.6, 20.3, 20.7**

  - [x] 4.7 Tap-versus-drag threshold and preview tests
    - Table-driven tests of `pointer-machine`: tap at exactly 500 ms and 10 px, just over each limit, Grip press under 150 ms or under 10 px does not drag, drag released outside the strip restores the Cut at press, pointer cancel, second pointer tap during a drag previews. Assert that preview never changes the Cut or the history for each of the four frames.
    - **Property 3: Preview never changes the Cut**
    - **Validates: Requirements 4.2, 4.5, 4.8, 5.1, 5.2, 5.3, 5.5, 6.2, 20.4**

  - [x] 4.8 Daily registry, history store, review selector and repeat notice
    - `registry/case-registry.ts`: fixed `LAUNCH_SET` order; daily case at index `utcDay mod launchCount` where `utcDay = Math.floor(sessionStartMs / 86_400_000)` with `Date.now()` read once at session start (reuse `getPuzzleIndexForTimestamp` from `src/services/daily-run.ts`); `getPracticeCase()` always `lobby-leak`; `?case=<caseId>` starts review mode for a case in the set, an unknown value is ignored; the case continues across midnight UTC.
    - `registry/history-store.ts`: `localStorage` key `missing-reel.history.v1`, wrapped in try/catch so unavailable storage reads as empty. Daily sessions write on solve. Practice and review sessions write nothing and leave the daily selection unchanged.
    - Update `ui/intro-view.ts`: show "The Missing Reel launches with N cases" with N equal to the Launch_Set size, and "You have played this case before." before the strip is interactive. Add the Review_Selector (HUD "Cases" button) and a practice button, each case listed by title and `caseId`.
    - Tests: index for several days, midnight crossing, practice and review write nothing, unknown `?case=`, storage throws.
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7, 12.8, 12.9, 12.10, 12.11, 12.12, 17.8_

  - [x] 4.9 Discovery_Inspector with hotspots and an accessible list
    - `ui/inspector-view.ts`: opens after a solve as an optional step. The player selects a detail by tapping a hotspot on the scene or choosing an entry in an accessible list of 4 to 6 equal-form entries. Selecting the Optional_Discovery (`second-shoeprint` or `scorch-mark`) records it for the session. A decoy shows its observation and changes nothing. Leaving with nothing found shows "Look more carefully and play again." without naming a frame or detail. Hotspots are at least 44 px with 8 px gaps, keyboard focusable, Enter and Space activate, screen-reader names provided. No viewing time or dwell time is used anywhere.
    - Test: evaluation result is identical with discovery on or off.
    - Depends on: 4.8.
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.9, 11.10, 7.2, 7.3_

  - [x] 4.10 Share builder, result view and clipboard fallback
    - `core/share-builder.ts`: `buildShareText({ caseId, cuts, discoveryFound })` returns "The Missing Reel · lobby-leak · 3 cuts · discovery found", and omits the discovery phrase when not found. No Stamp, Frame_Id, Observation, feedback or hint appears. `ui/result-view.ts` shows the submitted-cut count, the Discovery_Inspector entry and "Copy result", which calls `navigator.clipboard.writeText`; on rejection or absence it shows a read-only `<textarea>` holding the text.
    - Tests: both case ids, discovery true and false, several counts, no stamp or frame name present, clipboard rejection shows the textarea.
    - **Property 9: Share text carries no puzzle content**
    - **Validates: Requirements 10.6, 14.1, 14.2, 14.3, 14.4, 14.5, 14.6**
    - Depends on: 4.9.

  - [x] 4.11 Accessibility pass
    - Roving tabindex across the four slots with focus order HUD, strip, Move, Step <, Step >, Undo, Lever; slot `aria-label`s updated in the same event as every Cut change; assertive live announcements for pick-up, move, drop and cancel naming the Stamp and Slot_Number; accessible help control listing the keys; `aria-disabled` on Undo when empty; a visible 2 px focus indicator on every control; text contrast of at least 4.5 to 1 for observations and feedback; every control at least 44 x 44 CSS px with at least 8 px between hit areas; `env(safe-area-inset-*)` padding; desktop dock limited to 640 px; landscape layout; `prefers-reduced-motion` suppresses non-essential animation; mute control and a sound retry control; the document-hidden suspend and resume of audio and the render loop. Confirm every case is solvable from the observation lists alone.
    - Depends on: 4.10.
    - _Requirements: 1.6, 5.13, 6.6, 7.2, 7.3, 7.5, 7.6, 7.7, 18.1, 18.2, 18.3, 18.4, 18.5, 18.6, 18.7, 18.8, 18.9_

  - [x] 4.12 Add Playwright as a new dev dependency
    - Run `npm install --save-dev @playwright/test` and `npx playwright install chromium` (this needs network access and downloads a browser; ask the user if it cannot run). Add `playwright.config.ts` with a Chromium mobile profile at 320 x 568 and a second project at 375 x 667, a `webServer` entry that serves the production build with `vite preview`, and the script `"test:e2e": "playwright test"` in `package.json`. Keep `vitest.config.ts` unchanged (it only includes `src/**/*.test.ts`), and put Playwright specs under `e2e/` so vitest does not pick them up.
    - _Requirements: 20.8_

  - [x] 4.13 Complete browser playthrough per case
    - `e2e/playthrough.spec.ts`: for each case in `LAUNCH_SET` (use `?case=<caseId>`), run Entry_Screen, enter, a wrong cut with its contradiction, a solve, the Discovery_Inspector, and the share text. Assert that the Entry_Screen shows no Stamp, the strip is inert before entry, and the share text matches the format.
    - Depends on: 4.11, 4.12.
    - _Requirements: 1.3, 1.4, 1.7, 8.4, 10.6, 11.5, 14.1, 20.8_

  - [x] 4.14 Browser layout and screenshot checks
    - `e2e/layout.spec.ts` at 320 x 568 and 375 x 667: every interactive control is at least 44 x 44, adjacent hit areas have at least 8 px between them, the dock is at most 40 percent of the viewport height (227 px at 320 x 568), rotation preserves Cut, selection and feedback. Also load the booth with the low-quality path forced and assert the glass observation list matches the standard path.
    - Depends on: 4.11, 4.12.
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.7, 16.9, 19.4, 20.5_

  - [x] 4.15 DECISION (optional): Admit `foyer` only if time remains
    - Cut first. Tutorial and signature polish take priority, so do not start this task before 4.1 to 4.14 pass and it is before Dec 3, 12:00. Run the admission checklist in design section F: a deduction different from the lobby and booth deductions, passes `validateCase` and the Audit_Test, no clock or timestamp sorting, no motion within a frozen frame, every feedback agrees with the cited frames, one feedback example and one reveal legible muted, supernatural payoff accepted in review.
    - If any item fails or time is short, record "foyer stays deferred" in `design.md` section F and change nothing else. If all pass, author `cases/foyer.ts` (`bell`, `mirror`, `needle`, `orchid`), add it to `LAUNCH_SET`, and rerun 4.1, 4.3 and 4.13 for it.
    - Depends on: 4.14.
    - _Requirements: 17.1, 17.2, 17.3, 17.4, 17.5, 17.6, 17.7, 17.8_

  - [x] 4.16 Checkpoint: Milestone 3 complete
    - Ensure all tests pass (`npm test` and, once task 4.12 is done, `npm run test:e2e`). Ask the user if questions arise.
    - **I can open the game and verify this:** I open `?case=lobby-leak` and `?case=projection-booth`, submit the real quoted contradictions and read them, solve each case, use the Discovery_Inspector by hotspot and by list, copy the share text (and see the textarea when the clipboard is blocked), reload to see "You have played this case before.", and Tab through the whole interface with a keyboard.

- [ ] 5. Milestone 4: Publish and demo capture (Dec 3, 13:00 to 22:00, Dec 4 is buffer)
  - Goal: a public URL opens directly into The Missing Reel and a demo is recorded and submitted with time to spare. Target: submit by Dec 3, 22:00, leaving the whole of Dec 4 (at least 24 hours of the deadline day, minus the unstated deadline hour) as buffer (Requirement 21.11).
  - [x] 5.1 Production build verification
    - Run `npm run build` and fix errors. Check that `dist/` opens directly into the Entry_Screen, that `three` loads as its own chunk, that no runtime request goes to an external origin (scripts, textures, models, fonts, audio all local), and that `src/legacy` is not in the shipped graph. Record the build size in `.kiro/specs/the-missing-reel/case-notes.md`.
    - Depends on: 4.16.
    - _Requirements: 1.2, 19.5, 21.7_

  - [x] 5.2 Update the README
    - Rewrite `README.md` for The Missing Reel: description, local play (`npm ci`, `npm run dev`, `npm test`, `npm run build`, `npm run preview`, `npm run test:e2e`), controls (tap, Grip drag, Move toggle, Step buttons, keyboard, Undo), the `?case=` review parameter, accessibility notes, the HTML fallback.
    - Kiroween section keeps accurate attribution: Kiro developed the initial game and its spec (linked to `.kiro/specs/please-use-another-exit`, left unchanged as history) and the Missing Reel spec; Codex contributed the later theatre presentation, the Three.js scenery, the projector animation and the sound. Keep the libraries paragraph and the ISC license section. Leave a clearly marked placeholder for the public URL, filled in by task 5.3.
    - Depends on: 5.1.
    - _Requirements: 21.10, 21.12_

  - [ ] 5.3 HUMAN: Deploy to static hosting (requires your decision and credentials)
    - Choose any static host (for example a static site host, an object storage bucket with a CDN, or a repository pages service). Upload the `dist/` folder, confirm the root URL opens directly into the Entry_Screen with no other game in between, and play one case on the live URL on a phone. Paste the URL into the README placeholder and the submission.
    - An agent cannot do this task: it needs your account, credentials and choice of host.
    - Depends on: 5.1, 5.2.
    - _Requirements: 1.1, 19.5, 21.7_

  - [ ] 5.4 HUMAN: Real-device performance check on the Reference_Phone
    - Create `.kiro/specs/the-missing-reel/case-notes.md` from a template (an agent may prepare it) with a row per case for: time to interactive on 4G, sustained frames per second, whether the low-quality path triggered, and preview change latency. Every value starts as PENDING.
    - On a Moto G Power 2021, or a browser emulator of equivalent profile, load the deployed URL, play each case, and record the measured values. The numbers (4 s, 30 fps, 100 ms) remain targets until measured; write the measured value beside each target, and write PENDING if the device is unavailable.
    - Depends on: 5.3.
    - _Requirements: 4.4, 19.1, 19.2, 19.9, 21.5_

  - [x] 5.5 Write the demo capture plan
    - Create `.kiro/specs/the-missing-reel/demo/DEMO-PLAN.md`: a shot list covering a plausible wrong theory (the door-angle story `thimble, wheel, lantern, compass`), the detail that changes it (the housing glass, with the Compare_Control swapping Wheel and Lantern), the player's splice (moving Lantern ahead of Wheel and pulling the Lever), and the supernatural payoff. Include the silent five-second trailer shot from design section J with its timings, the capture settings (portrait phone screen recording, muted and with sound versions), a running order, and the time reserved for recording and editing.
    - _Requirements: 10.4, 16.14, 21.8, 21.11_

  - [x] 5.6 Document one genuine example of Kiro helping improve the game
    - Create `.kiro/specs/the-missing-reel/demo/KIRO-EXAMPLE.md` using the real instance from this spec revision: the previous requirements named frames by a visible number that sorted into the solution order, and an example billed as non-adjacent cited adjacent slots. Both were caught in review and revised (stamps as frame identifiers, regression Cuts that cite slots 1 and 4).
    - Build it from the actual `git log` and `git diff` of `.kiro/specs/the-missing-reel/requirements.md` and `design.md`, quoting the real before and after lines. Describe only what the diff shows. If the diff does not support a claim, leave the claim out. Do not invent an example.
    - _Requirements: 21.9_

  - [ ] 5.7 HUMAN: Record, edit and submit
    - Record the demo from the deployed URL using the shot list in task 5.5, edit it, and submit the entry with the public URL, the repository and the demo. Reserve at least 3 hours for recording and editing and at least 2 hours for submission forms; finish by Dec 3, 22:00 so Dec 4 is buffer for fixes only. No new features after 5.1 unless a defect blocks play.
    - An agent cannot do this task.
    - Depends on: 5.3, 5.4, 5.5, 5.6.
    - _Requirements: 21.7, 21.8, 21.11_

  - [ ] 5.8 Final checkpoint: the entry is submitted
    - Ensure all tests pass, `npm run build` succeeds, the README attribution is accurate, and every PENDING value that was observed has been updated and every unobserved one still reads PENDING. Ask the user if questions arise.
    - **I can open the game and verify this:** I open the public URL on my phone, land on the Missing Reel entry screen, play today's daily case end to end, copy the share text, and watch the recorded demo that shows a wrong theory, the glass detail, the splice and the payoff.

## Notes

- Tasks marked `*` are optional. Only task 4.15 (Foyer) is optional. Foyer is cut first when time runs short; tutorial and signature polish are protected.
- HUMAN tasks (1.4, 1.5, 2.14, 2.15, 2.16, 3.14, 5.3, 5.4, 5.7) are not agent-completable and their results are PENDING until observed.
- Each task cites the real requirement numbers from `requirements.md`. Property tasks cite the Property numbers from `design.md`.
- Direct tests enumerate finite domains. The only fast-check test is task 4.2.
- The design's two open interpretations (strip inert only during the reveal; Requirement 16.12 hands in the glass and seating in both views) are carried into the playtest in task 2.16.
- `foyer` is deferred and stays out of the Launch_Set, the Case_Intro and the Review_Selector unless task 4.15 admits it.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3"] },
    { "id": 1, "tasks": ["1.4"] },
    { "id": 2, "tasks": ["1.5"] },
    { "id": 3, "tasks": ["1.6"] },
    { "id": 4, "tasks": ["2.1", "2.2"] },
    { "id": 5, "tasks": ["2.3", "2.4", "2.6"] },
    { "id": 6, "tasks": ["2.5", "2.8"] },
    { "id": 7, "tasks": ["2.7", "2.9", "2.10"] },
    { "id": 8, "tasks": ["2.11", "2.13"] },
    { "id": 9, "tasks": ["2.12"] },
    { "id": 10, "tasks": ["2.14"] },
    { "id": 11, "tasks": ["2.15"] },
    { "id": 12, "tasks": ["2.16"] },
    { "id": 13, "tasks": ["2.17"] },
    { "id": 14, "tasks": ["3.1", "3.5", "3.8", "3.9"] },
    { "id": 15, "tasks": ["3.2", "3.10"] },
    { "id": 16, "tasks": ["3.3", "3.6"] },
    { "id": 17, "tasks": ["3.4", "3.11"] },
    { "id": 18, "tasks": ["3.7", "3.12"] },
    { "id": 19, "tasks": ["3.13"] },
    { "id": 20, "tasks": ["3.14"] },
    { "id": 21, "tasks": ["3.15"] },
    { "id": 22, "tasks": ["4.1", "4.2", "4.3", "4.4", "4.5", "4.6", "4.7", "4.8", "4.12"] },
    { "id": 23, "tasks": ["4.9"] },
    { "id": 24, "tasks": ["4.10"] },
    { "id": 25, "tasks": ["4.11"] },
    { "id": 26, "tasks": ["4.13", "4.14"] },
    { "id": 27, "tasks": ["4.15"] },
    { "id": 28, "tasks": ["4.16"] },
    { "id": 29, "tasks": ["5.1"] },
    { "id": 30, "tasks": ["5.2", "5.5", "5.6"] },
    { "id": 31, "tasks": ["5.3"] },
    { "id": 32, "tasks": ["5.4"] },
    { "id": 33, "tasks": ["5.7"] },
    { "id": 34, "tasks": ["5.8"] }
  ]
}
```
