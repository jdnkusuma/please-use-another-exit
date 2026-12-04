# Task 15.3: Reference_Board video

Rerun: `npm run build && npm run preview -- --port 4173 --strictPort`, then `node scripts/record-porchlight-video.mjs`.
Board `?board=reference&review=1`, Chromium, motion allowed (`reducedMotion: no-preference`).

## Clips (.webm, VP9, 25 fps; no conversion)

| File | Viewport | Input | Duration |
|---|---|---|---|
| `porchlight-reference-desktop-1440x900.webm` | 1440x900 | real `page.mouse` hover + click | 12.76 s |
| `porchlight-reference-mobile-390x844-touch.webm` | 390x844 | `page.touchscreen.tap` | 12.72 s |

Durations come from Playwright's bundled ffmpeg (`-i`, no conversion).

## Sequence (desktop; mobile is about 0.1-0.2 s earlier, see `timeline-*.json`)

Windows are zero-based (row, col). Board: `..1.. / ..... / .0.0. / ..... / ..2..`.

| t (s) | Action |
|---|---|
| 0.2 | Unlit board |
| 2.0 | Place candle A at (0,0). Light runs down column 0 four rooms and along row 0 one room, stopping at the numbered brick (0,2) |
| 3.8 | Place candle B at (3,1). It overlaps A at (3,0) |
| 5.6 | Remove A. Rooms lit only by A go dark. (3,0) stays lit by B |
| 7.4 | Place candle C at (3,4). It sees B along row 3, giving a Conflict (curtain twitch, silhouette, sill marks) |
| 9.2 | Remove C. Conflict marks clear |
| 11.9 | End |

Each action is followed by a 900 ms pause, then a settled hold of about 0.9 s.

## Frames (`frames/`, taken in a second pass of the same script, no video)

The Playwright round trip after a click is more than 200 ms, so a plain screenshot could not land at 120 ms. The page now pauses all CSS transitions 120 ms after `pointerdown`. The script screenshots, advances the paused transitions to 260 ms, screenshots again, then resumes. This pass has no video, so the freezes do not appear in the clips. Names are `<viewport>-<step>-<offset>ms.png` plus `-settled.png`.
Per-window layer opacities for each frame are in `timeline-*-frames.json`.

Frames are in the same order as the sequence above: `1-place-A`, `2-place-B-overlap`, `3-remove-A`, `4-conflict-C`, `5-remove-C`.

## Wave check (desktop, candle A, opacity of `.l-amber`)

| Window | 120 ms | 260 ms |
|---|---|---|
| (1,0), (0,1) near | 0.08 | 0.80 |
| (2,0) | 0 | 0.80 |
| (3,0) | 0 | 0.40 |
| (4,0) far | 0 | 0 |

The wave travels outward: near rooms are lit before far rooms. At 120 ms only the edge glow has started in the nearest rooms, so that frame looks nearly dark. The 260 ms frame shows the gradient. On removal, near rooms go dark first (`3-remove-A-260ms`).
