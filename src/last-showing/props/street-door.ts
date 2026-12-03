// Street_Door props for The Last Showing. `three` arrives as an argument, so
// importing this module needs no GPU and no legacy code.
//
// Layout (metres). The interior is +z, the street is -z, the camera looks down
// -z. The hinge sits at x = 0 and the leaf extends along +x to DOOR_WIDTH.
// A positive pivot rotation about y swings the free edge outward (toward -z)
// into the Brick_Stop, which is why the Door_Gap appears at the free edge.
// The hinge-pivot pattern (pivot at the hinge, leaf offset by half its width)
// is copied by hand from the legacy renderer, not imported.
import type * as ThreeNS from 'three';

type Three = typeof ThreeNS;

export const DOOR_WIDTH = 0.9;
export const DOOR_HEIGHT = 2.1;
const LEAF_THICKNESS = 0.05;
/** Resting Push_Bar travel limit in metres (Req 17.1 band is 20-40 mm). */
export const PUSH_BAR_MAX_TRAVEL = 0.03;

export type StreetDoorHitId = 'pushBar' | 'streetDoor' | 'latch';

export interface StreetDoorParams {
  /** Door pivot angle in radians, 0 = closed, positive swings outward. */
  doorAngle: number;
  /** Push_Bar depression in metres, clamped to [0, PUSH_BAR_MAX_TRAVEL]. */
  pushBarTravel: number;
  /** True once the Latch has released. */
  latchOpen: boolean;
  /** Exit_Sign emissive intensity. Defaults to lit. */
  exitSignIntensity?: number;
}

export interface StreetDoorProps {
  root: ThreeNS.Group;
  doorPivot: ThreeNS.Group;
  pushBarPivot: ThreeNS.Group;
  latchPivot: ThreeNS.Group;
  exitSign: ThreeNS.Mesh;
  brickStop: ThreeNS.Mesh;
  /** Invisible pick volumes, each a child of the pivot of the part it serves. */
  hitAreas: Record<StreetDoorHitId, ThreeNS.Mesh>;
  apply(p: StreetDoorParams): void;
  /** `?debug=hit`: draw Hit_Areas as wireframes. */
  setHitDebug(on: boolean): void;
  dispose(): void;
}

export function buildStreetDoor(T: Three): StreetDoorProps {
  const root = new T.Group();
  root.name = 'street-door';
  const textures: ThreeNS.Texture[] = [];

  const std = (color: number, roughness = 0.8, metalness = 0) =>
    new T.MeshStandardMaterial({ color, roughness, metalness });
  const box = (
    w: number, h: number, d: number, mat: ThreeNS.Material,
    x: number, y: number, z: number, parent: ThreeNS.Object3D = root,
  ) => {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  const paint = std(0x3a2c26, 0.7);
  const trim = std(0x2a2020, 0.6);
  const metal = std(0xb7b9bd, 0.3, 0.85);
  const brass = std(0xb8893a, 0.35, 0.8);
  paint.name = 'enamel';
  paint.color.setHex(0x9ca9a5);
  brass.name = 'brass';
  brass.color.setHex(0xe6d5ac);
  const brickMat = std(0x6e3b2c, 0.95);


  // Hinge pivot and leaf. Leaf is offset by half its width from the pivot.
  const doorPivot = new T.Group();
  doorPivot.name = 'door-pivot';
  doorPivot.position.set(0, 0, 0);
  root.add(doorPivot);
  const leaf = box(DOOR_WIDTH, DOOR_HEIGHT, LEAF_THICKNESS, paint, DOOR_WIDTH / 2, DOOR_HEIGHT / 2, 0, doorPivot);
  leaf.name = 'door-leaf';
  for (const x of [-.023,DOOR_WIDTH+.023]) box(.055,DOOR_HEIGHT+.04,.09,trim,x,DOOR_HEIGHT/2,.02);
  box(DOOR_WIDTH+.1,.07,.09,brass,DOOR_WIDTH/2,DOOR_HEIGHT+.012,.02);
  const glass = new T.MeshStandardMaterial({color:0x779597,roughness:.31,metalness:.3,emissive:0x385356,emissiveIntensity:.8});
  box(.29,.44,.018,brass,.45,1.70,.042,doorPivot);
  box(.255,.397,.018,glass,.45,1.70,.055,doorPivot);
  for (let n=0;n<6;n++) box(.008,.39,.008,trim,.35+n*.04,1.70,.072,doorPivot);
  box(DOOR_WIDTH - 0.12, 0.012, 0.012, trim, DOOR_WIDTH / 2, 0.55, LEAF_THICKNESS / 2 + 0.004, doorPivot);
  box(DOOR_WIDTH - 0.12, 0.012, 0.012, trim, DOOR_WIDTH / 2, 1.55, LEAF_THICKNESS / 2 + 0.004, doorPivot);
  box(DOOR_WIDTH - 0.1, 0.22, 0.01, brass, DOOR_WIDTH / 2, 0.14, LEAF_THICKNESS / 2 + 0.004, doorPivot); // kick plate
  for (const y of [0.3, 1.0, 1.8]) {
    const hinge = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.12, 12), brass);
    hinge.position.set(0, y, LEAF_THICKNESS / 2);
    doorPivot.add(hinge);
  }

  // Push_Bar: its own pivot, a child of the door so it travels with the leaf.
  const BAR_Y = 1.0;
  const BAR_REST_Z = LEAF_THICKNESS / 2 + 0.06;
  const pushBarPivot = new T.Group();
  pushBarPivot.name = 'push-bar-pivot';
  pushBarPivot.position.set(DOOR_WIDTH / 2, BAR_Y, BAR_REST_Z);
  doorPivot.add(pushBarPivot);
  const bar = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 0.7, 16), metal);
  bar.rotation.z = Math.PI / 2;
  pushBarPivot.add(bar);
  for (const x of [-0.3, 0.3]) {
    // Brackets stay on the leaf side of the pivot; they sit at local z behind the bar.
    box(0.05, 0.05, 0.06, metal, x, 0, -0.03, pushBarPivot);
  }

  // Latch: a thumb-turn on its own pivot plus a bolt that retracts when open.
  const LATCH_X = DOOR_WIDTH - 0.1;
  const LATCH_Y = 1.25;
  const latchPivot = new T.Group();
  latchPivot.name = 'latch-pivot';
  latchPivot.position.set(LATCH_X, LATCH_Y, LEAF_THICKNESS / 2 + 0.02);
  doorPivot.add(latchPivot);
  const latchPlate = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.01, 20), brass);
  latchPlate.rotation.x = Math.PI / 2;
  latchPivot.add(latchPlate);
  const latchLever = box(0.1, 0.022, 0.03, brass, 0, 0, 0.02, latchPivot);
  latchLever.name = 'latch-lever';
  const bolt = box(0.06, 0.03, 0.03, metal, DOOR_WIDTH - 0.01, LATCH_Y, 0, doorPivot);
  bolt.name = 'latch-bolt';
  const BOLT_CLOSED_X = DOOR_WIDTH + 0.005;
  const BOLT_OPEN_X = DOOR_WIDTH - 0.045;
  const LATCH_CLOSED_RAD = 0; // lever horizontal = locked
  const LATCH_OPEN_RAD = Math.PI / 2; // lever vertical = released

  // Brick_Stop: brickwork just outside the free edge, visible through the Door_Gap.
  const BRICK_FACE_Z = -0.115;
  const brickStop = box(0.9, DOOR_HEIGHT + 0.3, 0.3, brickMat, DOOR_WIDTH + 0.1, (DOOR_HEIGHT + 0.3) / 2, BRICK_FACE_Z - 0.15);
  brickStop.name = 'brick-stop';
  brickStop.userData.static = true;
  brickStop.visible = false;
  // Exit_Sign: emissive panel; the canvas is both color and emissive map.
  const signMat = new T.MeshStandardMaterial({ color: 0x222222, roughness: 0.5 });
  signMat.emissive.setHex(0xffffff);
  signMat.emissiveIntensity = 1;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0b0f0b';
    ctx.fillRect(0, 0, 256, 96);
    ctx.fillStyle = '#59ff7a';
    ctx.font = 'bold 72px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('EXIT', 128, 50);
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    textures.push(tex);
    signMat.map = tex;
    signMat.emissiveMap = tex;
  } else {
    signMat.color.setHex(0x59ff7a);
    signMat.emissive.setHex(0x59ff7a);
  }
  const exitSign = new T.Mesh(new T.BoxGeometry(0.55, 0.2, 0.06), signMat);
  exitSign.name = 'exit-sign';
  exitSign.position.set(DOOR_WIDTH / 2, DOOR_HEIGHT + 0.25, 0.08);
  root.add(exitSign);

  // Hit_Areas: invisible, larger than the visible part, children of the same pivot.
  const hitMat = new T.MeshBasicMaterial({ color: 0xff00ff, wireframe: true, transparent: true, opacity: 0.8 });
  const hit = (
    id: StreetDoorHitId, w: number, h: number, d: number,
    x: number, y: number, z: number, parent: ThreeNS.Object3D,
  ) => {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), hitMat);
    m.name = `hit-${id}`;
    m.position.set(x, y, z);
    m.visible = false;
    m.userData.hitArea = true;
    m.userData.interactable = id;
    parent.add(m);
    return m;
  };
  const hitAreas: Record<StreetDoorHitId, ThreeNS.Mesh> = {
    pushBar: hit('pushBar', 0.9, 0.3, 0.2, 0, 0, 0, pushBarPivot),
    streetDoor: hit('streetDoor', DOOR_WIDTH, DOOR_HEIGHT, 0.12, DOOR_WIDTH / 2, DOOR_HEIGHT / 2, 0.02, doorPivot),
    latch: hit('latch', 0.2, 0.2, 0.12, 0, 0, 0.03, latchPivot),
  };

  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

  return {
    root,
    doorPivot,
    pushBarPivot,
    latchPivot,
    exitSign,
    brickStop,
    hitAreas,
    apply(p) {
      doorPivot.rotation.y = p.doorAngle;
      pushBarPivot.position.z = BAR_REST_Z - clamp(p.pushBarTravel, 0, PUSH_BAR_MAX_TRAVEL);
      latchPivot.rotation.z = p.latchOpen ? LATCH_OPEN_RAD : LATCH_CLOSED_RAD;
      bolt.position.x = p.latchOpen ? BOLT_OPEN_X : BOLT_CLOSED_X;
      signMat.emissiveIntensity = p.exitSignIntensity ?? 1;
      glass.emissiveIntensity = p.latchOpen ? 2.6 : .65;
    },
    setHitDebug(on) {
      for (const m of Object.values(hitAreas)) m.visible = on;
    },
    dispose() {
      root.traverse((o) => {
        const mesh = o as ThreeNS.Mesh;
        mesh.geometry?.dispose();
      });
      for (const m of [paint, trim, metal, brass, brickMat, signMat, glass, hitMat]) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
