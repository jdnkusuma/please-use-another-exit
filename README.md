# The Last Showing

You are locked in the Orpheum after the final screening. The street exit releases when the missing film is running, aligned and in focus. Try the door, examine the ticket on the light table and use the archive records to find the reel. The evidence changes at midnight UTC. The receipt counts the drawers you opened.

The main URL opens the 3D foyer. A browser without working WebGL 2 automatically gets the same puzzle with a photographic room and interactive work surfaces. Open `last-showing.html?view=still` to try it directly. The earlier footage game opens at `index.html`.

### Foyer artwork

The static floor shadows and pools of wall light are baked offline. The albedo textures, reflection probe and lightweight foyer photograph live in `public/scenery/baked/`. The archive labels, ticket, motor, projected image and exit stay live so their appearance can follow the daily case.

Run `node scripts/bake-foyer.mjs` to regenerate the materials with Playwright Chromium. After starting the local server, run `node scripts/capture-foyer.mjs` to refresh the still room photograph. These are art-authoring steps. A normal game build uses the supplied images. Run `npx playwright test --config=playwright.compat.config.ts` for the cross-engine escape checks.

## The Missing Reel

A daily browser puzzle set in the Orpheum Picture House. Four frames of camera footage have been shuffled. On your first visit, two ticket photos let you try the rule. Compare the four room photos and arrange them from oldest to newest, with the oldest on the left. Tap Check order to submit. If the order is wrong, the game highlights a pair in reverse order and explains the clue. It never tells you the correct order. A correct cut plays a short reconstruction of what happened, with optional sound.

The launch set has two cases:

- `lobby-leak`: a wet lobby. Read the waterline, the brass tile seam, the dry footprint and the ticket.
- `projection-booth`: the projection booth. Some of the decisive evidence appears only in the reflection in the housing glass.

One case is the daily case, chosen by UTC day. It changes at midnight UTC, and a session that is already running keeps its case across midnight.

**Public URL:** _TODO: placeholder, to be filled in once the game is deployed (task 5.3)._

## Play locally

Run these commands from the repository folder with Node.js 26 and npm.

```sh
npm ci
npm run dev -- --host
```

`--host` makes Vite print a LAN URL, so you can open the game on a phone on the same network. Open the LAN URL to enter the foyer. Sound starts with your first interaction.

| Command | What it does |
|---|---|
| `npm test` | Runs the vitest suite once (jsdom, fast-check). |
| `npm run build` | Type-checks and writes a production build to `dist/`. |
| `npm run preview` | Serves the production build locally. |
| `npm run test:e2e` | Runs the Playwright end-to-end tests. Playwright is a dev dependency and may need its browsers installed first (`npx playwright install`). |

### Case review and practice

Add a query parameter to the URL:

- `?case=<caseId>` opens a specific case for review, for example `?case=projection-booth` or `?case=lobby-leak`. Review sessions do not write solve history.
- `?mode=practice` opens the practice case (`lobby-leak`). Practice does not write solve history either.

An unknown `case` value falls back to the daily case. Only the daily session records solves.

## Controls

- **Tap a frame** to compare it. The scene changes at once. There is no modal.
- **Drag the Grip** on a frame to move it in the strip. Drop it on the slot you want.
- **Move toggle**: turn it on, tap a frame, then tap the destination slot.
- **Step buttons**: move the selected frame one slot earlier or later.
- **Undo**: reverts the last move. Previews are not moves and are not undone.
- **Check order**: tap the lever, drag it down, or press Enter or Space to submit the cut.
- **Compare control** in the feedback panel: one button per cited frame, so you can swap between the two frames in a contradiction.
- **Keyboard**: Space picks a frame up, the arrow keys move it (no wrap-around), Space or Enter drops it, Escape puts it back. Enter or P previews a frame. Ctrl or Cmd with Z undoes.

## Accessibility and fallback

- Controls are at least 44 px with 8 px gaps. The layout is designed for portrait phones from 320 x 568 and respects safe-area insets.
- Every frame has an `aria-label` giving its slot and its observations. Evidence seen in the housing glass is listed as separate lines labelled "seen in the housing glass". Moves are announced through a live region.
- No clue is carried by sound alone, and the game can be played muted. The mute control is in the HUD, and a retry control appears if audio cannot start.
- Reduced-motion preferences remove transitions and show the reveal as final stills.
- When WebGL is unavailable, or the context is lost, the game switches to an SVG and HTML presentation built from the same scene data and showing the same facts. The cut, selection, undo history and submitted-cut count are kept. The game also drops to a low-quality rendering path on slow devices.

## Status

This is an honest account of what has and has not been verified.

- Automated tests (unit, enumerated checks of every case, and one property test of the case validator) are in the repository. Run `npm test` and `npm run build` to check them on your machine.
- Human playtests, the paper test, device checks on a real phone and the renderer proof pass are **PENDING** until a person records what they observed. Their records are in `.kiro/specs/the-missing-reel/`. Nothing there should be read as an observed result unless it says so.
- Performance figures (4 s to interactive on 4G, 30 fps sustained, 100 ms preview latency) are **targets, not measurements**. They have not been measured on the reference phone.

## Kiroween development

Kiro developed the initial game and its spec, which is tracked in [.kiro/specs/please-use-another-exit](.kiro/specs/please-use-another-exit) and left unchanged as history. Kiro also developed The Missing Reel and its spec, tracked in [.kiro/specs/the-missing-reel](.kiro/specs/the-missing-reel). Codex contributed the later theatre presentation, the Three.js scenery, the projector animation and the sound. The theatre walls and marble use original AI-generated scenic textures in `public/scenery/`. The interactive props, moving waterline, projector, film strip previews and Web Audio effects are built in code. The earlier three-door game is kept in `src/legacy/` and is not part of the shipped build.

The project uses existing open-source libraries, including Three.js for rendering and Vite, TypeScript, and Vitest for development. Direct dependencies are listed in [package.json](package.json), with resolved versions in [package-lock.json](package-lock.json).

## License

Project code is available under the [ISC License](LICENSE). Dependencies have their own licenses.
