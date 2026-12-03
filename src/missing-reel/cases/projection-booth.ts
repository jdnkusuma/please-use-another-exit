// Case `projection-booth` (signature case). Data only; see design.md section E.
import type {
  BoothSceneState,
  CaseDefinition,
  Constraint,
  EvidenceModel,
  Fact,
  GlassParams,
} from '../types';

const fact = (id: string, observation: string, clause: string): Fact => ({ id, observation, clause });

const GLASS_CLOSED: GlassParams = {
  shelfCase: { lidDeg: 0, bulbInside: true },
  hands: { pose: 'none', t: 0 },
};
const GLASS_OPEN: GlassParams = {
  shelfCase: { lidDeg: 70, bulbInside: false },
  hands: { pose: 'none', t: 0 },
};

const GLASS_CLOSED_OBS = 'The shelf case is closed with its bulb inside and its paper band intact, seen in the housing glass.';
const GLASS_OPEN_OBS = 'The shelf case is open and empty with its paper band torn, seen in the housing glass.';
const GLASS_CLOSED_CLAUSE = 'the bulb in a shelf case with an intact paper band in the housing glass';
const GLASS_OPEN_CLAUSE = 'an empty shelf case with a torn paper band in the housing glass';
const SEAL_TORN_OBS = 'The paper seal hangs torn from the lamphouse door edge.';
const SEAL_TORN_CLAUSE = 'the paper seal torn and hanging';
const PACK_MEDIUM_OBS = 'The take-up reel holds a medium pack of film.';
const PACK_MEDIUM_CLAUSE = 'a medium film pack on the take-up reel';

const evidence: EvidenceModel = {
  thimble: {
    directFacts: [
      fact('thimble.seal-whole', 'The paper seal lies whole across the lamphouse door edge.', 'the paper seal whole across the door edge'),
      fact('thimble.door-closed', 'The lamphouse door is closed.', 'the lamphouse door closed'),
      fact('thimble.beam-on', 'The beam is lit.', 'the beam lit'),
      fact('thimble.pack-small', 'The take-up reel holds a small pack of film.', 'a small film pack on the take-up reel'),
      fact('thimble.bench-clear', 'The bench is clear.', 'the bench clear'),
    ],
    glassFacts: [fact('thimble.glass-case-closed-bulb', GLASS_CLOSED_OBS, GLASS_CLOSED_CLAUSE)],
  },
  lantern: {
    directFacts: [
      fact('lantern.seal-torn', SEAL_TORN_OBS, SEAL_TORN_CLAUSE),
      fact('lantern.pack-medium', PACK_MEDIUM_OBS, PACK_MEDIUM_CLAUSE),
      fact('lantern.door-wide', 'The lamphouse door stands wide open.', 'the lamphouse door wide open'),
      fact('lantern.beam-off', 'The beam is off.', 'the beam off'),
      fact('lantern.socket-bulb', 'A bulb base sits in the lamp socket.', 'a bulb base in the lamp socket'),
      fact('lantern.hex-key', 'A hex key lies on the bench.', 'a hex key on the bench'),
    ],
    glassFacts: [fact('lantern.glass-case-closed-bulb', GLASS_CLOSED_OBS, GLASS_CLOSED_CLAUSE)],
  },
  wheel: {
    directFacts: [
      fact('wheel.seal-torn', SEAL_TORN_OBS, SEAL_TORN_CLAUSE),
      fact('wheel.pack-medium', PACK_MEDIUM_OBS, PACK_MEDIUM_CLAUSE),
      fact('wheel.door-half', 'The lamphouse door stands half open.', 'the lamphouse door half open'),
      fact('wheel.beam-off', 'The beam is off.', 'the beam off'),
      fact('wheel.socket-bulb', 'A bulb base sits in the lamp socket.', 'a bulb base in the lamp socket'),
      fact('wheel.bench-clear', 'The bench is clear.', 'the bench clear'),
    ],
    glassFacts: [fact('wheel.glass-case-open-empty', GLASS_OPEN_OBS, GLASS_OPEN_CLAUSE)],
  },
  compass: {
    directFacts: [
      fact('compass.seal-torn', SEAL_TORN_OBS, SEAL_TORN_CLAUSE),
      fact('compass.pack-large', 'The take-up reel holds a large pack of film.', 'a large film pack on the take-up reel'),
      fact('compass.door-closed', 'The lamphouse door is closed.', 'the lamphouse door closed'),
      fact('compass.beam-on', 'The beam is lit.', 'the beam lit'),
      fact('compass.bench-clear', 'The bench is clear.', 'the bench clear'),
    ],
    glassFacts: [fact('compass.glass-case-open-empty', GLASS_OPEN_OBS, GLASS_OPEN_CLAUSE)],
  },
};

const SEAL_RULE = 'A torn seal does not mend';
const PACK_RULE = 'Film wound onto a take-up reel is not given back while the projector runs forward';

const constraints: Constraint[] = [
  {
    id: 'booth-seal-lantern', priority: 0, before: 'thimble', after: 'lantern',
    derivedFrom: ['thimble.seal-whole', 'lantern.seal-torn'], rule: SEAL_RULE, needsGlass: false,
  },
  {
    id: 'booth-seal-wheel', priority: 1, before: 'thimble', after: 'wheel',
    derivedFrom: ['thimble.seal-whole', 'wheel.seal-torn'], rule: SEAL_RULE, needsGlass: false,
  },
  {
    id: 'booth-pack-lantern', priority: 2, before: 'lantern', after: 'compass',
    derivedFrom: ['lantern.pack-medium', 'compass.pack-large'], rule: PACK_RULE, needsGlass: false,
  },
  {
    id: 'booth-pack-wheel', priority: 3, before: 'wheel', after: 'compass',
    derivedFrom: ['wheel.pack-medium', 'compass.pack-large'], rule: PACK_RULE, needsGlass: false,
  },
  {
    id: 'booth-glass-case', priority: 4, before: 'lantern', after: 'wheel',
    derivedFrom: ['lantern.glass-case-closed-bulb', 'wheel.glass-case-open-empty'],
    rule: 'A torn paper band cannot seal itself',
    needsGlass: true,
  },
];

const thimbleScene: BoothSceneState = {
  kind: 'projection-booth', doorDeg: 0, seal: 'whole', beam: true, packRadius: 0.28,
  socketBulb: false, hexKeyOnBench: false, glass: GLASS_CLOSED,
};
const lanternScene: BoothSceneState = {
  kind: 'projection-booth', doorDeg: 90, seal: 'torn', beam: false, packRadius: 0.55,
  socketBulb: true, hexKeyOnBench: true, glass: GLASS_CLOSED,
};
const wheelScene: BoothSceneState = {
  kind: 'projection-booth', doorDeg: 45, seal: 'torn', beam: false, packRadius: 0.55,
  socketBulb: true, hexKeyOnBench: false, glass: GLASS_OPEN,
};
const compassScene: BoothSceneState = {
  kind: 'projection-booth', doorDeg: 0, seal: 'torn', beam: true, packRadius: 0.9,
  socketBulb: true, hexKeyOnBench: false, glass: GLASS_OPEN,
};

const glassLine = (obs: string): string => `Seen in the housing glass: ${obs.replace(', seen in the housing glass.', '.')}`;

export const projectionBooth: CaseDefinition = {
  caseId: 'projection-booth',
  title: 'The Projection Booth',
  stamps: {
    wheel: { glyph: '\u25A0', spokenName: 'Wheel' },
    lantern: { glyph: '\u25B2', spokenName: 'Lantern' },
    compass: { glyph: '\u25C6', spokenName: 'Compass' },
    thimble: { glyph: '\u25CF', spokenName: 'Thimble' },
  },
  frameOrder: ['compass', 'wheel', 'lantern', 'thimble'],
  evidence,
  constraints,
  scenes: { thimble: thimbleScene, lantern: lanternScene, wheel: wheelScene, compass: compassScene },
  lowGlass: { thimble: GLASS_CLOSED, lantern: GLASS_CLOSED, wheel: GLASS_OPEN, compass: GLASS_OPEN },
  camera: {
    position: [0.24, 1.62, 3.25],
    target: [0.20, 1.38, -0.18],
    fov: 43,
    minHalfWidth: 0.52,
    evidenceRect: { x: 4, y: 6, w: 92, h: 88 },
  },
  accessibleDescription: {
    thimble:
      'The lamphouse door is closed. The paper seal lies whole across the door edge. The beam is lit. The take-up reel holds a small pack of film. The bench is clear. ' +
      glassLine(GLASS_CLOSED_OBS),
    lantern:
      'The lamphouse door stands wide open. The paper seal hangs torn from the door edge. The beam is off. The take-up reel holds a medium pack of film. A bulb base sits in the lamp socket. A hex key lies on the bench. ' +
      glassLine(GLASS_CLOSED_OBS),
    wheel:
      'The lamphouse door stands half open. The paper seal hangs torn from the door edge. The beam is off. The take-up reel holds a medium pack of film. A bulb base sits in the lamp socket. The bench is clear. ' +
      glassLine(GLASS_OPEN_OBS),
    compass:
      'The lamphouse door is closed. The paper seal hangs torn from the door edge. The beam is lit. The take-up reel holds a large pack of film. The bench is clear. ' +
      glassLine(GLASS_OPEN_OBS),
  },
  initialShuffle: ['wheel', 'compass', 'thimble', 'lantern'],
  solution: ['thimble', 'lantern', 'wheel', 'compass'],
  reveal: {
    holdMs: 400,
    beats: [
      { atMs: 0, durationMs: 500, event: 'Key light dims. The glass brightens, showing the closed case with its bulb.' },
      { atMs: 500, durationMs: 1000, event: 'Two pale hands rise in the glass, lift the lid and take the glowing bulb. No person in the direct view.' },
      { atMs: 1500, durationMs: 1000, event: 'The socket base glows amber and a bulb seats itself. In the glass the hands carry the bulb to a reflected socket and turn it home.' },
      { atMs: 2500, durationMs: 900, event: 'The door swings closed and the beam ignites. The hands withdraw. The lid stays up and the case stays empty.' },
    ],
    reducedMotionFinal: compassScene,
  },
  discovery: {
    id: 'scorch-mark',
    inspectFrame: 'compass',
    entries: [
      { id: 'scorch-mark', label: 'Scorch mark', observation: 'A dark scorch mark on the bench top.' },
      { id: 'reel-flange', label: 'Reel flange', observation: 'A brass flange on the take-up reel.' },
      { id: 'lens-barrel', label: 'Lens barrel', observation: 'A black lens barrel on the housing.' },
      { id: 'door-hinge', label: 'Door hinge', observation: 'A steel hinge on the lamphouse door.' },
      { id: 'bench-clamp', label: 'Bench clamp', observation: 'An iron clamp on the bench edge.' },
    ],
    // % of scene; each at least 44 px at 320 x 568 (13.75% x 7.75%), 8 px or more apart.
    hotspots: {
      'door-hinge': { x: 6, y: 12, w: 16, h: 10 },
      'reel-flange': { x: 62, y: 14, w: 16, h: 10 },
      'lens-barrel': { x: 12, y: 38, w: 16, h: 10 },
      'scorch-mark': { x: 72, y: 44, w: 16, h: 10 },
      'bench-clamp': { x: 44, y: 46, w: 16, h: 10 },
    },
  },
};
