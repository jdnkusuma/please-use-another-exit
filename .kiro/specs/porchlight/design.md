# Design Document

## Overview

Porchlight is a static, WebGL-free Akari game served as `index.html` and built from `src/porchlight/`. Rules live in pure TypeScript modules with no DOM access (`core/`). A view layer renders the House, a controller joins state, save, sound and animation. The Missing Reel, The Last Showing and the legacy three-door game keep their own pages.

This revision changes presentation and animation only (requirements 7, 9, 11 to 15). `core/*`, `data/*`, `boot.ts` save and midnight logic, `audio.ts`, `help.ts` behavior and Properties 1 to 11 are unchanged.

### Findings from the current code

| Area | Today | Problem for the redesign |
|---|---|---|
| `porchlight.css` | `#porchlight-root { max-width: 560px }`, `.house svg` width from `100svh - 130px`, title, House, controls and ending stacked in one column | Phone column on a desktop page, document taller than viewport, receipt adds height (Req 11) |
| `ui/art.ts` | One `<svg>` (344×604) with sky, moon, roof, wall, cornice, pipe, door and window cells inside one `filter="url(#paper-grain)"` group (`feTurbulence`, 2 octaves ×2) | Live whole-façade filter is re-rasterised on any change in the group; the state swap is instant (Req 14.1, 14.2) |
| `ui/view.ts` | HTML `<button class="win-btn">` per window, placed by percentage of `ART`/`cellRect` inside `.house`; `crop` rewrites the viewBox for Practice | Good approach, kept. Only aligned for the House, not for a scene around it |
| `ui/fx.ts` | Second unfiltered `<svg>` with the same viewBox; light "travel" is a fading veil of the old look with stagger by distance, 250 ms total; conflict, flame, curtain and attic marks | Veils fade the whole old room, no directional edge/interior/sill order, no darkness wave semantics, no Lit_Count |
| `boot.ts` | Builds header, `mountView`, `.controls`, `.stale-slot`, `.ending` as stacked siblings of `#porchlight-root` | Receipt and controls need a fixed-size Title_Block slot |

### Decisions

1. **One stage, one coordinate system.** The House is an aspect-locked "frame" (`344:604`). Every layer inside it (baked façade image, live SVG, fx SVG, hit buttons) is `position:absolute; inset:0` and uses the same `ART` viewBox. Hit buttons keep the existing percent mapping from `cellRect`.
   - *Why HTML buttons over SVG `<g tabindex>` or `<foreignObject>`:* WebKit positions `foreignObject` content unreliably under transforms and zoom, and SVG focus rings and Enter/Space handling differ between engines. Native `<button>` in an aspect-locked box gives identical focus, keyboard activation, `aria-label` and `elementFromPoint` behavior in Chromium and WebKit. The percent mapping is resolution independent, so resize, zoom and rotation cannot desynchronise art and hit targets (Req 13).
2. **Two scene compositions, one House geometry.** The frame is identical in both; only the scenery and the Title_Block position change (see Layout).
3. **Baked static art, live interactive art.** Static street and masonry are rendered once at build time into images. Windows, candles, clues, light and conflict marks stay live SVG.
4. **Light is data-driven.** A pure `planWave` turns a board change into per-window delays; CSS transitions on state attributes render them.

## Architecture

```mermaid
flowchart LR
  core[core: board, engine, solver, daily, save, share] --> ctrl[boot.ts controller]
  wave[ui/wave.ts litCount, planWave] --> view
  ctrl --> view[ui/view.ts frame + hit buttons]
  view --> art[ui/art.ts live window art]
  view --> fx[ui/fx.ts marks, flames, win]
  bake[scripts/bake-porchlight.mjs] -->|build time| assets[public/porchlight/*.jpg]
  assets --> stage
  view --> stage[stage: backdrop, frame, title block]
```

### Stage DOM

```
#porchlight-root.stage[data-scene=desktop|phone]
├─ .backdrop            baked street image (CSS background; image per scene via media query)
├─ .title-block         wordmark, imprint, Help, Sound | receipt (swapped, fixed box)
├─ .house-frame         aspect-ratio 344/604, height set by --house-h
│  ├─ img.facade        baked masonry, roof, cornice, pipe, door (no windows)
│  ├─ svg.house-art     live: window surrounds, glass, candles, clues, sill spill/highlight
│  ├─ svg.fx-art        live: flames, conflict marks, curtains, attic hand (same viewBox)
│  └─ .hit-layer        <button.win-btn> per window (percent positioned)
├─ .controls-slot       Skip / Share / Switch day (inside Title_Block on desktop, band on phone)
└─ .sr-live
```

### Compositions

| | Desktop (≥1024×600) | Phone (everything else) |
|---|---|---|
| Backdrop | `street-desktop.jpg` 1920×1080, `object-fit: cover` equivalent, framing scenery (lamp, neighbouring building, tree, gate) right of the House | `street-phone.jpg` 900×1600 portrait, distant street cropped, gate in the foreground |
| House frame | height `--house-h`, centred at 56% of width (50–62% required) | centred, width fitted |
| Title_Block | left of the House, over a baked hanging-sign area of the backdrop | top band above the House, fixed height 96 px |
| Receipt | replaces the Title_Block contents in the same box | replaces the band contents in the same box |

Scene choice is pure CSS (`@media (min-width:1024px) and (min-height:600px)`), mirrored by `matchMedia` into `data-scene` so tests can read it.

### Sizing

```css
.stage { height: 100dvh; padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); overflow: hidden; }
/* desktop */ --house-h: calc(100dvh - 24px - safe insets);          /* ≥ 0.92·vh, satisfies ≥560 @720 and ≥700 @900 */
/* phone   */ --house-w: max(252px, min(100vw - 2·inset, (100svh - 96px - insets) * 0.5695));
```

- 252 px frame width gives a window cell of 252·60/344 = 43.9 px; the floor is set to 256 px so cells are ≥ 44.6 px. This is the minimum that keeps every window a legal target.
- **Scrolling fallback:** when the fitted width would drop below 256 px (viewport height under about 480 px, or browser zoom of 200% or more shrinking the CSS viewport), `max()` keeps the House at 256 px and the stage switches to `overflow-y:auto; height:auto; min-height:100dvh`. Controls stay reachable by scroll. The desktop rule `scrollHeight ≤ innerHeight` applies only to desktop viewports where `--house-h` always fits.
- 390×844: width = min(390, (844−96)·0.5695=426) = 390, House height 685 + band 96 = 781 ≤ 844. 320×568: width = (568−96)·0.5695 = 269 ≥ 256, cell 46.9 px.
- `#porchlight-root` loses `max-width: 560px`. The edge-feather mask on `.house` is removed because the facade now has a real backdrop.
- Legacy Practice_House keeps `crop`: `mountView` still rewrites the viewBox and percent mapping. The facade `<img>` is replaced in crop mode by the same image placed with `object-view-box`/CSS offset, or by the live SVG's own flat wall rect when unsupported; Practice uses a simple wall rect only (it is a small dialog, not the scene).

## Components and Interfaces

### Baked backdrop (`scripts/bake-porchlight.mjs`)

No image-generation tool is available, so the static art is rendered by script, as `scripts/bake-foyer.mjs` already does for the older game.

- Source: `src/porchlight/ui/backdrop-art.ts` exports `streetSvg(scene)` and `facadeSvg()`. They reuse the existing `sky()`, `moon()`, `roofAndChimney()`, `wall()`, `cornice()`, `downpipe()`, `groundFloor()` functions from `art.ts` (exported), plus new street pieces: distant roofline, neighbouring buildings, gate, street lamp, bare branches kept outside every Window box, sign-board area for the Title_Block.
- The bake page applies the paper-grain and etched-ink hatching (`feTurbulence`, edge `feMorphology` strokes) once, then Playwright Chromium screenshots to JPEG (quality 80). Outputs go to `public/porchlight/street-desktop.jpg`, `street-phone.jpg`, `facade.jpg` (688×1208, 2× the art box). `npm run bake:porchlight` runs it; outputs are committed.
- The facade image is drawn with brick everywhere and **no window surrounds**, so any Board can place Windows on it. Window surround (lintel, frame, glass, sill, curtain) stays in live `art.ts`.
- Budget: sum of the three files ≤ 1.5 MB, asserted by a vitest file-size test.
- `#paper-grain` and the `filter` attribute on `#art` are removed from the live SVG. Before removal, the filter is profiled once (Chromium trace of 20 toggles) and the number recorded in the evidence file.
- Layer contrast (Req 9.2): sky, roofline, façade, gate use increasing luminance steps; a vitest test samples mean luminance of four horizontal bands of the baked street and asserts strictly increasing order.

### Live art additions (`ui/art.ts`)

- Window cell groups gain three light layers: `.l-edge` (a linear gradient from the side facing the source, selected by `data-from="N|E|S|W|X"`), `.l-amber` (interior) and `.l-sill` (honey wash on the sill and curtain hem). Cool glass stays underneath.
- `.spill`: a warm radial gradient ellipse drawn below the sill into the brick of the cell beneath (cell-space y 62 to 84, `overflow:visible`, clipped to the wall rect). Opacity is 1 only when `data-state="candle"`.
- `sym-sill` gets a cool left-edge highlight next to the existing top highlight (upper-left light, Req 9.4).
- Candle symbol keeps ivory body, wick, saucer and dark ledge so it is not lost in the glow (Req 9.10). Numerals use parchment on plum, checked ≥ 4.5:1 by computing contrast of `--parchment` over the mean baked brick colour (Req 9.11). Brick cells have no hover, no raised edge and no button.

### Light model (`ui/wave.ts`, pure, no DOM)

```ts
export const WAVE_STEP_MS = 50;     // delay per window step (constant travel speed)
export const WAVE_FADE_MS = 200;    // per-window edge → interior → sill
export const WAVE_TOTAL_MS = 4 * WAVE_STEP_MS + WAVE_FADE_MS; // 400; farthest reach on a 5x5 board is 4 steps
export type Dir = 'N' | 'E' | 'S' | 'W';
export interface WaveStep { pos: Pos; delay: number; dir: Dir; kind: 'light' | 'dark'; }

/** Number of candles that light each window (own candle counts, bricks are 0). */
export function litCount(board: Board, candles: ReadonlySet<string>): number[][];

/**
 * Windows whose Lit_Count changes between zero and non-zero, excluding the origin window.
 * delay = dist * WAVE_STEP_MS, dist = steps from origin (constant speed, not scaled to the plan's farthest window).
 * dir = the side of the window that faces the origin.
 */
export function planWave(board: Board, before: ReadonlySet<string>, after: ReadonlySet<string>, origin: Pos): WaveStep[];
```

- A window is in the plan iff `(litCount(before) > 0) !== (litCount(after) > 0)`. Placing lights only newly lit windows. Removing darkens only windows whose count hits zero; windows still lit by another candle are not in the plan and are never touched, so they stay fully lit throughout (Req 7.7).
- Because a single toggle changes light only along the origin's row and column, `dist` is the row or column step count, and the wave travels outward and stops at bricks by construction.
- Maximum distance on a shipped 5×5 is 4, so delays are strictly increasing in distance (spread 180 ms ÷ 4 steps = 45 ms).

**Rendering.** `view.update` sets on each affected `.win`: `data-state`, `data-from`, and `style="--wd:<delay>ms"`. CSS drives the rest:

```css
.win .l-edge  { transition: opacity 60ms linear calc(var(--wd) + 0ms); }
.win .l-amber { transition: opacity 80ms linear calc(var(--wd) + 40ms); }
.win .l-sill  { transition: opacity 60ms linear calc(var(--wd) + 80ms); }
.win[data-state=unlit] .l-edge, ... { opacity: 0 }  /* removal reverses with the same delays */
```

Because the visual is "target state + delay" and CSS transitions retarget from the current computed value, a tap during an unfinished wave reverses or redirects it with no jump, and a window whose target did not change gets no new transition. `--wd` is reset to 0 for windows not in the plan, and the latest plan always wins, so the final render matches the Board within `WAVE_TOTAL_MS` of the last tap (Req 7.8). Only `opacity` is transitioned, on elements of the affected windows (Req 14.2).

**Candle contact (fx).** On placement the candle symbol shows immediately (≤100 ms from `pointerdown`). `fx.ts` adds `data-phase` on the flame group: `spark` (0 to 80 ms, a bright dot at the wick), `catch` (80 to 200 ms, thin tall flame scale-up), `settle` (200 to 400 ms, asymmetric lean toward the upper-left light, then the existing flicker). All opacity/transform keyframes.

**Conflict.** Unchanged logic (`conflictWindow`, `figureMark`, `scratchMark`). The curtain twitch uses the existing `cm-drape` animation; sill scratch marks are persistent and identical in clarity for any distance. Removal fades marks out in 200 ms (≤ 400 ms).

**Ambient.** A single scheduler in `fx.ts` fires at most one ambient event per second (flame flicker phase offset stays CSS; slow curtain sway and the occasional figure are scheduled on one random window per tick). It stops when `document.hidden` and is not started under Reduced_Motion. No particles are added (Req 9.15).

**Reduced_Motion.** `--wd` and all transition durations are forced to 0, flame phases skip to `settle`, and conflict marks are unchanged.

**Removed:** the veil layer (`.fx-veils`, `lightTravel`, `staggerDelay`, `VEIL_FADE_MS`). `LIGHT_TOTAL_MS` is replaced by `WAVE_TOTAL_MS`.

### Title_Block and receipt

`boot.ts` renders `.title-block` once per puzzle with two content states in a fixed-size box: *title* (wordmark, imprint, Help, Sound) and *receipt* (result title, imprint, Share, Switch day). Phase `result` swaps the contents; the box keeps its size, so no page height is added (Req 8.7, 11.5). Skip stays inside the same box during the win sequence. The `.ending` element and the `scrollIntoView` call are removed. `data-win-phase` and `data-state` hooks stay.

### Other files touched

| File | Change |
|---|---|
| `porchlight.css` | New stage, scenes, sizing, light layers, spill, removal of max-width, mask, `.ending` |
| `ui/view.ts` | Build `.house-frame` with `img.facade`; set `data-from`, `--wd`; use `planWave`; crop path unchanged |
| `ui/art.ts` | Export scenery functions; drop `#paper-grain`; add edge/sill/spill layers |
| `ui/fx.ts` | Remove veils; add contact phases, ambient scheduler |
| `boot.ts` | Title_Block swap; `data-scene`; no `.ending`/`.stale-slot` stacking (Switch day moves into the block) |
| `ui/help.ts` | Page overlay unchanged; Practice uses the flat-wall variant |
| `vite.config.ts` | Nothing new; `public/porchlight/` is copied as static assets |

## Data Models

Core data models are unchanged (`Board`, `BoardState`, `SaveData`, `DAILY_BOARDS`). New view-level types:

```ts
type Scene = 'desktop' | 'phone';
interface WaveStep { pos: Pos; delay: number; dir: Dir; kind: 'light' | 'dark'; }
```

Baked assets live in `public/porchlight/` (`street-desktop.jpg`, `street-phone.jpg`, `facade.jpg`); `scripts/bake-porchlight.mjs` is the only writer.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system. Properties are the bridge between human-readable requirements and machine-verifiable guarantees.*

Generators: random boards (rows/cols 1–7, cell kinds weighted, clue digits 0–4) and random candle subsets over the window cells.

### Property 1: Light follows the sightline rule

For any board and any set of candles, a window is lit if and only if it holds a candle or lies in the same row or column as a candle with no brick between them.

**Validates: Requirements 2.1**

### Property 2: Conflicts match mutual sight

For any board and candle set, a candle is reported in conflict if and only if some other candle shares its row or column with no brick between them, and removing one candle of a conflicting pair clears the conflict for the other unless a third candle also sees it.

**Validates: Requirements 2.2, 2.3**

### Property 3: Clues count candles only

For any board and candle set, each numbered brick's count equals the number of candles in its orthogonally adjacent windows. It is `exceeded` iff count > digit and `satisfied` iff count = digit, whether or not adjacent windows are lit and including digit 0.

**Validates: Requirements 2.4, 2.5**

### Property 4: Solved state is exactly the three conditions

For any board and candle set, `solved` is true if and only if every window is lit, every numbered brick is satisfied, and no conflict exists.

**Validates: Requirements 2.6**

### Property 5: Any toggle sequence is allowed, and toggling twice restores state

For any board, candle set and window, toggling a window twice yields a state equal to the original (lit grid, conflicts, clues). For any sequence of toggles on windows, the result equals the set computed by parity of toggles per window. Toggling a brick leaves the set unchanged.

**Validates: Requirements 2.7, 2.8, 3.3, 3.4**

### Property 6: Board text round trip

For any valid board, `parseBoard(printBoard(b))` yields an equivalent board. This also holds for every shipped board string.

**Validates: Requirements 4.7**

### Property 7: Malformed text is rejected with a message

For any text that is empty, has ragged rows, or contains characters outside `. # 0-4` or digits above 4, `parseBoard` returns `ok: false` with a non-empty error.

**Validates: Requirements 4.8**

### Property 8: Solver agrees with brute force

For any small board (up to 4×4 windows), `countSolutions(b, 2)` equals `min(2, bruteForceCount(b))` where brute force enumerates all candle subsets and uses `computeState().solved`.

**Validates: Requirements 4.1**

### Property 9: Daily mapping is deterministic and cyclic

For any UTC date, `dayIndex` is in 0–6, is the same for repeated calls, `dayIndex(d + 7 days) = dayIndex(d)`, and `dayIndex(d + 1 day) = (dayIndex(d) + 1) mod 7`. The result depends only on the UTC calendar date, not on the time of day or the local time zone.

**Validates: Requirements 5.1**

### Property 10: Save round trip and invalid input safety

For any valid `SaveData`, `deserialize(serialize(s))` equals `s`. For any arbitrary string, `null`, or JSON with wrong types or out-of-range candle keys, `deserialize` returns `null` without throwing.

**Validates: Requirements 5.3, 5.4, 5.5**

### Property 11: Share text leaks no solution

For any puzzle number and candle set, `shareText(n)` contains the number `n` and contains no candle coordinates, and is identical for all candle sets.

**Validates: Requirements 8.4**

### Property 12: Lit_Count agrees with the engine

For any board and candle set, `litCount(b, s)[r][c] > 0` if and only if `computeState(b, s).lit[r][c]` for every window, and every brick has count 0. Each count equals the number of candles that hold or see that window.

**Validates: Requirements 2.1, 7.6, 7.7**

### Property 13: The wave touches exactly the windows whose lit state changes

For any board, candle set `before`, window `origin`, and `after = toggle(before, origin)`, the positions in `planWave(board, before, after, origin)` are exactly the windows other than `origin` whose `litCount > 0` differs between `before` and `after`. Every step has `kind = 'light'` if the window is lit after and `'dark'` otherwise.

**Validates: Requirements 7.2, 7.6, 7.7**

### Property 14: Removal never darkens a window that is still lit

For any board and candle set containing `origin`, when `origin` is removed, no step in the plan is for a window with `litCount(after) > 0`, and all steps have `kind = 'dark'`. When a candle is placed, all steps have `kind = 'light'`.

**Validates: Requirements 7.6, 7.7**

### Property 15: Nearer windows start first and the wave stays on its row and column

For any plan, every step lies in the origin's row or column with no brick between it and the origin; for two steps in the same direction from the origin, the nearer one has a strictly smaller `delay`; every `delay` is `dist * WAVE_STEP_MS`, in `[0, WAVE_TOTAL_MS − WAVE_FADE_MS]`; and for boards up to 5x5, `max delay + WAVE_FADE_MS` is in `[250, 400]`. Near rooms answer at once, and constant speed reads the same at any reach.

**Validates: Requirements 7.2, 7.3, 7.4**

### Property 16: Placing then removing plans the same windows

For any board, candle set `s` without `origin`, the set of positions in `planWave(b, s, s ∪ {origin}, origin)` equals the set in `planWave(b, s ∪ {origin}, s, origin)`, with `light` and `dark` kinds swapped.

**Validates: Requirements 7.2, 7.6, 2.8**

## Error Handling

| Failure | Behaviour |
|---|---|
| `localStorage` missing, throws, or holds invalid JSON | `loadSave` returns `null`; start today's puzzle; writes are swallowed (unchanged). |
| Share/clipboard unavailable or rejects | Show readonly textarea with the text, inside the Title_Block receipt box (unchanged logic). |
| `AudioContext` missing or init throws | Game continues silently (unchanged). |
| Baked image fails to load | The frame and Windows still work. `.stage` sets the ink background colour, the live SVG draws a flat wall rect behind the windows (`.house-frame` background), so the game stays playable. |
| `matchMedia` missing | Defaults to phone scene with scrolling allowed. |
| Reduced motion | All wave delays and transitions 0, static win frame, conflict marks kept. |
| Viewport too small for 44 px Windows | House width floors at 256 px and the stage scrolls (Req 12.5). |

## Testing Strategy

PBT applies to the pure logic (`core/`, `ui/wave.ts`). It does not apply to layout, art, baked assets or animation, which use Playwright, snapshot comparison and trace measurement.

**Unit and property tests (vitest + fast-check).** Co-located `*.test.ts`. Each of Properties 1 to 16 is one `fc.assert(fc.property(...), { numRuns: 100 })` test, tagged `// Feature: porchlight, Property N: <title>`. The existing tests for Properties 1 to 11 are kept and must pass. Example tests cover the fixtures, the premise, save fallback, the asset budget (`public/porchlight/*` ≤ 1.5 MB), the baked-layer luminance ordering and the numeral contrast ratio.

**Playwright projects.** `chromium` and `webkit`, each at 1280×720, 1440×900, 390×844 and 320×568. All run with `reducedMotion: 'no-preference'` except the reduced-motion spec.

- `porchlight-layout.spec.ts` (Req 11, 12, 13, 15.2, 15.3), in both browsers:
  - After load, after a win, with the receipt shown, and with Help open: `scrollHeight ≤ innerHeight` and `scrollWidth ≤ innerWidth` at 1280×720 and 1440×900. House height ≥ 560 and ≥ 700 respectively. House center between 50% and 62% of width. Title_Block box is left of the House box.
  - All five floors, every clue and every control inside the viewport; a click on each bottom-row Window and each control lands on the intended element without scrolling (`elementFromPoint` plus a click that changes `aria-label`).
  - `elementFromPoint` at the center of every Window returns that Window's button after `page.setViewportSize` resize, a swap of width and height (rotation), and a simulated 200% zoom (viewport halved with `deviceScaleFactor: 2`).
  - At 320×568 every Window button and control has a bounding box ≥ 44×44; at 390×844 the House and controls fit with no scroll; safe-area padding is read from CSS `env()` fallbacks.
  - Below 480 px height the stage scrolls and every control can be scrolled into view.
- `porchlight-light.spec.ts` (Req 7, 15.4 to 15.6): records `opacity` of `.l-edge/.l-amber/.l-sill` per window each `requestAnimationFrame`. Asserts total wave 250 to 400 ms, nearer windows start before farther ones, edge starts before interior before sill, removal with two overlapping candles keeps shared windows at full opacity in every frame, a retarget mid-wave shows no frame-to-frame opacity step above a small threshold, and the final state matches within 400 ms. Also covers rapid toggles, conflict then resolution (marks gone ≤ 400 ms), an exceeded clue, Reduced_Motion, keyboard, Help, Practice, a daily solve and the ending.
- `porchlight-perf.spec.ts` (Req 14.4): Chromium only; a CDP trace records 40 toggles on the Reference_Board. Main-thread task durations per frame are computed and the 95th percentile asserted ≤ 16 ms. The test logs the numbers.
- `porchlight-review.spec.ts`: captures screenshots (below) and records the video.

**Build gate.** `npm run build` (runs `tsc`), `npm test`, `npm run test:e2e`; results are copied into the evidence file, including any failure.

### Evidence (`.kiro/specs/porchlight/evidence/redesign/`)

- `before/` (already captured) and `after/`: Reference_Board screenshots at 1440×900, 1280×720 and 390×844 in unlit, half-lit, conflict and solved states, plus a 320×568 playthrough frame sequence.
- `video/`: Playwright video (`recordVideo`) of placement, propagation, removal and a Conflict.
- `EVIDENCE.md`: test and build results, the before/after table (scroll dimensions, House height, perf numbers, filter profile), the review log, and a "Simulated, not real devices" list: Mac trackpad and Retina scaling, real phone touch, device rotation, OS zoom and safe areas, plus feel of timing and sound. It states only what happened; where the Solver or screenshot review found no real problem, it says so.
- Screenshot review loop: after each capture, view at actual size and check for a Candle lost in the glow, a Brick that looks tappable, a shadow that reads as a missing tile, or a façade that reads as separate buttons. Any hit is fixed in `art.ts`, `backdrop-art.ts` or CSS, the assets are re-baked, and the change is logged before further work (Req 15.9).
