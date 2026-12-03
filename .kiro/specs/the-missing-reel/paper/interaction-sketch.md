# 320 x 568 mobile interaction sketch (Milestone 0 paper checkpoint)

Copied from design sections B1, B2 and B3. All units are CSS px. `env(safe-area-inset-*)` is 0 at this reference viewport. Requirements: 7.2, 7.3, 7.4, 7.8, 21.1.

## 1. Portrait layout (design B1)

The dock holds the strip, the Move toggle, the Step buttons, Undo and the Lever. The Feedback_Panel and Compare_Control sit above the dock over the scene and are not part of the 40 percent budget.

```
x:  0        8                         248 256        312 320
y=0 +--------------------------------------------------------+
    | [Title/date]            [Snd][ ? ][Cases]              |  HUD  y 8..52
 52 |                                                        |
    |                 SCENE (full viewport behind)           |
    |        evidence band y 60..240 (180 px tall)           |
240 |                                                        |
248 | +----------------------------------------------------+ |  Feedback_Panel
    | | role=alert text (3 lines, scrolls)                  | |  y 248..364
    | | [Show Ladder   148x44] [Show Anchor   148x44]       | |  (only after a wrong cut)
364 | +----------------------------------------------------+ |
372 |  dock top (padding 8)                                  |
380 | +------+ +------+ +------+ +------+      +----------+   |
    | | body | | body | | body | | body |      |          |   |
    | | 54x76| | 54x76| | 54x76| | 54x76|      |  LEVER   |   |
456 | +------+ +------+ +------+ +------+      |  56x180  |   |
464 | +------+ +------+ +------+ +------+      |  handle  |   |
    | | grip | | grip | | grip | | grip |      |  drops   |   |
    | | 54x44| | 54x44| | 54x44| | 54x44|      |  >=40 px |   |
508 | +------+ +------+ +------+ +------+      |          |   |
516 | +------+ +------+ +------+ +------+      |          |   |
    | | Move | |  <   | |  >   | | Undo |      |          |   |
    | | 54x44| | 54x44| | 54x44| | 54x44|      |          |   |
560 | +------+ +------+ +------+ +------+      +----------+   |
568 +--------------------------------------------------------+
```

### Hit areas

| Control | x range | y range | Size |
|---|---|---|---|
| Frame_Body 1 / 2 / 3 / 4 | 8..62 / 70..124 / 132..186 / 194..248 | 380..456 | 54 x 76 |
| Grip 1..4 | same x as bodies | 464..508 | 54 x 44 |
| Move, Step <, Step >, Undo | same x as bodies | 516..560 | 54 x 44 each |
| Lever | 256..312 | 380..560 | 56 x 180 (handle drops at least 40) |
| HUD buttons (Snd, ?) | within x 8..320, right aligned | 8..52 | 44 x 44 (Cases 64 x 44) |
| Compare buttons (two) | 8..156 and 164..312 | 320..364 | 148 x 44 |
| Discovery hotspots | per scene | per scene | at least 44 x 44 |

Slot k (0-based) spans x = 8 + 62k to 62 + 62k.

### Dock arithmetic

| Item | Size | Gap after |
|---|---|---|
| Dock top padding | 8 | |
| Frame_Body row | 76 tall (54 wide) | 8 |
| Grip row | 44 tall (54 wide) | 8 |
| Move / Step / Undo row | 44 tall (54 wide each) | 8 (bottom padding) |
| **Dock height** | 8 + 76 + 8 + 44 + 8 + 44 + 8 = **196** | |

Dock spans y 372..568. Lever 380..560 = 180 tall, inside the dock padding.

Horizontal: 8 + 4 x 54 + 3 x 8 = 248, 8 gap, 56 Lever, 8 right padding: 248 + 8 + 56 + 8 = 320.

Padding: left and right `max(8px, env(safe-area-inset-left/right))`; bottom `calc(8px + env(safe-area-inset-bottom))`.

The Grip is pointer-only (`aria-hidden`, `touch-action:none`). Keyboard and assistive users have pick-up, Move and Step.

### Arithmetic check

| Rule | Check | Result |
|---|---|---|
| 40 percent limit | 0.40 x 568 = 227.2; dock 196 = 34.5 percent; 31 px slack | Pass |
| 40 percent with bottom inset (375 x 667, inset 34) | dock 196 + 34 = 230; 230 / 667 = 34.5 percent (limit 266.8) | Pass |
| 44 px targets | Body 54x76, Grip 54x44, Move/Step/Undo 54x44, Lever 56x180, HUD 44x44, Cases 64x44, Compare 148x44 | Pass (all at least 44 x 44) |
| 8 px gaps | body to grip 8 (456..464); grip to action row 8 (508..516); slots 8 apart (62..70, 124..132, 186..194); strip to Lever 8 (248..256); HUD buttons 8 apart; Compare buttons 8 apart (156..164); Feedback bottom 364 to dock top 372 is 8; HUD bottom 52 to feedback top 248 is 196 | Pass (all at least 8) |
| Width fits | 320 total as computed above, no overflow | Pass |

No fix to the design layout was needed.

## 2. Pointer rules (design B2)

`pointer-machine.ts` is a pure reducer: `reduce(state, event) -> { state, effects }`. Events carry `t` (ms), `x`, `y` and the hit-tested target (`body:i`, `grip:i`, `none`). It uses event timestamps, not timers. `path` is the summed length of all pointer segments, never smaller than displacement, so it is the stricter measure for the tap rule.

| State | Event | Guard | Next | Effect |
|---|---|---|---|---|
| Idle | down on `body:i` | none | BodyDown(i) | capture pointer, store t0, p0, path=0 |
| Idle | down on `grip:i` | none | GripDown(i) | capture pointer, store t0, p0, path=0 |
| Idle | down on `none` | none | Idle | none (8 px dead zones land here) |
| BodyDown | move | path after move <= 10 | BodyDown | accumulate path |
| BodyDown | move | path after move > 10 | Ignored | none |
| BodyDown | up | path <= 10 | Idle | `preview(frameAt(i))` (a slower release with the same path also previews because Preview never changes the Cut) |
| BodyDown | cancel | none | Idle | none |
| GripDown | move | t - t0 >= 150 and displacement >= 10 | Dragging(i) | snapshot `cutAtPress`, `beginDrag(i)` |
| GripDown | move | otherwise | GripDown | accumulate |
| GripDown | up or cancel | none | Idle | none (a grip tap does nothing) |
| Dragging | move | pointer over strip | Dragging | `dragHover(indexFromX)` |
| Dragging | up | released inside strip rect | Idle | `commitDrag(i, hover)` -> `moveFrame` |
| Dragging | up | released outside strip rect | Idle | `cancelDrag` (restore `cutAtPress`) |
| Dragging | cancel or Escape | none | Idle | `cancelDrag` |
| Ignored | up or cancel | none | Idle | none |

- A second pointer is tracked independently. A tap on a Frame_Body by a second pointer during a drag previews that frame without touching the drag, so all four frames stay one tap away.
- The strip is inert while `Reconstruction_Player` runs and returns to normal in the result view.
- Only a press that starts on a Grip can reach `Dragging`. There is no edge from BodyDown to Dragging.

## 3. Walkthrough: A, C, A with three taps (design B3)

Initial cut of `projection-booth`: slot 1 `wheel`, slot 2 `compass`, slot 3 `thimble`, slot 4 `lantern`. A = `wheel`, C = `thimble`.

Hit rectangles at 320 x 568: Frame_Body 1 x 8..62, y 380..456. Frame_Body 3 x 132..186, y 380..456. Grips y 464..508. Rows 456..464 are a dead zone.

| Tap | Pointer sequence | Path | Duration | Target | Outcome |
|---|---|---|---|---|---|
| 1 | down (35,418); move (37,419); move (36,420); up | 2.2 + 1.4 = 3.6 | 85 ms | `body:0` | Preview `wheel` |
| 2 | down (160,410); move (166,414); up (167,415) | 7.2 + 1.4 = 8.6 | 140 ms | `body:2` | Preview `thimble` |
| 3 | down (28,430); up (28,430) | 0 | 70 ms | `body:0` | Preview `wheel` |

Re-checked: every down and every move point lies inside its Frame_Body rectangle (tap 1 x 35..37 in 8..62, tap 2 x 160..167 in 132..186, tap 3 x 28 in 8..62; all y 410..430 in 380..456). All paths are at most 9 px, within the 10 px limit (Requirement 6.9).

Why the Cut cannot change:

1. Each down lands inside a Frame_Body rectangle, so the machine enters BodyDown, which has no edge to Dragging.
2. Pointer capture keeps move and up events on the element that took the down. A finger drifting onto the Grip row is still classified by the machine.
3. BodyDown plus up only calls `preview(frame)`, which sets `selected` and calls `FrameScene.applyFrameState`. It never calls `moveFrame` and never pushes to history.
4. The Move toggle is not armed, so a body tap is not a destination.
5. Grips sit 8 px below the bodies with a dead zone between, and hit testing uses exact rectangles with no slop.

Result: Scene_Viewport shows `wheel`, `thimble`, `wheel`; Cut stays `wheel, compass, thimble, lantern`; Undo stays disabled; Move_History empty.
