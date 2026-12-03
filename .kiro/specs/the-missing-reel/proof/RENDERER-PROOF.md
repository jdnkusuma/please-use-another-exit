# Renderer Proof Pass (Task 3.14)

Status: **PENDING. Nothing below has been observed.** Every item is unrecorded until a human runs the pass. Do not fill in yes/no from code reading.

## How to capture

1. Run `npm run dev -- --host`.
2. Open the game at two viewports: **320 x 568** and **375 x 667** (browser device toolbar or a real phone).
3. Do both quality tiers at each viewport: **standard**, and **forced low quality**.
4. Mute sound.
5. Take a screenshot of each frame of both cases (every state of each case, including each reveal).
6. Save screenshots in this folder (`.kiro/specs/the-missing-reel/proof/`) using the pattern `<case>-<frame>-<WxH>-<tier>.png`, for example `ladder-reveal-320x568-low.png`.
7. For each checklist row, mark the cells as `yes` or `no` and add a note or screenshot filename. Leave `PENDING` until observed.

## Checklist

Legend per cell: PENDING / yes / no.

| # | Item | 320x568 standard | 320x568 low | 375x667 standard | 375x667 low | Notes / screenshot |
|---|------|------|------|------|------|------|
| 1 | Waterline visibly crosses the seam in `ladder` | PENDING | PENDING | PENDING | PENDING | |
| 2 | Waterline visibly crosses the seam in `key` | PENDING | PENDING | PENDING | PENDING | |
| 3 | Waterline stops short of the seam in `anchor` | PENDING | PENDING | PENDING | PENDING | |
| 4 | Dry canopy footprint remains visible in `key` | PENDING | PENDING | PENDING | PENDING | |
| 5 | Ticket curl reads | PENDING | PENDING | PENDING | PENDING | |
| 6 | Housing-glass case state reads at phone size | PENDING | PENDING | PENDING | PENDING | |
| 7 | Housing-glass lid angle reads at phone size | PENDING | PENDING | PENDING | PENDING | |
| 8 | Housing-glass bulb disc reads at phone size | PENDING | PENDING | PENDING | PENDING | |
| 9 | Pack radii are distinguishable | PENDING | PENDING | PENDING | PENDING | |
| 10 | Dock is 227 px or less at 320 x 568 (record measured px) | PENDING | PENDING | n/a | n/a | measured: PENDING |
| 11 | Silent capture of each reveal tells the story | PENDING | PENDING | PENDING | PENDING | |

### Glass facts consistency

Glass facts must match across all four presentations. Record yes or no per viewport.

| Comparison | 320x568 | 375x667 | Notes |
|------------|---------|---------|-------|
| standard vs low | PENDING | PENDING | |
| standard vs fallback | PENDING | PENDING | |
| standard vs accessible list | PENDING | PENDING | |
| low vs fallback | PENDING | PENDING | |
| low vs accessible list | PENDING | PENDING | |

### Silent reveal capture log

| Case | Reveal frame screenshot | Story readable without sound? |
|------|------|------|
| (case 1) | PENDING | PENDING |
| (case 2) | PENDING | PENDING |

Fill in the case names from the spec when capturing.

## Known open risks from earlier work

These come from earlier work and are not results of this pass. Check them during the pass.

1. **Booth glass case size:** the case renders at about 55 x 22 px on a 100 x 64 glass, against a 56 x 36 budget. The height is well short of budget, so state, lid angle and bulb disc legibility (items 6-8) are at risk.
2. **Reflection texture aspect:** the reflection texture is square, but it is mapped onto a 1.0 x 0.8 panel, so it may look stretched or squashed.
3. **Camera framing:** vertical evidence scaling in camera framing is not done, so evidence may clip or sit badly at 320 x 568.

## Sign-off

- Observer: PENDING
- Date: PENDING
- Device / browser: PENDING
- Overall result: PENDING
