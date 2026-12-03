# Requirements Document

## Introduction

The Last Showing is a full-screen, mobile-first Three.js escape room set in the existing Orpheum cinema. The player starts in front of a street door with an illuminated EXIT sign and a push bar, and leaves by touching objects in the world. A first-time player should understand the objective from the opening shot, and a first playthrough should take 3 to 5 minutes.

The first night is one complete, hand-authored room. The player pushes the bar and a punched ticket slides through the door gap. The player carries the ticket to the lit ticket counter and lays it on the glass. The two holes expose a row symbol (moon) and a column symbol (bell). The matching drawer in a 3x3 film cabinet holds the reel. The player seats the reel on the projector, switches the projector on, then slides the projector along its track and turns the focus collar until the projected doorway lines up with the real doorframe beside the bricked-up exit. Rain then crosses the threshold, the latch releases, and the player pushes the same bar to escape. The final figure appears only in the ticket-window reflection.

This feature is built as new code beside the existing games. The Missing Reel stays the default entry (`index.html` loads `src/main.ts`, which calls `boot()` in `src/missing-reel/boot.ts`), and the legacy three-door game stays under `src/legacy/`. Neither is changed except where a requirement below says so.

The spec is split into playable milestones. Only one complete night ships before any daily content is added.

Evidence is kept in three separate categories throughout: automated checks, device measurements, and observed playtest results. Human playtest results are PENDING until a person has actually been observed.

## Glossary

- **Last_Showing**: The new game defined by this spec, including its scene, controller, UI and tests.
- **Missing_Reel**: The existing game started by `src/main.ts` through `src/missing-reel/boot.ts`.
- **Legacy_Three_Door**: The existing three-door game under `src/legacy/` (`three-door.html`, `three-door-main.ts`), rendered by `src/renderer/webgl.ts`.
- **Room_Scene**: The Three.js scene holding every Last_Showing object, camera and light.
- **Game_Loop**: The single `requestAnimationFrame` loop that advances every Last_Showing animation from elapsed time and renders the Room_Scene.
- **Frame_Delta**: Elapsed time in seconds between two consecutive Game_Loop frames, clamped to a maximum of 0.1 s.
- **Player**: The person using the game.
- **Station**: A named standing position with a fixed camera pose. The stations are Door_Station, Counter_Station, Cabinet_Station and Projector_Station.
- **Camera_Rig**: The component that moves the camera between Stations with a continuous glide.
- **Landmark**: An object that stays inside the camera frustum during a glide. The Landmark for each Station pair is listed in Requirement 4.
- **Interactable**: A mesh or group in the Room_Scene that the Player can tap or drag.
- **Hit_Area**: An invisible mesh attached to an Interactable (child of the same pivot) and larger than the visible geometry. Picking tests Hit_Areas by raycast.
- **Picker**: The component that converts a pointer event into a raycast against Hit_Areas and returns the nearest Interactable.
- **Street_Door**: The door with the EXIT sign and push bar. It has a hinge pivot.
- **Push_Bar**: The physical bar mesh on the Street_Door. It has its own pivot and a spring travel of 20 mm to 40 mm.
- **Exit_Sign**: The illuminated EXIT sign above the Street_Door.
- **Door_Gap**: The opening of 50 mm to 120 mm at the free edge of the Street_Door when the door swings against the brick.
- **Brick_Stop**: The visible brickwork that the Street_Door strikes. The door cannot open past it.
- **Ticket**: The punched ticket. It has an asymmetric clipped corner and two holes.
- **Clipped_Corner**: The cut-off corner of the Ticket that matches exactly one guide on the Light_Counter.
- **Light_Counter**: The lit ticket counter with a glass top, one corner guide, a row legend and a column legend.
- **Row_Legend**: The three row symbols printed down the left edge of the Light_Counter glass.
- **Column_Legend**: The three column symbols printed along the top edge of the Light_Counter glass.
- **Ticket_Light**: The image formed when the Ticket lies on the Light_Counter: light passes through the two holes and shows one row symbol and one column symbol.
- **Counter_Lamp**: The lamp on the Light_Counter. It also serves as the in-world hint indicator.
- **Film_Cabinet**: The shallow 3x3 cabinet of drawers beside the Light_Counter.
- **Cabinet_Labels**: The physical row and column labels on the Film_Cabinet. They use the same shapes and the same order as the Row_Legend and Column_Legend.
- **Drawer**: One of the nine Film_Cabinet drawers. Each has its own pivot (a slide axis), stop and Hit_Area.
- **Night_Config**: The data record that says which Drawer holds the reel and which symbol pair selects it. Night one: moon row, bell column.
- **Reel**: The film reel found in the correct Drawer.
- **Carried_Item**: The Ticket or the Reel while the Player holds it. It is shown as a visible object near the camera and as a small held-item silhouette in the HUD.
- **Projector**: The single projector model, reused for the Projector_Station and the Missing_Reel-style booth view. It has a spindle, motor, switch, lens and focus collar.
- **Spindle**: The projector axle on which the Reel is seated.
- **Projector_Switch**: The physical switch on the Projector that starts and stops the motor.
- **Projector_Track**: The short track along which the Projector slides.
- **Focus_Collar**: The ring around the lens that the Player turns to sharpen the projected image.
- **Projected_Doorway**: The image of an open doorway that the Projector casts on the wall beside the bricked-up exit.
- **Real_Doorframe**: The physical doorframe in the wall that the Projected_Doorway must line up with.
- **Alignment_Error**: The offset between the Projected_Doorway outline and the Real_Doorframe outline, measured in millimetres on the wall plane.
- **Focus_Error**: The absolute difference between the Focus_Collar angle and the sharp-focus angle, in degrees.
- **Alignment_Tolerance**: The largest Alignment_Error (25 mm) that counts as aligned.
- **Focus_Tolerance**: The largest Focus_Error (8 degrees) that counts as focused.
- **Latch**: The lock on the Street_Door. It is released only when alignment and focus are both within tolerance for the dwell time.
- **Threshold_Rain**: The rain effect that crosses the real threshold and wets the interior tile once the Latch is released.
- **Ticket_Window_Reflection**: The reflection in the ticket-window glass that shows the final figure.
- **Final_Figure**: The figure visible only in the Ticket_Window_Reflection during the ending.
- **Menu**: The small menu holding help, captions and sound controls.
- **Caption_Line**: A line of text describing a sound or an event, shown for players who play muted or who turn captions on.
- **Hint_Ladder**: The ordered in-world hints shown when the Player is stuck. Each step is an object response, not text.
- **Stuck_Timer**: The timer that counts seconds since the last Progress_Event. Its threshold is 45 s.
- **Progress_Event**: One of: ticket picked up, ticket laid on counter, reel picked up, reel seated, projector started, alignment reached, focus reached, latch released, exit pushed.
- **Reduced_Motion**: The state in which `prefers-reduced-motion: reduce` matches or the Player has chosen reduced motion in the Menu.
- **Quality_Tier**: One of `standard` or `low`, chosen at startup with the same logic as the existing `QualityMonitor` in `src/missing-reel/scene/quality-monitor.ts`.
- **Clue_Table**: The table in Appendix A.
- **Asset_Audit**: The audit in Appendix B.
- **Automated_Check**: A Vitest or Playwright test run by a command, with a pass or fail result.
- **Device_Measurement**: A frame-rate, memory or input-latency number recorded on a named physical device.
- **Playtest_Observation**: A result from a real person who plays without explanation, recorded by an observer.
- **Evidence_Log**: The file `.kiro/specs/the-last-showing/evidence/EVIDENCE.md`, with three separate sections for Automated_Checks, Device_Measurements and Playtest_Observations.

## Requirements

### Requirement 1: Coexistence with existing games

**User Story:** As a developer, I want Last_Showing to run beside Missing_Reel and Legacy_Three_Door, so that the existing games stay playable while the new one is built.

#### Acceptance Criteria

1. THE Last_Showing build SHALL load from its own HTML entry file, `last-showing.html`, and its own module entry, `src/last-showing/main.ts`.
2. WHILE Last_Showing is under development, THE `index.html` entry SHALL continue to load `src/main.ts` and start Missing_Reel without changes to the files `index.html`, `src/main.ts` and `src/missing-reel/boot.ts`.
3. THE Legacy_Three_Door entry `src/legacy/three-door.html` SHALL continue to load and play after Last_Showing is added.
4. THE Last_Showing source SHALL live under `src/last-showing/` and SHALL NOT import `src/legacy/three-door-main.ts`, `src/controller/run-state.ts`, `src/engine/room-engine.ts` or `src/renderer/webgl.ts`.
5. WHEN Last_Showing needs a door hinge pattern or a prop that exists in `src/renderer/picture-house.ts` or `src/renderer/webgl.ts`, THE Last_Showing source SHALL contain an extracted copy of that geometry code in `src/last-showing/props/` that has no dependency on the legacy game controller, room engine or `ShiftRoom` types.
6. THE Vite build SHALL list `index.html`, `last-showing.html` and `src/legacy/three-door.html` as inputs so that all three are emitted by `npm run build`.
7. WHEN `npm run build` and `npm test` run after Last_Showing is added, THE existing Missing_Reel and Legacy_Three_Door test suites SHALL pass with no test edited or removed.
8. THE `e2e` suite SHALL contain at least one Playwright test that loads `index.html` and confirms the Missing_Reel entry still appears.

### Requirement 2: Opening shot and objective

**User Story:** As a first-time player, I want to understand what I have to do from the first frame, so that I can start without reading instructions.

#### Acceptance Criteria

1. WHEN Last_Showing finishes loading, THE Camera_Rig SHALL place the camera at the Door_Station with the Street_Door, the lit Exit_Sign and the Push_Bar all inside the view.
2. WHEN the opening shot first renders, THE Last_Showing UI SHALL show the text "Find a way out of the cinema." and SHALL hide it after 6 s or at the first Player tap, whichever happens first.
3. THE Room_Scene SHALL fill the viewport on a 320 CSS px wide portrait screen, with no scrolling and no browser-visible chrome other than the Menu button.
4. WHILE the Player plays an ordinary screen, THE Last_Showing UI SHALL show only the Room_Scene, the Menu button and the held-item silhouette.
5. THE Exit_Sign SHALL be emissive and SHALL be legible at 320 CSS px viewport width at the Door_Station.
6. THE Last_Showing page SHALL start rendering the Room_Scene within 3 s on the Device_Measurement phone on a cached load.
7. IF WebGL initialisation fails, THEN THE Last_Showing page SHALL show a single text message that names the problem and links to the Missing_Reel entry.

### Requirement 3: Touch-first picking and Hit_Areas

**User Story:** As a player on a touchscreen, I want to tap objects directly, so that I can operate the room without a cursor or buttons.

#### Acceptance Criteria

1. THE Picker SHALL use a Three.js raycast against Hit_Areas to choose the Interactable under a pointer.
2. THE Picker SHALL support mouse, touch and pen input through Pointer Events.
3. THE Hit_Area of each Interactable SHALL be a child of the same pivot as the visible mesh so that the Hit_Area moves with the part.
4. WHEN the screen is 320 CSS px wide, THE Hit_Area of each Interactable SHALL project to at least 44 CSS px in both width and height at the Station from which the Interactable can be operated.
5. WHEN two Hit_Areas overlap under one pointer, THE Picker SHALL return the one nearest the camera along the ray.
6. WHILE the camera is gliding between Stations, THE Picker SHALL update the camera matrices before each raycast so that a tap picks the object visible under the finger on that frame.
7. WHEN the Player taps a pixel that no Hit_Area covers, THE Picker SHALL return no Interactable and the Last_Showing UI SHALL show no error text.
8. THE Hit_Area meshes SHALL be invisible in normal play and SHALL be drawable as wireframes when the URL contains `?debug=hit`.
9. WHEN a pointer is cancelled by the browser (`pointercancel`) or leaves the window during a drag, THE Picker SHALL end the drag as a release at the last known position.
10. WHEN two taps arrive within the same frame, THE Picker SHALL process them in arrival order and SHALL apply the interaction state rules of each requirement to every tap.

### Requirement 4: Stations and camera glides

**User Story:** As a player, I want to move around the room by tapping, so that I can reach distant objects without a movement control.

#### Acceptance Criteria

1. THE Camera_Rig SHALL provide four Stations: Door_Station, Counter_Station, Cabinet_Station and Projector_Station.
2. WHEN the Player taps an Interactable that belongs to a Station other than the current one, THE Camera_Rig SHALL glide to that Station and SHALL NOT operate the Interactable.
3. WHEN the Player taps an Interactable that belongs to the current Station, THE Last_Showing controller SHALL operate that Interactable.
4. THE Camera_Rig SHALL glide with an eased path whose duration is between 0.8 s and 1.4 s, computed from elapsed time in the Game_Loop.
5. WHILE the camera glides between two Stations, THE Camera_Rig SHALL keep the Landmark of that pair inside the view: the Street_Door between Door_Station and Counter_Station, the Light_Counter between Counter_Station and Cabinet_Station, the Film_Cabinet between Cabinet_Station and Projector_Station, and the Street_Door between Projector_Station and Door_Station.
6. THE Last_Showing UI SHALL show a back control (an arrow button of at least 44 by 44 CSS px) whenever the current Station is not the Door_Station.
7. WHEN the Player activates the back control, THE Camera_Rig SHALL glide to the previous Station.
8. WHEN the Player taps a Station target during a glide, THE Camera_Rig SHALL retarget from the current camera pose without a jump.
9. WHERE Reduced_Motion is active, THE Camera_Rig SHALL move to the target Station with a cross-fade of at most 0.25 s and no travelling camera motion.
10. THE Camera_Rig SHALL fit each Station to the viewport aspect so that the Station's required Interactables remain visible at 320 CSS px wide portrait and at 1920 by 1080 landscape.
11. WHEN the camera arrives at a Station, THE Camera_Rig SHALL decelerate to rest with a short settle (no overshoot larger than 1 degree) so the arrival feels distinct from the other motions in Requirement 17.

### Requirement 5: Street door, push bar, brick stop and ticket emergence

**User Story:** As a player, I want to try the door first and see what happens, so that the ticket arrives as a response to my action.

#### Acceptance Criteria

1. WHEN the Player taps the Push_Bar while the Latch is locked, THE Push_Bar SHALL depress by its spring travel on the next rendered frame and SHALL return when released.
2. WHEN the Push_Bar is depressed while the Latch is locked, THE Street_Door SHALL swing about its hinge pivot until the Door_Gap is between 50 mm and 120 mm, SHALL strike the Brick_Stop, and SHALL settle closed.
3. WHEN the Street_Door strikes the Brick_Stop, THE Last_Showing audio SHALL play a door-knock cue and THE Last_Showing UI SHALL show the Caption_Line "Door thuds against brick." when captions are on.
4. THE Brick_Stop SHALL be visible through the Door_Gap at the Door_Station.
5. WHEN the Street_Door first strikes the Brick_Stop, THE Ticket SHALL slide through the Door_Gap onto the floor inside, within 1.5 s, and SHALL pass through a light cone that makes it catch the light.
6. WHEN the Ticket has settled, THE Ticket Hit_Area SHALL accept a tap and THE Ticket SHALL become a Carried_Item.
7. WHILE the Ticket has been spawned in the current run, THE Last_Showing controller SHALL ignore further ticket spawn requests from the Push_Bar.
8. WHEN the Player taps the Push_Bar repeatedly during the door swing, THE Last_Showing controller SHALL restart the Push_Bar spring and SHALL NOT start a second door swing or create a second Ticket.
9. WHEN the Player taps the Push_Bar before the Ticket has settled, THE Ticket SHALL continue its slide to the settled position.
10. WHEN the Player taps the Ticket while it is still sliding, THE Last_Showing controller SHALL attach the Ticket to the Player on that tap.
11. THE Street_Door SHALL have a hinge pivot as its own Object3D, with a door mass that makes it accelerate and decelerate over its swing instead of moving at constant speed.
12. WHILE the Latch is locked, THE Street_Door SHALL NOT swing more than the Door_Gap angle.

### Requirement 6: The Ticket and its reading

**User Story:** As a player, I want the ticket to tell me what to do with it, so that I know to hold it to the light.

#### Acceptance Criteria

1. THE Ticket SHALL display the text "HOLD TO LIGHT" on its face, legible at 320 CSS px viewport width when held at the Counter_Station.
2. THE Ticket SHALL have exactly two punched holes.
3. THE Ticket SHALL have one Clipped_Corner and SHALL NOT be symmetric under 180 degree rotation or any reflection.
4. WHILE the Ticket is a Carried_Item, THE Last_Showing UI SHALL show a held-item silhouette of the Ticket in the HUD and THE Room_Scene SHALL show the Ticket near the camera.
5. WHEN the Player picks up the Ticket, THE Light_Counter SHALL be visible from the Player's pickup Station with its Counter_Lamp lit.
6. WHEN the Player has the Ticket and the Counter_Lamp is lit, THE Counter_Lamp SHALL pulse softly once every 3 s until the Ticket has been laid on the Light_Counter.
7. WHEN the Player picks up the Ticket, THE Last_Showing audio SHALL play a paper-pickup cue and the Caption_Line "You pick up the ticket." when captions are on.

### Requirement 7: Light counter and ticket placement

**User Story:** As a player, I want to lay the ticket on the lit counter and read the symbols the light shows, so that I get the clue for the cabinet.

#### Acceptance Criteria

1. WHEN the Player taps the Light_Counter while carrying the Ticket at the Counter_Station, THE Ticket SHALL move to the Light_Counter glass and SHALL fit the guide that matches the Clipped_Corner.
2. WHEN the Ticket lies on the Light_Counter in the fitted orientation, THE Ticket_Light SHALL show the row symbol through one hole and the column symbol through the other hole.
3. THE Light_Counter SHALL print the Row_Legend down the left edge and the Column_Legend along the top edge, so that the hole that lines up with a legend identifies a row or a column by its position.
4. THE Light_Counter SHALL have one corner guide that accepts the Clipped_Corner only.
5. IF the Ticket is laid with a different corner toward the guide, THEN THE Ticket SHALL rest on the glass without fitting and SHALL NOT show the Ticket_Light.
6. THE Row_Legend and Column_Legend SHALL each contain three distinct symbols: moon, bell and one further distinct symbol each, with no symbol shared between the Row_Legend and the Column_Legend except where the symbol is a rendering of the same shape in a different position.
7. THE Ticket_Light symbols SHALL be legible at 320 CSS px viewport width, with each symbol at least 24 CSS px across.
8. WHEN the Player taps the Ticket on the Light_Counter, THE Ticket SHALL return to being a Carried_Item.
9. WHEN the Player lays the Ticket on the Light_Counter again, THE Ticket_Light SHALL show the same symbols as before.
10. WHILE the Ticket is not on the Light_Counter, THE Ticket_Light SHALL be hidden.
11. WHEN the Ticket is fitted on the Light_Counter, THE Last_Showing audio SHALL play a glass-tap cue and the Caption_Line "The ticket fits the glass. Two symbols glow." when captions are on.
12. WHEN the Ticket_Light first shows the symbols, THE Last_Showing controller SHALL record a Progress_Event.

### Requirement 8: Film cabinet and drawers

**User Story:** As a player, I want the cabinet labels to match the ticket light, so that I can find the reel by observation instead of searching.

#### Acceptance Criteria

1. THE Film_Cabinet SHALL have nine Drawers in a 3x3 grid, shallow enough to fit beside the Light_Counter at the Cabinet_Station.
2. THE Cabinet_Labels SHALL use the same symbol shapes and the same order as the Row_Legend and Column_Legend, with row labels on the left and column labels along the top.
3. THE Night_Config SHALL name the moon row and the bell column as the reel Drawer for night one.
4. WHEN the Player taps a Drawer at the Cabinet_Station, THE Drawer SHALL slide out along its slide axis until it reaches its stop and SHALL reach the stop with a visible and audible knock.
5. WHEN a Drawer other than the reel Drawer opens, THE Drawer SHALL show ordinary contents (such as film cans and cleaning cloths) and SHALL NOT show the Reel.
6. WHEN the Player taps an open Drawer's front, THE Drawer SHALL slide closed.
7. WHEN the reel Drawer is opened at any time, whether before or after other Drawers, THE Drawer SHALL show the Reel.
8. THE Film_Cabinet SHALL allow the Player to open any number of Drawers in any order, with at most one Drawer opening at a time.
9. WHEN the Player taps a second Drawer while the first Drawer is open, THE Film_Cabinet SHALL close the first Drawer and open the second Drawer.
10. WHEN the Player taps the Reel in the open reel Drawer, THE Reel SHALL become a Carried_Item and THE Last_Showing UI SHALL show a held-item silhouette of the Reel.
11. WHEN the Player picks up the Reel, THE Last_Showing audio SHALL play a reel-pickup cue and the Caption_Line "You take the reel." when captions are on.
12. WHEN the Player carries the Ticket, THE Ticket SHALL replace the carried item of the Reel only if the Player has put the Reel down; THE Last_Showing controller SHALL carry at most one Carried_Item at a time.
13. IF the Player taps a Hit_Area that would pick up a second item while one is carried, THEN THE Last_Showing controller SHALL return the carried item to its last resting place and SHALL pick up the new item on the same tap.
14. THE Night_Config SHALL be the only place in the source that names the reel Drawer, so that a later night changes one record.

### Requirement 9: Projector, reel seating and motor

**User Story:** As a player, I want to put the reel on the projector and switch it on, so that something responds to everything I have found.

#### Acceptance Criteria

1. THE Projector SHALL have one Spindle, one Projector_Switch, one lens, one Focus_Collar and one carriage that rides on the Projector_Track.
2. WHEN the Player taps the Spindle while carrying the Reel at the Projector_Station, THE Reel SHALL seat on the Spindle and the Carried_Item silhouette SHALL clear.
3. IF the Player taps the Spindle while carrying the Ticket or carrying nothing, THEN THE Spindle SHALL stay empty and the Projector_Switch SHALL stay inactive.
4. WHEN the Player taps the Projector_Switch while the Reel is seated, THE Projector SHALL start its motor and THE Reel SHALL spin up from rest to full speed over 1.2 s to 2.0 s.
5. WHEN the Player taps the Projector_Switch while the Reel is not seated, THE Projector_Switch SHALL toggle visibly and the motor SHALL stay off.
6. WHEN the motor is on and the Player taps the Projector_Switch, THE Projector SHALL stop its motor and THE Reel SHALL coast down to rest over 2.0 s to 3.5 s.
7. WHEN the motor reaches full speed, THE Projector SHALL cast the Projected_Doorway on the wall beside the bricked-up exit, with a visible beam from the lens.
8. THE spin-up and the coast-down SHALL use different curves and different sound cues so that a Player can tell them apart.
9. THE Reel SHALL rotate about the Spindle axis using a pivot of its own.
10. WHILE the motor is on, THE Projector SHALL play a looping motor sound, and the Caption_Line "Projector motor running." shall show once when captions are on.
11. THE Projector SHALL be a single model built by one factory function, reused wherever a projector appears in Last_Showing.

### Requirement 10: Projector sliding and alignment

**User Story:** As a player, I want to slide the projector until the projected doorway sits in the real doorframe, so that I understand why I am moving it.

#### Acceptance Criteria

1. THE Projected_Doorway and the Real_Doorframe SHALL both be visible in the view at the Projector_Station.
2. WHEN the Player drags the Projector carriage along the Projector_Track, THE carriage SHALL follow the finger position projected onto the track axis on every rendered frame, and the beam and the Projected_Doorway SHALL move continuously in the same frame.
3. WHEN the Player releases the carriage, THE carriage SHALL settle to rest within 0.25 s and SHALL stay within the track limits.
4. THE Projector_Track SHALL be short enough that the full range of carriage travel is within 60 percent of the viewport width at 320 CSS px.
5. THE Last_Showing UI SHALL offer a touch-friendly tap alternative: WHEN the Player taps the left or right half of the Projector_Track, THE carriage SHALL glide a fixed step of 5 percent of the track length toward the tapped side.
6. WHERE the Player uses a keyboard, THE Projector SHALL move along the track by 2 percent of the track length per press of the left or right arrow key while the carriage has focus, and 10 percent while Shift is held.
7. WHEN the Alignment_Error is at most the Alignment_Tolerance, THE Projected_Doorway outline SHALL change visibly (an edge glow) to show alignment.
8. THE Alignment_Tolerance SHALL be solvable by eye: THE Projected_Doorway outline and the Real_Doorframe outline SHALL both have high-contrast edges at 320 CSS px viewport width and SHALL NOT rely on a numeric readout.
9. WHEN the Player drags the carriage past the aligned position, THE Last_Showing controller SHALL allow the Player to drag back, and SHALL NOT lock the carriage in any position.
10. WHEN the pointer is cancelled during a drag, THE carriage SHALL settle at its current position and SHALL NOT jump.
11. WHEN the Player starts a second pointer while a drag is in progress, THE Last_Showing controller SHALL ignore the second pointer until the first pointer ends.
12. THE carriage position SHALL be a continuous value, not a set of discrete slots.

### Requirement 11: Focus collar

**User Story:** As a player, I want to turn the focus collar and see the picture sharpen, so that the second adjustment is as clear as the first.

#### Acceptance Criteria

1. WHEN the Player drags around the Focus_Collar, THE Focus_Collar SHALL rotate with the pointer angle about the lens axis on every rendered frame.
2. WHILE the Focus_Collar rotates, THE Projected_Doorway SHALL blur and sharpen continuously as a function of Focus_Error, with maximum blur at a Focus_Error of at least 60 degrees and no blur at a Focus_Error of 0 degrees.
3. THE Last_Showing UI SHALL offer a touch-friendly tap alternative: WHEN the Player taps the left or right side of the Focus_Collar, THE Focus_Collar SHALL rotate a fixed step of 6 degrees toward the tapped side.
4. WHERE the Player uses a keyboard, THE Focus_Collar SHALL rotate 2 degrees per press of the left or right arrow key while the collar has focus, and 10 degrees while Shift is held.
5. WHEN the Focus_Error is at most the Focus_Tolerance, THE Projected_Doorway SHALL be sharp and the Focus_Collar SHALL give a small click cue.
6. THE Focus_Collar SHALL be adjustable at any time after the motor is on, in any order relative to the carriage.
7. WHEN the Player overshoots the sharp focus angle, THE Focus_Collar SHALL allow the Player to turn back, and SHALL NOT lock.
8. WHILE the motor is off, THE Projected_Doorway SHALL be hidden and the Focus_Collar SHALL still rotate visibly.

### Requirement 12: Latch release, rain and exit

**User Story:** As a player, I want the room to answer my alignment with rain through the doorway and a released latch, so that I know I can leave through the original door.

#### Acceptance Criteria

1. WHEN the Alignment_Error is at most the Alignment_Tolerance and the Focus_Error is at most the Focus_Tolerance for a continuous 0.6 s, THE Last_Showing controller SHALL release the Latch.
2. IF either error rises above its tolerance during the 0.6 s dwell, THEN THE dwell timer SHALL reset to zero.
3. WHEN the Latch is released, THE Threshold_Rain SHALL cross the Real_Doorframe threshold and SHALL wet the interior tile with a growing wet patch over 2 s to 4 s.
4. WHEN the Latch is released, THE Last_Showing audio SHALL play a latch cue and rain loop, and THE Latch mesh SHALL move to its open position visibly.
5. WHEN the Latch is released, THE Camera_Rig SHALL glide to the Door_Station, or the Last_Showing UI SHALL show the back control with the Door_Station highlighted, within 1 s.
6. WHILE the Latch is released, THE Street_Door SHALL accept a push on the same Push_Bar and SHALL swing fully open past the former Door_Gap angle with no Brick_Stop strike.
7. WHEN the Player pushes the Push_Bar while the Latch is released, THE Street_Door SHALL swing open and the screen SHALL show the exit scene.
8. WHEN the Latch is released, THE Last_Showing controller SHALL keep the Latch released for the rest of the run even if the Player later moves the Projector or the Focus_Collar.
9. THE Latch release and rain SHALL be readable with sound muted: the open latch, the wet tile and the rain streaks SHALL each be visible without audio.

### Requirement 13: Ending and Final_Figure

**User Story:** As a player, I want a short, clear ending that I can follow without sound, so that the escape feels earned.

#### Acceptance Criteria

1. WHEN the Street_Door opens fully after the Latch is released, THE Camera_Rig SHALL show the street outside and the Ticket_Window_Reflection within the same shot or a continuous glide.
2. THE Final_Figure SHALL appear only in the Ticket_Window_Reflection and SHALL NOT be a mesh in the Room_Scene visible without the reflection.
3. THE Ticket_Window_Reflection SHALL use a reflection method that is cheap on the low Quality_Tier (a canvas or small render target, as in `src/missing-reel/scene/glass-reflection.ts`).
4. WHEN the ending starts, THE Last_Showing UI SHALL show the text "You are out." for at least 3 s and SHALL offer a "Play again" control of at least 44 by 44 CSS px.
5. WHEN the Player activates "Play again", THE Last_Showing controller SHALL reset the run to the opening shot with the Latch locked, no Ticket spawned, the Reel in its Drawer and every Drawer closed.
6. WHERE Reduced_Motion is active, THE ending SHALL use a cross-fade of at most 0.25 s for each shot change.
7. THE ending SHALL be readable with sound muted by showing the open door, the street and the Final_Figure in the reflection, with optional Caption_Line text.

### Requirement 14: Hints when stuck

**User Story:** As a stuck player, I want the room to nudge me without text, so that I can recover without leaving the game.

#### Acceptance Criteria

1. THE Stuck_Timer SHALL reset to zero at each Progress_Event.
2. WHEN the Stuck_Timer reaches 45 s, THE Last_Showing controller SHALL start the next unseen step of the Hint_Ladder for the current game state.
3. THE Hint_Ladder SHALL use in-world responses: the Counter_Lamp warms and pulses, the target Interactable glints, or the camera drifts a few degrees toward the target.
4. THE Hint_Ladder SHALL NOT show a text hint unless the Player has opened the help item in the Menu.
5. WHEN the Player opens the help item in the Menu, THE Menu SHALL show one short text hint for the current game state.
6. WHEN the Stuck_Timer reaches 45 s again after a hint, THE Last_Showing controller SHALL start the next step, up to the last step, and SHALL then repeat the last step every 45 s.
7. WHERE Reduced_Motion is active, THE Hint_Ladder SHALL replace the camera drift step with a glint step.
8. THE Hint_Ladder steps SHALL be listed in the Clue_Table.

### Requirement 15: Menu, captions, sound and accessibility

**User Story:** As a player, I want help, captions and sound in one small menu, so that the play screen stays clean while the options remain available.

#### Acceptance Criteria

1. THE Menu SHALL be opened by one button of at least 44 by 44 CSS px at a screen corner.
2. THE Menu SHALL offer: help, captions on or off, sound on or off, reduced motion on or off, and a link back to the Missing_Reel entry.
3. WHILE the Menu is open, THE Game_Loop SHALL keep rendering and the Room_Scene SHALL stay interactive only through the Menu.
4. WHEN the Player closes the Menu, THE Room_Scene SHALL be interactive on the next frame.
5. THE Last_Showing audio SHALL start only after the first Player gesture, using the same unlock approach as `TheatreSound.enable()` in `src/services/sound.ts`.
6. WHEN sound is off, THE Last_Showing audio SHALL play no cue and each cue SHALL have a Caption_Line when captions are on.
7. THE Last_Showing controller SHALL NOT rely on sound alone to give a clue: each cue SHALL be paired with a visible response in the Room_Scene.
8. WHERE a keyboard is used, THE Last_Showing page SHALL let the Player move between Interactables with Tab and Shift+Tab in a defined order, operate with Enter or Space, and see a visible focus ring drawn in the scene or an overlay.
9. WHEN the Player moves keyboard focus to an Interactable at another Station, THE Camera_Rig SHALL glide to that Station.
10. THE Last_Showing page SHALL expose an `aria-live="polite"` announcer element that receives the Caption_Line text regardless of whether captions are visible.
11. WHEN Reduced_Motion is active, THE Last_Showing page SHALL disable camera travel, ambient flicker, and rain streak animation beyond a static wet-tile state and a slow fade, while keeping every interaction operable.
12. THE Last_Showing page SHALL respect `prefers-reduced-motion` at startup and SHALL react to a change in that preference while running.

### Requirement 16: Single animation loop and timing

**User Story:** As a developer, I want every motion driven by elapsed time in one loop, so that behaviour is the same at any frame rate.

#### Acceptance Criteria

1. THE Last_Showing source SHALL contain exactly one `requestAnimationFrame` call chain, owned by the Game_Loop.
2. THE Game_Loop SHALL compute Frame_Delta from the timestamp that `requestAnimationFrame` supplies and SHALL pass Frame_Delta to every animated component.
3. THE animated components SHALL advance by Frame_Delta and SHALL NOT use `setTimeout`, `setInterval` or CSS transitions to move any object in the Room_Scene.
4. WHEN the Player's pointer input changes a physical state (Push_Bar, Drawer, carriage, Focus_Collar), THE state change SHALL be applied before the next render so that the response starts on the next rendered frame.
5. WHILE the page is hidden, THE Game_Loop SHALL pause and SHALL resume with a Frame_Delta of at most 0.1 s.
6. THE Game_Loop SHALL render only when something has changed or is animating, and SHALL otherwise skip the draw call. WHILE nothing changes, THE Game_Loop SHALL still run its Stuck_Timer.
7. THE pure animation logic (springs, easing, dwell timer, hint ladder) SHALL be implemented as functions of state and Frame_Delta without access to Three.js, so that it can be tested in Vitest without a GPU.
8. FOR ALL Frame_Delta sequences with the same total elapsed time, THE spring and ease functions SHALL end within a tolerance of 1 percent of the same final position (frame-rate independence).

### Requirement 17: Physical feel

**User Story:** As a player, I want each object to move with its own weight, so that the room feels physical rather than animated.

#### Acceptance Criteria

1. THE Push_Bar SHALL use a spring with a short travel (20 mm to 40 mm), a fast press and a quick return.
2. THE Street_Door SHALL swing with hinge weight: slow start, a visible strike at the Brick_Stop, a small rebound and a settle closed.
3. THE Reel SHALL have distinct spin-up and coast-down curves, as in Requirement 9.
4. THE Drawer SHALL stop with a short hit at its stop, with a small rebound of at most 5 mm.
5. THE camera arrival, the motor start and the drawer stop SHALL differ in motion profile and in sound, so that the three can be told apart by eye and by ear.
6. WHEN the Player drags the carriage, THE carriage SHALL follow the finger directly without smoothing lag larger than one frame, and SHALL settle briefly on release (Requirement 10.3).
7. THE Ticket SHALL slide, flutter slightly and settle, not teleport.
8. THE Hit_Area of a moving part SHALL follow the part so that picking stays accurate during motion (Requirement 3.6).

### Requirement 18: Rendering, assets and batching

**User Story:** As a developer, I want the scene built from real meshes where the player touches and cheap scenery elsewhere, so that the room is both interactive and fast on a phone.

#### Acceptance Criteria

1. THE Room_Scene SHALL build each Interactable as its own mesh or group with its own pivot: Street_Door, Push_Bar, Latch, Ticket, Light_Counter guide, Counter_Lamp, each Drawer, Reel, Projector carriage, Projector_Switch, Focus_Collar and Spindle.
2. THE Room_Scene MAY batch static scenery (walls, pelmets, brass trim, posts) by material using `mergeGeometries`, as `dressTheatre` does in `src/renderer/picture-house.ts`.
3. WHEN static scenery is batched, THE batching function SHALL receive only meshes that are tagged static, and SHALL leave every Interactable and every moving part outside the batch.
4. THE Room_Scene SHALL show the following as real meshes: Street_Door, Push_Bar, Latch, Exit_Sign, Ticket, Light_Counter, Counter_Lamp, Drawer fronts and bodies, Reel, Projector, Projector_Track, lens, Focus_Collar, Projector_Switch, Brick_Stop, Real_Doorframe.
5. THE Room_Scene MAY show the following as painted scenery: far walls, ceiling, background brick wall texture, posters and marquee, distant seating, and the street outside.
6. THE Room_Scene SHALL show the Exit_Sign, Light_Counter symbols, Cabinet_Labels, Projected_Doorway and Ticket_Light as meshes or textures that the Last_Showing controller can change at runtime.
7. THE Last_Showing source SHALL reuse the existing scenery images in `public/scenery/` (`foyer-marble.jpg`, `orpheum-foyer.jpg`, `projection-wall.jpg`) where a matching surface is needed, and SHALL record each new image in the Evidence_Log with a size in KB.
8. THE total size of new image assets SHALL be at most 1.5 MB.
9. THE Last_Showing source SHALL pass `three` and the shared helpers as arguments to scene builder functions (the pattern used in `booth-props.ts` and `lobby-props.ts`) so that builder modules import without a GPU in Vitest.
10. THE Last_Showing source SHALL dispose geometries, materials and textures that it creates when the page unloads or the run is reset to a new scene.
11. THE Quality_Tier `low` SHALL remove dynamic shadow maps, lower the pixel ratio cap to 1.0, and replace any render-target reflection with a canvas texture.
12. THE Quality_Tier `standard` SHALL cap the pixel ratio at 1.5 as `WebGLRenderer.init` does in `src/renderer/webgl.ts`.

### Requirement 19: Performance targets and measurement

**User Story:** As a developer, I want measured frame rates on named devices, so that the performance claims are real.

#### Acceptance Criteria

1. THE Last_Showing build SHALL reach a median of at least 60 frames per second on the desktop Device_Measurement machine over a 60 s scripted playthrough.
2. THE Last_Showing build SHALL reach a median of at least 30 frames per second on the Device_Measurement phone over a 60 s scripted playthrough.
3. THE Evidence_Log SHALL record, for each Device_Measurement, the device model, operating system and version, browser and version, screen size, device pixel ratio, Quality_Tier, median fps, 5th-percentile fps, longest frame, draw-call count, triangle count, and the build commit hash.
4. IF the phone median falls below 30 frames per second, THEN THE Last_Showing build SHALL step down to the `low` Quality_Tier using the same hysteresis idea as `QualityMonitor`.
5. THE Evidence_Log SHALL record the time from first pointer-down to first changed frame on the Device_Measurement phone for Push_Bar, Drawer and carriage drag.
6. THE Evidence_Log SHALL mark every Device_Measurement field that has not been measured as `PENDING`, and SHALL NOT fill it with an estimate.
7. THE draw-call count SHALL be at most 150 at any Station on the `low` Quality_Tier.
8. THE `?debug=stats` URL parameter SHALL show a small overlay with fps, draw calls and triangles.

### Requirement 20: Night configuration and content scope

**User Story:** As a developer, I want one complete night shipped first, so that daily content can be added later without reworking the room.

#### Acceptance Criteria

1. THE Last_Showing source SHALL describe night one in a single Night_Config record: reel Drawer (row and column symbols), ticket hole positions, projector track range, alignment target and tolerance, and focus target and tolerance.
2. THE Last_Showing build SHALL ship night one only and SHALL NOT include a daily-run selector, a calendar, a share-text feature or a night-two config before the acceptance tests in Requirement 22 pass.
3. THE Night_Config SHALL be validated at startup, and IF the Night_Config names a Drawer that does not exist or a symbol absent from the legends, THEN THE Last_Showing controller SHALL refuse to start and show a single text error.
4. THE Ticket hole positions in the Night_Config SHALL determine the Ticket_Light symbols, and the Cabinet_Labels SHALL be generated from the same legend data, so that the ticket and the cabinet cannot disagree.
5. FOR ALL valid Night_Config records, laying the Ticket in the fitted orientation, reading the Ticket_Light, and opening the Drawer at the named row and column SHALL give the Drawer that contains the Reel (round-trip consistency between clue and Drawer).

### Requirement 21: Milestones

**User Story:** As a developer, I want to build in playable milestones, so that the riskiest interaction is tested early.

#### Acceptance Criteria

1. THE first playable milestone, M1, SHALL deliver the opening shot, the working Push_Bar and Street_Door, the emerging Ticket, pick-up, and the working Light_Counter with Ticket_Light.
2. THE second playable milestone, M2, SHALL deliver the Projector with sliding on the Projector_Track, the Focus_Collar and the alignment check, using a placeholder Reel pick-up, so that the signature interaction is tested early.
3. THE third playable milestone, M3, SHALL connect the Film_Cabinet, the Reel carry and seat, the Latch release, the rain and the ending.
4. THE fourth milestone, M4, SHALL deliver sound, captions, the Hint_Ladder and visual polish around the existing interactions.
5. WHEN a milestone is complete, THE Last_Showing build SHALL be playable from the Last_Showing entry with the features of every earlier milestone intact.
6. WHEN M2 is complete, THE team SHALL run the M2 playtest from Requirement 22 before M3 starts.
7. THE task plan SHALL tag each task with its milestone.

### Requirement 22: Verification and evidence

**User Story:** As a developer, I want automated checks, device measurements and playtests kept apart, so that no human result is invented.

#### Acceptance Criteria

1. THE Evidence_Log SHALL have three separate sections: Automated_Checks, Device_Measurements and Playtest_Observations.
2. THE Automated_Checks section SHALL list each check by command, date, commit hash and result.
3. THE Playtest_Observations section SHALL start with every result set to `PENDING` and SHALL change a result only when a person has been observed.
4. THE Playtest_Observations section SHALL NOT contain invented participants, quotes, times or outcomes.
5. THE Automated_Checks SHALL include Vitest unit tests for: the spring and ease functions, the dwell timer, the hint ladder, the alignment and focus error functions, the Night_Config validator, the legend-to-label generator, the carried-item rules, and the Picker's nearest-hit rule using a stubbed raycaster.
6. THE Automated_Checks SHALL include a Vitest property test that, for any valid Night_Config, the symbol pair shown by the Ticket_Light selects the Drawer that contains the Reel.
7. THE Automated_Checks SHALL include a Vitest property test for frame-rate independence of the spring and ease functions (Requirement 16.8).
8. THE Automated_Checks SHALL include a Playwright test that plays the complete first night on a 360 by 640 portrait viewport using only taps and drags, with reduced motion emulated, and ends on the ending screen.
9. THE Automated_Checks SHALL include a Playwright test that repeats the Push_Bar tap 20 times in 1 s and confirms exactly one Ticket exists.
10. THE Automated_Checks SHALL include a Playwright test that plays the first night with the keyboard only.
11. THE Playtest_Observations SHALL include, for each of at least 5 first-time players and without any explanation of controls: whether the player can say what they want to do at the opening shot, whether the player tries the door, whether the player follows the ticket to the lamp, whether the player can explain why they are moving the projector, the total time, the count of visible hesitations over 10 s and where they occurred.
12. THE Playtest_Observations SHALL include at least one complete escape on a narrow portrait screen, one complete escape with sound muted, and one complete escape with Reduced_Motion active.
13. WHEN no Playtest_Observation has been recorded for a criterion, THE Evidence_Log SHALL show that criterion as `PENDING`.

---

## Appendix A: Clue table

Each row lists what the Player sees, the inference it supports, what the Player can try, how the room responds, and the hint step that applies if the Player is stuck. This table is the source for the Hint_Ladder (Requirement 14.8).

| # | Player sees | Inference | Player can try | Room responds | Hint step if stuck (45 s each) |
|---|---|---|---|---|---|
| 1 | Street door, lit EXIT sign, push bar; text "Find a way out of the cinema." | The goal is to leave through that door. | Tap the push bar. | Bar depresses, door swings a few inches, strikes visible brick, settles. | Exit sign pulses once. Then the bar glints. |
| 2 | Brick visible in the door gap. | The door cannot open; another way is needed. | Tap the bar again. | Same strike, no second ticket. | None needed. The ticket arrives on the first push. |
| 3 | A punched ticket slides through the gap and catches the light. | The ticket came from outside as a response; it matters. | Tap the ticket. | Ticket is picked up; held-item silhouette shows. | Ticket glints. |
| 4 | Ticket text "HOLD TO LIGHT"; a lit counter visible from the door. | The ticket goes to the light on the counter. | Tap the counter. | Camera glides to Counter_Station (landmark: door). | Counter lamp warms and pulses. |
| 5 | Counter glass with a corner guide and legends on the top and left edges; ticket has a clipped corner and two holes. | The clipped corner fits the guide; the holes line up with the legends. | Tap the counter with the ticket; lift and replace it. | Ticket fits only in the right orientation; two symbols glow (moon, bell). Lifting hides them. | Guide corner glints. |
| 6 | Moon read against the row legend, bell against the column legend. | Row = moon, column = bell. | Tap the cabinet. | Camera glides to Cabinet_Station (landmark: counter). | Cabinet label row for moon pulses. |
| 7 | 3x3 cabinet with labels in the same shapes and order as the legends. | Moon row and bell column pick one drawer. | Open any drawer. | Wrong drawer opens with ordinary contents and closes again. Correct drawer shows the reel. | The moon-bell drawer handle glints. |
| 8 | A reel in the open drawer. | The reel is the item to carry. | Tap the reel. | Reel is picked up; silhouette changes from ticket to reel. | Reel glints. |
| 9 | A projector with an empty spindle. | The reel goes on the spindle. | Tap the projector, then the spindle. | Camera glides to Projector_Station (landmark: cabinet). Reel seats. | Spindle glints. |
| 10 | A switch on the projector. | The projector runs when switched on. | Tap the switch. | Motor starts, reel spins up, beam appears, the doorway image falls on the wall beside the bricked-up exit. | Switch glints. |
| 11 | Projected doorway beside the real doorframe, offset and blurred. | Moving the projector will line up the two doorways. | Drag or tap the projector along the track. | Beam and image move continuously. Edge glow when aligned. | Image drifts slowly toward alignment by 2 degrees of beam (not in Reduced_Motion, where the frame glints). |
| 12 | The image edges blur and sharpen as the collar moves. | Focus sharpens the image; a sharp image is needed. | Turn or tap the focus collar. | Image sharpens continuously. Click cue at focus. | Focus collar glints. |
| 13 | Aligned and sharp doorway. | The room reacts to a matched doorway. | Wait 0.6 s. | Rain crosses the threshold, wets the tile, the latch releases audibly and visibly. | Camera drifts back toward the door. |
| 14 | Open latch, wet tile. | The original door can now open. | Tap the push bar. | Door swings fully open. | Door glints. |
| 15 | Street outside; ticket-window glass. | The escape is complete. | Look at the glass. | Final figure appears only in the reflection. "You are out." | None. |

## Appendix B: Asset audit

This audit read the files named in the brief and `public/scenery/` on the date this document was written. It records what exists, what is painted into textures, which moving parts need their own pivot or Hit_Area, and what must be added. Line numbers are not given because the files will change.

### B.1 Files read

| File | What it is | Reuse for Last_Showing |
|---|---|---|
| `src/missing-reel/scene/lobby-props.ts` | Builder function `buildLobbyProps(T, redraw)`. Real meshes: tile floor plane, brass seam box, canvas water decal plane, umbrella (lathe-like sphere with tubes), a ticket plane with curl morph, drop sphere, ripple ring, shoeprint decals. `three` is passed in as an argument. | The argument-passing pattern, `sceneryTexture` use, the canvas-texture approach for a wet-tile decal and the ticket canvas stock (ORPHEUM, ADMIT ONE). The water-mask rasteriser can drive the Threshold_Rain wet patch. The ticket has no holes, no clipped corner and no HOLD TO LIGHT text. |
| `src/missing-reel/scene/booth-props.ts` | Builder `buildBoothProps(T, glass, redraw)`. Real meshes: lamphouse body, hood, vent, lens barrel and rings, glow disc, beam cone, hinged lamp door with its own pivot (`doorPivot`), take-up reel group with spindle, hub, flanges, spokes and scalable film pack, bench, hex key, brass-framed housing glass. | The reel group (a pivoted group with spindle axis along z), the lens barrel, beam cone and the hinged door pivot pattern. There is no projector motor, no spin-up, no switch, no track, no carriage, no focus collar, and the reel never turns. This is a lamphouse for a still booth, not a working projector. |
| `src/missing-reel/scene/set-walls.ts` | `sceneryTexture(T, name, redraw)` loader and `addSetWall`, which puts a painted scenic plane behind live geometry (`projection-wall.jpg` or `orpheum-foyer.jpg`), plus a mirrored floor reflection plane, an umbrella stand and two brass posts with a rope. | `sceneryTexture` is reusable as is. The painted-flat approach is the template for far walls and background. Posts and umbrella stand are real meshes that Last_Showing may not need. |
| `src/missing-reel/scene/glass-reflection.ts` | Housing-glass reflection with a `standard` tier (256 x 256 render target and a small orthographic scene) and a `low` tier (2D canvas texture). Pure layout and drawing functions are shared. Its content is a lamp case, hands and a bulb. | The two-tier reflection structure is the method for the Ticket_Window_Reflection. Its contents (case, lid, bulb, hands) do not apply and must be replaced by a figure silhouette and the window scene. `reflectedWall` mirrors a backdrop image into the glass. |
| `src/renderer/picture-house.ts` | `dressTheatre(scene, options)`. Real meshes batched by material with `mergeGeometries` (curtains, brass rails, posters, sconces, queue stanchions, fly pipes, pelmets, a ticket wicket with a grille). A separate projector group on a wheeled stand with two wheel groups that spin around `rotation.z`, an instanced bulb marquee, a cone of film light, point and spot lights. Returns an update function that sets theme visibility and spins wheels. | The batching pattern (static parts only) and the ticket wicket/ticket-window geometry as a basis for the ticket-window glass. The projector there is a decorative piece with no switch, track, collar or lens, and the file ties set changes to the legacy themes (`lobby`, `security`, `stairwell`). The module imports `three` directly, so tests need a canvas stub. |
| `src/renderer/webgl.ts` | `WebGLRenderer` class for the legacy three-door game. Three door hinge groups (`hinge.rotation.y`), each with leaf, kick plate, handle, wired glass and a canvas-texture plate. Own `requestAnimationFrame` chains (ambient set animation throttled to 48 ms and disabled when reduced motion matches; a door transition using `performance.now()`). Pixel ratio cap 1.5. Camera framing by fov adjustment for narrow aspect. Depends on `ShiftRoom` and `DoorId` from the legacy engine. | The hinge-group pattern (pivot at the hinge edge, leaf offset by half its width) and the narrow-aspect fov adjustment. Its animation chains (two loops, `performance.now()` timing) do not meet Requirements 16.1 to 16.3 and must not be copied. It has no push bar, no EXIT sign, no brick stop, no Latch. |
| `src/services/sound.ts` | `TheatreSound`: procedural Web Audio with a drone and a motor-noise loop, nine named cues (`latch`, `loop`, `advance`, `tape`, `escape`, `film-touch`, `splice`, `projection-start`, `reveal`), mute toggle, visibility suspend, first-gesture unlock. | The unlock, mute and visibility handling can be reused as is. `latch`, `projection-start` and `escape` can serve as starting cues. The following cues do not exist and must be added: door knock, paper pickup, glass tap, drawer stop, reel pickup, motor spin-up, motor coast-down, focus click, rain loop. The motor loop starts at enable() and cannot be started or stopped separately, so Last_Showing needs a controllable motor channel. |
| `public/scenery/` | Three JPEGs: `foyer-marble.jpg`, `orpheum-foyer.jpg`, `projection-wall.jpg`. | Marble for the interior tile (wet-tile target), foyer for far walls, projection wall for the projector wall. No brick, street, door or rain image exists. |

Not read in this audit: `src/missing-reel/scene/frame-scene.ts`, `scene-state.ts` and `quality-monitor.ts`. The Quality_Tier requirement refers to `QualityMonitor` by name only; its exact API must be read before design.

### B.2 Finding: real meshes versus painted detail

Real meshes in the existing code: the lamphouse, hinged lamp door, lens barrel, beam cone, take-up reel and its film pack, the ticket plane (without holes), the water decal plane, the three legacy door leaves with hinge groups, the ticket wicket bars, the brass hardware and the queue stanchions.

Painted into scenery textures or canvas textures: the foyer back wall and the projection back wall (full-wall JPEG planes), the marble floor pattern, the posters (canvas), plates and signs (canvas), the ticket face (canvas), the water and shoeprints (canvas masks), and the housing-glass reflection (canvas or render target).

Absent from the existing code and therefore to be built (Requirement references in brackets):

| Needed object | Status | Requirement |
|---|---|---|
| Street door with Push_Bar (its own pivot, spring) | Missing. Door hinge pattern exists in `webgl.ts` only. | 5, 17 |
| Illuminated Exit_Sign | Missing. | 2 |
| Brick_Stop and a visible brick surface in the Door_Gap | Missing. No brick texture in `public/scenery/`. | 5 |
| Latch mesh with open and closed positions | Missing. | 12 |
| Ticket with Clipped_Corner, two holes and "HOLD TO LIGHT" | Missing. Existing ticket is a rectangle with no holes. | 6 |
| Light_Counter with glass, guide and legends, and Ticket_Light | Missing. Only a wicket exists in `picture-house.ts`. | 7 |
| Shallow 3x3 Film_Cabinet with sliding Drawers | Missing. Shelf units exist only as batched bars. | 8 |
| Working Projector with Spindle, Projector_Switch, Projector_Track, carriage, lens and Focus_Collar | Missing. Two non-working projectors exist. One model must serve all uses. | 9, 10, 11 |
| Projected_Doorway (image of an open doorway with blur) and Real_Doorframe | Missing. | 10, 11 |
| Threshold_Rain and wet-tile patch | Missing (a wet-patch rasteriser exists and is reusable). | 12 |
| Ticket_Window_Reflection with Final_Figure | Missing (the two-tier reflection scheme exists and is reusable). | 13 |
| Picker with raycast and Hit_Areas | Missing. A search for `Raycaster` found no use in `src/`. Existing games pick with DOM buttons or 2D strip hit-testing. | 3 |
| Single Game_Loop with Frame_Delta | Missing. Existing code uses several chains and `performance.now()`. | 16 |

### B.3 Finding: moving parts that need their own pivots or Hit_Areas

| Part | Pivot or axis | Hit_Area |
|---|---|---|
| Street_Door | Hinge pivot at the hinge edge. | One large area on the leaf, excluding the Push_Bar area. |
| Push_Bar | Pivot at one end, or a slide axis perpendicular to the door. | Generous bar-shaped area, at least 44 CSS px high on screen. |
| Latch | Pivot at the latch axle. | Not tapped by the Player; a visible mesh only. |
| Ticket | Free body with its own group. | Area larger than the paper while it slides, rests or lies on the glass. |
| Counter_Lamp | Static mesh with an emissive material. | Part of the Light_Counter Hit_Area. |
| Each Drawer (nine) | Slide axis per Drawer, each with its own group. | Front-face area that moves with the Drawer. |
| Reel | Spin axis along the Spindle, own group. | Sphere-like area on the reel face while in the Drawer and while seated. |
| Projector carriage | Slide axis along the Projector_Track. | Area on the body, plus the Projector_Track itself for tap steps. |
| Projector_Switch | Pivot at the switch base. | Area around the switch. |
| Focus_Collar | Rotation axis along the lens axis. | Ring-shaped area around the lens. |
| Spindle | Static anchor. | Disc-shaped area at the spindle tip. |

The Projector carries the lens, beam and Focus_Collar as children, so one carriage pivot moves all three, and the beam target recomputes each frame from the carriage position.

### B.4 Finding: batching rule

Existing `dressTheatre` merges everything it places through `place()` into one mesh per material. This is safe for static scenery. It would merge a drawer, door, bar or switch into the batch if reused unchanged. The Last_Showing builder must therefore take two lists: static pieces to merge, and Interactables that stay as separate scene-graph nodes (Requirement 18.2 and 18.3).

### B.5 Finding: extraction without the legacy controller

Door hinge construction (`webgl.ts`, `buildRoom`) and the theatre props (`picture-house.ts`) are inside classes and functions tied to `ShiftRoom`, `DoorId` and a legacy animation chain. Last_Showing extracts only the pure geometry-building code into `src/last-showing/props/` and leaves both legacy files unchanged (Requirement 1.4 and 1.5).

### B.6 Finding: sound gaps

`TheatreSound` has a motor loop that starts at `enable()` and always runs. Last_Showing needs a motor channel that starts and stops with the Projector_Switch and has separate spin-up and coast-down envelopes. Existing cue names do not cover door knock, drawer stop, paper pickup, glass tap, focus click or rain. These are new cues. The cue table in `sound.ts` is typed by `CueName`, so Last_Showing should add its own sound module that composes `TheatreSound` or a copy of its unlock code, instead of editing the shared cue union that Missing_Reel uses.

### B.7 Unknowns to settle in design

1. Whether to read the `QualityMonitor` API and reuse it directly or copy its policy.
2. Whether to add a brick texture to `public/scenery/` or draw brick on a canvas texture (asset budget in Requirement 18.8).
3. Whether the Light_Counter symbols use a third and fourth shape of each legend that is already used in Missing_Reel, or new shapes.
4. Which phone and which desktop become the Device_Measurement devices. These are PENDING until chosen.
