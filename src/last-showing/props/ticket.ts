// The Ticket prop. `three` arrives as an argument so importing this module is
// jsdom-safe and needs no GPU.
//
// Local frame (metres): the ticket lies in the XY plane, face toward +z, centred on
// its own group origin. The group is the Ticket's own pivot; the Hit_Area is a child of
// that group so it follows the ticket while it slides, flutters or is carried.
import type * as ThreeNS from 'three';

type Three = typeof ThreeNS;

export const TICKET_ID = 'ticket';

/** Authored geometry, exported so tests and the counter fit can read the same numbers. */
export const TICKET_SPEC = {
  width: 0.16,
  height: 0.08,
  thickness: 0.002,
  /** Leg length of the one clipped corner (top-right). */
  clip: 0.022,
  clipCorner: 'top-right' as const,
  /** Punched holes, centres relative to the ticket centre. Deliberately off-centre. */
  holes: [
    { x: -0.05, y: -0.022, r: 0.009 },
    { x: 0.03, y: -0.022, r: 0.009 },
  ] as const,
  /** Hit_Area box, well over 44 CSS px at 320 px width from the Counter_Station. */
  hitSize: { w: 0.22, h: 0.13, d: 0.04 },
  text: 'HOLD TO LIGHT',
} as const;

export interface TicketProps {
  /** The Ticket's own pivot. Move, rotate and animate this. */
  group: ThreeNS.Group;
  /** Invisible pick volume, a child of `group`. */
  hitArea: ThreeNS.Mesh;
  /** Face canvas, or null when no 2D context exists (jsdom without canvas). */
  canvas: HTMLCanvasElement | null;
  /** Frees geometries, materials and the texture this builder created. */
  dispose(): void;
}

/** Outline vertices, counter-clockwise, with the single clipped corner. */
export function ticketOutline(): Array<[number, number]> {
  const hw = TICKET_SPEC.width / 2;
  const hh = TICKET_SPEC.height / 2;
  const c = TICKET_SPEC.clip;
  return [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh - c],
    [hw - c, hh],
    [-hw, hh],
  ];
}

function drawFace(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { width: w, height: h, holes, text } = TICKET_SPEC;
  const cw = canvas.width;
  const ch = canvas.height;
  const px = (x: number) => ((x + w / 2) / w) * cw;
  const py = (y: number) => ((h / 2 - y) / h) * ch;
  const ps = cw / w;

  ctx.fillStyle = '#e9d9ae';
  ctx.fillRect(0, 0, cw, ch);
  ctx.strokeStyle = '#8a2f2a';
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, cw - 28, ch - 28);

  ctx.fillStyle = '#5a1f1b';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText(text, px(-0.01), py(0.012), cw * 0.72);

  // Ring around each punched hole so the holes read even before the light hits.
  ctx.strokeStyle = '#8a2f2a';
  ctx.lineWidth = 4;
  for (const hole of holes) {
    ctx.beginPath();
    ctx.arc(px(hole.x), py(hole.y), hole.r * ps + 6, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function buildTicket(T: Three, redraw: () => void = () => {}): TicketProps {
  const { width: w, height: h, thickness, holes, hitSize } = TICKET_SPEC;
  const group = new T.Group();
  group.name = 'Ticket';
  group.userData.interactableId = TICKET_ID;

  const outline = ticketOutline();
  const makeShape = () => {
    const shape = new T.Shape();
    outline.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
    shape.closePath();
    for (const hole of holes) {
      const path = new T.Path();
      path.absarc(hole.x, hole.y, hole.r, 0, Math.PI * 2, true);
      shape.holes.push(path);
    }
    return shape;
  };

  // Paper body: a thin extrusion with the same outline and holes.
  const bodyGeo = new T.ExtrudeGeometry(makeShape(), {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 16,
  });
  bodyGeo.translate(0, 0, -thickness);
  const bodyMat = new T.MeshStandardMaterial({ color: 0xe0cf9f, roughness: 0.9 });
  const body = new T.Mesh(bodyGeo, bodyMat);
  body.name = 'Ticket_Body';
  group.add(body);

  // Printed face: flat shape with UVs remapped to 0..1 across the ticket.
  const faceGeo = new T.ShapeGeometry(makeShape(), 16);
  const pos = faceGeo.getAttribute('position');
  const uv = faceGeo.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) + w / 2) / w, (pos.getY(i) + h / 2) / h);
  }
  uv.needsUpdate = true;

  let canvas: HTMLCanvasElement | null = null;
  let texture: ThreeNS.CanvasTexture | null = null;
  if (typeof document !== 'undefined') {
    canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 320;
    drawFace(canvas);
    texture = new T.CanvasTexture(canvas);
    texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    redraw();
  }
  const faceMat = new T.MeshStandardMaterial({
    color: texture ? 0xffffff : 0xe9d9ae,
    map: texture,
    roughness: 0.85,
  });
  const face = new T.Mesh(faceGeo, faceMat);
  face.name = 'Ticket_Face';
  face.position.z = 0.0005;
  group.add(face);

  // Generous invisible pick volume, same pivot as the visible mesh (Requirement 3.3).
  const hitGeo = new T.BoxGeometry(hitSize.w, hitSize.h, hitSize.d);
  const hitMat = new T.MeshBasicMaterial({ visible: false, wireframe: true, color: 0x00ff00 });
  const hitArea = new T.Mesh(hitGeo, hitMat);
  hitArea.name = 'Ticket_HitArea';
  hitArea.userData.hitArea = true;
  hitArea.userData.interactableId = TICKET_ID;
  group.add(hitArea);

  return {
    group,
    hitArea,
    canvas,
    dispose() {
      bodyGeo.dispose();
      bodyMat.dispose();
      faceGeo.dispose();
      faceMat.dispose();
      texture?.dispose();
      hitGeo.dispose();
      hitMat.dispose();
    },
  };
}
