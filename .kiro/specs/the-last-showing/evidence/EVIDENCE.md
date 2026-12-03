# The Last Showing: Evidence Log

Three separate sections. Automated checks, device measurements and playtest observations are never mixed.
`PENDING` means not yet measured or observed. Nothing here may be estimated, simulated or invented.

---

## Automated_Checks

One row per check run, with command, date, commit hash and actual result. Rows are added by task 16.3.

| Command | Date | Commit hash | Result |
| --- | --- | --- | --- |
| (no checks recorded yet) | | | |

---

## Device_Measurements

Every field is `PENDING` until a person measures it on the named device. Requirement 19.6 forbids estimates.

### Desktop (60 s scripted playthrough, target median at least 60 fps)

| Field | Value |
| --- | --- |
| Device model | PENDING |
| Operating system and version | PENDING |
| Browser and version | PENDING |
| Screen size | PENDING |
| Device pixel ratio | PENDING |
| Quality_Tier | PENDING |
| Median fps | PENDING |
| 5th-percentile fps | PENDING |
| Longest frame | PENDING |
| Draw-call count | PENDING |
| Triangle count | PENDING |
| Build commit hash | PENDING |

### Phone (60 s scripted playthrough, target median at least 30 fps)

| Field | Value |
| --- | --- |
| Device model | PENDING |
| Operating system and version | PENDING |
| Browser and version | PENDING |
| Screen size | PENDING |
| Device pixel ratio | PENDING |
| Quality_Tier | PENDING |
| Median fps | PENDING |
| 5th-percentile fps | PENDING |
| Longest frame | PENDING |
| Draw-call count | PENDING |
| Triangle count | PENDING |
| Build commit hash | PENDING |

### Input latency on the phone (first pointer-down to first changed frame)

| Interaction | Latency |
| --- | --- |
| Push_Bar | PENDING |
| Drawer | PENDING |
| Carriage drag | PENDING |

---

## Playtest_Observations

Every criterion is `PENDING` until a person has actually been observed (Requirements 22.3, 22.4, 22.13).
No participants, quotes, times or outcomes are recorded until observed.

### First-time players (at least 5, no explanation of controls)

Criteria to record per player:

| Criterion | Result |
| --- | --- |
| Can say what they want to do at the opening shot | PENDING |
| Tries the door | PENDING |
| Follows the ticket to the lamp | PENDING |
| Can explain why they are moving the projector | PENDING |
| Total time | PENDING |
| Count of visible hesitations over 10 s | PENDING |
| Where the hesitations occurred | PENDING |

### Required complete escapes

| Criterion | Result |
| --- | --- |
| One complete escape on a narrow portrait screen | PENDING |
| One complete escape with sound muted | PENDING |
| One complete escape with Reduced_Motion active | PENDING |

### M2 playtest (task 11.1)

| Criterion | Result |
| --- | --- |
| At least one person, no explanation, tries the projector slide and focus interaction | PENDING |

### Deployment smoke check (task 19.1)

| Criterion | Result |
| --- | --- |
| `index.html`, `last-showing.html` and `src/legacy/three-door.html` each load after deploy | PENDING |

---

## Assets

Reused images in `public/scenery/` (Requirement 18.7). Sizes are file sizes, 1 KB = 1024 bytes. The total of new image assets must be at most 1.5 MB (Requirement 18.8).

| File | Size (KB) | Status |
| --- | --- | --- |
| `public/scenery/foyer-marble.jpg` | 281.1 | Reused |
| `public/scenery/orpheum-foyer.jpg` | 715.0 | Reused |
| `public/scenery/projection-wall.jpg` | 497.3 | Reused |

New images added by Last_Showing (add one row each with its size in KB):

| File | Size (KB) |
| --- | --- |
| (none recorded yet) | |
