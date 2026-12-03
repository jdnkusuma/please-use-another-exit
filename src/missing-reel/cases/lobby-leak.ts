// Case `lobby-leak` (tutorial case). Data only; see design.md section D.
import type { CaseDefinition, Constraint, EvidenceModel, Fact, LobbySceneState } from '../types';

const fact = (id: string, observation: string, clause: string): Fact => ({ id, observation, clause });

const TICKET_CURLED_OBS = 'The ticket has a corner curled upward.';
const TICKET_CURLED_CLAUSE = 'the ticket corner curled upward';
const UMBRELLA_OBS = 'An open umbrella hangs over the floor patch.';
const UMBRELLA_CLAUSE = 'an open umbrella over the patch';
const NO_UMBRELLA_OBS = 'No umbrella is in view.';
const NO_UMBRELLA_CLAUSE = 'no umbrella in view';

const evidence: EvidenceModel = {
  comet: {
    directFacts: [
      fact('comet.floor-dry', 'The tile floor is dry and carries no waterline.', 'a dry floor with no waterline'),
      fact('comet.ticket-flat', 'The ticket lies flat on the floor.', 'the ticket lying flat'),
      fact('comet.drop', 'A water drop hangs from the ceiling stain above the floor patch.', 'a drop hanging from the ceiling stain'),
      fact('comet.no-umbrella', NO_UMBRELLA_OBS, NO_UMBRELLA_CLAUSE),
    ],
    glassFacts: [],
  },
  anchor: {
    directFacts: [
      fact('anchor.ticket-curled', TICKET_CURLED_OBS, TICKET_CURLED_CLAUSE),
      fact('anchor.umbrella', UMBRELLA_OBS, UMBRELLA_CLAUSE),
      fact('anchor.waterline-short', 'The waterline stops short of the tile seam.', 'the waterline short of the tile seam'),
      fact('anchor.drop', 'A water drop hangs from the ceiling stain above the umbrella.', 'a drop hanging from the ceiling stain'),
      fact('anchor.dry-canopy', 'The floor under the umbrella canopy is dry.', 'a dry floor under the canopy'),
    ],
    glassFacts: [],
  },
  ladder: {
    directFacts: [
      fact('ladder.umbrella', UMBRELLA_OBS, UMBRELLA_CLAUSE),
      fact('ladder.waterline-past', 'The waterline lies past the tile seam, one tile row beyond it.', 'the waterline past the tile seam'),
      fact('ladder.dry-canopy', 'The floor under the umbrella canopy is dry.', 'a dry floor under the canopy'),
      fact('ladder.ticket-curled', TICKET_CURLED_OBS, TICKET_CURLED_CLAUSE),
    ],
    glassFacts: [],
  },
  key: {
    directFacts: [
      fact('key.no-umbrella', NO_UMBRELLA_OBS, NO_UMBRELLA_CLAUSE),
      fact('key.waterline-deep', 'The waterline lies past the tile seam, three tile rows beyond it.', 'the waterline three tile rows past the seam'),
      fact('key.dry-footprint', 'A dry patch with a rounded canopy-shaped outline marks the wet floor.', 'a dry patch shaped like a canopy'),
      fact('key.ticket-curled', TICKET_CURLED_OBS, TICKET_CURLED_CLAUSE),
    ],
    glassFacts: [],
  },
};

const constraints: Constraint[] = [
  {
    id: 'lobby-seam', priority: 0, before: 'anchor', after: 'ladder',
    derivedFrom: ['anchor.waterline-short', 'ladder.waterline-past'],
    rule: 'A waterline does not retreat across a seam', needsGlass: false,
  },
  {
    id: 'lobby-ticket', priority: 1, before: 'comet', after: 'anchor',
    derivedFrom: ['comet.ticket-flat', 'anchor.ticket-curled'],
    rule: 'A ticket curled by water does not flatten itself', needsGlass: false,
  },
  {
    id: 'lobby-extent', priority: 2, before: 'ladder', after: 'key',
    derivedFrom: ['ladder.waterline-past', 'key.waterline-deep'],
    rule: 'A waterline does not retreat across tile rows', needsGlass: false,
  },
  {
    id: 'lobby-dry', priority: 3, before: 'comet', after: 'key',
    derivedFrom: ['comet.floor-dry', 'key.waterline-deep'],
    rule: 'A floor does not shed a waterline once water has spread across it', needsGlass: false,
  },
];

// Floor space metres (x, z). The seam is at z = 0; the camera is on the positive z side.
const DRY = { kind: 'ellipse' as const, cx: 0.1, cz: 1.0, rx: 0.55, rz: 0.34 };

const cometScene: LobbySceneState = {
  kind: 'lobby-leak',
  water: { outline: [] },
  dry: null,
  umbrella: { present: false, height: 0 },
  ticket: { curl: 0 },
  drop: true,
  shoeprint: null,
  secondPrint: false,
};
// Minimum z 0.30: stops 0.30 m short of the seam.
const anchorScene: LobbySceneState = {
  kind: 'lobby-leak',
  water: { outline: [[-1.5, 1.9], [-1.5, 1.1], [-1.0, 0.55], [-0.3, 0.3], [0.5, 0.38], [1.2, 0.6], [1.6, 1.1], [1.6, 1.9]] },
  dry: DRY,
  umbrella: { present: true, height: 1.35 },
  ticket: { curl: 0.8 },
  drop: true,
  shoeprint: null,
  secondPrint: false,
};
// Minimum z -0.45: one tile row past the seam.
const ladderScene: LobbySceneState = {
  kind: 'lobby-leak',
  water: { outline: [[-1.7, 1.9], [-1.7, 0.4], [-1.1, -0.3], [-0.2, -0.45], [0.8, -0.35], [1.4, 0.1], [1.7, 0.7], [1.7, 1.9]] },
  dry: DRY,
  umbrella: { present: true, height: 1.35 },
  ticket: { curl: 0.8 },
  drop: false,
  shoeprint: null,
  secondPrint: false,
};
// Minimum z -1.25: three tile rows past the seam.
const keyScene: LobbySceneState = {
  kind: 'lobby-leak',
  water: { outline: [[-1.8, 1.9], [-1.8, -0.2], [-1.4, -0.9], [-0.6, -1.15], [0.3, -1.25], [1.1, -1.0], [1.6, -0.5], [1.8, 0.2], [1.8, 1.9]] },
  dry: DRY,
  umbrella: { present: false, height: 0 },
  ticket: { curl: 0.8 },
  drop: false,
  shoeprint: null,
  secondPrint: true,
};

const SECOND_PRINT_OBS = 'A faint wet print beside the umbrella stand.';

export const lobbyLeak: CaseDefinition = {
  caseId: 'lobby-leak',
  title: 'The Lobby Leak',
  stamps: {
    anchor: { glyph: '\u25B3', spokenName: 'Anchor' },
    comet: { glyph: '\u25CB', spokenName: 'Comet' },
    key: { glyph: '\u25C7', spokenName: 'Key' },
    ladder: { glyph: '\u25A1', spokenName: 'Ladder' },
  },
  frameOrder: ['key', 'comet', 'ladder', 'anchor'],
  evidence,
  constraints,
  scenes: { comet: cometScene, anchor: anchorScene, ladder: ladderScene, key: keyScene },
  camera: {
    position: [0.12, 1.69, 4.85],
    target: [0, 0.66, -0.5],
    fov: 43,
    minHalfWidth: 0.40,
    evidenceRect: { x: 4, y: 6, w: 92, h: 88 },
  },
  accessibleDescription: {
    comet:
      'The tile floor is dry and carries no waterline. The ticket lies flat on the floor. A water drop hangs from the ceiling stain above the floor patch. No umbrella is in view.',
    anchor:
      'An open umbrella hangs over the floor patch. The ticket has a corner curled upward. The waterline stops short of the tile seam. A water drop hangs from the ceiling stain above the umbrella. The floor under the umbrella canopy is dry.',
    ladder:
      'An open umbrella hangs over the floor patch. The waterline lies past the tile seam, one tile row beyond it. The floor under the umbrella canopy is dry. The ticket has a corner curled upward.',
    key:
      'No umbrella is in view. The waterline lies past the tile seam, three tile rows beyond it. A dry patch with a rounded canopy-shaped outline marks the wet floor. The ticket has a corner curled upward.',
  },
  initialShuffle: ['ladder', 'key', 'anchor', 'comet'],
  solution: ['comet', 'anchor', 'ladder', 'key'],
  reveal: {
    holdMs: 400,
    beats: [
      { atMs: 0, durationMs: 600, event: 'Key light drops to 40 percent. The dry canopy footprint gets a bright rim line.' },
      { atMs: 600, durationMs: 1600, event: 'A wet shoeprint forms inside the dry footprint from heel to toe, with a specular sheen. The room stays empty.' },
      { atMs: 2200, durationMs: 1000, event: 'A drop falls from the ceiling stain into the print and a ripple ring spreads. Hold.' },
    ],
    reducedMotionFinal: { ...keyScene, drop: true, shoeprint: { progress: 1 }, secondPrint: false, keyLight: 0.4, footprintRim: 1, ripple: 1 },
  },
  discovery: {
    id: 'second-shoeprint',
    inspectFrame: 'key',
    entries: [
      { id: 'second-shoeprint', label: 'Second print', observation: SECOND_PRINT_OBS },
      { id: 'ceiling-stain', label: 'Ceiling stain', observation: 'A damp stain on the ceiling above the floor patch.' },
      { id: 'brass-seam', label: 'Brass seam', observation: 'A brass strip across the tile floor.' },
      { id: 'umbrella-stand', label: 'Umbrella stand', observation: 'An empty umbrella stand at the left edge.' },
      { id: 'ticket', label: 'Ticket', observation: 'A paper ticket on the floor near the patch.' },
    ],
    // % of scene; each at least 44 px at 320 x 568 (13.75% x 7.75%), 8 px or more apart.
    hotspots: {
      'umbrella-stand': { x: 6, y: 46, w: 16, h: 10 },
      'second-shoeprint': { x: 28, y: 46, w: 16, h: 10 },
      'ceiling-stain': { x: 40, y: 10, w: 16, h: 10 },
      'brass-seam': { x: 64, y: 28, w: 16, h: 10 },
      ticket: { x: 70, y: 46, w: 16, h: 10 },
    },
  },
};
