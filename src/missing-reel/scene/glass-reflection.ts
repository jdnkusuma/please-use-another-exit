// Housing-glass reflection (design E5). One GlassParams object per frame feeds both paths:
//   standard: 256 x 256 WebGLRenderTarget + a small authored reflection scene, rendered once per update()
//   low:      the same params drawn to a 256 x 256 2D canvas used as a CanvasTexture (no render target)
// `three` is passed in as an argument, so importing this module is jsdom-safe. All layout and drawing math is
// pure (2D context passed in) and shared by both paths, so they carry the same facts.
import type * as ThreeNS from 'three';
import type { GlassParams } from '../types';

type Three = typeof ThreeNS;

export const GLASS_TEX_SIZE = 256;
/** Tint laid over the reflection. Held to 20 percent so the bulb keeps its contrast. */
export const GLASS_TINT_ALPHA = 0.2;
export const GLASS_TINT_RGB: readonly [number, number, number] = [40, 60, 90];
/** Smallest on-screen bulb disc diameter the design allows (CSS px). */
export const MIN_BULB_DIAMETER_PX = 12;
/** Narrowest on-screen glass width the layout is budgeted for (CSS px, 320 px phone). */
export const MIN_GLASS_WIDTH_PX = 100;

export const COLORS = {
  velvet: 0x120a0c,
  wall: 0x2a2226,
  shelf: 0x6b5236,
  caseBody: 0x8a6a42,
  lid: 0xbcd4e6,
  bulb: 0xffb830,
  bulbHalo: 0xffe08a,
  hand: 0xe8dccb,
} as const;

const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

/** Layout in texture pixels, y down. */
export interface GlassLayout {
  shelf: { x: number; y: number; w: number; h: number };
  body: { x: number; y: number; w: number; h: number };
  hinge: { x: number; y: number };
  lidLength: number;
  lidThickness: number;
  lidDeg: number;
  bulb: { x: number; y: number; r: number } | null;
  hands: { x: number; y: number; r: number }[];
  carriedBulb: { x: number; y: number; r: number } | null;
  paperBand: { x: number; y: number; w: number; h: number }[];
}

const BODY = { x: 54, y: 140, w: 148, h: 60 };
const BULB_R = 20; // 40 texture px across, about 15.6 px at the 100 px minimum glass width

// Palm and four bent fingers in wrist-local coordinates.
export const HAND_PROFILE = [
 [-.57,2.15],[-.56,.68],[-.85,.12],[-1.11,-.45],[-1.02,-.63],[-.80,-.58],[-.38,-.17],
 [-.46,-1.02],[-.32,-1.42],[-.13,-1.45],[-.13,-.82],[-.02,-.50],[-.02,-1.38],
 [.16,-1.65],[.34,-1.57],[.23,-1.08],[.29,-.63],[.45,-1.27],[.67,-1.42],
 [.79,-1.26],[.60,-.82],[.56,-.38],[.83,-.88],[1.02,-.87],[1.03,-.70],
 [.76,-.13],[.65,.42],[.38,.77],[.53,2.15],
] as const;

export function clampLid(deg: number): number {
  return Math.min(70, Math.max(0, Number.isFinite(deg) ? deg : 0));
}

/** Where the two reflected hands are for a pose at progress t (0..1). */
export function handsLayout(pose: GlassParams['hands']['pose'], t: number): { x: number; y: number; r: number }[] {
  const k = Math.min(1, Math.max(0, Number.isFinite(t) ? t : 0));
  const lerp = (a: number, b: number) => a + (b - a) * k;
  const hingeX = BODY.x + BODY.w;
  const r = 13;
  switch (pose) {
    case 'lift': // fingers at the lid's free end, drawing it upward
      return [{ x: lerp(BODY.x - 16, BODY.x - 8), y: lerp(BODY.y - 4, BODY.y - 60), r }];
    case 'carry': // two hands carry the bulb up and away
      return [
        { x: lerp(110, 150), y: lerp(150, 90), r },
        { x: lerp(154, 194), y: lerp(150, 90), r },
      ];
    case 'seat': // hands move toward the reflected socket at the top right
      return [
        { x: lerp(150, 214), y: lerp(90, 44), r },
        { x: lerp(194, 234), y: lerp(90, 56), r },
      ];
    case 'withdraw':
      return [
        { x: lerp(214, hingeX + 40), y: lerp(44, 8), r },
        { x: lerp(234, hingeX + 50), y: lerp(56, 8), r },
      ];
    default:
      return [];
  }
}

export function computeGlassLayout(params: GlassParams): GlassLayout {
  const lidDeg = clampLid(params.shelfCase.lidDeg);
  const bulbVisible = params.shelfCase.bulbInside && params.hands.pose !== 'carry' && params.hands.pose !== 'seat';
  const hands = handsLayout(params.hands.pose, params.hands.t);
  const carrying = params.hands.pose === 'carry' || params.hands.pose === 'seat';
  const carriedBulb = carrying && hands.length === 2
    ? { x: (hands[0]!.x + hands[1]!.x) / 2, y: (hands[0]!.y + hands[1]!.y) / 2 - 9, r: 15 }
    : null;
  const paperBand = lidDeg === 0 && params.shelfCase.bulbInside
    ? [{ x: 75, y: 130, w: 22, h: 36 }]
    : [{ x: 75, y: 151, w: 22, h: 15 }, { x: 61, y: 142, w: 12, h: 8 }];
  return {
    shelf: { x: 0, y: 200, w: GLASS_TEX_SIZE, h: 18 },
    body: { ...BODY },
    hinge: { x: BODY.x + BODY.w, y: BODY.y },
    lidLength: BODY.w,
    lidThickness: 8,
    lidDeg,
    bulb: bulbVisible ? { x: BODY.x + BODY.w / 2, y: BODY.y + BODY.h / 2, r: BULB_R } : null,
    hands, carriedBulb, paperBand,
  };
}

/** Bulb disc diameter on screen when the glass is `glassWidthPx` wide. */
export function bulbDiameterOnScreen(layout: GlassLayout, glassWidthPx: number): number {
  return layout.bulb ? ((layout.bulb.r * 2) / GLASS_TEX_SIZE) * glassWidthPx : 0;
}

/** Draws the reflection with a 2D context (low path, and the reference for the standard scene). */
export function drawGlassParams(ctx: CanvasRenderingContext2D, params: GlassParams, backdrop?: HTMLCanvasElement): void {
  const L = computeGlassLayout(params);
  ctx.save();
  ctx.fillStyle = hex(COLORS.wall);
  ctx.fillRect(0, 0, GLASS_TEX_SIZE, GLASS_TEX_SIZE);
  if (backdrop) ctx.drawImage(backdrop,0,0);
  ctx.fillStyle = hex(COLORS.shelf);
  ctx.fillRect(L.shelf.x, L.shelf.y, L.shelf.w, L.shelf.h);

  // Case: wooden body with dark velvet inside.
  ctx.fillStyle = hex(COLORS.caseBody);
  ctx.fillRect(L.body.x, L.body.y, L.body.w, L.body.h);
  ctx.fillStyle = hex(COLORS.velvet);
  ctx.fillRect(L.body.x + 6, L.body.y + 6, L.body.w - 12, L.body.h - 12);

  const light = L.bulb ?? L.carriedBulb;
  if (light) {
    ctx.fillStyle = hex(COLORS.bulbHalo);
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(light.x, light.y, light.r * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = hex(COLORS.bulb);
    ctx.beginPath();
    ctx.arc(light.x, light.y, light.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Clear lid, hinged at the right edge, free end lifting up and to the left.
  ctx.save();
  ctx.translate(L.hinge.x, L.hinge.y);
  ctx.rotate((L.lidDeg * Math.PI) / 180); // y-down canvas: free end at -x lifts with a positive angle
  ctx.fillStyle = hex(COLORS.lid);
  ctx.globalAlpha = 0.45;
  ctx.fillRect(-L.lidLength, -L.lidThickness, L.lidLength, L.lidThickness);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = hex(COLORS.lid);
  ctx.lineWidth = 2;
  ctx.strokeRect(-L.lidLength, -L.lidThickness, L.lidLength, L.lidThickness);
  ctx.restore();

  ctx.fillStyle = '#d4bd91';
  for (const band of L.paperBand) ctx.fillRect(band.x, band.y, band.w, band.h);
  ctx.fillStyle = hex(COLORS.hand);
  L.hands.forEach((hand, side) => {
    ctx.beginPath();
    HAND_PROFILE.forEach(([dx,dy], i) => {
      const x = hand.x + (side ? -dx : dx) * hand.r;
      const y = hand.y + dy * hand.r;
      if (i === 0) ctx.moveTo(x,y);
      else ctx.lineTo(x,y);
    });
    ctx.closePath();
    ctx.fill();
  });

  // 20 percent tint over everything.
  const [r, g, b] = GLASS_TINT_RGB;
  ctx.fillStyle = `rgba(${r},${g},${b},${GLASS_TINT_ALPHA})`;
  ctx.fillRect(0, 0, GLASS_TEX_SIZE, GLASS_TEX_SIZE);
  ctx.restore();
}

export type GlassTier = 'standard' | 'low';

export interface GlassReflection {
  readonly tier: GlassTier;
  readonly texture: ThreeNS.Texture;
  /** Redraws the reflection from one GlassParams object. Call once per applyFrameState / reveal step. */
  setBackdrop(image: HTMLImageElement): void;
  update(params: GlassParams): void;
  dispose(): void;
}

/** Photograph the opposite bank of equipment into the glass, leaving the lamp case legible. */
function reflectedWall(image: HTMLImageElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = GLASS_TEX_SIZE;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const size = Math.min(image.naturalWidth*.55, image.naturalHeight);
    ctx.save();
    ctx.translate(GLASS_TEX_SIZE,0);
    ctx.scale(-1,1);
    ctx.drawImage(image,0,0,size,size,0,0,GLASS_TEX_SIZE,GLASS_TEX_SIZE);
    ctx.restore();
    ctx.fillStyle = 'rgba(13,22,23,.35)';
    ctx.fillRect(0,0,GLASS_TEX_SIZE,GLASS_TEX_SIZE);
  }
  return canvas;
}

/** Low tier: 2D canvas texture, no render target. */
export function createLowGlass(T: Three): GlassReflection {
  const canvas = document.createElement('canvas');
  canvas.width = GLASS_TEX_SIZE;
  canvas.height = GLASS_TEX_SIZE;
  const ctx = canvas.getContext('2d'); // null under jsdom: textures stay blank, nothing throws
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  let backdrop: HTMLCanvasElement | undefined;
  return {
    tier: 'low',
    setBackdrop(image) { backdrop = reflectedWall(image); },
    texture,
    update(params) {
      if (!ctx) return;
      drawGlassParams(ctx, params, backdrop);
      texture.needsUpdate = true;
    },
    dispose() {
      texture.dispose();
    },
  };
}

/** Standard tier: authored reflection scene rendered into a 256 x 256 render target. */
export function createStandardGlass(T: Three, renderer: ThreeNS.WebGLRenderer): GlassReflection {
  const target = new T.WebGLRenderTarget(GLASS_TEX_SIZE, GLASS_TEX_SIZE);
  const scene = new T.Scene();
  scene.background = new T.Color(COLORS.wall);
  // Pixel space, y up: texture y (down) maps to S - y.
  const S = GLASS_TEX_SIZE;
  const camera = new T.OrthographicCamera(0, S, S, 0, -10, 10);
  const basic = (color: number, opacity = 1) =>
    new T.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: false });
  const rect = (w: number, h: number, mat: ThreeNS.Material, z: number, parent: ThreeNS.Object3D = scene) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), mat);
    m.position.z = z;
    parent.add(m);
    return m;
  };
  const disc = (r: number, mat: ThreeNS.Material, z: number) => {
    const m = new T.Mesh(new T.CircleGeometry(r, 24), mat);
    m.position.z = z;
    scene.add(m);
    return m;
  };
  const place = (m: ThreeNS.Object3D, cx: number, cy: number) => m.position.set(cx, S - cy, m.position.z);

  const shelf = rect(1, 1, basic(COLORS.shelf), 0);
  const body = rect(1, 1, basic(COLORS.caseBody), 1);
  const velvet = rect(1, 1, basic(COLORS.velvet), 2);
  const halo = disc(1, basic(COLORS.bulbHalo, 0.35), 3);
  const bulb = disc(1, basic(COLORS.bulb), 4);
  const lidPivot = new T.Group();
  lidPivot.position.z = 5;
  scene.add(lidPivot);
  const lidMat = basic(COLORS.lid, 0.45);
  const lid = rect(1, 1, lidMat, 0, lidPivot);
  const bands = [rect(1,1,basic(0xd4bd91),5.5), rect(1,1,basic(0xd4bd91),5.5)];
  const hands = [1,-1].map(direction => {
    const outline = new T.Shape();
    HAND_PROFILE.forEach(([dx,dy],i) => {
      if (i === 0) outline.moveTo(direction * dx,-dy);
      else outline.lineTo(direction * dx,-dy);
    });
    outline.closePath();
    const glove = new T.Mesh(new T.ShapeGeometry(outline),basic(COLORS.hand));
    glove.position.z = 6;
    scene.add(glove);
    return glove;
  });
  const tint = rect(S, S, basic((GLASS_TINT_RGB[0] << 16) | (GLASS_TINT_RGB[1] << 8) | GLASS_TINT_RGB[2], GLASS_TINT_ALPHA), 9);
  place(tint, S / 2, S / 2);

  return {
    tier: 'standard',
    setBackdrop(image) {
      if (scene.background instanceof T.Texture) scene.background.dispose();
      const wall = new T.CanvasTexture(reflectedWall(image));
      wall.colorSpace = T.SRGBColorSpace;
      scene.background = wall;
    },
    texture: target.texture,
    update(params) {
      const L = computeGlassLayout(params);
      shelf.scale.set(L.shelf.w, L.shelf.h, 1);
      place(shelf, L.shelf.x + L.shelf.w / 2, L.shelf.y + L.shelf.h / 2);
      body.scale.set(L.body.w, L.body.h, 1);
      place(body, L.body.x + L.body.w / 2, L.body.y + L.body.h / 2);
      velvet.scale.set(L.body.w - 12, L.body.h - 12, 1);
      place(velvet, L.body.x + L.body.w / 2, L.body.y + L.body.h / 2);
      bands.forEach((mesh, i) => {
        const band = L.paperBand[i];
        mesh.visible = !!band;
        if (band) {
          mesh.scale.set(band.w,band.h,1);
          place(mesh, band.x+band.w/2,band.y+band.h/2);
        }
      });
      const light = L.bulb ?? L.carriedBulb;
      halo.visible = bulb.visible = !!light;
      if (light) {
        halo.scale.setScalar(light.r * 1.5);
        bulb.scale.setScalar(light.r);
        place(halo, light.x, light.y);
        place(bulb, light.x, light.y);
      }
      lidPivot.position.set(L.hinge.x, S - L.hinge.y, lidPivot.position.z);
      lidPivot.rotation.z = (-L.lidDeg * Math.PI) / 180; // y-up scene: free end at -x lifts with a negative angle
      lid.scale.set(L.lidLength, L.lidThickness, 1);
      lid.position.set(-L.lidLength / 2, L.lidThickness / 2, 0);
      hands.forEach((m, i) => {
        const h = L.hands[i];
        m.visible = !!h;
        if (h) {
          m.scale.setScalar(h.r);
          place(m, h.x, h.y);
        }
      });
      const prev = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(prev);
    },
    dispose() {
      if (scene.background instanceof T.Texture) scene.background.dispose();
      target.dispose();
      scene.traverse((o) => {
        const m = o as ThreeNS.Mesh;
        m.geometry?.dispose();
        (m.material as ThreeNS.Material | undefined)?.dispose();
      });
    },
  };
}

export function createGlassReflection(
  T: Three,
  tier: GlassTier,
  renderer: ThreeNS.WebGLRenderer | null,
): GlassReflection {
  return tier === 'standard' && renderer ? createStandardGlass(T, renderer) : createLowGlass(T);
}
