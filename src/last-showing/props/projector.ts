// Projector props for The Last Showing. `three` arrives as an argument, so
// importing this module needs no GPU and no legacy code.
//
// One factory builds the whole Projector (Req 9.11): a fixed base with the
// Spindle, Reel and Projector_Switch, a Projector_Track, and a carriage that
// slides along the track carrying the lens, the beam, the Focus_Collar and the
// Projected_Doorway. The Real_Doorframe is fixed on the wall (Req 10.1).
//
// Layout (metres, local to `root`). The camera looks down -z. The track runs
// along x at z = 0, the wall is at z = -WALL_DISTANCE. Carriage position is in
// millimetres on the track, the same unit as `NIGHT_ONE.track`.
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type * as ThreeNS from 'three';
import { NIGHT_ONE } from '../config/night-one';

type Three = typeof ThreeNS;

// Ids match the constants in core/room-controller.ts (INTERACTABLE_IDS).
export const SPINDLE_INTERACTABLE_ID = 'spindle';
export const SWITCH_INTERACTABLE_ID = 'projectorSwitch';
export const TRACK_LEFT_INTERACTABLE_ID = 'trackLeft';
export const TRACK_RIGHT_INTERACTABLE_ID = 'trackRight';
export const CARRIAGE_INTERACTABLE_ID = 'carriage';
export const COLLAR_INTERACTABLE_ID = 'collar';
export const COLLAR_LEFT_INTERACTABLE_ID = 'collarLeft';
export const COLLAR_RIGHT_INTERACTABLE_ID = 'collarRight';

export type ProjectorHitId =
  | 'spindle'
  | 'projectorSwitch'
  | 'trackLeft'
  | 'trackRight'
  | 'carriage'
  | 'collar'
  | 'collarLeft'
  | 'collarRight';

/** World metres per track millimetre. Full travel is 0.96 m, 48 percent of a 2.0 m wide view. */
export const METRES_PER_MM = 0.0016;
/** Full carriage travel in metres; under 60 percent of the 320 px viewport width (Req 10.4). */
export const TRACK_LENGTH_M = (NIGHT_ONE.track.max - NIGHT_ONE.track.min) * METRES_PER_MM;
/** Local x of the track start (track mm = min). */
export const TRACK_X0 = -0.38;
export const WALL_DISTANCE = 1.2;
const TRACK_Y = 0.9;
const LENS_Y = 0.12;

export interface ProjectorParams {
  /** Motor speed 0..1. The beam and Projected_Doorway show only at exactly 1. */
  motorSpeed: number;
  /** Reel rotation about the Spindle axis, radians. */
  reelAngle: number;
  /** Projector_Switch state. */
  switchOn: boolean;
  /** Carriage position in track millimetres. */
  carriagePos: number;
  /** Focus_Collar angle in degrees. */
  collarAngleDeg: number;
  /** True while a Reel sits on the Spindle. */
  reelSeated: boolean;
  /** Alignment_Error within tolerance: edge glow on. */
  aligned: boolean;
  /** Focus_Error within tolerance: doorway fully sharp, collar marker lit. */
  focused: boolean;
  /** Doorway blur 0..1 from `blurAmount(focusError)`. Defaults to 0. */
  blurAmount?: number;
}

export interface ProjectorProps {
  root: ThreeNS.Group;
  spindlePivot: ThreeNS.Group;
  reelPivot: ThreeNS.Group;
  switchPivot: ThreeNS.Group;
  trackPivot: ThreeNS.Group;
  carriage: ThreeNS.Group;
  collarPivot: ThreeNS.Group;
  lens: ThreeNS.Mesh;
  beam: ThreeNS.Mesh;
  projectedDoorway: ThreeNS.Group;
  realDoorframe: ThreeNS.Group;
  /** Invisible pick volumes, each a child of the pivot of the part it serves. */
  hitAreas: Record<ProjectorHitId, ThreeNS.Mesh>;
  /** Local x of a track millimetre value. */
  trackX(mm: number): number;
  apply(p: ProjectorParams): void;
  /** `?debug=hit`: draw Hit_Areas as wireframes. */
  setHitDebug(on: boolean): void;
  dispose(): void;
}

export function buildProjector(T: Three, track = NIGHT_ONE.track): ProjectorProps {
  const root = new T.Group();
  root.name = 'projector';
  const geometries: ThreeNS.BufferGeometry[] = [];
  const materials: ThreeNS.Material[] = [];

  const geo = <G extends ThreeNS.BufferGeometry>(g: G): G => {
    geometries.push(g);
    return g;
  };
  const std = (color: number, roughness = 0.7, metalness = 0) => {
    const m = new T.MeshStandardMaterial({ color, roughness, metalness });
    materials.push(m);
    return m;
  };
  const basic = (color: number, opacity = 1, additive = false) => {
    const m = new T.MeshBasicMaterial({
      color,
      transparent: opacity < 1 || additive,
      opacity,
      depthWrite: !(opacity < 1 || additive),
      side: T.DoubleSide,
    });
    if (additive) m.blending = T.AdditiveBlending;
    materials.push(m);
    return m;
  };
  const box = (
    w: number, h: number, d: number, mat: ThreeNS.Material,
    x: number, y: number, z: number, parent: ThreeNS.Object3D,
  ) => {
    const radius = Math.min(w,h,d)*.13;
    const shape = radius >= .012 ? new RoundedBoxGeometry(w,h,d,2,radius) : new T.BoxGeometry(w,h,d);
    const m = new T.Mesh(geo(shape), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  /** Rectangular outline of four bars, centred on the group origin, facing +z. */
  const outline = (w: number, h: number, t: number, mat: ThreeNS.Material, depth = 0.01) => {
    const g = new T.Group();
    box(w + t, t, depth, mat, 0, h / 2, 0, g);
    box(w + t, t, depth, mat, 0, -h / 2, 0, g);
    box(t, h + t, depth, mat, -w / 2, 0, 0, g);
    box(t, h + t, depth, mat, w / 2, 0, 0, g);
    return g;
  };

  // Lacquered enamel, aged brass and bare steel.
  const body = std(0x343c38, 0.5, 0.3);
  const bodyLight = std(0x514e47, 0.4, 0.4);
  const brass = std(0xb39869, 0.35, 0.3);
  body.name = 'enamel';
  body.color.setHex(0xb8c2bc);
  bodyLight.name = 'enamel';
  bodyLight.color.setHex(0xdcd7bd);
  brass.name = 'brass';
  brass.color.setHex(0xffe6bc);
  const rimLight = std(0xf3ecd6, 0.5, 0);
  const rail = std(0x2a2f38, 0.6, 0.3);
  const reelMat = std(0xeef0f5, 0.4, 0.3);
  const reelDark = std(0x101216, 0.8, 0);

  const lensGlass = new T.MeshStandardMaterial({
    color: 0x9fd0ff, roughness: 0.1, metalness: 0.2,
    emissive: new T.Color(0x3a6ea5), emissiveIntensity: 0.2,
  });
  materials.push(lensGlass);
  const switchRed = std(0x923f30, 0.4, 0.1);
  const switchGreen = std(0x59815d, 0.4, 0.1);
  const padMat = std(0x786341, 0.5, 0.1);
  const arrowMat = basic(0x141010);
  // Projector_Track: a dark rail with bright edges, tick marks and arrows.
  const trackPivot = new T.Group();
  trackPivot.name = 'projector-track';
  trackPivot.position.set(TRACK_X0 + TRACK_LENGTH_M / 2, TRACK_Y, 0);
  root.add(trackPivot);
  box(TRACK_LENGTH_M + 0.2, 0.07, 0.14, rail, 0, 0, 0, trackPivot);
  box(TRACK_LENGTH_M + 0.2, 0.014, 0.014, rimLight, 0, 0.04, 0.075, trackPivot);
  box(TRACK_LENGTH_M + 0.2, 0.014, 0.014, rimLight, 0, -0.04, 0.075, trackPivot);
  for (let i = 0; i <= 10; i++) {
    box(0.012, 0.05, 0.014, rimLight, -TRACK_LENGTH_M / 2 + (TRACK_LENGTH_M * i) / 10, -0.08, 0.075, trackPivot);
  }

  // Enamelled equipment bench, with the mechanical controls bolted to its fascia.
  box(2.05,.13,.55,bodyLight,-.22,.47,0,root);
  for (const x of [-1.13,.69]) {
    box(.085,.68,.40,body,x,.12,0,root);
    box(.06,.38,.10,brass,x,.69,0,root);
  }
  // Fixed base on the left: Spindle, Reel, Projector_Switch.
  const baseX = TRACK_X0 - 0.4;
  const base = new T.Group();
  base.name = 'projector-base';
  base.position.set(baseX, TRACK_Y, 0);
  root.add(base);
  box(0.5, 0.54, 0.22, body, 0, 0.14, -0.02, base);
  box(0.5, 0.02, 0.22, bodyLight, 0, -0.14, -0.02, base);

  // Fixed take-up reel above the gate. Its twin, unwound spindle receives the archive reel.
  const reelArm = box(.067,.60,.08,bodyLight,.08,.54,-.06,base);
  reelArm.rotation.z=-.42;
  const takeup = new T.Group();
  takeup.position.set(.19,.79,-.04);
  base.add(takeup);
  const wheel = new T.Mesh(geo(new T.TorusGeometry(.19,.021,8,48)),brass);
  takeup.add(wheel);
  for (let i=0;i<3;i++) {
    const spoke=box(.34,.019,.025,brass,0,0,0,takeup);
    spoke.rotation.z=i*Math.PI/3;
  }
  for(let i=0;i<7;i++) box(.013,.115,.012,rail,-.20+i*.027,.04,.099,base);
  // Rolled flanges and a dark film pack read as separate surfaces as the wheel turns.
  const rearFlange = new T.Mesh(wheel.geometry,bodyLight);
  rearFlange.position.z = -.044; takeup.add(rearFlange);
  const filmPack = new T.Mesh(geo(new T.CylinderGeometry(.118,.118,.041,28)),reelDark);
  filmPack.rotation.x = Math.PI/2; filmPack.position.z = -.022; takeup.add(filmPack);
  const bearing = new T.Mesh(geo(new T.CylinderGeometry(.031,.039,.062,16)),brass);
  bearing.rotation.x = Math.PI/2; takeup.add(bearing);
  const spindlePivot = new T.Group();
  spindlePivot.name = 'spindle-pivot';
  spindlePivot.position.set(0, 0.28, 0.1);
  base.add(spindlePivot);
  const spindle = new T.Mesh(geo(new T.CylinderGeometry(0.035, 0.035, 0.12, 16)), brass);
  spindle.rotation.x = Math.PI / 2;
  spindle.position.z = 0.03;
  spindlePivot.add(spindle);

  // Reel: its own spin pivot at the Spindle axis (Req 9.9).
  const reelPivot = new T.Group();
  reelPivot.name = 'reel-pivot';
  reelPivot.position.set(0, 0, 0.09);
  spindlePivot.add(reelPivot);
  const disc = new T.Mesh(geo(new T.CylinderGeometry(0.2, 0.2, 0.03, 32)), reelMat);
  disc.rotation.x = Math.PI / 2;
  reelPivot.add(disc);

  const hubMesh = new T.Mesh(geo(new T.CylinderGeometry(0.05, 0.05, 0.04, 16)), brass);
  hubMesh.rotation.x = Math.PI / 2;
  reelPivot.add(hubMesh);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const hole = new T.Mesh(geo(new T.CylinderGeometry(0.036, 0.036, 0.034, 16)), reelDark);
    hole.rotation.x = Math.PI / 2;
    hole.position.set(Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0);
    reelPivot.add(hole);
  }
  reelPivot.visible = false;

  // Projector_Switch: a plate with a lever that flips, red off, green on.
  const switchPivot = new T.Group();
  switchPivot.name = 'projector-switch-pivot';
  switchPivot.position.set(0.1, -0.02, 0.1);
  base.add(switchPivot);
  box(0.15, 0.13, 0.02, bodyLight, 0, 0, -0.01, switchPivot);
  const lever = box(0.045, 0.13, 0.04, switchRed, 0, 0.05, 0.03, switchPivot);
  lever.name = 'switch-lever';
  const SWITCH_ON_RAD = 0.5;
  const SWITCH_OFF_RAD = -0.5;

  // Carriage: slides along the track; carries lens, beam, Focus_Collar and doorway.
  const carriage = new T.Group();
  carriage.name = 'projector-carriage';
  carriage.position.set(TRACK_X0, TRACK_Y, 0);
  root.add(carriage);
  box(0.58, 0.32, 0.2, body, 0, 0.17, 0, carriage);
  box(0.6, 0.02, 0.22, bodyLight, 0, 0.01, 0, carriage);
  // Grip bars on the left half: grab here to drag the carriage along the track.
  for (let i = 0; i < 3; i++) box(0.025, 0.2, 0.02, brass, -0.2 + i * 0.06, 0.17, 0.105, carriage);

  const lens = new T.Mesh(geo(new T.CylinderGeometry(0.05, 0.05, 0.1, 24)), lensGlass);
  lens.name = 'projector-lens';
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0, LENS_Y + 0.05, -0.15);
  carriage.add(lens);

  // Focus_Collar: a big dial on the camera-facing side of the carriage with a fixed index mark.
  const DIAL_X = 0.13;
  const DIAL_Y = 0.17;
  const DIAL_Z = 0.12;
  const DIAL_R = 0.12;
  const bezel = new T.Mesh(geo(new T.CylinderGeometry(DIAL_R + 0.035, DIAL_R + 0.035, 0.03, 32)), reelDark);
  bezel.rotation.x = Math.PI / 2;
  bezel.position.set(DIAL_X, DIAL_Y, DIAL_Z - 0.01);
  carriage.add(bezel);
  box(0.035, 0.05, 0.04, switchRed, DIAL_X, DIAL_Y + DIAL_R + 0.055, DIAL_Z + 0.01, carriage);
  const collarPivot = new T.Group();
  collarPivot.name = 'focus-collar-pivot';
  collarPivot.position.set(DIAL_X, DIAL_Y, DIAL_Z);
  carriage.add(collarPivot);
  const ring = new T.Mesh(geo(new T.CylinderGeometry(DIAL_R, DIAL_R, 0.04, 32)), brass);
  ring.rotation.x = Math.PI / 2;
  collarPivot.add(ring);
  const markMat = basic(0x101216);
  const markLitMat = basic(0x1aff6a);
  const marker = box(0.04, 0.09, 0.03, markMat, 0, DIAL_R - 0.05, 0.03, collarPivot);
  const tickMat = basic(0x101216);
  for (let i = 1; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const t = box(0.014, 0.04, 0.03, tickMat, Math.sin(a) * (DIAL_R - 0.025), Math.cos(a) * (DIAL_R - 0.025), 0.022, collarPivot);
    t.rotation.z = -a;
  }
  // Focus ring pads sit on the fixed base so the carriage never hides the wall target.
  const padY = -0.33;
  const arrow = (dir: -1 | 1) => {
    const m = new T.Mesh(geo(new T.ConeGeometry(0.07, 0.12, 3)), arrowMat);
    m.rotation.z = dir < 0 ? Math.PI / 2 : -Math.PI / 2;
    m.position.set(dir * 0.13, padY, 0.15);
    base.add(m);
  };
  box(0.25, 0.25, 0.04, padMat, -0.13, padY, 0.12, base);
  box(0.25, 0.25, 0.04, padMat, 0.13, padY, 0.12, base);
  arrow(-1);
  arrow(1);

  // Projected_Doorway: sharp outline, blur ghosts, soft fill, aligned edge glow.
  const DW = 0.5;
  const DH = 0.9;
  const DOOR_CENTER_Y = 0.85; // relative to carriage so the doorway sits on the wall at 1.45 m
  const projectedDoorway = new T.Group();
  projectedDoorway.name = 'projected-doorway';
  projectedDoorway.position.set(0, DOOR_CENTER_Y, -WALL_DISTANCE + 0.03);
  carriage.add(projectedDoorway);
  const sharpMat = basic(0xfff2c0, 1);
  const ghostMats = [0, 1, 2, 3].map(() => basic(0xfff2c0, 0));
  const fillMat = basic(0xffe9a8, 0.25);
  const glowMat = basic(0xffd9a4, 0.9, true);
  const sharpFrame = outline(DW, DH, 0.05, sharpMat);
  const ghosts = ghostMats.map((m) => outline(DW, DH, 0.05, m));
  const glowFrame = outline(DW + 0.06, DH + 0.06, 0.09, glowMat, 0.005);
  glowFrame.position.z = -0.005;
  const fill = new T.Mesh(geo(new T.PlaneGeometry(DW, DH)), fillMat);
  fill.position.z = -0.01;
  projectedDoorway.add(fill, ...ghosts, sharpFrame, glowFrame);
  glowFrame.visible = false;

  // Beam: translucent frustum from the lens to the doorway.
  const beamLength = WALL_DISTANCE - 0.2;
  const beamMat = basic(0xfff2c0, 0.16, true);
  const beam = new T.Mesh(geo(new T.CylinderGeometry(DH / 2, 0.05, beamLength, 24, 1, true)), beamMat);
  beam.name = 'projector-beam';
  beam.rotation.x = -Math.PI / 2;
  beam.position.set(0, LENS_Y + 0.05, -0.2 - beamLength / 2);
  beam.scale.set(DW / DH, 1, 1);
  carriage.add(beam);
  beam.visible = false;
  projectedDoorway.visible = false;

  // Projection wall: a pale panel behind the target so the frame and the light read against it.
  const wallPanel = new T.Mesh(geo(new T.PlaneGeometry(1.9, 1.8)), basic(0x8a8076, 1));
  // (parented to the Real_Doorframe group below so both hide together away from this station)

  // Real_Doorframe: fixed on the wall at the aligned position, dark recess and bright rim.
  const realDoorframe = new T.Group();
  realDoorframe.name = 'real-doorframe';
  const alignedX = TRACK_X0 + (track.alignedAt - track.min) * METRES_PER_MM;
  realDoorframe.position.set(alignedX, TRACK_Y + DOOR_CENTER_Y, -WALL_DISTANCE);
  root.add(realDoorframe);
  wallPanel.position.set(TRACK_X0 + TRACK_LENGTH_M / 2 - alignedX, 0, -0.01);
  realDoorframe.add(wallPanel);
  const recess = new T.Mesh(geo(new T.PlaneGeometry(DW, DH)), basic(0x050506, 1));
  recess.position.z = 0.001;
  realDoorframe.add(recess);
  const frameDark = outline(DW + 0.08, DH + 0.08, 0.1, basic(0x050506, 1), 0.04);
  frameDark.position.z = 0.02;
  realDoorframe.add(frameDark);
  const rimMat = basic(0xf3ecd6, 1);
  const rimAlignedMat = basic(0xffd9a4, 1);
  const frameRim = outline(DW, DH, 0.04, rimMat, 0.02);
  frameRim.position.z = 0.045;
  realDoorframe.add(frameRim);
  const frameRimAligned = outline(DW, DH, 0.07, rimAlignedMat, 0.02);
  frameRimAligned.position.z = 0.05;
  frameRimAligned.visible = false;
  realDoorframe.add(frameRimAligned);

  // Hit_Areas: invisible, generous, children of the pivot of the part they serve.
  const hitMat = new T.MeshBasicMaterial({ color: 0xff00ff, wireframe: true, transparent: true, opacity: 0.8 });
  materials.push(hitMat);
  const hit = (
    id: ProjectorHitId, interactableId: string, w: number, h: number, d: number,
    x: number, y: number, z: number, parent: ThreeNS.Object3D,
  ) => {
    const m = new T.Mesh(geo(new T.BoxGeometry(w, h, d)), hitMat);
    m.name = `hit-${id}`;
    m.position.set(x, y, z);
    m.visible = false;
    m.userData.hitArea = true;
    m.userData.interactableId = interactableId;
    parent.add(m);
    return m;
  };
  const half = TRACK_LENGTH_M / 2;
  // Sizes in metres; the projector is drawn about 160 px per metre at 360 px width, so 0.28 m is
  // at least 44 CSS px once the room scene scale is applied.
  const hitAreas: Record<ProjectorHitId, ThreeNS.Mesh> = {
    spindle: hit('spindle', SPINDLE_INTERACTABLE_ID, 0.3, 0.34, 0.2, 0, 0, 0.05, spindlePivot),
    projectorSwitch: hit('projectorSwitch', SWITCH_INTERACTABLE_ID, 0.26, 0.26, 0.12, 0, 0, 0.03, switchPivot),
    trackLeft: hit('trackLeft', TRACK_LEFT_INTERACTABLE_ID, half, 0.3, 0.14, -half / 2, 0, 0, trackPivot),
    trackRight: hit('trackRight', TRACK_RIGHT_INTERACTABLE_ID, half, 0.3, 0.14, half / 2, 0, 0, trackPivot),
    carriage: hit('carriage', CARRIAGE_INTERACTABLE_ID, 0.32, 0.32, 0.3, -0.07, 0.17, 0, carriage),
    collar: hit('collar', COLLAR_INTERACTABLE_ID, 0.22, 0.28, 0.08, 0, 0, 0, collarPivot),
    // Pads on the base turn the ring.
    collarLeft: hit('collarLeft', COLLAR_LEFT_INTERACTABLE_ID, 0.28, 0.28, 0.06, -0.14, padY, 0.16, base),
    collarRight: hit('collarRight', COLLAR_RIGHT_INTERACTABLE_ID, 0.28, 0.28, 0.06, 0.14, padY, 0.16, base),
  };

  const clamp01 = (v: number) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));
  const trackX = (mm: number) => TRACK_X0 + (mm - NIGHT_ONE.track.min) * METRES_PER_MM;
  const GHOST_SPREAD = 0.2;

  const apply = (p: ProjectorParams) => {
    reelPivot.visible = p.reelSeated;
    takeup.rotation.z = reelPivot.rotation.z = p.reelAngle;
    switchPivot.rotation.z = p.switchOn ? SWITCH_ON_RAD : SWITCH_OFF_RAD;
    lever.material = p.switchOn ? switchGreen : switchRed;
    const minMm = NIGHT_ONE.track.min;
    const maxMm = NIGHT_ONE.track.max;
    carriage.position.x = trackX(Math.min(maxMm, Math.max(minMm, p.carriagePos)));
    collarPivot.rotation.z = -(p.collarAngleDeg * Math.PI) / 180;
    marker.material = p.focused ? markLitMat : markMat;

    const lit = p.motorSpeed === 1;
    projectedDoorway.visible = lit;
    beam.visible = lit;
    const blur = lit ? clamp01(p.blurAmount ?? 0) : 0;
    // Blurry: the sharp outline fades and four ghost copies spread apart. Sharp: one bright outline.
    sharpMat.opacity = 1 - 0.8 * blur;
    sharpMat.transparent = true;
    sharpMat.color.setHex(p.focused ? 0xe8fff0 : 0xfff2c0);
    const offs: Array<[number, number]> = [[1, 0.7], [-1, -0.7], [-0.7, 1], [0.7, -1]];
    ghosts.forEach((g, i) => {
      ghostMats[i]!.opacity = 0.55 * blur;
      g.position.set(offs[i]![0] * GHOST_SPREAD * blur, offs[i]![1] * GHOST_SPREAD * blur * 0.6, 0);
    });
    fillMat.opacity = 0.25 * (1 - 0.8 * blur);
    glowFrame.visible = lit && p.aligned;
    frameRimAligned.visible = lit && p.aligned;

  };

  return {
    root,
    spindlePivot,
    reelPivot,
    switchPivot,
    trackPivot,
    carriage,
    collarPivot,
    lens,
    beam,
    projectedDoorway,
    realDoorframe,
    hitAreas,
    trackX,
    apply,
    setHitDebug(on) {
      for (const m of Object.values(hitAreas)) m.visible = on;
    },
    dispose() {
  
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
