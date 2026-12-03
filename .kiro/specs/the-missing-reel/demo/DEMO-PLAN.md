# Demo capture plan: The Missing Reel

Status: plan only. Nothing has been recorded. Every duration below is a planned target, not a measurement. The plan describes what the game is specified to show. It records no playtest result, no measured frame rate and no measured load time. Requirements covered: 10.4, 16.14, 21.8, 21.11.

Recording itself is task 5.7 (HUMAN).

## 1. What the demo must prove

1. A plausible wrong theory (the door-angle story).
2. The detail that changes it (the housing glass).
3. The player's splice.
4. The supernatural payoff.
5. Both launch cases appear: `lobby-leak` (tutorial and practice) and `projection-booth` (signature).
6. A wrong cut gets a feedback line that contradicts the player's own cut.
7. The reveal reads with sound muted (Req 10.4).

## 2. Source facts (from the spec, copy nothing else on screen)

- `lobby-leak` solution: `comet`, `anchor`, `ladder`, `key`.
- `lobby-leak` wrong cut for the demo: `ladder`, `comet`, `key`, `anchor`. Expected panel text (Req 15.8): "In your cut, slot 1 (Ladder) shows the waterline past the tile seam and slot 4 (Anchor) shows the waterline short of the tile seam. A waterline does not retreat across a seam, so these two slots cannot stand in that arrangement."
- `lobby-leak` reveal (Req 15.10): a wet shoeprint forms inside the dry canopy footprint of an empty room.
- `projection-booth` solution: `thimble`, `lantern`, `wheel`, `compass`.
- `projection-booth` shuffled start (design section J): slot 1 Wheel, slot 2 Compass, slot 3 Thimble, slot 4 Lantern.
- `projection-booth` wrong theory (door angle): `thimble`, `wheel`, `lantern`, `compass`. Wheel has a half-open door and Lantern a wide-open door, so opening by degrees looks natural.
- `projection-booth` wrong-cut panel (design section J): "In your cut, slot 2 (Wheel) shows the shelf case open and empty in the housing glass and slot 3 (Lantern) shows the shelf case closed with its bulb inside in the housing glass. A spare bulb removed from its case does not return to the case during a bulb swap, so these two slots cannot stand in that arrangement."
- Compare_Control: "Show Wheel" and "Show Lantern" swap the viewport between the two frames with no modal.
- `projection-booth` reveal: frames play in solved order, then in the same camera pose the glass brightens, two pale hands lift the lid and take the bulb, the socket glows, the door swings shut and the beam ignites. The room itself holds no one.

If the shipped build words any of these differently, capture what the build shows and update this file afterwards. Do not edit the game text for the video.

## 3. Capture settings

| Setting | Value |
|---|---|
| Source | The deployed public URL (not localhost), fresh browser profile so "You have played this case before." does not appear |
| Device | Real phone, or browser emulator matching the Reference_Phone profile (Moto G Power 2021 class) if no phone is available. Say which was used in the submission text |
| Orientation | Portrait, screen recording at the device's native resolution, 30 fps minimum |
| Final frame | Export 9:16 portrait master. Also export a 16:9 version with the portrait capture centred on a plain dark background, if the submission form asks for landscape |
| Touch indicator | On (shows taps), off for the trailer shot |
| Audio, version A | Muted master: no music, no voiceover, no game audio. Add on-screen captions only |
| Audio, version B | With sound: game audio captured from the device (internal audio, or a line-in), plus optional short voiceover. Keep audio cues from the game audible at the reveal |
| Graphics | Default Graphics_Mode. Do not record in the lower-quality mode unless it engages by itself. If it does, keep that take and say so |
| Do not | Edit the build for the recording, use dev tools overlays, fake timers, or reuse a take with a different URL |

Pre-flight before each take: clear site storage, confirm the URL, set Do Not Disturb, charge above 50 percent, disable notifications, wipe fingerprints from the screen.

## 4. Shot list (full demo, planned runtime about 2:00)

Total planned: 120 s. Captions are for the muted version. The with-sound version uses the same footage.

| # | Shot | Show | Planned duration | Caption (muted version) |
|---|---|---|---|---|
| 1 | Cold open: Trailer shot | The five-second silent clip in section 5 | 5 s | None |
| 2 | Title and Entry_Screen | "The Missing Reel", tagline "Put the four frames in the order they happened. Pull the lever to play your cut.", tap enter | 6 s | Put the four frames in order. |
| 3 | Case 1 intro: `lobby-leak` | Case_Intro, practice case, tap each frame once so the viewport changes with no modal (instant compare) | 12 s | Case 1: Lobby Leak. Tap a frame to compare. |
| 4 | Case 1 wrong cut | Submit `ladder`, `comet`, `key`, `anchor`, pull the lever, hold on the feedback panel | 12 s | The game quotes your own cut back to you. |
| 5 | Case 1 solve | Reorder to `comet`, `anchor`, `ladder`, `key` using the drag or move control, pull the lever, show frames in order, then the shoeprint forming in the dry footprint of the empty room | 18 s | Wet shoeprint. Nobody is here. |
| 6 | Case 2 intro: `projection-booth` | Select The Projection Booth (case selector or `?case=projection-booth`). Show the shuffled cut: Wheel, Compass, Thimble, Lantern | 8 s | Case 2: The Projection Booth. |
| 7 | Wrong theory | Tap Thimble, Compass, Wheel, Lantern in turn. Linger on Wheel (half-open door) then Lantern (wide-open door). Reorder to `thimble`, `wheel`, `lantern`, `compass` | 20 s | Door half open, then wide open. Seems natural. |
| 8 | Wrong-cut contradiction | Pull the lever. Hold on the panel naming slot 2 (Wheel) and slot 3 (Lantern) and the shelf case in the housing glass | 12 s | The game points at the glass. |
| 9 | Housing glass beat | Use "Show Wheel" then "Show Lantern" with the Compare_Control. Frame the brass glass so the open empty case and the closed case with its bulb are both readable. Pause one second on each | 14 s | Open and empty. Closed, bulb inside. A bulb does not go back in. |
| 10 | The splice | Move Lantern ahead of Wheel (`thimble`, `lantern`, `wheel`, `compass`). Show the strip after the move, then pull the lever | 8 s | Swap them. Pull the lever. |
| 11 | The reveal | Four frames in solved order, then the glass brightens, pale hands lift the lid and take the bulb, socket glows, door shuts, beam ignites. Do not cut away early | 5 s reveal plus 4 s of hold | The only person in the booth is in the glass. |
| 12 | End card | Result panel (submitted-cut count, Discovery_Inspector control, share text). Then the URL and repository | 6 s | URL on screen for the full 6 s |

Sum of rows: 5 + 6 + 12 + 12 + 18 + 8 + 20 + 12 + 14 + 8 + 9 + 6 = 130 s. Trim shots 3, 7 and 9 first to reach 120 s, or accept 130 s. Do not trim shots 8, 9 and 11, which carry the argument.

Edit rule: use real takes only. If a take is cut for length, cut idle time between taps, not the moment a state changes.

## 5. Trailer shot (silent, 5 seconds, from design section J)

Locked-off camera on the projector from the player's position, same pose for every frame. Capture this as its own take from the solved path of `projection-booth`, then use it as shot 1 and as a standalone clip. The ordering and timings below come from the design. Treat them as targets until measured on the recording.

| Time | What is on screen |
|---|---|
| 0.0 to 1.6 s | Four stills cut quickly: door shut, wide, half, shut |
| 1.6 to 2.1 s | Lights dim. The brass-framed glass brightens to show the shelf case closed with its glowing bulb |
| 2.1 to 3.1 s | Two pale hands rise inside the glass, open the lid and lift the bulb out, leaving an empty case. The room itself holds no one |
| 3.1 to 4.1 s | The real socket glows amber. The door swings shut |
| 4.1 to 5.0 s | The beam flares across the booth |

Checks on the take:
- Legible with sound muted. No caption on this shot.
- The glass is readable at phone size. If the hands or the case cannot be seen at 320 px width in the export, retake closer or flag it as a defect for task 3.14 follow-up. Do not enhance it in the edit.
- The recorded length is 5 s or shorter (Req 10.3). If the real reveal runs longer, report the real length. Do not speed it up to fit.

## 6. Running order and who does what

1. Pre-flight (section 3): 15 min.
2. Rehearse the `projection-booth` path twice without recording so the taps are deliberate and the wrong theory looks like a real reading, not a script. This rehearsal is the only place a scripted path is acceptable. The footage is the real game.
3. Record the trailer shot (shot 1) first, 3 takes.
4. Record shots 2 to 5 (case 1) in one continuous take.
5. Record shots 6 to 12 (case 2) in one continuous take.
6. Record the muted-legibility pass: replay the shot 11 reveal on the phone with the device muted and the volume at zero, and record it once more. This confirms Req 10.4 on real footage.
7. If any decisive element fails to read (the glass in shot 9, the shoeprint in shot 5, the hands in shot 11), stop and file it as a defect before editing.
8. Edit two versions: A muted with captions, B with sound.
9. Review both on a phone, not only on the desktop editor.
10. Upload and submit.

## 7. Time reserved

Mirrors task 5.7. Hard dates are from the task list.

| Block | Reserved |
|---|---|
| Pre-flight, rehearsal and recording | included in the 3 hours below |
| Recording and editing, both versions | at least 3 hours |
| Submission forms (URL, repository, demo, text) | at least 2 hours |
| Target finish | Dec 3, 22:00 |
| Dec 4 | Buffer for fixes only. No new features |

If recording starts later than Dec 3, 17:00 the 5 hours above no longer fit before the 22:00 target. In that case drop shot 3 to shot 5 (case 1 detail) to a single 10 second cut-in, keep shots 6 to 12, and keep the full submission block.

## 8. Items the demo must not claim

- No measured frame rate, time to interactive, or latency. None has been measured on the Reference_Phone.
- No playtest result. All playtest outcomes are PENDING until observed.
- No claim that players are misled by the door-angle story or that they notice the glass. That is untested.
- No example of Kiro assisting the game unless it is a real recorded event (Req 21.9). The attribution in the README stays as written: Kiro for the initial game and spec, Codex for the theatre presentation, Three.js scenery, projector animation and sound.
