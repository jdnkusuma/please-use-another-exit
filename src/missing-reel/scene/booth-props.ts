// Projection-booth props. Builds meshes into a scene and exposes `apply`, which
// assigns every booth parameter. `three` arrives as an argument (the adapter
// imports it dynamically), so importing this module is jsdom-safe.
//
// Layout (metres). The camera stands at about (0.2, 1.45, 2.4) looking down -z.
// Every prop sits within x -0.9..1.6 and z -1.0..0.6 so the narrowest aspect
// (half width 0.52 x distance) still frames it. The shelf case is on the wall
// behind the camera (z > 2.4) and is never built here; the housing glass panel
// shows it only as a reflection.
import type * as ThreeNS from 'three';
import { sceneryTexture } from './set-walls';
import type { GlassReflection } from './glass-reflection';
import { SEAL_WHOLE_COLOR, type BoothRenderParams } from './scene-state';

type Three = typeof ThreeNS;

export interface BoothProps {
  /** Assigns every booth parameter. Safe to call repeatedly with equal input. */
  apply(p: BoothRenderParams): void;
  /** Root of everything the booth owns (lights excluded). */
  root: ThreeNS.Group;
}

const FRONT_Z = -0.25; // front face of the lamphouse
const DOOR_W = 0.55;
const HINGE_X = 0.2;
const LENS_X = -0.58;
const LENS_Y = 1.3;

export function buildBoothProps(T: Three, glass?: GlassReflection, redraw: () => void = () => {}): BoothProps {
  const root = new T.Group();

  const std = (color: number, roughness = 0.85, metalness = 0) =>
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
  /** Cylinder whose axis points along +z. */
  const zCyl = (
    rTop: number, rBottom: number, len: number, mat: ThreeNS.Material,
    x: number, y: number, z: number, parent: ThreeNS.Object3D = root,
  ) => {
    const m = new T.Mesh(new T.CylinderGeometry(rTop, rBottom, len, 24), mat);
    m.rotation.x = Math.PI / 2;
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  const iron = std(0x3b3d42, 0.55, 0.5);
  const darkIron = std(0x24262a, 0.6, 0.4);
  const brass = std(0xb8893a, 0.35, 0.8);
  const steel = std(0xd0d3d8, 0.25, 0.9);
  const wood = std(0x473328, 0.78);
  const recessMat = std(0x0e0d0d, 1);

  // Enamel identification plates, cast-in vents and fasteners give the machine scale.
  const plate = (parent: ThreeNS.Object3D, text: string, width: number, height: number, x: number, y: number, z: number) => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#26342f';
    ctx.fillRect(0, 0, 512, 96);
    ctx.strokeStyle = '#c0a77a';
    ctx.lineWidth = 5;
    ctx.strokeRect(5, 5, 502, 86);
    ctx.fillStyle = '#e4d5b6';
    ctx.font = 'bold 48px Georgia';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 51, 470);
    const texture = new T.CanvasTexture(canvas);
    texture.colorSpace = T.SRGBColorSpace;
    const badge = new T.Mesh(new T.PlaneGeometry(width, height), new T.MeshBasicMaterial({map: texture}));
    badge.position.set(x, y, z);
    parent.add(badge);
  };

  const stock = document.createElement('canvas');
  stock.width = 512;
  stock.height = 256;
  const grain = stock.getContext('2d');
  if (grain) {
    grain.fillStyle = '#976f4e';
    grain.fillRect(0,0,512,256);
    for (let row = 0; row < 256; row++) {
      grain.strokeStyle = row % 3 ? 'rgba(31,17,9,.18)' : 'rgba(236,193,135,.32)';
      grain.beginPath();
      for (let x=0; x<=512; x+=8) {
        const y = row + 2.5*Math.sin(row*.05+x*.025) + 1.2*Math.cos(row*.035-x*.016);
        if (x === 0) grain.moveTo(x,y);
        else grain.lineTo(x,y);
      }
      grain.stroke();
    }
    wood.map = new T.CanvasTexture(stock);
    wood.map.colorSpace = T.SRGBColorSpace;
    wood.color.setHex(0xc2aa90);
  }
  const floorMap = sceneryTexture(T,'foyer-marble.jpg',redraw);
  floorMap.wrapS = floorMap.wrapT = T.RepeatWrapping;
  floorMap.repeat.set(8,8);
  const floorMat = std(0x77736b,.69);
  floorMat.map = floorMap;
  box(8, 0.1, 8, floorMat, 0, -0.05, 0);
  box(8, 4, 0.1, std(0x4a403a), 0, 2, -2); // back wall

  const cable = new T.CatmullRomCurve3([
    new T.Vector3(-.7,1.04,-.65), new T.Vector3(-.88,.69,-.69), new T.Vector3(-.91,.04,-.58),
    new T.Vector3(-1.27,.026,-.38), new T.Vector3(-1.4,.026,-.78), new T.Vector3(-1.25,.03,-1.35),
    new T.Vector3(-1.68,.08,-1.85), new T.Vector3(-1.69,.79,-1.86),
  ]);
  root.add(new T.Mesh(new T.TubeGeometry(cable,40,.018,7,false),darkIron));
  // Lamphouse on a pedestal.
  box(0.5, 0.9, 0.5, darkIron, -0.3, 0.45, -0.6); // pedestal
  box(1.0, 0.8, 0.7, iron, -0.3, 1.3, -0.6); // body
  box(0.55, 0.25, 0.4, darkIron, -0.3, 1.82, -0.6); // reflector hood
  const vent = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.3, 16), darkIron); // vent stack
  vent.position.set(-0.3, 2.05, -0.6);
  root.add(vent);
  for (const y of [1.05, 1.15]) box(0.7, 0.025, 0.02, darkIron, -0.3, y, FRONT_Z + 0.005); // front louvres

  plate(root, 'ORPHEUM  35', .48, .085, -.37, 1.62, FRONT_Z + .008);
  for (const x of [-.76, .155]) {
    for (const y of [.95, 1.65]) zCyl(.017,.017,.012, brass,x,y,FRONT_Z+.012);
  }
  for (let i = 0; i < 7; i++) {
    box(.24, .016, .02, darkIron, -.65, 1.51 - i * .022, FRONT_Z + .009);
  }

  // Lens barrel, glow disc and beam cone.
  zCyl(0.12, 0.12, 0.25, steel, LENS_X, LENS_Y, FRONT_Z + 0.125);
  const lensRing = new T.Mesh(new T.TorusGeometry(0.12, 0.015, 8, 24), brass);
  lensRing.position.set(LENS_X, LENS_Y, FRONT_Z + 0.25);
  root.add(lensRing);
  for (let i = 0; i < 5; i++) {
    zCyl(.127,.127,.012,i % 2 ? darkIron : brass, LENS_X,LENS_Y,FRONT_Z+.046+i*.039);
  }
  const glassLens = zCyl(.104,.104,.005,std(0x325056,.18,.25),LENS_X,LENS_Y,FRONT_Z+.252);
  glassLens.name = 'optical-glass';
  const glowMat = new T.MeshBasicMaterial({ color: 0xfff2b0 });
  const lensGlow = new T.Mesh(new T.CircleGeometry(0.1, 24), glowMat);
  lensGlow.position.set(LENS_X, LENS_Y, FRONT_Z + 0.255);
  root.add(lensGlow);
  const beamMat = new T.MeshBasicMaterial({
    color: 0xfff2b0, transparent: true, opacity: 0.22, side: T.DoubleSide, depthWrite: false,
  });
  const beam = new T.Mesh(new T.ConeGeometry(0.5, 1.6, 24, 1, true), beamMat);
  beam.rotation.x = -Math.PI / 2; // apex at the lens, opening toward +z
  beam.position.set(LENS_X, LENS_Y, FRONT_Z + 0.25 + 0.8);
  root.add(beam);

  // Door opening: dark recess, socket and bulb base.
  box(DOOR_W, 0.62, 0.01, recessMat, HINGE_X - DOOR_W / 2, 1.3, FRONT_Z - 0.003);
  zCyl(0.1, 0.1, 0.04, darkIron, HINGE_X - DOOR_W / 2, 1.3, FRONT_Z + 0.02); // socket
  const bulbMat = std(0xb8893a, 0.35, 0.8);
  const bulbBase = zCyl(0.06, 0.06, 0.08, bulbMat, HINGE_X - DOOR_W / 2, 1.3, FRONT_Z + 0.06);
  bulbBase.name = 'socket-bulb';

  // Hinged door. Positive rotation about y swings the free edge toward the camera.
  const doorPivot = new T.Group();
  doorPivot.position.set(HINGE_X, 1.3, FRONT_Z);
  root.add(doorPivot);
  box(DOOR_W, 0.66, 0.04, std(0x6f747b, 0.5, 0.5), -DOOR_W / 2, 0, 0.09, doorPivot);
  box(0.05, 0.12, 0.04, brass, -DOOR_W + 0.08, 0, 0.13, doorPivot); // handle
  for (const y of [-0.22, 0.22]) {
    const hinge = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 0.1, 12), brass);
    hinge.position.set(0, y, 0.05);
    doorPivot.add(hinge);
  }

  plate(doorPivot, 'LAMP ACCESS', .39, .068, -DOOR_W/2, .24, .112);
  for (let i = 0; i < 6; i++) {
    box(.27, .012, .012, darkIron, -.25, -.26 + i * .023, .112, doorPivot);
  }
  // Paper seal. Whole: one strip across the door edge. Torn: two scraps hanging,
  // one from the door, one from the body catch.
  const sealMat = std(SEAL_WHOLE_COLOR, 1);
  const catchX = HINGE_X - DOOR_W; // door free edge when closed
  box(0.06, 0.14, 0.11, darkIron, catchX - 0.04, 1.3, FRONT_Z + 0.055); // body catch
  const sealWhole = box(0.24, 0.07, 0.004, sealMat, catchX, 1.3, FRONT_Z + 0.115);
  const tornBody = box(0.09, 0.06, 0.004, sealMat, catchX - 0.07, 1.3, FRONT_Z + 0.115);
  tornBody.rotation.z = 0.15;
  const tornBodyTail = box(0.04, 0.14, 0.004, sealMat, catchX - 0.08, 1.2, FRONT_Z + 0.115);
  tornBodyTail.rotation.z = -0.1;
  const tornDoor = box(0.09, 0.06, 0.004, sealMat, -DOOR_W + 0.03, 0, 0.115, doorPivot);
  tornDoor.rotation.z = -0.15;
  const tornDoorTail = box(0.04, 0.18, 0.004, sealMat, -DOOR_W + 0.04, -0.12, 0.115, doorPivot);
  tornDoorTail.rotation.z = 0.12;
  const wholeSeal = [sealWhole];
  const tornSeal = [tornBody, tornBodyTail, tornDoor, tornDoorTail];

  // Take-up reel: spindle, hub, translucent flanges and a film pack scaled to radius.
  const reel = new T.Group();
  reel.position.set(1.05, 1.5, -0.7);
  root.add(reel);
  box(0.08, 0.9, 0.08, darkIron, 0, -0.55, -0.1, reel); // stand
  zCyl(0.04, 0.04, 0.45, steel, 0, 0, 0, reel); // spindle
  zCyl(0.08, 0.08, 0.16, darkIron, 0, 0, 0, reel); // hub
  const flangeMat = new T.MeshStandardMaterial({
    color: 0xb9bdc4, roughness: 0.4, metalness: 0.6, transparent: true, opacity: 0.09, depthWrite: false,
  });
  zCyl(0.5, 0.5, 0.012, flangeMat, 0, 0, 0.09, reel);
  zCyl(0.5, 0.5, 0.012, flangeMat, 0, 0, -0.09, reel);
  // Open metal reel flange with radial spokes. The film pack is visible between them.
  const rim = new T.Mesh(new T.TorusGeometry(.484,.018,8,56), steel);
  rim.position.z = .111;
  reel.add(rim);
  for (let i = 0; i < 6; i++) {
    const a = i*Math.PI/3;
    const spoke = box(.039,.412,.017,steel,-Math.sin(a)*.27,Math.cos(a)*.27,.112,reel);
    spoke.rotation.z = a;
  }
  zCyl(.083,.083,.025,brass,0,0,.128,reel);
  // Unit-radius pack in a group scaled in x/y only, so a pale rim stripe on the
  // face keeps the radius readable at every size.
  const packGroup = new T.Group();
  reel.add(packGroup);
  zCyl(1, 1, 0.16, std(0x2b1d15, 0.7), 0, 0, 0, packGroup);
  const packStripe = new T.Mesh(
    new T.RingGeometry(0.93, 1, 48),
    new T.MeshBasicMaterial({ color: 0xcdb48a, side: T.DoubleSide }),
  );
  packStripe.position.z = 0.082;
  packGroup.add(packStripe);

  // Bench with legs, and the hex key.
  box(1.6, 0.08, 0.6, wood, 0.3, 0.8, 0.2); // top
  for (const x of [-0.45, 1.05]) {
    for (const z of [-0.05, 0.45]) box(0.07, 0.76, 0.07, wood, x, 0.38, z);
  }
  const hexKey = new T.Group();
  hexKey.position.set(0.5, 0.86, 0.2);
  root.add(hexKey);
  box(0.28, 0.03, 0.03, steel, 0, 0, 0, hexKey);
  box(0.03, 0.03, 0.12, steel, 0.125, 0, 0.045, hexKey);

  // Housing glass: a brass frame around a plane that shows the authored reflection texture.
  const panel = new T.Group();
  panel.position.set(.74, 1.15, .18);
  panel.scale.set(.92,.67,.75);
  panel.rotation.y = -.13;
  root.add(panel);
  box(1.12, 0.92, 0.02, brass, 0, 0, -0.01, panel); // frame
  const glassMat = new T.MeshBasicMaterial(glass ? { map: glass.texture } : { color: 0x1c1c24 });
  const glassPlane = new T.Mesh(new T.PlaneGeometry(1, 0.8), glassMat);
  glassPlane.position.z = 0.002;
  panel.add(glassPlane);
  for (const x of [-.535,.535]) {
    for (const y of [-.43,.43]) zCyl(.018,.018,.014,steel,x,y,.012,panel);
  }
  plate(panel, 'SIGHT GLASS', .46, .056, 0, -.422, .013);
  for (const x of [-.42, .42]) box(.10, .12, .15, darkIron, x, -.48, -.06, panel);
  hexKey.position.set(-.04, .866, .39);

  return {
    root,
    apply(p) {
      doorPivot.rotation.y = p.doorRad;
      const whole = p.sealColor === SEAL_WHOLE_COLOR;
      sealMat.color.setHex(p.sealColor);
      for (const m of wholeSeal) m.visible = whole;
      for (const m of tornSeal) m.visible = !whole;
      beam.visible = p.beamVisible;
      lensGlow.visible = p.beamVisible;
      packGroup.scale.set(p.packRadius, p.packRadius, 1);
      bulbBase.visible = p.socketBulbVisible;
      // Socket glow: amber emissive on the bulb base (reveal only; 0 at rest).
      const bm = bulbMat as ThreeNS.MeshStandardMaterial;
      bm.emissive?.setHex(0xffa733);
      bm.emissiveIntensity = p.socketGlow;
      glassMat.color.setScalar(0.35 + 0.65 * p.glassBright);
      hexKey.visible = p.hexKeyVisible;
      glass?.update(p.glass); // one redraw per applyFrameState
    },
  };
}
