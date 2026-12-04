# Requirements Document

## Introduction

Porchlight is a mobile-first daily deduction game (classic Akari rules) for the Kiroween Costume Contest. The board is a tall, hand-cut paper-theatre boarding house at blue hour. Each playable window is a cell, and candles light rooms along rows and columns until brick stops the light. Porchlight replaces The Last Showing as the creative focus and becomes the main entry point (`index.html`). The Missing Reel, The Last Showing and the legacy three-door game keep their code and remain reachable at their own pages. Porchlight reuses the Vite, TypeScript, vitest, fast-check and Playwright tooling, and the audio code in `src/services/sound.ts` where suitable.

### Redesign context

This revision redesigns presentation and animation only. The rules engine, Solver, Daily_Boards, save and resume, midnight rule, Practice_House, Help, share and sound requirements (1 to 6, 8 and 10) keep their behavior. Requirements 7, 9 and 11 to 15 replace the earlier feedback, art, layout and verification requirements.

Measured before the redesign, at 1440×900 and 1280×720 in Chromium and WebKit: the House is a 439 px (1440×900) or 336 px (1280×720) wide phone column centered in an empty page, because `#porchlight-root` in `src/porchlight/porchlight.css` has `max-width: 560px`. Document `scrollHeight` is 902 and 722, taller than the viewport. Controls sit at the bottom edge and the ending result stacks below them. Before screenshots are in `.kiro/specs/porchlight/evidence/redesign/before/`.

No image-generation tool is available in this environment. In this document, "finished artwork" means a composed, layered illustration whose static textures, shadows and lighting are baked and exported as optimized local assets, with the interactive Windows kept as separate live elements.

## Glossary

- **Porchlight**: The new game and its browser application.
- **House**: The illustrated building that is also the board.
- **Window**: A playable cell on the House, marked `.` in board data.
- **Brick**: A non-playable cell, either plain (`#`) or numbered (a digit).
- **Candle**: A piece the player places in a Window.
- **Lit_Window**: A Window that holds a Candle or lies in the unobstructed row or column of a Candle.
- **Conflict**: Two Candles that see each other along an uninterrupted row or column.
- **Numbered_Brick**: A Brick whose digit equals the exact count of Candles in its orthogonally adjacent Windows.
- **Solved_State**: Every Window is a Lit_Window, every Numbered_Brick is satisfied, and no Conflict exists.
- **Board**: A rectangular grid of Windows and Bricks defined as data.
- **Solver**: The development tool that counts solutions of a Board up to two.
- **Daily_Board**: One of the seven curated 5×5 Boards in the daily rotation.
- **Practice_House**: The optional 3×3 teaching Board `#1#` / `...` / `#.#`.
- **Reference_Board**: The 5×5 Board `..1..` / `.....` / `.0.0.` / `.....` / `..2..`.
- **Save_Store**: Browser local storage that holds in-progress and completed puzzle state.
- **Reduced_Motion**: The user's `prefers-reduced-motion: reduce` setting.
- **Legacy_Pages**: The pages for The Missing Reel, The Last Showing and the legacy three-door game.
- **Scene**: The full-viewport illustration of the moonlit street that contains the House.
- **Backdrop**: The baked static layers of the Scene (sky, moon, distant roofline, façade masonry, foreground gate).
- **Window_Layer**: The live, separate layer of Window buttons, Candles, light and Conflict marks drawn over the Backdrop.
- **Light_Source**: A Candle that lights a Window.
- **Light_Wave**: The animated travel of light or darkness from a Window along its row and column.
- **Lit_Count**: The number of Light_Sources that currently light a Window.
- **Title_Block**: The area holding the wordmark, daily date, Help and Sound controls, and the win receipt.
- **Desktop_Viewport**: A viewport at least 1024 px wide and 600 px tall, including 1280×720 and 1440×900.
- **Phone_Viewport**: A viewport narrower than 1024 px, including 320×568 and 390×844.

## Requirements

### Requirement 1: Entry point and coexistence

**User Story:** As a player, I want Porchlight to open first, so that I can start playing at once, while the older games stay available.

#### Acceptance Criteria

1. WHEN a player opens `index.html`, THE Porchlight SHALL display the House with Windows tappable and no intermediate menu.
2. THE Porchlight SHALL serve The Missing Reel from its own HTML page, and serve The Last Showing and the legacy three-door game from their existing pages.
3. THE Porchlight build SHALL include every Legacy_Pages entry in the Vite rollup inputs.
4. THE Porchlight SHALL render the core game without WebGL.
5. WHEN the end-to-end tests that previously loaded `index.html` for The Missing Reel run, THE test suite SHALL load the new Missing Reel page instead.

### Requirement 2: Rules engine

**User Story:** As a player, I want classic Akari rules applied exactly, so that every puzzle is fair.

#### Acceptance Criteria

1. WHEN a Candle is placed, THE Porchlight SHALL mark its own Window and every consecutive Window in its row and column as Lit_Window until a Brick stops the light.
2. WHEN two Candles see each other along an uninterrupted row or column, THE Porchlight SHALL report a Conflict for both Candles.
3. WHEN a Conflict is resolved by removing either Candle, THE Porchlight SHALL clear the Conflict immediately.
4. THE Porchlight SHALL count only Candles, and not Lit_Windows, when evaluating a Numbered_Brick, including a Numbered_Brick of 0.
5. WHILE a Numbered_Brick has more adjacent Candles than its digit, THE Porchlight SHALL mark that Numbered_Brick as exceeded.
6. WHEN Solved_State is reached, THE Porchlight SHALL declare the puzzle won.
7. THE Porchlight SHALL accept any sequence of placements and removals, including temporary mistakes.
8. FOR ALL Boards and Candle placements, placing a Candle and then removing it SHALL restore the previous lighting state (round-trip property).

### Requirement 3: Touch and keyboard input

**User Story:** As a player, I want to tap windows directly and also play by keyboard, so that the game works on any device.

#### Acceptance Criteria

1. WHEN the player taps an empty Window, THE Porchlight SHALL place a Candle in that Window and render the Candle under the finger within 100 ms.
2. WHEN the player taps a Candle, THE Porchlight SHALL remove that Candle.
3. WHEN the player taps the same Window repeatedly in quick succession, THE Porchlight SHALL toggle once per tap and leave a state consistent with the tap count.
4. WHEN the player taps a Brick, THE Porchlight SHALL leave the Board unchanged.
5. THE Porchlight SHALL let the player move between Windows with arrow keys and toggle a Candle with Enter or Space.
6. THE Porchlight SHALL show a visible focus indicator on the focused Window.
7. THE Porchlight SHALL give each Window an accessible description stating its position, its state (unlit, lit empty, or candle), any Conflict, and for a Numbered_Brick its digit and satisfaction.
8. WHEN the viewport is 320 px wide, THE Porchlight SHALL render every playable Window with a touch target of at least 44 px by 44 px.
9. THE Porchlight SHALL give every control a touch target of at least 44 px by 44 px.

### Requirement 4: Solver and puzzle validation

**User Story:** As a developer, I want every shipped board proven unique, so that daily puzzles are deducible.

#### Acceptance Criteria

1. THE Solver SHALL count the solutions of a Board and stop after finding two.
2. THE test suite SHALL assert that the Practice_House has exactly one solution, with the Candle in the center Window.
3. THE test suite SHALL assert that the Reference_Board has exactly one solution, at one-based (row, column) positions (1,1), (1,5), (2,3), (5,2), (5,4).
4. THE test suite SHALL assert that each of the seven Daily_Boards is 5×5 and has exactly one solution.
5. IF a Board has zero or more than one solution, THEN THE test suite SHALL fail and name the Board.
6. THE Porchlight SHALL ship Boards as data and keep solutions out of visible labels and artwork.
7. FOR ALL Boards in the shipped set, parsing the Board text, printing it and parsing it again SHALL produce an equivalent Board (round-trip property).
8. IF Board text is malformed, THEN THE parser SHALL return a descriptive error.

### Requirement 5: Daily schedule, save and resume

**User Story:** As a player, I want one puzzle per day that survives a refresh, so that I can return to it.

#### Acceptance Criteria

1. THE Porchlight SHALL map each UTC calendar date to one of the seven Daily_Boards deterministically, cycling in a fixed order.
2. THE Porchlight SHALL describe the set as a seven-puzzle rotation and display a puzzle number and date as an imprint beneath the title.
3. WHEN the player places or removes a Candle, THE Porchlight SHALL save the Candle set, puzzle date and completion flag to the Save_Store.
4. WHEN the page loads and the Save_Store holds an unfinished puzzle, THE Porchlight SHALL restore its Candles and date.
5. IF the Save_Store is unavailable or holds invalid data, THEN THE Porchlight SHALL start a fresh puzzle for the current UTC date and continue without error.
6. WHILE a puzzle is unfinished and the UTC date changes, THE Porchlight SHALL keep the in-progress puzzle on its own date.
7. WHEN an unfinished puzzle belongs to an earlier UTC date, THE Porchlight SHALL offer a control to switch to today's puzzle.
8. WHEN the player finishes a puzzle from an earlier date, THE Porchlight SHALL load today's puzzle next.
9. WHEN the player has already completed today's puzzle, THE Porchlight SHALL reopen it in its solved state.

### Requirement 6: First-play premise, practice and Help

**User Story:** As a new player, I want a brief introduction I can skip, so that I understand the rules without a tutorial panel.

#### Acceptance Criteria

1. WHEN the player opens Porchlight for the first time, THE Porchlight SHALL show the two lines "Light every window." and "Keep the candles out of sight of each other." once, while leaving the Windows tappable.
2. WHEN the player has seen the premise, THE Porchlight SHALL not show the premise again on later loads.
3. THE Porchlight SHALL offer the Practice_House as optional, with a control to skip it.
4. WHEN the player opens Help, THE Porchlight SHALL present the rules and a control to reopen the Practice_House.
5. THE Porchlight SHALL not show a permanent tutorial panel on the main screen.

### Requirement 7: Light travel, overlap and conflict feedback

**User Story:** As a player, I want to watch the light travel from my candle and see what my move did, so that I understand every move without reading anything.

#### Acceptance Criteria

1. WHEN the player taps an empty Window, THE Porchlight SHALL show the Candle in that Window within 100 ms, with the wick spark, catch and a small asymmetric flame settling within 400 ms.
2. WHEN a Candle is placed, THE Light_Wave SHALL travel outward along each unobstructed row and column and stop at the nearest Brick in each direction.
3. THE Light_Wave SHALL complete across the whole Board in 250 ms to 400 ms.
4. THE Light_Wave SHALL start lighting each nearer Window before it starts lighting any farther Window in the same direction.
5. WHEN a Window receives light, THE Porchlight SHALL brighten the Window edge facing the source first, then the interior, then the sill.
6. WHEN a Candle is removed, THE Light_Wave SHALL send darkness through only the Windows whose Lit_Count drops to zero.
7. WHEN a Candle is removed, THE Porchlight SHALL leave every Window with a Lit_Count above zero fully lit throughout the effect.
8. WHEN the player toggles Windows again while a Light_Wave is unfinished, THE Porchlight SHALL interrupt or reverse that Light_Wave from its current state without a visual jump, and the final rendering SHALL match the Board state within 400 ms of the last tap.
9. THE Porchlight SHALL illuminate each Lit_Window as a whole room and draw no persistent line along the light path.
10. WHEN two Candles form a Conflict, THE Porchlight SHALL twitch a curtain and show a tall silhouette on the shared sightline.
11. WHILE a Conflict exists, THE Porchlight SHALL show a paired scratch mark on both offending sills, identical in clarity for neighboring Candles and for Candles separated by several Windows.
12. WHEN a Conflict is resolved, THE Porchlight SHALL remove the silhouette and both sill marks within 400 ms.
13. WHILE a Numbered_Brick is exceeded, THE Porchlight SHALL mark that Numbered_Brick with a visible indicator that does not depend on color or sound.
14. WHERE Reduced_Motion is set, THE Porchlight SHALL replace light travel, curtain movement and flame settling with an instant state change and keep every Conflict mark.
15. THE Porchlight SHALL limit ambient motion to flame flicker, a slow curtain sway and an occasional figure, each on at most one Window per second, and suspend them while the page is hidden.

### Requirement 8: Win sequence and sharing

**User Story:** As a player, I want a short, skippable ending and a spoiler-free result, so that I can enjoy and share my win.

#### Acceptance Criteria

1. WHEN Solved_State is reached, THE Porchlight SHALL hold the solved House for at least 1.5 s before closing curtains in a ripple, then show a hand waving from the attic.
2. WHEN the win sequence is playing, THE Porchlight SHALL offer a control that skips it.
3. WHERE Reduced_Motion is set, THE Porchlight SHALL show the solved House with closed curtains and the waving hand as a static frame.
4. WHEN the win sequence finishes or is skipped, THE Porchlight SHALL offer a share action that produces a text result containing the puzzle number and no Candle positions.
5. IF the platform share or clipboard API is unavailable or fails, THEN THE Porchlight SHALL show the share text for manual copy.
6. THE Porchlight SHALL complete the win sequence without sound when the sound is off.
7. WHEN the win sequence finishes or is skipped, THE Porchlight SHALL show the receipt in the Title_Block area, in place of the title and controls, without adding page height.

### Requirement 9: Scene art and visual identity

**User Story:** As a player, I want opening the game to feel like opening an illustrated, slightly haunted storybook, so that the house is memorable.

#### Acceptance Criteria

1. THE Porchlight SHALL render the Scene as a moonlit boarding house in gouache and etched-ink style, using petrol-blue shadows, desaturated plum brick, slate roofs, aged copper and honey candlelight, with parchment for lettering.
2. THE Porchlight SHALL draw the sky, distant roofline, playable façade and foreground gate as four layers whose luminance contrast with the layer behind increases toward the viewer.
3. THE Porchlight SHALL draw a crooked chimney whose silhouette crosses the moon.
4. THE Porchlight SHALL catch cool light on the upper-left edge of each stone sill.
5. WHILE a Candle burns in a Window, THE Porchlight SHALL spill warm light onto the brick directly beneath that Window.
6. THE Porchlight SHALL keep every branch and foreground object outside the bounding boxes of all playable Windows.
7. THE Porchlight SHALL keep the House the brightest and sharpest interactive object in the Scene.
8. THE Porchlight SHALL build the Backdrop from baked static textures, shadows and lighting exported as optimized local image assets, and keep the Window_Layer separate so that each Board can change the playable Windows.
9. THE Porchlight SHALL render an unlit Window, a Lit_Window without a Candle, and a Window with a Candle so that the three states differ in grayscale luminance at 390×844 and 320×568.
10. THE Porchlight SHALL draw each Candle with a visible wax body, wick and flame, with the Candle not lost in the glow.
11. THE Porchlight SHALL render clue numbers at a contrast ratio of at least 4.5:1 against the surrounding masonry.
12. THE Porchlight SHALL render plain and numbered Bricks so that they do not look tappable.
13. THE Porchlight SHALL set the wordmark and date in a storybook serif and controls in a small sans serif.
14. THE Porchlight SHALL avoid dashboard cards, tile gaps, neon outlines, pill badges, emoji artwork and permanent tutorial panels.
15. THE Porchlight SHALL complete the reference House art before adding ambient particles.

### Requirement 10: Sound

**User Story:** As a player, I want optional atmospheric sound, so that the game feels tactile without relying on audio.

#### Acceptance Criteria

1. THE Porchlight SHALL start audio only after the first user interaction.
2. THE Porchlight SHALL provide quiet cues for the match strike, a curtain movement and the House settling on a win, using original procedural audio or properly licensed assets.
3. THE Porchlight SHALL provide a sound toggle that mutes and unmutes all cues.
4. WHILE the page is hidden, THE Porchlight SHALL silence audio.
5. THE Porchlight SHALL convey every clue and state change visually, with no information carried by sound alone.
6. IF audio fails to initialize, THEN THE Porchlight SHALL continue the game silently.

### Requirement 11: Desktop composition

**User Story:** As a player on a laptop or desktop, I want the whole street and house to fill my window, so that I can play without scrolling.

#### Acceptance Criteria

1. WHILE the viewport is a Desktop_Viewport, THE Porchlight SHALL fill the viewport with the Scene and remove the 560 px maximum width from `#porchlight-root`.
2. WHILE the viewport is a Desktop_Viewport, THE Porchlight SHALL place the House so that its horizontal center lies between 50% and 62% of the viewport width.
3. WHILE the viewport is a Desktop_Viewport, THE Porchlight SHALL place the wordmark, daily date, Help control and Sound control in the Title_Block left of the House, drawn as part of the Scene.
4. WHILE the viewport is a Desktop_Viewport, THE Porchlight SHALL place framing scenery to the right of the House.
5. WHILE the viewport is a Desktop_Viewport at 1280×720 or 1440×900, THE Porchlight SHALL keep `document.documentElement.scrollHeight` less than or equal to `window.innerHeight` and `scrollWidth` less than or equal to `innerWidth`, in Chromium and WebKit, in every game state including the shown win receipt.
6. WHILE the viewport is a Desktop_Viewport at 1280×720 or 1440×900, THE Porchlight SHALL keep all five floors, every clue, every control and the win receipt fully inside the viewport.
7. WHILE the viewport is a Desktop_Viewport at 1280×720 or 1440×900, THE Porchlight SHALL render the House at least 560 px tall at 1280×720 and at least 700 px tall at 1440×900.
8. WHEN the player clicks the bottom-row Windows or any control at 1280×720 or 1440×900, THE Porchlight SHALL receive that click on the intended element without scrolling.

### Requirement 12: Phone composition

**User Story:** As a phone player, I want the house brought forward in a portrait scene, so that every window is easy to tap.

#### Acceptance Criteria

1. WHILE the viewport is a Phone_Viewport, THE Porchlight SHALL recompose the Scene in portrait, cropping the distant street and enlarging the House.
2. WHILE the viewport is 320×568, THE Porchlight SHALL render every playable Window with a touch target of at least 44×44 CSS px.
3. THE Porchlight SHALL give every control a touch target of at least 44×44 CSS px.
4. THE Porchlight SHALL keep every control inside the safe-area insets.
5. WHILE the browser zoom is 200% or higher, or the viewport height is below 480 px, THE Porchlight SHALL allow vertical scrolling and keep every control reachable.
6. WHILE the viewport is 390×844, THE Porchlight SHALL keep the whole House and controls visible without scrolling.

### Requirement 13: Single coordinate system

**User Story:** As a player, I want a tap on a sill to operate that exact window, so that the artwork and the input never disagree.

#### Acceptance Criteria

1. THE Porchlight SHALL draw the interactive Window art and its hit targets from one shared coordinate system.
2. WHEN the viewport is resized, zoomed or rotated, THE Porchlight SHALL keep `document.elementFromPoint` at the center of each Window returning that Window's button.
3. WHEN the player taps a point inside a Window's sill or pane, THE Porchlight SHALL toggle that Window and no other.
4. THE Porchlight SHALL preserve keyboard navigation, saved games, the daily puzzle and the Practice_House through the redesign.

### Requirement 14: Rendering performance

**User Story:** As a player, I want taps to stay smooth, so that the effect feels immediate.

#### Acceptance Criteria

1. THE Porchlight SHALL apply paper grain and other static effects only in the baked Backdrop, and not as a live filter over the whole façade.
2. WHEN a Window changes state, THE Porchlight SHALL repaint only the Window_Layer elements for the affected Windows.
3. THE Porchlight SHALL keep the total size of baked image assets for the Scene at or below 1.5 MB.
4. WHEN the player toggles a Candle on the reference Board in Chromium, THE Porchlight SHALL complete the main-thread work for that tap within 16 ms per frame at the 95th percentile, as measured by a recorded trace.

### Requirement 15: Verification and evidence

**User Story:** As the project owner, I want proof the redesign works and an honest record, so that I can judge the running game.

#### Acceptance Criteria

1. THE test suite SHALL keep the existing unit and property-based tests for lighting, Conflict detection, Numbered_Brick counting, win detection, the date mapping, save/restore and the Solver, and every one SHALL pass.
2. THE Playwright suite SHALL assert the Requirement 11 scroll dimensions in Chromium and WebKit at 1280×720 and 1440×900, with the bottom row and controls visible and clickable.
3. THE Playwright suite SHALL assert Window touch targets of at least 44×44 CSS px at 320×568, and the Requirement 13 `elementFromPoint` check after resize, zoom and rotation.
4. THE Playwright suite SHALL measure Light_Wave timing, asserting a duration of 250 ms to 400 ms and that nearer Windows start before farther ones.
5. THE Playwright suite SHALL assert that removing a Candle darkens only Windows whose Lit_Count drops to zero, using overlapping Light_Sources.
6. THE Playwright suite SHALL cover rapid toggles, an unfinished Light_Wave interrupted by a tap, a Conflict and its resolution, an exceeded Numbered_Brick, Reduced_Motion, keyboard input, Help, Practice, a daily solve and the ending.
7. THE Porchlight team SHALL capture before and after screenshots of the reference Board at 1440×900, 1280×720 and 390×844, and a 320×568 playthrough.
8. THE Porchlight team SHALL record a Playwright video of placement, propagation, removal and a Conflict.
9. IF a screenshot review shows a Candle lost in the glow, a Brick that looks tappable, a shadow that looks like a missing tile, or a façade that reads as separate buttons, THEN THE Porchlight team SHALL revise the art before further work.
10. THE Porchlight team SHALL produce an evidence write-up with the screenshots, video, test results, and a list of device behavior that was only simulated: Mac trackpad and Retina scaling, real phone touch, device rotation, OS zoom and safe areas.
11. THE evidence write-up SHALL describe only what happened, and where no real example of a problem found by the Solver or by screenshot review occurred, SHALL say so.
12. THE Porchlight build SHALL pass the TypeScript compile, the vitest suite and the Playwright suite before the evidence write-up is finalized, and the write-up SHALL report any failure.
