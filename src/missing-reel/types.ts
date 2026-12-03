// Case, scene and runtime types for The Missing Reel.
// This module must not import from src/engine or src/rooms.

export type FrameId = string; // lowercase spoken name, e.g. 'thimble'
export type FactId = string; // e.g. 'ladder.waterline-past-seam'
export interface Stamp {
  glyph: string;
  spokenName: string; // 'Thimble'
}

export interface Fact {
  id: FactId;
  observation: string; // one sentence, observable fact about this one frame, no chronology words
  clause: string; // noun phrase used in feedback: "the waterline past the tile seam"
}

export interface EvidenceModel {
  // keyed by FrameId
  [frame: FrameId]: { directFacts: Fact[]; glassFacts: Fact[] };
}

export interface Constraint {
  id: string;
  priority: number; // 0 wins when several are violated
  before: FrameId;
  after: FrameId;
  derivedFrom: [FactId, FactId]; // [fact of `before`, fact of `after`]
  rule: string; // "A waterline does not retreat across a seam"
  needsGlass: boolean; // true when either fact is a glass fact
}

export interface CameraPose {
  // one pose per case, shared by every frame
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  minHalfWidth: number;
  evidenceRect: { x: number; y: number; w: number; h: number }; // % of free band
}

export interface InspectEntry {
  id: string;
  label: string;
  observation: string;
}

export interface OptionalDiscovery {
  id: string; // 'second-shoeprint' | 'scorch-mark'
  inspectFrame: FrameId; // frame shown in the inspector
  entries: InspectEntry[]; // 4 to 6, equal form, includes `id`
  hotspots: Record<string, { x: number; y: number; w: number; h: number }>; // % of scene
}

export interface RevealBeat {
  atMs: number;
  durationMs: number;
  event: string;
}

export interface RevealDefinition {
  holdMs: number; // per solved-order frame, >= 400
  beats: RevealBeat[]; // total with holds <= 5000
  reducedMotionFinal: SceneState;
}

export interface LobbySceneState {
  kind: 'lobby-leak';
  water: { outline: [number, number][] }; // floor-space metres (x, z); polygon
  dry: { kind: 'ellipse'; cx: number; cz: number; rx: number; rz: number } | null; // footprint mask
  umbrella: { present: boolean; height: number }; // canopy ellipse equals `dry` when present
  ticket: { curl: number }; // 0 flat .. 1 curled, drives a vertex morph
  drop: boolean; // ceiling drop mesh visible
  shoeprint: { progress: number } | null; // decal mask wipe 0..1 (reveal only)
  secondPrint: boolean; // discovery detail, `key` only
  // Reveal-only parameters (absent means the resting value):
  keyLight?: number; // key light intensity scale 0..1, default 1
  footprintRim?: number; // brightness of the dry footprint rim line 0..1, default 0
  dropFall?: number; // 0 at the ceiling stain .. 1 at the floor, default 0
  ripple?: number; // ripple ring spread 0..1, 0 or absent hides the ring
}

export interface GlassParams {
  shelfCase: { lidDeg: number; bulbInside: boolean }; // 0 closed, 70 open
  hands: { pose: 'none' | 'lift' | 'carry' | 'seat' | 'withdraw'; t: number };
}

export interface BoothSceneState {
  kind: 'projection-booth';
  doorDeg: number; // 0, 45, 90
  seal: 'whole' | 'torn';
  beam: boolean; // lens glow and light cone
  packRadius: number; // take-up film pack, fraction of flange: .28 .55 .9
  socketBulb: boolean; // bulb base seated (glass hidden by reflector hood)
  hexKeyOnBench: boolean;
  glass: GlassParams; // single source for the standard and low-quality paths
  // Reveal-only parameters (absent means the resting value):
  keyLight?: number; // key light intensity scale 0..1, default 1
  glassBright?: number; // housing glass brightness 0..1, default 1
  socketGlow?: number; // amber glow of the real socket 0..1, default 0
}

export type SceneState = LobbySceneState | BoothSceneState;

export interface CaseDefinition {
  caseId: 'lobby-leak' | 'projection-booth';
  title: string;
  stamps: Record<FrameId, Stamp>;
  frameOrder: FrameId[]; // authored array order (leak-checked)
  evidence: EvidenceModel;
  constraints: Constraint[];
  scenes: Record<FrameId, SceneState>; // geometry and mask parameters, not opacity
  lowGlass?: Record<FrameId, GlassParams>; // quality-tier equivalent (same facts)
  camera: CameraPose;
  accessibleDescription: Record<FrameId, string>;
  initialShuffle: FrameId[];
  solution: FrameId[];
  reveal: RevealDefinition;
  discovery: OptionalDiscovery;
}

export interface BenchState {
  phase: 'entry' | 'intro' | 'playing' | 'revealing' | 'solved' | 'inspecting';
  caseId: CaseDefinition['caseId'];
  mode: 'daily' | 'practice' | 'review';
  cut: FrameId[]; // length 4
  selected: FrameId; // frame the scene shows
  moveArmed: boolean; // Move_Control pressed
  pickup: { from: number; cutAtPickup: FrameId[] } | null;
  history: FrameId[][]; // bounded stack, capacity 50
  submittedCuts: number;
  feedback: null | { constraintId: string; cited: [FrameId, FrameId]; text: string };
  discoveryFound: boolean;
}

export interface ShareInput {
  caseId: string;
  cuts: number;
  discoveryFound: boolean;
}
