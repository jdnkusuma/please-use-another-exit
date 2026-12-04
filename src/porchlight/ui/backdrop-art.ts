// Porchlight baked artwork (build time only). scripts/bake-porchlight.mjs renders these SVG strings
// in Chromium and stores JPEG/WebP files in public/porchlight/. Nothing here runs in the game.
//
// Everything is drawn in HOUSE UNITS (the 344 x 604 `ART` box of art.ts) so the street, the facade
// image, the live window layer and the hit buttons share one coordinate system. The street SVGs use
// a viewBox that is the house box plus scenery on every side; the facade SVG is exactly the house box.
//
// Planes, back to front: (1) sky + moon wash, (2) hazed distant roofline, (3) the facade (this file's
// facadeSvg, plus dim neighbours in the street), (4) foreground railings, gate and a bare branch,
// darkest and slightly soft. Light comes from the moon at the upper left.
import { ART, PALETTE as P, mulberry32 } from './art';

export type Scene = 'desktop' | 'phone';
type Rnd = () => number;
interface Rect { x: number; y: number; w: number; h: number }

/** Where the house box sits inside each street image (image pixels at 1x, 1920x1080 and 900x1600). */
export interface SceneGeo { w: number; h: number; hx: number; hy: number; s: number; vb: Rect }
function geo(w: number, h: number, hx: number, hy: number, s: number): SceneGeo {
  return { w, h, hx, hy, s, vb: { x: -hx / s, y: -hy / s, w: w / s, h: h / s } };
}
export const SCENES: Record<Scene, SceneGeo> = {
  // house 1056 px tall, centred vertically, centre at 56% of the width (matches the stage CSS)
  desktop: geo(1920, 1080, 0.56 * 1920 - (1056 * ART.W) / ART.H / 2, 12, 1056 / ART.H),
  // house 520 px wide, standing on the bottom edge
  phone: geo(900, 1600, 190, 1600 - (520 / ART.W) * ART.H, 520 / ART.W),
};

// Colours beyond the six game colours: petrol-blue shadow, mortar, aged copper and verdigris.
const C = {
  deep: '#070b14',
  night: '#0b111d',
  petrol: '#14222f',
  petrolMid: '#203447',
  haze: '#2d455b',
  cool: '#9db2cc', // moonlit edge
  mortar: '#251d28',
  copper: '#9b6b46',
  copperDk: '#5a3a27',
  copperHi: '#cc9564',
  verdi: '#62988a',
  verdiDk: '#3c6a62',
  clay: '#6b4a40',
  rail: '#05080f',
} as const;

const f = (n: number): string => String(Math.round(n * 10) / 10);

// ---------- etching helpers ----------

function clipSeg(x0: number, y0: number, x1: number, y1: number, r: Rect): [number, number, number, number] | null {
  let t0 = 0, t1 = 1;
  const dx = x1 - x0, dy = y1 - y0;
  const p = [-dx, dx, -dy, dy];
  const q = [x0 - r.x, r.x + r.w - x0, y0 - r.y, r.y + r.h - y0];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) { if (q[i]! < 0) return null; continue; }
    const t = q[i]! / p[i]!;
    if (p[i]! < 0) { if (t > t1) return null; if (t > t0) t0 = t; }
    else { if (t < t0) return null; if (t < t1) t1 = t; }
  }
  return [x0 + t0 * dx, y0 + t0 * dy, x0 + t1 * dx, y0 + t1 * dy];
}

/** Etched hatching: broken parallel strokes at an angle inside a rectangle. */
function hatch(rnd: Rnd, r: Rect, o: { angle: number; gap: number; sw?: number; color?: string; op?: number; dash?: number; skip?: number }): string {
  const { angle, gap, sw = 0.45, color = C.deep, op = 0.35, dash = 12, skip = 0.15 } = o;
  const a = (angle * Math.PI) / 180;
  const dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx;
  const L = Math.hypot(r.w, r.h);
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  let d = '';
  for (let k = -L / 2; k < L / 2; k += gap * (0.75 + rnd() * 0.5)) {
    const px = cx + nx * k, py = cy + ny * k;
    const seg = clipSeg(px - dx * L, py - dy * L, px + dx * L, py + dy * L, r);
    if (!seg) continue;
    const [x0, y0, x1, y1] = seg;
    const len = Math.hypot(x1 - x0, y1 - y0);
    let t = rnd() * dash * 0.5;
    while (t < len) {
      const e = Math.min(len, t + dash * (0.5 + rnd()));
      if (rnd() > skip) d += `M${f(x0 + ((x1 - x0) * t) / len)} ${f(y0 + ((y1 - y0) * t) / len)}L${f(x0 + ((x1 - x0) * e) / len)} ${f(y0 + ((y1 - y0) * e) / len)}`;
      t = e + dash * rnd() * 0.45;
    }
  }
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-opacity="${op}" stroke-linecap="round"/>`;
}

/**
 * Dry-brush: many thin, slightly bowed strokes in the given tones. `tilt` (degrees) lets each stroke
 * lean by a random angle up to that amount, and `skew` > 1 biases lengths toward the short end, so a
 * large wash does not read as evenly spaced horizontal bands.
 */
function dryBrush(rnd: Rnd, r: Rect, n: number, tones: Array<[string, number]>, len: [number, number], sw: [number, number], o: { tilt?: number; skew?: number } = {}): string {
  const { tilt = 0, skew = 1 } = o;
  let out = '';
  const buckets = tones.map(() => '');
  for (let i = 0; i < n; i++) {
    const t = Math.floor(rnd() * tones.length);
    const l = len[0] + Math.pow(rnd(), skew) * (len[1] - len[0]);
    const x = r.x + rnd() * (r.w - l * 0.5), y = r.y + rnd() * r.h;
    const bow = (rnd() - 0.5) * 1.6;
    const lean = tilt ? Math.tan(((rnd() * 2 - 1) * tilt * Math.PI) / 180) * l : 0;
    buckets[t] += `M${f(x)} ${f(y)}q${f(l / 2)} ${f(bow + lean / 2)} ${f(l)} ${f(lean + (rnd() - 0.5) * 0.8)}`;
  }
  tones.forEach(([c, op], i) => {
    out += `<path d="${buckets[i]}" fill="none" stroke="${c}" stroke-opacity="${op}" stroke-width="${f(sw[0] + (sw[1] - sw[0]) * ((i + 1) / tones.length))}" stroke-linecap="round"/>`;
  });
  return out;
}

const sharedDefs = (vb: Rect): string =>
  `<defs>` +
  // paper tooth: fine grain and a faint fibre, multiplied once at bake time (nothing live)
  `<filter id="f-paper" filterUnits="userSpaceOnUse" x="${f(vb.x)}" y="${f(vb.y)}" width="${f(vb.w)}" height="${f(vb.h)}" color-interpolation-filters="sRGB">` +
  `<feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="7" result="n1"/>` +
  `<feColorMatrix in="n1" type="matrix" values=".11 0 0 0 .89  .11 0 0 0 .89  .11 0 0 0 .89  0 0 0 0 1" result="t1"/>` +
  `<feTurbulence type="fractalNoise" baseFrequency=".03 .12" numOctaves="2" seed="3" result="n2"/>` +
  `<feColorMatrix in="n2" type="matrix" values=".14 0 0 0 .86  .14 0 0 0 .86  .14 0 0 0 .86  0 0 0 0 1" result="t2"/>` +
  `<feBlend in="SourceGraphic" in2="t1" mode="multiply" result="a"/><feBlend in="a" in2="t2" mode="multiply" result="b"/>` +
  `<feComposite in="b" in2="SourceGraphic" operator="in"/></filter>` +
  `<filter id="f-soft" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation=".42"/></filter>` +
  `<filter id="f-wash" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="14"/></filter>` +
  `<filter id="f-haze" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="1.1"/></filter>` +
  `<linearGradient id="g-copper" x1="0" x2="1"><stop offset="0" stop-color="${C.copperHi}"/><stop offset=".35" stop-color="${C.copper}"/><stop offset="1" stop-color="${C.copperDk}"/></linearGradient>` +
  `</defs>`;

// ---------- the facade image (plane 3, plus the moon, chimney and the near railing) ----------

function moonLayer(rnd: Rnd): string {
  // pale winter moon, gouache body with a darker lower-right rim; the chimney is drawn after it
  let m = `<defs><radialGradient id="g-halo"><stop offset=".3" stop-color="#8aa3c2" stop-opacity=".5"/><stop offset=".6" stop-color="#6d89ab" stop-opacity=".2"/><stop offset="1" stop-color="#6d89ab" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="g-moon" cx=".38" cy=".34" r=".78"><stop offset="0" stop-color="#f2ecd6"/><stop offset=".55" stop-color="#dcd6c0"/><stop offset="1" stop-color="#a5b0c0"/></radialGradient>` +
    `<clipPath id="c-moon"><circle cx="110" cy="96" r="38"/></clipPath></defs>`;
  m += `<circle cx="110" cy="96" r="92" fill="url(#g-halo)"/>`;
  m += `<circle cx="110" cy="96" r="38" fill="url(#g-moon)"/>`;
  m += `<g clip-path="url(#c-moon)">`;
  for (const [x, y, r, o] of [[98, 84, 7, 0.26], [120, 108, 5, 0.24], [126, 80, 3.4, 0.22], [92, 108, 3, 0.18], [112, 70, 2.4, 0.16]] as const) {
    m += `<circle cx="${x}" cy="${y}" r="${r}" fill="#8190a6" fill-opacity="${o}"/><circle cx="${x - r * 0.25}" cy="${y - r * 0.25}" r="${r * 0.82}" fill="#f4eed8" fill-opacity=".28"/>`;
  }
  m += dryBrush(rnd, { x: 72, y: 58, w: 76, h: 76 }, 40, [['#8d9cb4', 0.2], ['#f6f0dc', 0.22]], [8, 22], [0.5, 1.2]);
  m += hatch(rnd, { x: 72, y: 58, w: 76, h: 76 }, { angle: 55, gap: 2.1, color: '#4d5d78', op: 0.32, sw: 0.5, dash: 8 }).replace('<path', '<path clip-path="url(#c-rim)"');
  m += `</g>`;
  m += `<defs><clipPath id="c-rim"><path d="M148 96A38 38 0 0 1 110 134A52 52 0 0 0 140 70Z"/></clipPath></defs>`;
  m += `<circle cx="110" cy="96" r="38" fill="none" stroke="#7e8ca4" stroke-opacity=".35" stroke-width=".8"/>`;
  return m;
}

function roof(rnd: Rnd): string {
  const poly = '10,172 56,118 288,118 334,172';
  let out = `<defs><clipPath id="c-roof"><polygon points="${poly}"/></clipPath>` +
    `<linearGradient id="g-roof" x1="0" x2="1"><stop offset="0" stop-color="#5a6c88" stop-opacity=".55"/><stop offset=".45" stop-color="#394459" stop-opacity="0"/><stop offset="1" stop-color="${C.deep}" stop-opacity=".55"/></linearGradient></defs>`;
  out += `<polygon points="${poly}" fill="#2b3548"/><g clip-path="url(#c-roof)">`;
  const tones = ['#2f3a50', '#364258', '#3b4760', '#2a3447', '#323d54', '#414d66'];
  const b = tones.map(() => '');
  let lo = '';
  let hi = '';
  for (let row = 0; row < 9; row++) {
    const y = 118 + row * 6;
    const off = row % 2 ? 7 : 0;
    for (let x = -4 + off; x < 340; x += 14) {
      const t = Math.floor(rnd() * tones.length);
      b[t] += `M${f(x + 0.5)} ${y}h13v5.6h-13Z`;
      lo += `M${f(x + 0.5)} ${f(y + 5.4)}h13`;
      if (rnd() < 0.8) hi += `M${f(x + 0.7)} ${f(y + 0.4)}h12.4`;
    }
  }
  tones.forEach((t, i) => (out += `<path d="${b[i]}" fill="${t}"/>`));
  out += `<path d="${lo}" stroke="${C.deep}" stroke-opacity=".55" stroke-width=".9" fill="none"/><path d="${hi}" stroke="#8ea3c0" stroke-opacity=".2" stroke-width=".6" fill="none"/>`;
  out += dryBrush(rnd, { x: 10, y: 118, w: 324, h: 54 }, 60, [['#9db2cc', 0.1], [C.deep, 0.16]], [10, 40], [0.5, 1.2]);
  out += `<rect x="0" y="110" width="344" height="70" fill="url(#g-roof)"/>`;
  out += hatch(rnd, { x: 200, y: 118, w: 140, h: 56 }, { angle: 50, gap: 2.2, op: 0.45, dash: 9 });
  out += hatch(rnd, { x: 220, y: 140, w: 120, h: 34 }, { angle: -40, gap: 2.4, op: 0.35, dash: 8 });
  out += `</g>`;
  // moonlit hip edge and ridge, ink outline on the dark side
  out += `<path d="M10 172L56 118H288" fill="none" stroke="${C.cool}" stroke-opacity=".55" stroke-width="1.3"/>`;
  out += `<path d="M288 118L334 172" fill="none" stroke="${C.deep}" stroke-opacity=".7" stroke-width="1.4"/>`;
  out += `<path d="M56 119.4H288" stroke="${C.deep}" stroke-opacity=".5" stroke-width="1"/>`;
  return out;
}

function chimney(rnd: Rnd): string {
  // crooked stack: leans right, cap tilted, one broken pot, so its silhouette cuts across the moon
  const shaft = '114,130 146,130 154,76 121,70';
  let out = `<g transform="translate(-17 0)">` + `<polygon points="${shaft}" transform="translate(4 3)" fill="${C.deep}" fill-opacity=".45"/>`;
  out += `<polygon points="${shaft}" fill="#3a4559"/>`;
  out += `<clipPath id="c-chim"><polygon points="${shaft}"/></clipPath><g clip-path="url(#c-chim)">`;
  for (let y = 72; y < 130; y += 5) {
    const off = Math.floor(y / 5) % 2 ? 6 : 0;
    out += `<path d="M110 ${y}H160" stroke="${C.deep}" stroke-opacity=".5" stroke-width=".8"/>`;
    for (let x = 110 + off; x < 160; x += 12) out += `<path d="M${x} ${y}v5" stroke="${C.deep}" stroke-opacity=".4" stroke-width=".7"/>`;
  }
  out += `<polygon points="138,130 146,130 154,76 146,75" fill="${C.deep}" fill-opacity=".5"/>`;
  out += `<path d="M114 130L121 70" stroke="${C.cool}" stroke-opacity=".6" stroke-width="1.6"/>`;
  out += hatch(rnd, { x: 112, y: 70, w: 46, h: 62 }, { angle: 60, gap: 2.2, op: 0.4, dash: 7 });
  out += `<rect x="112" y="118" width="46" height="14" fill="${C.deep}" fill-opacity=".4"/></g>`;
  // tilted cap slab
  out += `<polygon points="112,70 158,77 159,84 113,77" fill="#46536a"/><polygon points="112,70 158,77 158,78.4 112,71.4" fill="${C.cool}" fill-opacity=".55"/>`;
  out += `<polygon points="113,77 159,84 159,86.4 113,79.4" fill="${C.deep}" fill-opacity=".55"/>`;
  // clay pots, one chipped
  const pot = (x: number, y: number, h: number, tilt: number, chipped: boolean): string =>
    `<g transform="rotate(${tilt} ${x + 4} ${y + h})"><path d="M${x} ${y + h}L${x + 1} ${y + 2}${chipped ? `L${x + 3} ${y + 4}L${x + 4.6} ${y}L${x + 8} ${y + 3}` : `H${x + 7}`}L${x + 8} ${y + h}Z" fill="${C.clay}"/>` +
    `<rect x="${x - 0.8}" y="${y + 1}" width="9.6" height="2.4" fill="#7a564a"/><rect x="${x + 5.8}" y="${y + 3}" width="2" height="${h - 3}" fill="${C.deep}" fill-opacity=".4"/>` +
    `<rect x="${x}" y="${y + 1}" width="1.2" height="${h}" fill="${C.cool}" fill-opacity=".35"/></g>`;
  out += pot(122, 58, 14, -4, true) + pot(141, 62, 12, 5, false);
  return out + `</g>`;
}

function eave(rnd: Rnd): string {
  const curve = 'M4 172Q174 180 340 172';
  const y = (x: number): number => 172 + 16 * ((x - 4) / 336) * (1 - (x - 4) / 336); // the eave's quadratic sag
  let out = `<path d="${curve}V186Q174 194 4 186Z" transform="translate(3 3)" fill="${C.deep}" fill-opacity=".5"/>`;
  let dent = '';
  for (let x = 14; x < 332; x += 12) dent += `<rect x="${x}" y="${f(y(x) + 13.4)}" width="6" height="5" fill="#344057"/><rect x="${x}" y="${f(y(x) + 13.4)}" width="1" height="5" fill="${C.cool}" fill-opacity=".4"/>`;
  out += dent;
  out += `<path d="${curve}V186Q174 194 4 186Z" fill="#3a465b"/>`;
  out += hatch(rnd, { x: 4, y: 176, w: 336, h: 18 }, { angle: 8, gap: 2, op: 0.28, dash: 16 });
  out += `<path d="M4 186Q174 194 340 186" fill="none" stroke="${C.deep}" stroke-opacity=".6" stroke-width="1.5"/>`;
  // aged copper gutter on the eave, with verdigris at the joints and streaks running down the stone
  out += `<path d="${curve}" transform="translate(0 2.4)" fill="none" stroke="${C.copperDk}" stroke-width="5"/>`;
  out += `<path d="${curve}" transform="translate(0 2.2)" fill="none" stroke="url(#g-copper)" stroke-width="4"/>`;
  out += `<path d="${curve}" transform="translate(0 .6)" fill="none" stroke="${C.copperHi}" stroke-opacity=".8" stroke-width="1"/>`;
  for (let x = 40; x < 330; x += 58 + rnd() * 10) {
    out += `<ellipse cx="${f(x)}" cy="${f(y(x) + 2.4)}" rx="${f(4 + rnd() * 3)}" ry="2" fill="${C.verdi}" fill-opacity=".8"/>`;
    out += `<path d="M${f(x)} ${f(y(x) + 4.4)}v${f(8 + rnd() * 12)}" stroke="${C.verdi}" stroke-opacity=".3" stroke-width="${f(1 + rnd())}"/>`;
  }
  out += `<path d="${curve}" transform="translate(0 4.4)" fill="none" stroke="${C.deep}" stroke-opacity=".5" stroke-width="1"/>`;
  return out;
}

function masonry(rnd: Rnd): string {
  const w = ART.wall;
  let out = `<rect x="${w.x}" y="${w.y}" width="${w.w}" height="${w.h}" transform="translate(3 3)" fill="${C.deep}" fill-opacity=".5"/>`;
  out += `<rect x="${w.x}" y="${w.y}" width="${w.w}" height="${w.h}" fill="${C.mortar}"/>`;
  // desaturated plum brick in six tones; each brick is cut a little short of the mortar bed
  const tones = ['#43343f', '#4b3b47', '#54424f', '#584653', '#5e4b59', '#4c3641'];
  const weight = [0.14, 0.26, 0.26, 0.16, 0.08, 0.1];
  const b = tones.map(() => '');
  let hi = '', lo = '', edge = '';
  for (let row = 0; row * 8 < w.h - 6; row++) {
    const y = w.y + row * 8;
    const off = row % 2 === 0 ? 0 : 10;
    for (let x = w.x - 20 + off; x < w.x + w.w; x += 20) {
      const bx = Math.max(x + 0.7, w.x);
      const ex = Math.min(x + 19.3, w.x + w.w);
      const bw = ex - bx;
      if (bw <= 1.5) continue;
      let v = rnd(), t = 0;
      while (t < weight.length - 1 && v > weight[t]!) { v -= weight[t]!; t++; }
      b[t] += `M${f(bx)} ${f(y + 0.6)}h${f(bw)}v6.8h${f(-bw)}Z`;
      if (rnd() < 0.8) hi += `M${f(bx)} ${f(y + 0.9)}h${f(bw)}`;
      lo += `M${f(bx)} ${f(y + 7.1)}h${f(bw)}`;
      if (rnd() < 0.5) edge += `M${f(ex - 0.2)} ${f(y + 1)}v6`;
    }
  }
  tones.forEach((t, i) => (out += `<path d="${b[i]}" fill="${t}"/>`));
  out += `<path d="${hi}" stroke="${C.cool}" stroke-opacity=".3" stroke-width=".55" fill="none"/>`;
  out += `<path d="${lo}" stroke="${C.deep}" stroke-opacity=".4" stroke-width=".8" fill="none"/>`;
  out += `<path d="${edge}" stroke="${C.deep}" stroke-opacity=".3" stroke-width=".6" fill="none"/>`;
  out += `<clipPath id="c-wall"><rect x="${w.x}" y="${w.y}" width="${w.w}" height="${w.h}"/></clipPath><g clip-path="url(#c-wall)">`;
  // washes: moonlight pooling at the upper left, petrol shadow gathering to the right and low
  out += `<defs><linearGradient id="g-wallshade" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8aa3c4" stop-opacity=".34"/><stop offset=".45" stop-color="#7f97b8" stop-opacity="0"/><stop offset="1" stop-color="${C.deep}" stop-opacity=".62"/></linearGradient>` +
    `<linearGradient id="g-under" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.deep}" stop-opacity=".75"/><stop offset="1" stop-color="${C.deep}" stop-opacity="0"/></linearGradient>` +
    `<linearGradient id="g-foot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.petrol}" stop-opacity="0"/><stop offset="1" stop-color="${C.petrol}" stop-opacity=".6"/></linearGradient></defs>`;
  out += `<rect x="${w.x}" y="${w.y}" width="${w.w}" height="${w.h}" fill="url(#g-wallshade)"/>`;
  out += `<rect x="${w.x}" y="${w.y}" width="${w.w}" height="20" fill="url(#g-under)"/>`;
  out += `<rect x="${w.x}" y="520" width="${w.w}" height="58" fill="url(#g-foot)"/>`;
  // weathering: blotchy damp, rain streaks, pale salts
  for (let i = 0; i < 18; i++) {
    out += `<ellipse cx="${f(w.x + rnd() * w.w)}" cy="${f(w.y + rnd() * w.h)}" rx="${f(10 + rnd() * 26)}" ry="${f(6 + rnd() * 16)}" fill="${rnd() < 0.5 ? C.deep : '#7f97b8'}" fill-opacity="${f(0.05 + rnd() * 0.06)}"/>`;
  }
  let streaks = '';
  for (let i = 0; i < 46; i++) {
    const x = w.x + 4 + rnd() * (w.w - 8), y = w.y + 16 + rnd() * (w.h - 60);
    streaks += `M${f(x)} ${f(y)}v${f(10 + rnd() * 34)}`;
  }
  out += `<path d="${streaks}" stroke="${C.deep}" stroke-opacity=".16" stroke-width="${0.9}" fill="none"/>`;
  out += dryBrush(rnd, w, 140, [[C.cool, 0.07], [C.deep, 0.12], ['#e0d0c0', 0.05]], [14, 60], [0.5, 1.4]);
  // etched hatching: right edge, under the cornice and low at the foot are cross-hatched
  out += hatch(rnd, { x: 270, y: w.y + 16, w: 64, h: w.h - 30 }, { angle: 62, gap: 2.4, op: 0.28, dash: 10 });
  out += hatch(rnd, { x: 296, y: w.y + 16, w: 38, h: w.h - 30 }, { angle: -52, gap: 2.8, op: 0.3, dash: 9 });
  out += hatch(rnd, { x: w.x, y: w.y, w: w.w, h: 16 }, { angle: 14, gap: 1.9, op: 0.35, dash: 14 });
  out += hatch(rnd, { x: w.x, y: 536, w: w.w, h: 42 }, { angle: 48, gap: 2.4, op: 0.25, dash: 9 });
  out += hatch(rnd, { x: w.x, y: 536, w: w.w, h: 42 }, { angle: -48, gap: 3, op: 0.2, dash: 9 });
  out += `</g>`;
  // lit left edge (cool) and shaded right edge
  out += `<rect x="${w.x}" y="${w.y}" width="1.8" height="${w.h}" fill="${C.cool}" fill-opacity=".6"/>`;
  out += `<rect x="${w.x + w.w - 3}" y="${w.y}" width="3" height="${w.h}" fill="${C.deep}" fill-opacity=".55"/>`;
  return out;
}

/**
 * A continuous, faint stone sill string course at every storey (the live layer draws the lintels). They run the full width (not per window) so any Board can place windows or bricks on
 * them. Each block has a cool upper-left edge and throws a short shadow down and to the right.
 */
function stoneCourses(rnd: Rnd): string {
  const w = ART.wall;
  const stones = ['#3b475c', '#364257', '#40506a', '#33405a', '#3c4a63'];
  const course = (y: number, h: number): string => {
    const joints: number[] = [w.x];
    for (let x = 18; x < w.x + w.w; x += 60) joints.push(x);
    joints.push(w.x + w.w);
    let out = '';
    // cast shadow first, so the next block never hides it
    out += `<rect x="${w.x + 2.6}" y="${y + h}" width="${w.w - 2}" height="3.4" fill="${C.deep}" fill-opacity=".55"/>`;
    out += hatch(rnd, { x: w.x + 2, y: y + h + 0.4, w: w.w - 4, h: 7 }, { angle: 35, gap: 1.5, op: 0.32, dash: 5, sw: 0.4 });
    for (let i = 0; i < joints.length - 1; i++) {
      const x0 = joints[i]!, x1 = joints[i + 1]!, bw = x1 - x0;
      out += `<rect x="${f(x0)}" y="${y}" width="${f(bw)}" height="${h}" fill="${stones[(i * 3 + Math.floor(y)) % stones.length]}"/>`;
      out += hatch(rnd, { x: x0, y, w: bw, h }, { angle: 82, gap: 2.2, op: 0.14, dash: h, sw: 0.4, color: C.deep });
      out += `<rect x="${f(x0)}" y="${y}" width="${f(bw)}" height="1.2" fill="${C.cool}" fill-opacity=".7"/>`; // cool top edge
      out += `<rect x="${f(x0)}" y="${y}" width="1.1" height="${h}" fill="${C.cool}" fill-opacity=".5"/>`; // cool left edge of each block
      out += `<rect x="${f(x1 - 1.3)}" y="${y + 1}" width="1.3" height="${h - 1}" fill="${C.deep}" fill-opacity=".5"/>`; // joint, shaded right
      out += `<rect x="${f(x0)}" y="${f(y + h - 1.3)}" width="${f(bw)}" height="1.3" fill="${C.deep}" fill-opacity=".42"/>`; // lower edge
      if (rnd() < 0.5) out += `<path d="M${f(x0 + 6 + rnd() * (bw - 12))} ${y + 2}l${f(3 + rnd() * 5)} ${f(rnd() * 2 - 1)}" stroke="${C.deep}" stroke-opacity=".4" stroke-width=".6"/>`;
    }
    return out;
  };
  // The lintel course is gone: the live layer draws a carved lintel over every window, so the windows
  // carry the vertical rhythm. Only a faint, low sill string course remains, so brick rows do not go bare.
  let out = '';
  for (let r = 0; r < 5; r++) {
    const top = ART.grid.y + r * ART.grid.cellH;
    out += course(top + 57, 6);
  }
  return `<g opacity=".42">${out}</g>`;
}

function downpipe(rnd: Rnd): string {
  const x = 322;
  let out = `<rect x="${x + 3}" y="198" width="7" height="368" fill="${C.deep}" fill-opacity=".5"/>`;
  out += `<path d="M${x - 6} 189H${x + 12}L${x + 9} 202H${x - 3}Z" fill="${C.copperDk}"/><path d="M${x - 6} 189H${x + 12}" stroke="${C.copperHi}" stroke-width="1.2"/>`; // hopper
  out += `<rect x="${x}" y="200" width="6.4" height="364" fill="url(#g-copper)"/>`;
  out += `<rect x="${x}" y="200" width="1.2" height="364" fill="${C.copperHi}" fill-opacity=".8"/>`;
  for (let y = 222; y < 560; y += 66) {
    out += `<rect x="${x - 2.4}" y="${y}" width="11" height="3.2" fill="${C.copperDk}"/><rect x="${x - 2.4}" y="${y}" width="11" height="0.9" fill="${C.copperHi}" fill-opacity=".7"/>`;
    out += `<ellipse cx="${x + 3}" cy="${y + 4}" rx="4" ry="3.4" fill="${C.verdi}" fill-opacity=".8"/>`;
    out += `<path d="M${x + 3} ${y + 5}v${f(14 + rnd() * 24)}" stroke="${C.verdi}" stroke-opacity=".55" stroke-width="2.2"/>`;
    out += `<path d="M${x + 1} ${y + 6}v${f(22 + rnd() * 30)}" stroke="${C.verdiDk}" stroke-opacity=".35" stroke-width="3" transform="translate(${f(-4 - rnd() * 3)} 0)"/>`; // stain on the brick
  }
  out += `<path d="M${x} 560H${x + 6.4}V568H${x + 12}V573H${x - 1}Z" fill="${C.copperDk}"/><path d="M${x} 560v8" stroke="${C.copperHi}" stroke-opacity=".5"/>`;
  out += `<rect x="${x + 4.8}" y="200" width="1.6" height="364" fill="${C.deep}" fill-opacity=".5"/>`;
  return out;
}

function groundFloor(rnd: Rnd): string {
  let out = '';
  // plinth course
  out += `<rect x="10" y="566" width="324" height="12" fill="#37445a"/><rect x="10" y="566" width="324" height="1.4" fill="${C.cool}" fill-opacity=".6"/>`;
  for (let x = 10; x < 334; x += 54) out += `<rect x="${x}" y="566" width="1" height="12" fill="${C.cool}" fill-opacity=".4"/><rect x="${x + 52.6}" y="567" width="1.4" height="11" fill="${C.deep}" fill-opacity=".45"/>`;
  out += `<rect x="10" y="574.4" width="324" height="3.6" fill="${C.deep}" fill-opacity=".45"/>`;
  out += hatch(rnd, { x: 10, y: 566, w: 324, h: 12 }, { angle: 80, gap: 2, op: 0.15, dash: 12 });
  // door surround, panelled door, fanlight, transom
  const arch = 'M154 578V549Q154 536 172 536Q190 536 190 549V578Z';
  out += `<path d="M150 578V549Q150 532 172 532Q194 532 194 549V578Z" fill="#3b475c"/>`;
  out += `<path d="M150 578V549Q150 532 172 532" fill="none" stroke="${C.cool}" stroke-opacity=".6" stroke-width="1.3"/>`;
  out += `<path d="${arch}" fill="${C.night}"/>`;
  out += `<path d="M154 549Q154 536 172 536" fill="none" stroke="${C.deep}" stroke-width="3" stroke-opacity=".7" transform="translate(1 1)"/>`;
  out += `<path d="M156 551H188M172 538V578M158 556V576M186 556V576M158 576H186" stroke="${C.petrolMid}" stroke-width=".9" fill="none"/>`;
  out += `<path d="M157 549Q157 540 172 540Q187 540 187 549Z" fill="${C.petrol}"/><path d="M172 540V549M165 541.4L168 549M179 541.4L176 549" stroke="${C.petrolMid}" stroke-width=".7"/>`;
  out += `<circle cx="179" cy="562" r="1.6" fill="${C.copperHi}"/><circle cx="179" cy="562" r=".7" fill="${C.copperDk}"/>`;
  out += hatch(rnd, { x: 154, y: 550, w: 36, h: 28 }, { angle: 70, gap: 2, op: 0.4, dash: 6 });
  // porch lantern on a copper bracket: small, warm, the one amber thing below the windows
  out += `<path d="M194 543H204" stroke="${C.copper}" stroke-width="1.6"/><path d="M194 543Q196 548 200 546" stroke="${C.copper}" fill="none" stroke-width="1"/>`;
  out += `<rect x="196.4" y="544.6" width="7.2" height="11.4" fill="${P.honey}" fill-opacity=".88" stroke="${C.copperDk}" stroke-width="1.3"/>`;
  out += `<rect x="199" y="548" width="2" height="4" fill="${P.core}"/><path d="M195.6 544.6L200 541.4L204.4 544.6Z" fill="${C.copper}"/>`;
  out += `<ellipse cx="200" cy="550" rx="13" ry="14" fill="${P.honey}" fill-opacity=".12"/>`;
  // doorstep
  out += `<rect x="141" y="578" width="62" height="10" fill="${C.deep}" fill-opacity=".5" transform="translate(3 2)"/>`;
  out += `<rect x="141" y="578" width="62" height="10" fill="#3c4960"/><rect x="141" y="578" width="62" height="1.4" fill="${C.cool}" fill-opacity=".65"/>`;
  out += `<rect x="141" y="578" width="1.2" height="10" fill="${C.cool}" fill-opacity=".5"/><rect x="141" y="585.6" width="62" height="2.4" fill="${C.deep}" fill-opacity=".45"/>`;
  return out;
}

/** Iron railing between x0 and x1 in house units. Pickets sit on a fixed 7-unit pitch so two pieces drawn separately still join. */
function railing(x0: number, x1: number, o: { gate?: boolean } = {}): string {
  const top = 556, base = 603;
  const pitch = 7;
  let pk = '', tips = '', lit = '';
  const gateL = 131, gateR = 213;
  for (let x = Math.ceil(x0 / pitch) * pitch; x <= x1; x += pitch) {
    if (o.gate && x > gateL && x < gateR) continue;
    pk += `M${x} ${base}V${top}`;
    tips += `M${x - 1.9} ${top}L${x} ${top - 8}L${x + 1.9} ${top}Z`;
    lit += `M${f(x - 0.6)} ${base}V${top}`;
  }
  // rails stop at the gate piers (121 and 223 outer faces), so nothing crosses the doorway
  const spans: Array<[number, number]> = o.gate ? [[x0, 121], [223, x1]] : [[x0, x1]];
  let out = spans.map(([a, b]) => `<rect x="${a}" y="${top + 4}" width="${b - a}" height="2.6" fill="${C.rail}"/><rect x="${a}" y="${top + 31}" width="${b - a}" height="2.6" fill="${C.rail}"/>`).join('');
  out += `<path d="${pk}" stroke="${C.rail}" stroke-width="1.9" fill="none"/><path d="${tips}" fill="${C.rail}"/>`;
  out += `<path d="${lit}" stroke="#4e6784" stroke-opacity=".38" stroke-width=".5" fill="none"/>`;
  // posts and scroll panels
  for (let x = Math.ceil(x0 / 56) * 56; x <= x1; x += 56) {
    if (o.gate && x > gateL - 4 && x < gateR + 4) continue;
    out += `<rect x="${x - 2.1}" y="${top - 3}" width="4.2" height="${base - top + 4}" fill="${C.rail}"/><circle cx="${x}" cy="${top - 5}" r="3" fill="${C.rail}"/>`;
    out += `<path d="M${x + 7} ${top + 22}q10 -17 21 -2q-9 5 -14 -3" stroke="${C.rail}" stroke-width="1.2" fill="none"/>`;
  }
  return out;
}

function gate(): string {
  // open double gate: stone piers with copper ball finials and verdigris, leaves swung back
  let out = '';
  const pier = (x: number): string =>
    `<rect x="${x}" y="548" width="10" height="56" fill="#0b1019"/><rect x="${x - 1.6}" y="545" width="13.2" height="4" fill="#0e1520"/>` +
    `<rect x="${x}" y="548" width="1.2" height="56" fill="#4e6784" fill-opacity=".45"/><rect x="${x - 1.6}" y="545" width="13.2" height="1" fill="#5d7694" fill-opacity=".5"/>` +
    `<circle cx="${x + 5}" cy="540.6" r="4.2" fill="${C.copperDk}"/><circle cx="${x + 4}" cy="539.4" r="2.4" fill="${C.copper}"/><ellipse cx="${x + 6.4}" cy="542.6" rx="2.2" ry="1.8" fill="${C.verdi}" fill-opacity=".75"/>`;
  out += pier(121) + pier(213);
  // Both leaves stand open, swung in toward the door and seen almost edge-on: three close pickets each,
  // hinged at the piers, so the doorstep and door stay clear. Their far edge sits a little lower (depth).
  const leaf = (hinge: number, dir: 1 | -1): string => {
    const xs = [0.8, 3.4, 6].map((d) => hinge + dir * d);
    const far = xs[xs.length - 1]!;
    let l = `<rect x="${f(Math.min(hinge, far))}" y="${556 + 4.6}" width="${f(Math.abs(far - hinge))}" height="2.2" fill="${C.rail}"/>` +
      `<rect x="${f(Math.min(hinge, far))}" y="${556 + 30}" width="${f(Math.abs(far - hinge))}" height="2.2" fill="${C.rail}"/>`;
    xs.forEach((x, i) => {
      const topY = 553 + i * 1.4;
      l += `<path d="M${f(x)} 600V${f(topY)}" stroke="${C.rail}" stroke-width="1.5"/>`;
      l += `<path d="M${f(x - 1.6)} ${f(topY)}L${f(x)} ${f(topY - 7)}L${f(x + 1.6)} ${f(topY)}Z" fill="${C.copperDk}"/>`;
      l += `<path d="M${f(x - 0.3)} ${f(topY - 1)}L${f(x)} ${f(topY - 7)}" stroke="${C.verdi}" stroke-opacity=".8" stroke-width=".9"/>`;
    });
    return l;
  };
  out += leaf(131, 1) + leaf(213, -1);
  return out;
}

/**
 * Bare branch: foreground, dark, tapering, with forked twigs. Every point is kept above y=104, so it
 * never nears a playable window (the top row of Windows starts at y=196). Same seed in both images.
 */
function branch(rnd: Rnd): string {
  const paths: string[] = [];
  const grow = (x: number, y: number, ang: number, len: number, w: number, depth: number): void => {
    let d = `M${f(x)} ${f(y)}`;
    let walked = 0;
    let cx = x, cy = y, a = ang;
    while (walked < len && w > 0.4) {
      const step = Math.min(len - walked, 16 + rnd() * 14);
      a += (rnd() - 0.5) * 0.28 * (depth === 0 ? 0.5 : 1.4);
      const nx = cx + Math.cos(a) * step, ny = cy + Math.sin(a) * step;
      if (ny > 104) break;
      const wn = w * (1 - (step / len) * 0.8);
      paths.push(`<path d="M${f(cx)} ${f(cy)}L${f(nx)} ${f(ny)}" stroke="${C.rail}" stroke-width="${f(wn)}" stroke-linecap="round" fill="none"/>`);
      if (depth < 3 && rnd() < (depth === 0 ? 0.3 : 0.4)) {
        const side = rnd() < 0.5 ? -1 : 1;
        grow(nx, ny, a + side * (0.4 + rnd() * 0.4), len * (0.3 + rnd() * 0.15), wn * 0.55, depth + 1);
      }
      cx = nx; cy = ny; walked += step;
      void d;
    }
  };
  // main limb from off the top right toward the house, thinning as it comes
  grow(800, -70, Math.PI - 0.225, 600, 5.2, 0);
  // a second, lower limb that stays out over the street
  grow(640, 8, Math.PI - 0.12, 260, 2.6, 1);
  return paths.join('') + `<path d="M800 -72L420 8" stroke="#4e6784" stroke-opacity=".3" stroke-width=".5"/>`;
}

/** The facade image: sky halo and moon, roof, crooked chimney, eave and gutter, masonry, courses, pipe, door, near railing, branch. Transparent elsewhere. */
export function facadeSvg(width = 860): string {
  const rnd = mulberry32(20241);
  const height = Math.round((width * ART.H) / ART.W);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ART.W} ${ART.H}" width="${width}" height="${height}">` +
    sharedDefs({ x: 0, y: 0, w: ART.W, h: ART.H }) +
    `<g filter="url(#f-paper)">` +
    moonLayer(rnd) +
    roof(rnd) +
    chimney(rnd) +
    masonry(rnd) +
    stoneCourses(rnd) +
    eave(rnd) +
    downpipe(rnd) +
    groundFloor(rnd) +
    `</g>` +
    `<g filter="url(#f-soft)">` +
    railing(0, ART.W, { gate: true }) +
    gate() +
    branch(mulberry32(77)) +
    `</g></svg>`
  );
}

// ---------- the street (planes 1, 2, neighbours, and the foreground outside the house box) ----------

function sky(rnd: Rnd, vb: Rect): string {
  const x1 = vb.x + vb.w, y1 = vb.y + vb.h;
  let out = `<defs><linearGradient id="g-sky" gradientUnits="userSpaceOnUse" x1="0" y1="${f(vb.y)}" x2="0" y2="470">` +
    `<stop offset="0" stop-color="#060a13"/><stop offset=".3" stop-color="#0d1626"/><stop offset=".62" stop-color="#18283d"/><stop offset=".85" stop-color="#25394f"/><stop offset="1" stop-color="#2f4860"/></linearGradient>` +
    `<radialGradient id="g-moonglow"><stop offset="0" stop-color="#a6bbd6" stop-opacity=".3"/><stop offset=".5" stop-color="#7f9bbd" stop-opacity=".12"/><stop offset="1" stop-color="#7f9bbd" stop-opacity="0"/></radialGradient></defs>`;
  out += `<rect x="${f(vb.x)}" y="${f(vb.y)}" width="${f(vb.w)}" height="${f(vb.h)}" fill="url(#g-sky)"/>`;
  // gouache wash: broad soft blobs of petrol and a trace of plum
  out += `<g filter="url(#f-wash)">`;
  for (let i = 0; i < 14; i++) {
    const x = vb.x + rnd() * vb.w, y = vb.y + rnd() * Math.min(vb.h, 480);
    const plum = rnd() < 0.3;
    out += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(50 + rnd() * 120)}" ry="${f(14 + rnd() * 30)}" fill="${plum ? '#3b2f49' : '#37597a'}" fill-opacity="${f(0.1 + rnd() * 0.12)}"/>`;
  }
  out += `</g>`;
  out += `<circle cx="110" cy="96" r="260" fill="url(#g-moonglow)"/>`;
  // dry-brush sweeps, mostly horizontal
  out += dryBrush(rnd, { x: vb.x, y: vb.y, w: vb.w, h: Math.min(vb.h, 470) }, 240, [['#6d8bb0', 0.05], ['#04070e', 0.065], ['#9db2cc', 0.03], ['#4a6a90', 0.04]], [18, 210], [0.5, 2.8], { tilt: 16, skew: 2.2 });
  // a few long, shallow sweeps at a different lean, so no two bands share an angle
  out += dryBrush(rnd, { x: vb.x, y: vb.y, w: vb.w, h: Math.min(vb.h, 470) }, 26, [['#6d8bb0', 0.045], ['#04070e', 0.05]], [120, 330], [1.2, 3.4], { tilt: 7, skew: 1.4 });
  // soft cloud strips with a brushed lower edge
  for (let i = 0; i < 7; i++) {
    const x = vb.x + rnd() * vb.w, y = 20 + rnd() * 250, l = 70 + rnd() * 140;
    out += `<path d="M${f(x)} ${f(y)}q${f(l / 2)} ${f(-6 - rnd() * 8)} ${f(l)} 0q${f(-l / 2)} ${f(3 + rnd() * 4)} ${f(-l)} 0Z" fill="#5d7ea3" fill-opacity=".12"/>`;
  }
  // stars, none near the moon
  let stars = '';
  for (let i = 0; i < 90; i++) {
    const x = vb.x + rnd() * vb.w, y = vb.y + rnd() * Math.min(vb.h - 80, 400);
    if (Math.hypot(x - 110, y - 96) < 120) continue;
    stars += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(0.35 + rnd() * 0.55)}" fill="${P.parchment}" fill-opacity="${f(0.15 + rnd() * 0.4)}"/>`;
  }
  void x1; void y1;
  return out + stars;
}

/** Plane 2: a hazed roofline of gables and chimney pots, deliberately close to the sky in value. */
function distantRoofline(rnd: Rnd, vb: Rect): string {
  const x0 = vb.x - 20, x1 = vb.x + vb.w + 20;
  let sil = '', pots = '', wins = '', slopes = '';
  let x = x0;
  const base = 190;
  while (x < x1) {
    const w = 44 + rnd() * 52;
    const top = base - 14 - rnd() * 34 + (rnd() < 0.3 ? 20 : 0);
    const kind = rnd();
    const bot = 600;
    if (kind < 0.5) { // gable
      sil += `M${f(x)} ${bot}V${f(top + 26)}L${f(x + w / 2)} ${f(top)}L${f(x + w)} ${f(top + 26)}V${bot}Z`;
      slopes += `M${f(x)} ${f(top + 26)}L${f(x + w / 2)} ${f(top)}`;
    } else if (kind < 0.8) { // hip
      sil += `M${f(x)} ${bot}V${f(top + 22)}L${f(x + w * 0.2)} ${f(top)}H${f(x + w * 0.8)}L${f(x + w)} ${f(top + 22)}V${bot}Z`;
      slopes += `M${f(x)} ${f(top + 22)}L${f(x + w * 0.2)} ${f(top)}`;
    } else { // parapet
      sil += `M${f(x)} ${bot}V${f(top + 12)}H${f(x + w)}V${bot}Z`;
    }
    const cx = x + w * (0.2 + rnd() * 0.6);
    pots += `M${f(cx - 4)} ${f(top + 6)}V${f(top - 10)}H${f(cx + 4)}V${f(top + 6)}Z`;
    if (rnd() < 0.6) pots += `M${f(cx - 1.6)} ${f(top - 10)}V${f(top - 15)}H${f(cx + 1.6)}V${f(top - 10)}Z`;
    for (let i = 0; i < 2; i++) wins += `M${f(x + 8 + i * 22)} ${f(top + 48 + rnd() * 20)}h6v9h-6Z`;
    x += w - 2;
  }
  let out = `<defs><linearGradient id="g-far" gradientUnits="userSpaceOnUse" x1="0" y1="120" x2="0" y2="600"><stop offset="0" stop-color="#1a2b41"/><stop offset=".45" stop-color="#213650"/><stop offset="1" stop-color="#2e4760"/></linearGradient></defs>`;
  out += `<g filter="url(#f-haze)"><path d="${sil}" fill="url(#g-far)"/><path d="${pots}" fill="#1a2b41"/></g>`;
  out += `<path d="${wins}" fill="#3d5b78" fill-opacity=".5"/>`;
  out += `<path d="${slopes}" stroke="${C.cool}" stroke-opacity=".28" stroke-width="1.1" fill="none"/>`;
  out += hatch(rnd, { x: x0, y: 150, w: x1 - x0, h: 120 }, { angle: 60, gap: 3.6, op: 0.07, color: '#9db2cc', dash: 10 });
  // air between the planes: a thin pale veil rising from the street
  out += `<rect x="${f(x0)}" y="250" width="${f(x1 - x0)}" height="350" fill="#3a5470" fill-opacity=".14"/>`;
  return out;
}

interface Bldg { x0: number; x1: number; top: number; tone: string; roofTone: string; seed: number; dim?: number; shop?: boolean; warm?: number }

/** Plane 3b: a dim neighbouring house. Irregular, low-value windows; at most a couple faintly warm across the street. */
function neighbour(b: Bldg): string {
  const rnd = mulberry32(b.seed);
  const w = b.x1 - b.x0;
  const id = `nb${b.seed}`;
  const bodyTop = b.top + 30;
  let out = `<defs><clipPath id="${id}"><rect x="${b.x0}" y="${bodyTop}" width="${w}" height="${590 - bodyTop}"/></clipPath>` +
    `<linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8aa3c4" stop-opacity=".16"/><stop offset=".4" stop-color="#8aa3c4" stop-opacity="0"/><stop offset="1" stop-color="${C.deep}" stop-opacity=".5"/></linearGradient></defs>`;
  // roof slope and chimney stack behind the parapet
  out += `<polygon points="${b.x0 - 2},${bodyTop + 2} ${b.x0 + w * 0.14},${b.top} ${b.x1 - w * 0.14},${b.top} ${b.x1 + 2},${bodyTop + 2}" fill="${b.roofTone}"/>`;
  let roofRows = '';
  for (let y = b.top + 5; y < bodyTop; y += 5) roofRows += `M${b.x0 + w * 0.1} ${y}H${b.x1 - w * 0.1}`;
  out += `<path d="${roofRows}" stroke="${C.deep}" stroke-opacity=".5" stroke-width=".8"/>`;
  out += `<path d="M${b.x0 - 2} ${bodyTop + 2}L${b.x0 + w * 0.14} ${b.top}H${b.x1 - w * 0.14}" stroke="${C.cool}" stroke-opacity=".22" stroke-width="1" fill="none"/>`;
  const cx = b.x0 + w * (0.25 + rnd() * 0.5);
  out += `<rect x="${f(cx)}" y="${b.top - 22}" width="14" height="26" fill="${b.roofTone}"/><rect x="${f(cx)}" y="${b.top - 22}" width="1.2" height="26" fill="${C.cool}" fill-opacity=".25"/>`;
  out += `<rect x="${f(cx + 2)}" y="${b.top - 31}" width="4" height="10" fill="${C.clay}" fill-opacity=".55"/><rect x="${f(cx + 8)}" y="${b.top - 29}" width="4" height="8" fill="${C.clay}" fill-opacity=".5"/>`;
  // brick body
  out += `<g clip-path="url(#${id})"><rect x="${b.x0}" y="${bodyTop}" width="${w}" height="${590 - bodyTop}" fill="${b.tone}"/>`;
  let courses = '';
  for (let y = bodyTop + 7; y < 590; y += 8) courses += `M${b.x0} ${y}H${b.x1}`;
  out += `<path d="${courses}" stroke="${C.deep}" stroke-opacity=".38" stroke-width=".9"/>`;
  out += dryBrush(rnd, { x: b.x0, y: bodyTop, w, h: 590 - bodyTop }, 80, [['#8aa3c4', 0.06], [C.deep, 0.14]], [14, 50], [0.6, 1.4]);
  // Windows: irregular, not a grid. Storey heights, window widths, heights and spacing all vary, some
  // bays are left blank, most panes are near-black, a few carry a dim blue blind, and the building may
  // have a shop front at street level. At most `warm` panes are faintly warm (never honey-bright).
  const shopTop = b.shop ? 522 : 590;
  const slots: Array<[number, number, number, number]> = []; // x, y, w, h of every window drawn
  let wy = bodyTop + 12 + rnd() * 10;
  while (wy < shopTop - 30) {
    const fh = 38 + rnd() * 20; // storey height varies
    const wh = Math.min(fh - 12, 18 + rnd() * 16);
    if (rnd() > 0.13) {
      const pitch = 26 + rnd() * 16;
      const n = Math.max(1, Math.floor((w - 12) / pitch));
      const lead = 6 + rnd() * Math.max(0, w - 12 - n * pitch);
      for (let k = 0; k < n; k++) {
        if (rnd() < 0.2) continue; // a blank bay
        const ww = 11 + rnd() * 10;
        const px = b.x0 + lead + k * pitch + (rnd() - 0.5) * 6;
        if (px + ww > b.x1 - 3 || px < b.x0 + 3) continue;
        slots.push([px, wy + (rnd() - 0.5) * 3, ww, wh + (rnd() - 0.5) * 5]);
      }
    }
    wy += fh;
  }
  const warmAt = new Set<number>();
  for (let k = 0; k < (b.warm ?? 0) && slots.length; k++) warmAt.add(Math.floor(rnd() * slots.length));
  slots.forEach(([wx, y, ww, wh], idx) => {
    const warm = warmAt.has(idx);
    const blind = !warm && rnd() < 0.18;
    out += `<rect x="${f(wx - 2.4)}" y="${f(y - 3.6)}" width="${f(ww + 4.8)}" height="3.6" fill="#1f2838"/>`;
    out += `<rect x="${f(wx)}" y="${f(y)}" width="${f(ww)}" height="${f(wh)}" fill="#080e18"/>`;
    out += `<rect x="${f(wx + 1.2)}" y="${f(y + 1.2)}" width="${f(ww - 2.4)}" height="${f(wh - 2.4)}" fill="${warm ? '#5e4630' : blind ? '#142231' : '#0b131e'}"/>`;
    if (blind) out += `<rect x="${f(wx + 1.2)}" y="${f(y + 1.2)}" width="${f(ww - 2.4)}" height="${f((wh - 2.4) * (0.25 + rnd() * 0.45))}" fill="#22364b" fill-opacity=".5"/>`;
    out += `<path d="M${f(wx + ww / 2)} ${f(y + 1.2)}V${f(y + wh - 1.2)}" stroke="#04070d" stroke-opacity=".7" stroke-width=".8"/>`;
    out += `<rect x="${f(wx - 1.6)}" y="${f(y + wh)}" width="${f(ww + 3.2)}" height="2.6" fill="#1f2838"/>`;
  });
  if (b.shop) {
    // street-level shop front: a fascia board, one wide dark window, a recessed door; cool, never warm
    const sx = b.x0 + 6, sw = w - 12;
    out += `<rect x="${f(sx)}" y="${shopTop}" width="${f(sw)}" height="13" fill="#161d2b"/><rect x="${f(sx)}" y="${shopTop}" width="${f(sw)}" height="1" fill="${C.cool}" fill-opacity=".18"/>`;
    out += `<path d="M${f(sx + 6)} ${shopTop + 6.5}h${f(sw * (0.3 + rnd() * 0.3))}" stroke="#2b3a50" stroke-width="3" stroke-linecap="round"/>`;
    const doorX = sx + sw * (0.15 + rnd() * 0.6);
    out += `<rect x="${f(sx)}" y="${shopTop + 15}" width="${f(sw)}" height="${577 - shopTop - 15}" fill="#05090f"/>`;
    out += `<rect x="${f(sx + 2)}" y="${shopTop + 17}" width="${f(doorX - sx - 4)}" height="${577 - shopTop - 21}" fill="#0f1a28"/>`;
    out += `<rect x="${f(doorX + 12)}" y="${shopTop + 17}" width="${f(sx + sw - doorX - 14)}" height="${577 - shopTop - 21}" fill="#0f1a28"/>`;
    out += `<path d="M${f(sx + 4)} ${shopTop + 20}l9 -0 -5 14z" fill="#9db2cc" fill-opacity=".07"/>`;
  }
  out += hatch(rnd, { x: b.x0 + w * 0.5, y: bodyTop, w: w * 0.5, h: 590 - bodyTop }, { angle: 58, gap: 3, op: 0.22, dash: 10 });
  out += `<rect x="${b.x0}" y="${bodyTop}" width="${w}" height="${590 - bodyTop}" fill="url(#${id}g)"/>`;
  // keep every neighbour well below the facade in value (plane 3b), and darker still toward the street edge
  out += `<rect x="${b.x0}" y="${bodyTop}" width="${w}" height="${590 - bodyTop}" fill="${C.night}" fill-opacity="${b.dim ?? 0.35}"/>`;
  out += `<rect x="${b.x0}" y="${bodyTop}" width="1.6" height="${590 - bodyTop}" fill="${C.cool}" fill-opacity=".3"/></g>`;
  return out;
}

function streetLamp(x: number): string {
  let out = `<defs><radialGradient id="g-lamp"><stop offset="0" stop-color="#ecd9a8" stop-opacity=".34"/><stop offset=".35" stop-color="#e2cc9a" stop-opacity=".12"/><stop offset="1" stop-color="#e2cc9a" stop-opacity="0"/></radialGradient></defs><circle cx="${x}" cy="452" r="56" fill="url(#g-lamp)"/>`;
  out += `<rect x="${x - 1.6}" y="468" width="3.2" height="120" fill="#1a1612"/><rect x="${x - 1.6}" y="468" width="0.9" height="120" fill="${C.copperHi}" fill-opacity=".5"/>`;
  out += `<rect x="${x - 4}" y="574" width="8" height="14" fill="${C.copperDk}"/><rect x="${x - 3}" y="496" width="6" height="3" fill="${C.copper}"/>`;
  out += `<path d="M${x - 9} 446L${x} 434L${x + 9} 446Z" fill="${C.copper}"/><path d="M${x - 9} 446L${x} 434" stroke="${C.copperHi}" stroke-width="1"/>`;
  out += `<path d="M${x - 6} 446H${x + 6}L${x + 4.6} 466H${x - 4.6}Z" fill="#d8c79c" fill-opacity=".75" stroke="${C.copperDk}" stroke-width="1.4"/>`;
  out += `<rect x="${x - 7}" y="466" width="14" height="3" fill="${C.copperDk}"/><circle cx="${x}" cy="432" r="2" fill="${C.verdi}" fill-opacity=".85"/><ellipse cx="${x + 5}" cy="441" rx="3" ry="1.6" fill="${C.verdi}" fill-opacity=".6"/>`;
  return out;
}

function pavement(rnd: Rnd, vb: Rect): string {
  const x0 = vb.x, x1 = vb.x + vb.w, y1 = vb.y + vb.h;
  let out = `<defs><linearGradient id="g-pave" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#17222f"/><stop offset=".5" stop-color="#1c2a3a"/><stop offset="1" stop-color="#101923"/></linearGradient></defs>`;
  out += `<rect x="${f(x0)}" y="577" width="${f(x1 - x0)}" height="${f(y1 - 577 + 1)}" fill="url(#g-pave)"/>`;
  out += `<rect x="${f(x0)}" y="577" width="${f(x1 - x0)}" height="1.4" fill="${C.cool}" fill-opacity=".28"/>`;
  let seams = '';
  for (const y of [586, 595.5, 606, 618]) {
    seams += `M${f(x0)} ${y}H${f(x1)}`;
    for (let x = Math.floor(x0 / 38) * 38 + ((y * 7) % 19); x < x1; x += 34 + (y % 5)) seams += `M${x} ${y}v${f(y < 590 ? 9 : 10.5)}`;
  }
  out += `<path d="${seams}" stroke="#05090f" stroke-opacity=".5" stroke-width=".9" fill="none"/>`;
  out += dryBrush(rnd, { x: x0, y: 578, w: x1 - x0, h: y1 - 578 }, 90, [['#6d8bb0', 0.08], ['#02050a', 0.2]], [10, 60], [0.5, 1.6]);
  out += hatch(rnd, { x: x0, y: 580, w: x1 - x0, h: y1 - 580 }, { angle: 8, gap: 2.4, op: 0.3, dash: 24 });
  return out;
}

/** The street image for a scene (house-unit viewBox; the facade box is clipped out of the foreground). */
export function streetSvg(scene: Scene, width?: number): string {
  const g = SCENES[scene];
  const px = width ?? g.w;
  const height = Math.round((px * g.h) / g.w);
  const { vb } = g;
  const rnd = mulberry32(scene === 'desktop' ? 31 : 47);
  const vx1 = vb.x + vb.w;
  // the facade image supplies the foreground inside the house box; outside it the street supplies it
  const outsideBox = `<clipPath id="c-out" clipPathUnits="userSpaceOnUse"><path clip-rule="evenodd" d="M${f(vb.x - 2)} ${f(vb.y - 2)}H${f(vx1 + 2)}V${f(vb.y + vb.h + 2)}H${f(vb.x - 2)}ZM0 ${f(vb.y - 2)}V${f(vb.y + vb.h + 2)}H${ART.W}V${f(vb.y - 2)}Z"/></clipPath>`;
  const right: Bldg[] = [
    { x0: 346, x1: 450, top: 150, tone: '#2a2531', roofTone: '#1b2331', seed: 5, dim: 0.42, warm: 1 },
    { x0: 450, x1: 548, top: 196, tone: '#2c2833', roofTone: '#1d2534', seed: 6, dim: 0.5, shop: true },
    { x0: 548, x1: 720, top: 132, tone: '#282331', roofTone: '#1a2230', seed: 7, dim: 0.5, shop: true },
  ];
  const left: Bldg[] = [
    { x0: -140, x1: -14, top: 300, tone: '#231f2b', roofTone: '#161d2a', seed: 8, dim: 0.58, warm: 1 },
    { x0: -300, x1: -140, top: 276, tone: '#252130', roofTone: '#171f2c', seed: 9, dim: 0.64, shop: true },
    { x0: -560, x1: -300, top: 312, tone: '#221e2a', roofTone: '#151c28', seed: 10, dim: 0.68 },
  ];
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f(vb.x)} ${f(vb.y)} ${f(vb.w)} ${f(vb.h)}" width="${px}" height="${height}">` +
    sharedDefs(vb) +
    `<defs>${outsideBox}</defs>` +
    `<g filter="url(#f-paper)">` +
    sky(rnd, vb) +
    distantRoofline(rnd, vb) +
    left.map(neighbour).join('') +
    right.map(neighbour).join('') +
    streetLamp(396) +
    pavement(rnd, vb) +
    // vignette, so the corners fall away without a hard edge
    `<defs><radialGradient id="g-vig" cx=".56" cy=".5" r=".75"><stop offset=".55" stop-color="${C.deep}" stop-opacity="0"/><stop offset="1" stop-color="${C.deep}" stop-opacity=".62"/></radialGradient></defs>` +
    `<rect x="${f(vb.x)}" y="${f(vb.y)}" width="${f(vb.w)}" height="${f(vb.h)}" fill="url(#g-vig)"/>` +
    `</g>` +
    `<g clip-path="url(#c-out)"><g filter="url(#f-soft)">` +
    railing(Math.floor(vb.x / 7) * 7, Math.ceil(vx1 / 7) * 7) +
    // end piers just outside the house box, copper ball finials with verdigris
    [-30, 352].map((x) =>
      `<rect x="${x}" y="530" width="12" height="76" fill="#0b1019"/><rect x="${x - 2}" y="526" width="16" height="5" fill="#0e1520"/><rect x="${x}" y="530" width="1.3" height="76" fill="#4e6784" fill-opacity=".45"/>` +
      `<circle cx="${x + 6}" cy="519" r="5.4" fill="${C.copperDk}"/><circle cx="${x + 4.6}" cy="517.6" r="3" fill="${C.copper}"/><ellipse cx="${x + 8}" cy="522" rx="2.8" ry="2.2" fill="${C.verdi}" fill-opacity=".75"/>`,
    ).join('') +
    branch(mulberry32(77)) +
    `</g></g></svg>`
  );
}
