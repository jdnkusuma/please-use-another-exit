// Lobby-leak props. `three` arrives as an argument (the adapter imports it dynamically), so importing this
// module is jsdom-safe. Water extent and ticket curl are geometry or mask changes, never the opacity of a fixed
// rectangle: the water decal is re-rasterised from `water.outline` on every apply, and the ticket is a plane whose
// vertices are morphed by `ticket.curl`.
//
// Floor space (metres): x right, z toward the camera. The brass seam is at z = 0. The floor plane covers
// FLOOR_MIN..FLOOR_MAX on both axes, so every outline in cases/lobby-leak.ts falls inside it.
import { sceneryTexture } from './set-walls';
import type * as ThreeNS from 'three';
import type { LobbySceneState } from '../types';

type Three = typeof ThreeNS;

export const FLOOR_MIN = -2.2;
export const FLOOR_MAX = 2.2;
export const FLOOR_SPAN = FLOOR_MAX - FLOOR_MIN;
export const MASK_SIZE = 512;
export const TILE_M = 0.45;

export const WATER_FILL = 'rgba(20, 45, 54, 0.46)';
export const WATER_RIM = 'rgba(171, 198, 185, 0.50)';

/** Floor-space (x, z) to mask pixel. Canvas top row is the far edge (z = FLOOR_MIN). */
export function floorToMask(x: number, z: number, size: number = MASK_SIZE): [number, number] {
  return [((x - FLOOR_MIN) / FLOOR_SPAN) * size, ((z - FLOOR_MIN) / FLOOR_SPAN) * size];
}

/**
 * Rasterises the water decal into a 2D context: polygon fill, dry ellipse subtracted, bright rim stroke.
 * Returns false (and leaves the canvas clear) when there is no water.
 */
export function rasteriseWaterMask(
  ctx: CanvasRenderingContext2D,
  state: Pick<LobbySceneState, 'water' | 'dry'> & { footprintRim?: number },
  size: number = MASK_SIZE,
): boolean {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, size, size);
  const pts = state.water.outline;
  if (pts.length < 3) return false;

  const tracePolygon = (): void => {
    ctx.beginPath();
    // Round each corner and break up the shoreline without moving the authored clue across a seam.
    for (let i = 0; i < pts.length; i++) {
      const a = pts[(i + pts.length - 1) % pts.length]!;
      const b = pts[i]!;
      const c = pts[(i + 1) % pts.length]!;
      for (let k = 0; k < 28; k++) {
        const t = k / 28, u = 1 - t;
        const x = .5 * u*u*(a[0]+b[0]) + 2*u*t*b[0] + .5*t*t*(b[0]+c[0]);
        const z = .5 * u*u*(a[1]+b[1]) + 2*u*t*b[1] + .5*t*t*(b[1]+c[1]);
        const phase = (i + t) * Math.PI * 2;
        const [px, py] = floorToMask(x + .018*Math.sin(phase*3), z + .012*Math.cos(phase*4), size);
        if (i === 0 && k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
    }
    ctx.closePath();
  };
  const traceDry = (): void => {
    const d = state.dry;
    if (!d) return;
    const [cx, cy] = floorToMask(d.cx, d.cz, size);
    const k = size / FLOOR_SPAN;
    ctx.beginPath();
    ctx.ellipse(cx, cy, d.rx * k, d.rz * k, 0, 0, Math.PI * 2);
  };

  ctx.fillStyle = WATER_FILL;
  tracePolygon();
  ctx.fill();

  if (state.dry) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000';
    traceDry();
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  ctx.strokeStyle = WATER_RIM;
  ctx.lineWidth = Math.max(1, size / 275);
  ctx.lineJoin = 'round';
  tracePolygon();
  ctx.stroke();
  if (state.dry) {
    traceDry();
    ctx.stroke();
    const rim = Math.max(0, Math.min(1, state.footprintRim ?? 0));
    if (rim > 0) {
      // Reveal beat: a wider, brighter line around the dry footprint.
      ctx.strokeStyle = `rgba(255, 255, 255, ${rim})`;
      ctx.lineWidth = Math.max(4, size / 56);
      traceDry();
      ctx.stroke();
    }
  }
  return true;
}

/** Vertical lift of a ticket vertex at (u, v) in 0..1 for a given curl 0..1. The far corner (1, 1) rises most. */
export function ticketCurlLift(u: number, v: number, curl: number): number {
  const d = Math.max(0, u + v - 1);
  return Math.max(0, Math.min(1, curl)) * 0.07 * d * d;
}

/** Writes the curl morph into a plane position attribute array (x, y, z triples laid out row by row). */
export function applyTicketCurl(positions: ArrayLike<number> & { [i: number]: number }, segments: number, curl: number): void {
  const n = segments + 1;
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      const i = (row * n + col) * 3;
      positions[i + 2] = ticketCurlLift(col / segments, 1 - row / segments, curl);
    }
  }
}

/** Draws a shoeprint into a w x h context, wiped in from heel (bottom) to toe (top) by `progress` 0..1. */
export function drawShoeprint(ctx: CanvasRenderingContext2D, w: number, h: number, progress: number): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const p = Math.max(0, Math.min(1, progress));
  if (p <= 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, h * (1 - p), w, h * p);
  ctx.clip();
  ctx.fillStyle = 'rgba(22, 43, 43, 0.97)';
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.3, w * 0.42, h * 0.27, 0, 0, Math.PI * 2); // sole and toe
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.8, w * 0.3, h * 0.15, 0, 0, Math.PI * 2); // heel
  ctx.fill();
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.strokeStyle = '#000';
  ctx.lineWidth = w * 0.041;
  for (let row = 0; row < 12; row++) {
    const y = h * (.065 + .079 * row);
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w*.50, y+h*.045); ctx.lineTo(w,y); ctx.stroke();
  }
  ctx.fillRect(w*.44, 0, w*.047, h);
  ctx.restore();
  ctx.strokeStyle = 'rgba(148, 171, 160, 0.46)'; // specular sheen
  ctx.lineWidth = Math.max(1, w / 24);
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.3, w * 0.42, h * 0.27, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export interface LobbyProps {
  /** Assigns every lobby parameter. Safe to call repeatedly with equal input. */
  apply(state: LobbySceneState): void;
  root: ThreeNS.Group;
}

function canvas2d(size: number, h: number = size): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null } {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d') };
}

export function buildLobbyProps(T: Three, redraw: () => void = () => {}): LobbyProps {
  const root = new T.Group();
  const std = (color: number, roughness = 0.85, metalness = 0) =>
    new T.MeshStandardMaterial({ color, roughness, metalness });

  // Tile floor: a 2 x 2 tile checker repeated across the plane.
  const tileTex = sceneryTexture(T, 'foyer-marble.jpg', redraw);
  tileTex.wrapS = tileTex.wrapT = T.RepeatWrapping;
  tileTex.repeat.set(16, 16);
  const floor = new T.Mesh(new T.PlaneGeometry(16,16), new T.MeshStandardMaterial({
    map:tileTex, color:0xaca49c, roughness:.29, metalness:.12, transparent:true, opacity:.88,
  }));
  floor.renderOrder = -2;
  floor.rotation.x = -Math.PI / 2;
  root.add(floor);

  // Brass seam across the tiles at z = 0.
  const seam = new T.Mesh(new T.BoxGeometry(FLOOR_SPAN, 0.012, 0.07), std(0xc79a3b, 0.3, 0.85));
  seam.position.set(0, 0.006, 0);
  root.add(seam);

  const decalMat = (map: ThreeNS.Texture) =>
    new T.MeshStandardMaterial({ map, transparent: true, roughness: 0.15, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });

  // Water decal: re-rasterised into a 512 x 512 canvas on every apply.
  const water = canvas2d(MASK_SIZE);
  const waterTex = new T.CanvasTexture(water.canvas);
  const waterMesh = new T.Mesh(new T.PlaneGeometry(FLOOR_SPAN, FLOOR_SPAN), decalMat(waterTex));
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = 0.014;
  const reflectedRoom = sceneryTexture(T, 'orpheum-foyer.jpg', redraw);
  reflectedRoom.mapping = T.EquirectangularReflectionMapping;
  waterMesh.material.envMap = reflectedRoom;
  waterMesh.material.envMapIntensity = .65;
  waterMesh.material.roughness = .11;
  waterMesh.material.metalness = .29;
  root.add(waterMesh);

  // Umbrella: canopy matching the dry ellipse, plus shaft.
  const umbrella = new T.Group();
  const canopy = new T.Mesh(new T.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshStandardMaterial({ color: 0x7a1f2b, roughness: 0.7, side: T.DoubleSide }));
  canopy.scale.set(0.55, 0.22, 0.34);
  // Eight stitched gores with visible ribs and a scalloped hem.
  const cloth = new T.SphereGeometry(1, 64, 16, 0, Math.PI*2, 0, Math.PI/2);
  const vertices = cloth.getAttribute('position');
  for (let i=0; i<vertices.count; i++) {
    const x=vertices.getX(i), z=vertices.getZ(i), y=vertices.getY(i);
    const scallop=(1-Math.cos(Math.atan2(z,x)*8))*.5;
    vertices.setY(i, y + scallop*.25*(1-y)**4);
  }
  cloth.computeVertexNormals();
  canopy.geometry.dispose(); canopy.geometry=cloth;
  umbrella.add(canopy);
  const piping = std(0x973f45, .88);
  for (let i=0; i<8; i++) {
    const a=i*Math.PI/4;
    const points=Array.from({length:13},(_,j)=>{
      const t=j*Math.PI/24;
      return new T.Vector3(.551*Math.sin(t)*Math.cos(a),.222*Math.cos(t),.341*Math.sin(t)*Math.sin(a));
    });
    umbrella.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),12,.004,5,false),piping));
  }
  const ferrule = new T.Mesh(new T.ConeGeometry(.018,.08,10),std(0x956738,.4,.45));
  ferrule.position.y=.25; umbrella.add(ferrule);
  const shaft = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 1, 8), std(0x2a2a2a, 0.4, 0.6));
  umbrella.add(shaft);
  root.add(umbrella);

  // Ticket: one plane, vertices morphed by curl.
  const SEG = 8;
  const ticketGeo = new T.PlaneGeometry(0.3, 0.14, SEG, SEG);
  const ticket = new T.Mesh(ticketGeo, new T.MeshStandardMaterial({ color: 0xe8d9a8, roughness: 0.9, side: T.DoubleSide }));
  const stock = canvas2d(384, 176);
  if (stock.ctx) {
    const c = stock.ctx;
    c.fillStyle='#e5bf87'; c.fillRect(0,0,384,176);
    c.strokeStyle='#79342e'; c.lineWidth=5; c.strokeRect(13,12,358,152);
    c.textAlign='center'; c.fillStyle='#5b2721'; c.font='bold 39px Georgia';
    c.fillText('ORPHEUM',155,70); c.font='22px monospace'; c.fillText('ADMIT ONE',156,115);
    c.setLineDash([5,6]); c.beginPath(); c.moveTo(301,0); c.lineTo(301,176); c.stroke();
    c.translate(334,91); c.rotate(-Math.PI/2); c.font='22px monospace'; c.fillText('CINEMA',0,0);
    ticket.material.map=new T.CanvasTexture(stock.canvas);
    ticket.material.map.colorSpace=T.SRGBColorSpace;
  }
  ticket.scale.setScalar(1.45);
  ticket.rotation.x = -Math.PI / 2;
  ticket.rotation.z = 0.35;
  ticket.position.set(0.95, 0.02, 1.25);
  root.add(ticket);

  // Ceiling drop above the dry patch.
  const drop = new T.Mesh(new T.SphereGeometry(0.035, 12, 10), new T.MeshStandardMaterial({ color: 0x9fd0ea, roughness: 0.05, metalness: 0.1 }));
  drop.scale.y = 1.4;
  root.add(drop);

  // Ripple ring on the floor at the print; scale carries the spread.
  const ripple = new T.Mesh(
    new T.RingGeometry(0.92, 1, 48),
    new T.MeshBasicMaterial({ color: 0xcfeaf7, transparent: true, opacity: 0.9, depthWrite: false, side: T.DoubleSide }),
  );
  ripple.rotation.x = -Math.PI / 2;
  ripple.visible = false;
  root.add(ripple);

  // Shoeprint decals (heel-to-toe wipe) and the second print.
  const printMesh = (tex: ThreeNS.Texture, x: number, z: number, rot: number) => {
    const m = new T.Mesh(new T.PlaneGeometry(0.24, 0.47), decalMat(tex));
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rot;
    m.position.set(x, 0.016, z);
    root.add(m);
    return m;
  };
  const print = canvas2d(128, 256);
  const printTex = new T.CanvasTexture(print.canvas);
  const printM = printMesh(printTex, 0.1, 1.0, 0);
  const second = canvas2d(128, 256);
  if (second.ctx) drawShoeprint(second.ctx, 128, 256, 1);
  const secondTex = new T.CanvasTexture(second.canvas);
  const secondM = printMesh(secondTex, -1.1, 1.35, 0.5);

  let previous: LobbySceneState | undefined;
  return {
    root,
    apply(s) {
      if (water.ctx && (previous?.water !== s.water || previous.dry !== s.dry || previous.footprintRim !== s.footprintRim)) {
        rasteriseWaterMask(water.ctx,s);
        waterTex.needsUpdate = true;
      }

      umbrella.visible = s.umbrella.present;
      if (s.umbrella.present) {
        const cx = s.dry?.cx ?? 0.1;
        const cz = s.dry?.cz ?? 1.0;
        umbrella.position.set(cx, s.umbrella.height, cz);
        shaft.scale.y = s.umbrella.height;
        shaft.position.y = -s.umbrella.height / 2;
      }

      if (previous?.ticket.curl !== s.ticket.curl) {
        const pos = ticketGeo.attributes.position as ThreeNS.BufferAttribute;
        applyTicketCurl(pos.array as unknown as number[], SEG, s.ticket.curl);
        pos.needsUpdate = true;
        ticketGeo.computeVertexNormals();
      }

      drop.visible = s.drop;
      const fall = Math.max(0, Math.min(1, s.dropFall ?? 0));
      drop.position.set(s.dry?.cx ?? 0.1, 1.9 - fall * 1.85, s.dry?.cz ?? 1.0);

      const spread = Math.max(0, Math.min(1, s.ripple ?? 0));
      ripple.visible = spread > 0;
      ripple.position.set(s.dry?.cx ?? 0.1, 0.02, s.dry?.cz ?? 1.0);
      ripple.scale.setScalar(0.08 + spread * 0.5);

      printM.visible = s.shoeprint !== null;
      if (s.shoeprint && print.ctx && previous?.shoeprint?.progress !== s.shoeprint.progress) {
        drawShoeprint(print.ctx, 128, 256, s.shoeprint.progress);
        printTex.needsUpdate = true;
      }
      secondM.visible = s.secondPrint;
      previous = s;
    },
  };
}
