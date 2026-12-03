# The Missing Reel: Four-Frame Storyboards (Paper Checkpoint)

Source: `design.md` sections D (`lobby-leak`) and E (`projection-booth`). Author-facing only. Solution orders appear here and must never reach the player interface. Panels are listed in alphabetical order of frame id, not in solution order, so this file does not itself suggest the answer.

How to read a panel:

- **Direct facts**: visible in the frame with no housing glass.
- **Glass facts**: visible only in the reflection in the projector housing glass. `lobby-leak` has none.
- **Decisive differences**: what separates this frame from the others for the deduction.
- Observations are quoted verbatim from the design evidence tables.

---

## Case 1: `lobby-leak` (tutorial and practice)

Frames: `anchor` (triangle), `comet` (circle), `key` (diamond outline), `ladder` (square).
Initial shuffle: `ladder`, `key`, `anchor`, `comet`.
Solution (author only): `comet`, `anchor`, `ladder`, `key`.

Camera: one pose, about 1.35 m above a tiled lobby floor patch, looking down. A brass tile seam crosses the patch at z = 0. The umbrella stand is at the left edge. A ceiling stain with a drop hangs above the patch.

Legend: `~` wet floor, `( . )` dry footprint, `===` brass seam, `[=]` ticket flat, `[=/]` ticket curled.

### Panel: `anchor` (triangle)

```
+--------------------------------+
| ceiling stain  (o) drop        |
| [stand]        _.-==-._ canopy |
|                                |
| . . . . . . . . . . . . . . .  |
| . . . . . . . . . . . . . . .  |
| ======= brass seam ==========  |
| . ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ . .  |   waterline stops short of seam
| ~ ~ (. . . . .) ~ ~ ~ ~ ~ ~ ~  |
| ~ ~ ( . dry . ) ~ ~ ~ [=/] curl |
+--------------------------------+
```

Direct facts:

- `anchor.ticket-curled`: The ticket has a corner curled upward.
- `anchor.umbrella`: An open umbrella hangs over the floor patch.
- `anchor.waterline-short`: The waterline stops short of the tile seam.
- `anchor.drop`: A water drop hangs from the ceiling stain above the umbrella.

Glass facts: none (this case has no housing glass).

Decisive differences:

- Versus `comet`: curled ticket corner and a pool that stops short of the seam, where `comet` has a flat ticket and dry floor.
- Versus `ladder`: the waterline stops 0.30 m short of the seam, where in `ladder` it lies one tile row past.
- Versus `key`: short of the seam, where `key` is three tile rows past it.

### Panel: `comet` (circle)

```
+--------------------------------+
| ceiling stain  (o) drop        |
| [stand]                        |
|                                |
| . . . . . . . . . . . . . . .  |
| . . . . . . . . . . . . . . .  |
| ======= brass seam ==========  |
| . . . . . . . . . . . . . . .  |
| . . . . . . . . . . . . . . .  |
| . . . . . [=] ticket flat      |
+--------------------------------+
```

Direct facts:

- `comet.floor-dry`: The tile floor is dry and carries no waterline.
- `comet.ticket-flat`: The ticket lies flat on the floor.
- `comet.drop`: A water drop hangs from the ceiling stain above the floor patch.
- `comet.no-umbrella`: No umbrella is in view.

Glass facts: none.

Decisive differences:

- Versus `anchor`: flat ticket and no waterline, where `anchor` has a curled corner and a pool.
- Versus `ladder` and `key`: dry, unmarked floor, where both show a waterline past the seam.

### Panel: `key` (diamond outline)

```
+--------------------------------+
| ceiling stain   (no drop)      |
| [stand]  :  faint 2nd print    |
|                                |
| . . . ~ ~ ~ ~ ~ ~ ~ ~ . . . .  |
| . ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ . .  |
| ======= brass seam ==========  |
| ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~  |   waterline three rows past seam
| ~ ~ (. . . . .) ~ ~ ~ ~ ~ ~ ~  |
| ~ ~ ( . dry . ) ~ ~ ~ [=/] curl |   dry ellipse, no canopy above
+--------------------------------+
```

Direct facts:

- `key.no-umbrella`: No umbrella is in view.
- `key.waterline-deep`: The waterline lies past the tile seam, three tile rows beyond it.
- `key.dry-footprint`: A dry patch with a rounded canopy-shaped outline marks the wet floor.
- `key.ticket-curled`: The ticket has a corner curled upward.

Glass facts: none.

Decisive differences:

- Versus `ladder`: both lie past the seam, but `key` reaches three tile rows past (`ladder` one row) and has no umbrella above the dry footprint.
- Versus `anchor`: three tile rows past the seam, where `anchor` is short of it.
- Versus `comet`: waterline past the seam, where `comet` is dry.
- Not solving (discovery only): a faint second wet print beside the umbrella stand, visible in this frame only.

### Panel: `ladder` (square)

```
+--------------------------------+
| ceiling stain  (o) drop        |
| [stand]        _.-==-._ canopy |
|                                |
| . . . . . . . . . . . . . . .  |
| . . . . ~ ~ ~ ~ ~ ~ . . . . .  |   waterline one row past seam
| ======= brass seam ==========  |
| . ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ . .  |
| ~ ~ (. . . . .) ~ ~ ~ ~ ~ ~ ~  |
| ~ ~ ( . dry . ) ~ ~ ~ [=/] curl |
+--------------------------------+
```

Direct facts:

- `ladder.umbrella`: An open umbrella hangs over the floor patch.
- `ladder.waterline-past`: The waterline lies past the tile seam, one tile row beyond it.
- `ladder.dry-canopy`: The floor under the umbrella canopy is dry.
- `ladder.ticket-curled`: The ticket has a corner curled upward.

Glass facts: none.

Decisive differences:

- Versus `anchor`: the waterline lies one tile row past the seam, where `anchor` stops short of it. Both have the umbrella.
- Versus `key`: one row past rather than three, and the umbrella is present over the dry canopy area.
- Versus `comet`: waterline past the seam, where `comet` is dry.

### `lobby-leak` pairwise differences (summary)

| Pair | Difference the player can see |
|---|---|
| `comet` / `anchor` | Flat ticket and dry floor versus curled ticket corner and a pool short of the seam. |
| `anchor` / `ladder` | Waterline short of the seam versus one tile row past it. |
| `ladder` / `key` | One tile row past with umbrella versus three tile rows past with no umbrella. |
| `comet` / `ladder`, `comet` / `key` | Dry, unmarked floor versus a waterline past the seam. |
| `anchor` / `key` | Short of the seam versus three tile rows past it. |

### `lobby-leak` constraints (author only)

| Priority | Id | before | after | Facts | Rule |
|---|---|---|---|---|---|
| 0 | `lobby-seam` | `anchor` | `ladder` | `anchor.waterline-short`, `ladder.waterline-past` | A waterline does not retreat across a seam |
| 1 | `lobby-ticket` | `comet` | `anchor` | `comet.ticket-flat`, `anchor.ticket-curled` | A ticket curled by water does not flatten itself |
| 2 | `lobby-extent` | `ladder` | `key` | `ladder.waterline-past`, `key.waterline-deep` | A waterline does not retreat across tile rows |
| 3 | `lobby-dry` | `comet` | `key` | `comet.floor-dry`, `key.waterline-deep` | A floor does not shed a waterline once water has spread across it |

Every deduction rests on direct, irreversible physical facts. The chain `comet < anchor < ladder < key` leaves exactly one of the 24 orders.

### `lobby-leak` wrong-cut example

Submitted: `ladder`, `comet`, `key`, `anchor`. Only `lobby-seam` is violated (anchor slot 4, ladder slot 1; the slots are not adjacent).

> In your cut, slot 1 (Ladder) shows the waterline past the tile seam and slot 4 (Anchor) shows the waterline short of the tile seam. A waterline does not retreat across a seam, so these two slots cannot stand in that arrangement.

### `lobby-leak` reveal (lobby reveal, about 4.8 s, legible muted)

The four frames play in the solved order for 400 ms each (1600 ms). Then, in the same camera pose:

```
 0 - 600 ms     hold `key` state; key light to 40 %; dry ellipse gets a bright rim
                +------------------+
                |  ( . dry . )     |   rim glows
                +------------------+
 600 - 2200 ms  wet shoeprint forms inside the dry footprint, heel to toe
                +------------------+
                |  ( . ,_, . )     |   print wipes in, specular sheen, room empty
                +------------------+
 2200 - 3200 ms drop falls from ceiling stain into the print; ripple ring spreads; hold
                +------------------+
                |  ( . (o)) . )    |
                +------------------+
```

Beats:

- Geometry and light carry every event. No audio is needed to understand it.
- Reading: someone stood where the umbrella's dry footprint is, and nobody is there.
- With reduced motion: the four frames show with no transition, then the final state (print complete) as a still.

### `lobby-leak` optional discovery (not needed to solve)

`second-shoeprint`: a faint second wet print beside the umbrella stand, visible in `key` only. It is in no constraint, feedback string or solving observation.

---

## Case 2: `projection-booth` (signature)

Frames: `compass` (diamond), `lantern` (triangle), `thimble` (circle), `wheel` (square).
Initial shuffle: `wheel`, `compass`, `thimble`, `lantern`.
Solution (author only): `thimble`, `lantern`, `wheel`, `compass`.

Camera: one pose at about (0.2, 1.45, 2.4), looking at the projector lamphouse and its front housing glass. The shelf holding the spare bulb is on the wall behind the camera, never in the direct view. The housing glass shows it by authored reflection and is about 34 percent of screen width.

The incident: the projector lamp is swapped by an unseen figure. The figure exists only in the glass.

Timelines the direct view cannot separate:

| | Order | Why it fits the direct view |
|---|---|---|
| True | `thimble`, `lantern`, `wheel`, `compass` | Door closed, wide open, half open, closed. Seal whole, then torn throughout. Film pack small, medium, medium, large. |
| Strongest false | `thimble`, `wheel`, `lantern`, `compass` | Door closed, half open, wide open, closed. Hex key taken out for the wide-open frame. Same seal and pack. |

Only the glass separates them.

Legend: `door` = lamphouse door, `seal` = paper seal on the door edge, `pack` = film pack on take-up reel.

### Panel: `compass` (diamond)

```
+----------------------------------+
| +-----------+      ,-"""-.       |
| | LAMPHOUSE |     /((((o)))\     |
| | door shut |     \ large  /     |
| | seal torn~|      `-.___.-'     |
| +-----------+                     |
| [housing]==lens>>> BEAM LIT       |
| +------ glass -------+            |
| | [ case OPEN, empty ]|  bench    |
| |   \_ lid up _/      |  ______   |
| +---------------------+           |
+----------------------------------+
```

Direct facts:

- `compass.seal-torn`: The paper seal hangs torn from the lamphouse door edge.
- `compass.pack-large`: The take-up reel holds a large pack of film.
- `compass.door-closed`: The door is closed.
- `compass.beam-on`: The beam is lit.
- `compass.bench-clear`: The bench is clear.

Glass facts (seen in the housing glass):

- `compass.glass-case-open-empty`: The shelf case is open and empty, seen in the housing glass.

Decisive differences:

- The only frame with a large film pack. Pairs with `lantern` and `wheel` on the pack constraint.
- Same torn seal as `lantern` and `wheel`, door closed and beam lit like `thimble`.
- Glass matches `wheel` (open, empty), so the glass does not separate `compass` from `wheel`; the pack does.
- Optional discovery frame (inspector shows this one).

### Panel: `lantern` (triangle)

```
+----------------------------------+
| +--+                ,-"""-.     |
| |/ |  door wide    / ((o)) \    |
| |  | open (90deg)  \ medium/    |
| +--+ seal torn ~~   `-.___.-'   |
|  [socket: bulb base]            |
| [housing]==lens   (beam off)    |
| +------ glass -------+          |
| | [ case closed ]     | bench    |
| |   (*) bulb inside   | _hexkey_ |
| +---------------------+          |
+----------------------------------+
```

Direct facts:

- `lantern.seal-torn`: The paper seal hangs torn from the lamphouse door edge.
- `lantern.pack-medium`: The take-up reel holds a medium pack of film.
- `lantern.door-wide`: The door stands wide open.
- `lantern.beam-off`: The beam is off.
- `lantern.socket-bulb`: A bulb base sits in the lamp socket.
- `lantern.hex-key`: A hex key lies on the bench.

Glass facts (seen in the housing glass):

- `lantern.glass-case-closed-bulb`: The shelf case is closed with its bulb inside, seen in the housing glass.

Decisive differences:

- Versus `thimble`: seal torn, door wide open, beam off, medium pack, key on bench. The glass looks the same as `thimble`.
- Versus `wheel`: door angle (wide versus half) and the hex key are direct differences, but both are reversible and settle nothing. The glass settles it: closed case with bulb here, open and empty in `wheel`.
- Versus `compass`: door open, beam off, medium pack, key on bench.

### Panel: `thimble` (circle)

```
+----------------------------------+
| +-----------+      ,-"""-.       |
| | LAMPHOUSE |     / (o) pack \    |
| | door shut |     \  small  /     |
| |=seal whole|      `-.___.-'      |
| +-----------+                      |
| [housing]==lens>>> BEAM LIT        |
| +------ glass -------+            |
| | [ case closed ]     |  bench     |
| |   (*) bulb inside   |  ______    |
| +---------------------+            |
+----------------------------------+
```

Direct facts:

- `thimble.seal-whole`: The paper seal lies whole across the lamphouse door edge.
- `thimble.door-closed`: The lamphouse door is closed.
- `thimble.beam-on`: The beam is lit.
- `thimble.pack-small`: The take-up reel holds a small pack of film.
- `thimble.bench-clear`: The bench is clear.

Glass facts (seen in the housing glass):

- `thimble.glass-case-closed-bulb`: The shelf case is closed with its bulb inside, seen in the housing glass.

Decisive differences:

- The only frame with a whole seal and a small pack. The seal pairs with `lantern` and `wheel`.
- Door closed and beam lit like `compass`, but whole seal, small pack and closed glass case.
- The glass alone does not separate it from `lantern`; the seal does.

### Panel: `wheel` (square)

```
+----------------------------------+
| +-----------+      ,-"""-.       |
| |LAMPHOUSE /|     / ((o)) \      |
| | door half/ open  \ medium /     |
| |  seal torn~~      `-.___.-'     |
| +-----------+ [socket: bulb base] |
| [housing]==lens   (beam off)      |
| +------ glass -------+            |
| | [ case OPEN, empty ]|  bench     |
| |   \_ lid up _/      |  ______    |
| +---------------------+            |
+----------------------------------+
```

Direct facts:

- `wheel.seal-torn`: The paper seal hangs torn from the lamphouse door edge.
- `wheel.pack-medium`: The take-up reel holds a medium pack of film.
- `wheel.door-half`: The door stands half open.
- `wheel.beam-off`: The beam is off.
- `wheel.socket-bulb`: A bulb base sits in the lamp socket.
- `wheel.bench-clear`: The bench is clear.

Glass facts (seen in the housing glass):

- `wheel.glass-case-open-empty`: The shelf case is open and empty, seen in the housing glass.

Decisive differences:

- Versus `lantern`: the decisive pair. Direct view differs only in door angle and hex key (both reversible). The glass shows an open, empty case here and a closed case with its bulb there.
- Versus `compass`: medium pack and open door, where `compass` has a large pack, closed door and lit beam. Both glass states match, so the pack decides.
- Versus `thimble`: torn seal, medium pack, beam off, open empty case.

### `projection-booth` evidence summary

| Frame | Seen directly | Seen in the housing glass | Ambiguous |
|---|---|---|---|
| `thimble` | Door closed. Seal whole. Beam lit. Pack small. Bench clear. | Case closed, bulb inside. | Glass does not separate it from `lantern`. |
| `lantern` | Door wide open. Seal torn. Beam off. Pack medium. Bulb base in socket. Hex key on bench. | Case closed, bulb inside. | Door angle and key are reversible. |
| `wheel` | Door half open. Seal torn. Beam off. Pack medium. Bulb base in socket. Bench clear. | Case open and empty. | Door angle and key are reversible. |
| `compass` | Door closed. Seal torn. Beam lit. Pack large. Bench clear. | Case open and empty. | None needed. |

### `projection-booth` constraints (author only)

| Priority | Id | before | after | Facts | Needs glass | Rule |
|---|---|---|---|---|---|---|
| 0 | `booth-seal-lantern` | `thimble` | `lantern` | `thimble.seal-whole`, `lantern.seal-torn` | no | A torn seal does not mend |
| 1 | `booth-seal-wheel` | `thimble` | `wheel` | `thimble.seal-whole`, `wheel.seal-torn` | no | A torn seal does not mend |
| 2 | `booth-pack-lantern` | `lantern` | `compass` | `lantern.pack-medium`, `compass.pack-large` | no | Film wound onto a take-up reel is not given back while the projector runs forward |
| 3 | `booth-pack-wheel` | `wheel` | `compass` | `wheel.pack-medium`, `compass.pack-large` | no | Film wound onto a take-up reel is not given back while the projector runs forward |
| 4 | `booth-glass-case` | `lantern` | `wheel` | `lantern.glass-case-closed-bulb`, `wheel.glass-case-open-empty` | **yes** | A spare bulb removed from its case does not return to the case during a bulb swap |

Fairness check, glass ignored: priorities 0 to 3 leave exactly `thimble, lantern, wheel, compass` and `thimble, wheel, lantern, compass`, a fair 50 percent guess on `lantern` / `wheel`. With the glass restored, priority 4 removes the second order and leaves the solution only.

### `projection-booth` wrong-cut examples

Strongest false timeline: `thimble`, `wheel`, `lantern`, `compass`. Only `booth-glass-case` is violated.

> In your cut, slot 2 (Wheel) shows the shelf case open and empty in the housing glass and slot 3 (Lantern) shows the shelf case closed with its bulb inside in the housing glass. A spare bulb removed from its case does not return to the case during a bulb swap, so these two slots cannot stand in that arrangement.

Non-adjacent example: `lantern`, `wheel`, `compass`, `thimble`. Priority 0 wins (slots 1 and 4).

> In your cut, slot 1 (Lantern) shows the paper seal torn and hanging and slot 4 (Thimble) shows the paper seal whole across the door edge. A torn seal does not mend, so these two slots cannot stand in that arrangement.

### `projection-booth` reveal beats (design E7)

Total 5000 ms. The four solved-order frames play for 400 ms each (1600 ms). The reveal then runs 3400 ms as one continuous shot in the same camera pose, starting from the `lantern` state (door wide open, seal torn, socket holding a bulb base).

| Time in reveal | Direct view | Housing glass |
|---|---|---|
| 0 to 500 ms | Key light dims to 35 percent. Door wide open. | Glass brightens to full. Case closed with its bulb. |
| 500 to 1500 ms | Nothing moves. No person. | Two pale hands rise into the glass, lift the lid (0 to 70 degrees) and take the glowing bulb. Case is now open and empty, the `wheel` glass fact. |
| 1500 to 2500 ms | The socket base glows amber and a bulb seats itself, with no hand in view. | The hands carry the bulb to a reflected socket and turn it home. |
| 2500 to 3400 ms | The door swings from wide to closed. The beam ignites: lens glow plus light cone. | The hands withdraw. The lid stays up, the case stays empty. |

```
 0-500       500-1500        1500-2500         2500-3400
 dim light   hands in glass  socket glows,     door closes,
 glass full  lift lid, take  bulb seats; no    beam ignites;
 case shut   bulb; room has  hand in direct    hands leave;
             no person       view              case stays empty
```

Beats:

- The event acts on the thing the player deduced: the spare bulb leaves its case, so the closed case with its bulb came first.
- The figure exists only in the glass. Lid, door, socket glow and beam carry every event, so the clip reads with sound muted.
- With reduced motion: the frames play in solved order with no transition, then the final still (door closed, beam lit, case open and empty).

### `projection-booth` optional discovery (not needed to solve)

`scorch-mark`: a thumb-sized scorch mark on the bench top at the far end, visible in `thimble`, `wheel` and `compass`, covered by the hex key only in `lantern`. It is in no constraint, solving observation or feedback string.

---

## Checks for this paper stage

- Neither case's solution matches alphabetical order, reverse alphabetical order or glyph code point order (design D and E).
- Every observation above is a fact about one frame and uses no chronology wording.
- No panel carries an ordinal, a numeral or a timestamp. Slot numbers appear only in the wrong-cut examples, as positions in a submitted cut.
- The decisive `projection-booth` pair (`lantern` / `wheel`) can be separated only by the glass fact.
- Result of any human paper test: PENDING (see task 1.4).
