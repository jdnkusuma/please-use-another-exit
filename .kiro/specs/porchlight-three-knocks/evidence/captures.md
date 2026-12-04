# Task 10.6 capture record (Requirements 22.12, 22.13, 22.18)

**The agent did not visually review any image or video listed here.** Everything below is DOM state read by the capture script (`scripts/capture-three-knocks.mjs`) at the moment of each capture. No claim is made about how any frame looks.

Setup: `porchlight.muted=1` set before load; `/?board=recovery`; every state reached by real clicks (Snuff via its confirm control); default motion (no Reduced_Motion). Machine-readable copy: `captures.json`.

## Recording
- `recording/first-candle-to-second-knock-sound-off.webm` (4881 KB), 1440x900, sound off
- `recording/last-frame-lit-unfinished-1440x900.png` (750 KB)

DOM facts after each step:
- start: pose=`pose-quiet`, attempt=1, outcome=playing, phase=building, readout="Windows 0/22 · Seals 1/3", door marks spent=0, candles=0, result text visible=false
- first Candle: pose=`pose-shoes`, attempt=1, outcome=playing, phase=building, readout="Windows 9/22 · Seals 1/3", door marks spent=0, candles=1, result text visible=false
- rejected placement (Knock 1): pose=`pose-gate`, attempt=2, outcome=playing, phase=building, readout="Windows 9/22 · Seals 1/3", door marks spent=1, candles=1, result text visible=false
- rejected placement (second Knock): pose=`pose-glass`, attempt=3, outcome=playing, phase=building, readout="Windows 9/22 · Seals 1/3", door marks spent=2, candles=1, result text visible=false
- Lit_Unfinished_State: pose=`pose-glass`, attempt=3, outcome=playing, phase=litUnfinished, readout="All windows lit · 1 seal open", door marks spent=2, candles=5, result text visible=false

## Screenshots
- `screenshots/pose-quiet-320x568.png` (190 KB), 320x568, pose-quiet: fresh run, no Candle: pose=`pose-quiet`, attempt=1, outcome=playing, phase=building, readout="Windows 0/22 · Seals 1/3", door marks spent=0, candles=0, result text visible=false
- `screenshots/pose-shoes-320x568.png` (177 KB), 320x568, pose-shoes: attempt 1, one Candle: pose=`pose-shoes`, attempt=1, outcome=playing, phase=building, readout="Windows 9/22 · Seals 1/3", door marks spent=0, candles=1, result text visible=false
- `screenshots/pose-gate-320x568.png` (177 KB), 320x568, pose-gate: after one rejected placement: pose=`pose-gate`, attempt=2, outcome=playing, phase=building, readout="Windows 9/22 · Seals 1/3", door marks spent=1, candles=1, result text visible=false
- `screenshots/pose-glass-320x568.png` (178 KB), 320x568, pose-glass: after second Knock: pose=`pose-glass`, attempt=3, outcome=playing, phase=building, readout="Windows 9/22 · Seals 1/3", door marks spent=2, candles=1, result text visible=false
- `screenshots/pose-inside-320x568.png` (166 KB), 320x568, pose-inside: third Knock, night lost: pose=`pose-inside`, attempt=3, outcome=lost, phase=building, readout="Windows 9/22 · Seals 1/3", door marks spent=3, candles=1, result text visible=true ("Porchlight Reference · Let in X/3")
- `screenshots/pose-locked-out-320x568.png` (186 KB), 320x568, pose-locked-out: escaped 2/3: pose=`pose-locked-out`, attempt=2, outcome=escaped, phase=victory, readout="Windows 22/22 · Seals 3/3", door marks spent=1, candles=5, result text visible=true ("Porchlight Reference · Escaped 2/3")
- `screenshots/lit-unfinished-320x568.png` (183 KB), 320x568, Lit_Unfinished_State at attempt 1: pose=`pose-shoes`, attempt=1, outcome=playing, phase=litUnfinished, readout="All windows lit · 1 seal open", door marks spent=0, candles=5, result text visible=false
- `screenshots/pose-quiet-1440x900.png` (751 KB), 1440x900, pose-quiet: fresh run, no Candle: pose=`pose-quiet`, attempt=1, outcome=playing, phase=building, readout="Windows 0/22 · Seals 1/3", door marks spent=0, candles=0, result text visible=false
- `screenshots/pose-shoes-1440x900.png` (728 KB), 1440x900, pose-shoes: attempt 1, one Candle: pose=`pose-shoes`, attempt=1, outcome=playing, phase=building, readout="Windows 9/22 · Seals 1/3", door marks spent=0, candles=1, result text visible=false
- `screenshots/pose-gate-1440x900.png` (727 KB), 1440x900, pose-gate: after one rejected placement: pose=`pose-gate`, attempt=2, outcome=playing, phase=building, readout="Windows 9/22 · Seals 1/3", door marks spent=1, candles=1, result text visible=false
- `screenshots/pose-glass-1440x900.png` (731 KB), 1440x900, pose-glass: after second Knock: pose=`pose-glass`, attempt=3, outcome=playing, phase=building, readout="Windows 9/22 · Seals 1/3", door marks spent=2, candles=1, result text visible=false
- `screenshots/pose-inside-1440x900.png` (691 KB), 1440x900, pose-inside: third Knock, night lost: pose=`pose-inside`, attempt=3, outcome=lost, phase=building, readout="Windows 9/22 · Seals 1/3", door marks spent=3, candles=1, result text visible=true ("Porchlight Reference · Let in X/3")
- `screenshots/pose-locked-out-1440x900.png` (746 KB), 1440x900, pose-locked-out: escaped 2/3: pose=`pose-locked-out`, attempt=2, outcome=escaped, phase=victory, readout="Windows 22/22 · Seals 3/3", door marks spent=1, candles=5, result text visible=true ("Porchlight Reference · Escaped 2/3")
- `screenshots/lit-unfinished-1440x900.png` (745 KB), 1440x900, Lit_Unfinished_State at attempt 1: pose=`pose-shoes`, attempt=1, outcome=playing, phase=litUnfinished, readout="All windows lit · 1 seal open", door marks spent=0, candles=5, result text visible=false
