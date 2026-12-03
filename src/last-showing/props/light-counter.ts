// Light_Counter prop (Requirements 7.1, 7.3, 7.4, 7.7, 18.1, 18.6, 20.4).
// `three` arrives as an argument so importing this module is jsdom-safe. Canvas
// drawing tolerates a missing 2D context (jsdom without the canvas package).
//
// Layout (metres, local to the root pivot). The glass top is GLASS_W wide (x)
// and GLASS_D deep (z). The Row_Legend runs down the left edge, the
// Column_Legend along the back (top) edge. The corner guide sits at the
// front-right corner (corner index GUIDE_CORNER_INDEX).
import type * as ThreeNS from 'three';
import { walnut } from './wood';
import type { NightConfig, SymbolId } from '../types';

type Three = typeof ThreeNS;

export const GLASS_W = 1.0;
export const GLASS_D = 0.72;
export const COUNTER_HEIGHT = 0.9;
/** Glass top surface height above the root origin. */
export const GLASS_Y = COUNTER_HEIGHT + 0.04;
/** Corners are 0 back-left, 1 back-right, 2 front-right, 3 front-left. */
export const GUIDE_CORNER_INDEX = 2;
/** Diameter-equivalent size of each Ticket_Light symbol, metres. 24 CSS px at 320 px needs >= ~0.11 m at the counter view. */
export const LIGHT_SYMBOL_SIZE = 0.14;
export const LEGEND_SYMBOL_SIZE = 0.1;
export const COUNTER_INTERACTABLE_ID = 'lightCounter';
export const LAMP_INTERACTABLE_ID = 'counterLamp';
export const GUIDE_INTERACTABLE_ID = 'counterGuide';

const PX_PER_M = 512;

export interface LightCounterConfig {
  lastShow?: number;
  rowLegend: NightConfig['rowLegend'];
  columnLegend: NightConfig['columnLegend'];
}

export interface TicketLightPair {
  row: SymbolId;
  column: SymbolId;
}

export interface LightCounterProps {
  root: ThreeNS.Group;
  glass: ThreeNS.Mesh;
  guide: ThreeNS.Group;
  lamp: ThreeNS.Group;
  /** Plane that shows the Ticket_Light; hidden when no pair is set. */
  ticketLight: ThreeNS.Mesh;
  /** Invisible tap target, child of `root`. */
  hitArea: ThreeNS.Mesh;
  guideCornerIndex: number;
  /** Shows the symbol pair, or hides the Ticket_Light when null. Redraws the texture. */
  setTicketLight(pair: TicketLightPair | null): void;
  /** Lamp brightness, 0 (dim) to 1 (full). The lamp stays lit at 0. */
  setLampLevel(level: number): void;
  dispose(): void;
}

/** Draws one symbol centred at (cx, cy) in canvas pixels, `size` px across. */
export function drawSymbol(ctx: CanvasRenderingContext2D, id: SymbolId, cx: number, cy: number, size: number, color: string): void {
  const r = size / 2;
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.beginPath();
  if (id === 'moon') {
    ctx.moveTo(cx + .53*r,cy - .84*r);
    ctx.bezierCurveTo(cx - 1.37*r,cy - 1.08*r,cx - 1.28*r,cy + 1.42*r,cx + .76*r,cy + .65*r);
    ctx.bezierCurveTo(cx - .24*r,cy + .56*r,cx - .51*r,cy - .41*r,cx + .53*r,cy - .84*r);
    ctx.fill();
  } else if (id === 'bell') {
    ctx.moveTo(cx - r * 0.85, cy + r * 0.55);
    ctx.quadraticCurveTo(cx - r * 0.7, cy + r * 0.1, cx - r * 0.55, cy - r * 0.2);
    ctx.quadraticCurveTo(cx - r * 0.45, cy - r * 0.95, cx, cy - r * 0.95);
    ctx.quadraticCurveTo(cx + r * 0.45, cy - r * 0.95, cx + r * 0.55, cy - r * 0.2);
    ctx.quadraticCurveTo(cx + r * 0.7, cy + r * 0.1, cx + r * 0.85, cy + r * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.8, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
  } else {
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? r : r * 0.42;
      const x = cx + Math.cos(a) * rad;
      const y = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  let ctx: CanvasRenderingContext2D | null = null;
  try {
    ctx = canvas.getContext('2d');
  } catch {
    ctx = null;
  }
  return { canvas, ctx };
}

/** Canvas pixel position of a counter-local (x, z) point. */
const px = (x: number) => (x + GLASS_W / 2) * PX_PER_M;
const pz = (z: number) => (z + GLASS_D / 2) * PX_PER_M;

export function buildLightCounter(T: Three, config: LightCounterConfig): LightCounterProps {
  const root = new T.Group();
  root.name = 'lightCounter';
  const geometries: ThreeNS.BufferGeometry[] = [];
  const materials: ThreeNS.Material[] = [];
  const textures: ThreeNS.Texture[] = [];

  const std = (color: number, roughness = 0.7, metalness = 0, extra: ThreeNS.MeshStandardMaterialParameters = {}) => {
    const m = new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });
    materials.push(m);
    return m;
  };
  const geo = <G extends ThreeNS.BufferGeometry>(g: G): G => {
    geometries.push(g);
    return g;
  };
  const texture = (canvas: HTMLCanvasElement) => {
    const t = new T.CanvasTexture(canvas);
    t.colorSpace = T.SRGBColorSpace;
    textures.push(t);
    return t;
  };

  // Body: wooden cabinet under the glass.
  const body = new T.Mesh(geo(new T.BoxGeometry(GLASS_W + 0.08, COUNTER_HEIGHT, GLASS_D + 0.08)), walnut(T));
  body.position.set(0, COUNTER_HEIGHT / 2, 0);
  root.add(body);
  const trim = std(0x504034,.48);
  const gilding = std(0xa28c66,.42,.38);
  gilding.name = "brass";
  gilding.color.setHex(0xffe5c5);
  function moulding(w:number,h:number,d:number,x:number,y:number,z:number,m:ThreeNS.Material) {
    const part = new T.Mesh(geo(new T.BoxGeometry(w,h,d)),m);
    part.position.set(x,y,z); root.add(part);
  }
  for (const y of [.10,.81,.89]) moulding(1.13,.036,.83,0,y,0,trim);
  for (const x of [-.43,.43]) moulding(.032,.65,.024,x,.46,.411,gilding);
  for (const y of [.16,.75]) moulding(.89,.018,.024,0,y,.411,gilding);


  // Glass top: translucent pane over a warm lit panel.
  const glassMat = new T.MeshStandardMaterial({
    color: 0xcfe6e0,
    roughness: 0.1,
    metalness: 0,
    transparent: true,
    opacity: 0.45,
    emissive: new T.Color(0xffe2a8),
    emissiveIntensity: 0.55,
  });
  materials.push(glassMat);
  const glass = new T.Mesh(geo(new T.BoxGeometry(GLASS_W, 0.02, GLASS_D)), glassMat);
  glass.name = 'counterGlass';
  glass.position.set(0, GLASS_Y - 0.01, 0);
  root.add(glass);

  // Legends: printed on a transparent plane just above the glass.
  const legend = makeCanvas(Math.round(GLASS_W * PX_PER_M), Math.round(GLASS_D * PX_PER_M));
  const drawLegends = () => {
    const c = legend.ctx;
    if (!c) return;
    c.clearRect(0, 0, legend.canvas.width, legend.canvas.height);
    c.fillStyle = '#e0caa5';
    c.fillRect(0, 0, legend.canvas.width, legend.canvas.height);
    c.strokeStyle = '#907955';
    c.lineWidth = 4;
    c.strokeRect(15, 15, legend.canvas.width-30, legend.canvas.height-30);
    c.fillStyle = '#544330';
    c.textAlign = 'center';
    c.font = '25px Georgia';
    c.fillText('ORPHEUM  ·  FILM ARCHIVE', px(0), pz(-.22));
    c.setLineDash([6,5]);
    c.strokeRect(px(-.115), pz(.10), 118, 65);
    c.setLineDash([]);
  };
  drawLegends();
  const legendTex = texture(legend.canvas);
  const legendMat = new T.MeshBasicMaterial({ map: legendTex, transparent: true, depthWrite: false });
  materials.push(legendMat);
  const legendPlane = new T.Mesh(geo(new T.PlaneGeometry(GLASS_W, GLASS_D)), legendMat);
  legendPlane.name = 'counterLegends';
  legendPlane.rotation.x = -Math.PI / 2;
  legendPlane.position.set(0, GLASS_Y + 0.001, 0);
  root.add(legendPlane);

  // Ticket_Light: runtime-changeable texture, additive glow.
  const light = makeCanvas(Math.round(GLASS_W * PX_PER_M), Math.round(GLASS_D * PX_PER_M));
  const lightTex = texture(light.canvas);
  const lightMat = new T.MeshBasicMaterial({
    map: lightTex,
    transparent: true,
    depthWrite: false,

  });
  materials.push(lightMat);
  const ticketLight = new T.Mesh(geo(new T.PlaneGeometry(GLASS_W, GLASS_D)), lightMat);
  ticketLight.name = 'ticketLight';
  ticketLight.rotation.x = -Math.PI / 2;
  ticketLight.position.set(0, GLASS_Y + 0.002, 0);
  ticketLight.visible = false;
  root.add(ticketLight);

  let previousPair = '';
  const setTicketLight = (pair: TicketLightPair | null) => {
    const key = pair ? pair.row + pair.column : '';
    if (key === previousPair) return;
    previousPair = key;
    if (!pair) {
      ticketLight.visible = false;
      return;
    }
    const c = light.ctx;
    if (c) {
      c.clearRect(0, 0, light.canvas.width, light.canvas.height);
      const singlePunch = config.lastShow !== undefined;
      const punches = singlePunch ? [pair.row] : [pair.row, pair.column].sort();
      if (singlePunch) {
        c.textAlign='center'; c.fillStyle='#73362c'; c.font='bold 24px Georgia';
        c.fillText('LAST SHOW',px(.19),pz(.005));
      }
      punches.forEach((symbol, index) => {
        drawSymbol(c, symbol, px(index === 0 ? -.13 : .13), pz(-.01), .17 * PX_PER_M, '#402d25');
      });
    }
    lightTex.needsUpdate = true;
    ticketLight.visible = pair.row !== undefined && pair.column !== undefined;
  };

  // Corner guide: a diagonal wedge at the front-right corner. It accepts the Clipped_Corner only.
  const guide = new T.Group();
  guide.name = 'counterGuide';
  guide.userData.interactableId = GUIDE_INTERACTABLE_ID;
  const wedge = new T.Mesh(geo(new T.BoxGeometry(0.09, 0.02, 0.09)), std(0xb8893a, 0.35, 0.8));
  wedge.rotation.y = Math.PI / 4;
  wedge.position.set(0, 0.01, 0);
  guide.add(wedge);
  guide.position.set(GLASS_W / 2 - 0.015, GLASS_Y, GLASS_D / 2 - 0.015);
  root.add(guide);

  // Counter_Lamp: brass stand and emissive bulb at the back-right of the glass.
  const lamp = new T.Group();
  lamp.name = 'counterLamp';
  lamp.userData.interactableId = LAMP_INTERACTABLE_ID;
  const stand = new T.Mesh(geo(new T.CylinderGeometry(0.02, 0.03, 0.16, 16)), std(0xb8893a, 0.35, 0.8));
  stand.position.y = 0.08;
  lamp.add(stand);
  const bulbMat = std(0xffd98a, 0.4, 0, { emissive: new T.Color(0xffc060), emissiveIntensity: 1 });
  const bulb = new T.Mesh(geo(new T.SphereGeometry(0.05, 16, 12)), bulbMat);
  bulb.position.y = 0.2;
  lamp.add(bulb);
  const hood = new T.Mesh(geo(new T.CylinderGeometry(.045,.108,.065,32,1,true)),gilding);
  hood.position.y = .247; lamp.add(hood);
  const foot = new T.Mesh(geo(new T.CylinderGeometry(.038,.075,.028,24)),gilding);
  foot.position.y = .016; lamp.add(foot);
  lamp.position.set(GLASS_W / 2 - 0.08, GLASS_Y, -GLASS_D / 2 + 0.08);
  root.add(lamp);

  const setLampLevel = (level: number) => {
    const l = Math.min(1, Math.max(0, Number.isFinite(level) ? level : 0));
    bulbMat.emissiveIntensity = 0.8 + 1.2 * l;
  };

  // Hit_Area: invisible, larger than the glass and body, child of the same pivot.
  const hitMat = new T.MeshBasicMaterial({ color: 0x00ff88, wireframe: true });
  materials.push(hitMat);
  const hitArea = new T.Mesh(geo(new T.BoxGeometry(GLASS_W + 0.2, COUNTER_HEIGHT * 0.5, GLASS_D + 0.2)), hitMat);
  hitArea.name = 'lightCounterHit';
  hitArea.visible = false;
  hitArea.position.set(0, GLASS_Y - 0.1, 0);
  hitArea.userData.interactableId = COUNTER_INTERACTABLE_ID;
  hitArea.userData.hitArea = true;
  root.add(hitArea);

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of textures) t.dispose();
  };

  return {
    root,
    glass,
    guide,
    lamp,
    ticketLight,
    hitArea,
    guideCornerIndex: GUIDE_CORNER_INDEX,
    setTicketLight,
    setLampLevel,
    dispose,
  };
}
