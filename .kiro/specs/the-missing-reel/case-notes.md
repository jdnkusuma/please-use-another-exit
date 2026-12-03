# Case notes

## Production build verification (task 5.1)

Command: `npm run build` (`tsc && vite build`). Result: exit 0, no type errors, 46 modules transformed, built in 130 ms.
Measured on 2026-12-02 on the build machine. These are build output sizes, not runtime performance on the Reference_Phone.

| File | Raw bytes | Raw (vite) | Gzip (vite) |
|---|---|---|---|
| dist/index.html | 1112 | 1.11 kB | 0.52 kB |
| dist/assets/index-DWBBetqy.css | 9247 | 9.24 kB | 2.63 kB |
| dist/assets/index-Bkpg09CT.js (app) | 75836 | 75.83 kB | 25.37 kB |
| dist/assets/three-D0wqU0xR.js | 742362 | 742.36 kB | 187.54 kB |
| Total (4 files) | 827557 | | about 216 kB gzip |

Checks:
- `dist/` holds exactly 4 files. `index.html` contains the empty `#reel-entry`, `#reel-intro`, `#reel-hud`, `#reel-feedback`, `#reel-dock`, `#reel-announcer`, `#reel-inspector`, `#reel-result` regions plus `#scene-stage` and `#webgl-canvas`. The title is "The Missing Reel". Not yet opened in a browser by an agent.
- `three` is its own chunk and is reached from the app chunk only through `import("./three-D0wqU0xR.js")` (dynamic). The 75.8 kB app chunk contains no three.js.
- External origins: the only `http(s)://` strings in dist are the XML namespace URIs `http://www.w3.org/1999/xhtml` and `http://www.w3.org/2000/svg`, which are identifiers and not requests. No `@import` or `url()` in the CSS, no fonts, textures, models or audio files in dist. `fetch(` appears in the app chunk only inside Vite's modulepreload helper (same-origin hrefs) and in three.js loader classes that the game does not call with URLs.
- Legacy: no file under `src/main.ts` or `src/missing-reel` (non-test) imports `src/legacy`. The built JS contains none of the legacy strings searched (`Pick a door`, `door-targets`, `dressTheatre`, `Stairwell`, `Security Desk`, `Night Shift`, `Please Use Another`). `src/missing-reel/registry/case-registry.ts` imports the shared `src/services/daily-run.ts`, which is not in `src/legacy`.

Open items:
- Vite warns that the `three` chunk exceeds 500 kB after minification. Expected, since it is isolated and loaded dynamically. Not changed.
- `vite.config.ts` has no `base`, so `dist/index.html` uses absolute `/assets/...` URLs. That works at a domain root only. Neither the requirements nor the task specify a relative base. If the host serves from a sub-path (for example GitHub Pages project pages), set `base: './'` first (task 5.3 decision).
- `npm run preview` was not run and no runtime network capture was done. The external-origin finding is from static inspection of dist.
