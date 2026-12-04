// Porchlight art: reusable SVG symbols and the facade layout.
// A hand-cut paper theatre photographed at night. Light comes from the upper left, so lit
// edges sit top/left and every projecting sill throws a short shadow down and to the right.
// Only the six palette colours are used; every other tone is one of them at partial opacity.
import type { Board } from '../core/board';

export const PALETTE = {
  ink: '#131827', // sky, deepest shadow
  slate: '#394459', // moon-facing surfaces
  plum: '#42333F', // brick
  parchment: '#EAD9B6', // lettering, candle wax, moon
  honey: '#EDAC58', // candlelit rooms
  core: '#FFF0BE', // flame cores and strongest highlights only
} as const;
const P = PALETTE;
/** Cool moonlit stone edge (upper left) and the stone body, matching the baked facade's courses. */
const COOL = '#9db2cc';
const STONE = '#425068';

/** Layout constants shared with the touch layer (task 4.2) so buttons align with the art. */
export const ART = {
  W: 344,
  H: 604,
  wall: { x: 10, y: 188, w: 324, h: 390 },
  grid: { x: 18, y: 196, cellW: 60, cellH: 66 },
} as const;

export function cellRect(r: number, c: number): { x: number; y: number; w: number; h: number } {
  return { x: ART.grid.x + c * ART.grid.cellW, y: ART.grid.y + r * ART.grid.cellH, w: ART.grid.cellW, h: ART.grid.cellH };
}

export type WindowVisual = 'unlit' | 'lit' | 'candle';

export interface HouseModel {
  board: Board;
  /** Visual state per cell; only read for window cells. */
  visuals: WindowVisual[][];
  /** Numbered bricks whose digit is exceeded, keyed "r,c". */
  exceeded?: ReadonlySet<string>;
}

// ---------- small helpers ----------

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const sym = (id: string, vb: string, body: string): string =>
  `<symbol id="${id}" viewBox="${vb}" overflow="visible">${body}</symbol>`;
const f1 = (n: number): string => n.toFixed(1);

/** Which interior silhouette (0-5) a window holds, or -1 for none (about 40% bare). */
export function silhouetteFor(r: number, c: number): number {
  const h = (r * 7 + c * 13 + r * c * 5 + 3) % 10;
  return h < 6 ? h : -1;
}

// ---------- reusable symbols (cell space is 60 x 66) ----------

function symbols(): string {
  const out: string[] = [];

  // One course of brick: joints every 20 units, mortar line along the bottom.
  out.push(
    sym(
      'sym-brick-course',
      '0 0 40 8',
      `<path d="M0 7.2H40" stroke="${P.ink}" stroke-opacity=".7" stroke-width="1.1"/>` +
        `<path d="M.4 0V7M20.4 0V7" stroke="${P.ink}" stroke-opacity=".7" stroke-width="1"/>` +
        `<path d="M1 .5H19.5M21 .5H39.5" stroke="${P.slate}" stroke-opacity=".55" stroke-width=".8"/>`,
    ),
  );

  // Carved lintel with keystone and two incised grooves. Edge light and shade live in sym-edge / sym-edge-shade.
  out.push(
    sym(
      'sym-lintel',
      '0 0 60 66',
      `<path d="M54 11H60L57 14H54Z" fill="${P.ink}" fill-opacity=".5"/>` +
        `<rect x="3" y="2" width="54" height="9" fill="${STONE}"/>` +
        `<path d="M26 2h8l-1.2 9h-5.6z" fill="${COOL}" fill-opacity=".14"/>` +
        `<path d="M8 6.6h14M38 6.6h14" stroke="${P.ink}" stroke-opacity=".5" stroke-width=".9"/>`,
    ),
  );

  // Recessed frame: stone surround and a dark reveal; light catches the right and bottom inner walls.
  out.push(
    sym(
      'sym-frame',
      '0 0 60 66',
      `<rect x="6" y="11" width="48" height="46" fill="${STONE}"/>` +
        `<rect x="8" y="13" width="44" height="42" fill="${P.ink}"/>` +
        `<rect x="51" y="13" width="1" height="42" fill="${STONE}"/>` +
        `<rect x="8" y="54" width="44" height="1" fill="${STONE}"/>`,
    ),
  );

  // Cool upper-left edge light (lintel, surround, sill) and the matching lower-right shade.
  out.push(
    sym(
      'sym-edge',
      '0 0 60 66',
      `<rect x="3" y="2" width="54" height="1.3" fill="${COOL}" fill-opacity=".8"/>` +
        `<rect x="3" y="2" width="1.2" height="9" fill="${COOL}" fill-opacity=".6"/>` +
        `<rect x="6" y="11" width="48" height="1.1" fill="${COOL}" fill-opacity=".55"/>` +
        `<rect x="6" y="11" width="1.1" height="46" fill="${COOL}" fill-opacity=".5"/>` +
        `<rect x="3" y="57" width="54" height="1.5" fill="${COOL}" fill-opacity=".9"/>` +
        `<rect x="3" y="57" width="1.3" height="6" fill="${COOL}" fill-opacity=".7"/>`,
    ),
  );
  out.push(
    sym(
      'sym-edge-shade',
      '0 0 60 66',
      `<rect x="55.6" y="3" width="1.4" height="8" fill="${P.ink}" fill-opacity=".5"/>` +
        `<rect x="3" y="10" width="54" height="1" fill="${P.ink}" fill-opacity=".55"/>` +
        `<rect x="52.9" y="12" width="1.1" height="45" fill="${P.ink}" fill-opacity=".5"/>` +
        `<rect x="6" y="56" width="48" height="1" fill="${P.ink}" fill-opacity=".5"/>` +
        `<rect x="55.7" y="58" width="1.3" height="5" fill="${P.ink}" fill-opacity=".6"/>`,
    ),
  );

  out.push(
    sym(
      'sym-glass-cool',
      '0 0 60 66',
      `<rect x="11" y="16" width="38" height="37" fill="url(#grad-cool)"/>` +
        `<path d="M11 16H27L11 38Z" fill="${P.parchment}" fill-opacity=".07"/>`,
    ),
  );
  out.push(sym('sym-glass-amber', '0 0 60 66', `<rect x="11" y="16" width="38" height="37" fill="url(#grad-amber)"/>`));

  // Shadow thrown onto the glass by the top and left of the frame (light from upper left).
  out.push(
    sym('sym-reveal-shadow', '0 0 60 66', `<path d="M11 16H49V21.5H16.5V53H11Z" fill="${P.ink}" fill-opacity=".6"/>`),
  );

  // Meeting rail of the sash, and a dark interior ledge behind whatever stands on the sill.
  out.push(
    sym(
      'sym-rail',
      '0 0 60 66',
      `<rect x="11" y="27" width="38" height="2.4" fill="${P.plum}"/>` +
        `<rect x="11" y="27" width="38" height=".8" fill="${P.parchment}" fill-opacity=".22"/>` +
        `<rect x="11" y="49" width="38" height="4" fill="${P.ink}" fill-opacity=".55"/>`,
    ),
  );

  // Tied-back drapes and a scalloped valance; colour is set per state in CSS.
  out.push(
    sym(
      'sym-curtain',
      '0 0 60 66',
      `<path d="M11 16H17.8C17.2 24 15 30 15.6 36C15 42 13 48 11.6 53H11Z"/>` +
        `<path d="M49 16H42.2C42.8 24 45 30 44.4 36C45 42 47 48 48.4 53H49Z"/>` +
        `<path d="M11 16H49V19Q44 21.4 39 19Q34 21.4 29 19Q24 21.4 19 19Q14 21.4 11 19Z"/>`,
    ),
  );

  // Stone sill and its short shadow (the sill shape pushed 3 right, 3 down).
  out.push(
    sym(
      'sym-sill-shadow',
      '0 0 60 66',
      `<rect x="6" y="60" width="54" height="6" fill="${P.ink}" fill-opacity=".62"/>`,
    ),
  );
  out.push(
    sym(
      'sym-sill',
      '0 0 60 66',
      `<rect x="3" y="57" width="54" height="6" fill="${STONE}"/>` +
        `<rect x="3" y="61.6" width="54" height="1.4" fill="${P.ink}" fill-opacity=".45"/>`,
    ),
  );
  // Honey rim on the sill's top edge, only while a candle burns on it.
  out.push(sym('sym-sill-warm', '0 0 60 66', `<rect x="14" y="57" width="32" height="1.6" fill="${P.honey}" fill-opacity=".85"/>`));
  // Warm spill thrown onto the masonry under a burning candle's sill: a soft honey wash, clipped to start below the sill.
  out.push(
    sym(
      'sym-spill',
      '0 0 60 66',
      `<g clip-path="url(#clip-spill)"><ellipse cx="30" cy="63" rx="38" ry="17" fill="url(#grad-spill)"/></g>`,
    ),
  );

  // Wax candle: ivory body with a dark outline, wick, dark saucer. The flame is drawn (and flickers)
  // in the fx layer, outside the grain filter.
  // A dark ledge band and soft shadow behind it keep it from dissolving into the amber glow.
  out.push(
    sym(
      'sym-candle',
      '0 0 20 30',
      `<ellipse cx="10" cy="19" rx="8.4" ry="12" fill="${P.ink}" fill-opacity=".42"/>` +
        `<ellipse cx="10" cy="28.2" rx="8.6" ry="2.1" fill="${P.ink}" stroke="${P.plum}" stroke-width=".8"/>` +
        `<rect x="5.4" y="12.6" width="9.2" height="15.6" rx="1.2" fill="${P.parchment}" stroke="${P.ink}" stroke-width="1.5"/>` +
        `<rect x="12" y="13.8" width="2" height="13.4" fill="${P.plum}" fill-opacity=".3"/>` +
        `<rect x="6.7" y="14" width="1.5" height="13" fill="${P.core}" fill-opacity=".55"/>` +
        `<path d="M6.2 15.6H13.8V16.6Q12.4 19 11.4 16.8Q10 19.8 8.8 16.8Q7.6 18.6 6.2 16.8Z" fill="${P.parchment}" stroke="${P.ink}" stroke-width=".7"/>` +
        `<path d="M10 12.8V9.4" stroke="${P.ink}" stroke-width="1.4" stroke-linecap="round"/>`
    ),
  );

  // Interior silhouettes (glass space x 11-49, y 16-53). The sill centre (x 21-39, y > 34) stays clear.
  const dark = 'class="sil-fill"';
  out.push(
    sym(
      'sym-sil-0', // bent lampshade on a cord
      '0 0 60 66',
      `<path d="M17.4 16V23.6" stroke-width="1" class="sil-line"/>` +
        `<path ${dark} d="M12.4 32.6L15.6 24.2L20.8 25.2L21.8 33.2Q17 34.6 12.4 32.6Z"/>`,
    ),
  );
  out.push(
    sym(
      'sym-sil-1', // coat on a hanger
      '0 0 60 66',
      `<path d="M44 17.5V21M38.4 25.4L44 21.2L49.6 25.4" stroke-width="1.1" class="sil-line"/>` +
        `<path ${dark} d="M39.4 25.2Q44 22.8 48.8 25.2L50.4 42L47.8 42.4L47.2 34L46.8 49L41.2 49L40.8 34L40.2 42.4L37.6 42Z"/>`,
    ),
  );
  out.push(
    sym(
      'sym-sil-2', // potted plant
      '0 0 60 66',
      `<path ${dark} d="M12.4 53L13.8 46H20.4L21.8 53Z"/>` +
        `<path ${dark} d="M16.6 46C12 40 11 35 13 31C15.6 35 17 40 16.6 46Z"/>` +
        `<path ${dark} d="M17.4 46C19.2 40 20.6 36 21.6 33C22.6 38 20.6 43 17.4 46Z"/>` +
        `<path ${dark} d="M16 46C12 44 10 41 11 38C14 40 15.6 42 16 46Z"/>`,
    ),
  );
  out.push(
    sym(
      'sym-sil-3', // chair back
      '0 0 60 66',
      `<rect ${dark} x="40" y="36" width="2.2" height="17"/><rect ${dark} x="46.8" y="36" width="2.2" height="17"/>` +
        `<rect ${dark} x="39.4" y="34.6" width="10.8" height="2.6"/><rect ${dark} x="39" y="47" width="11.4" height="2.2"/>` +
        `<rect ${dark} x="43.6" y="37" width="1.1" height="10"/><rect ${dark} x="45.4" y="37" width="1.1" height="10"/>`,
    ),
  );
  out.push(
    sym(
      'sym-sil-4', // lace curtain panel with a scalloped hem
      '0 0 60 66',
      `<path ${dark} fill-rule="evenodd" d="M11 16H22.4V38.5Q20.6 41.2 18.7 38.5Q16.8 41.2 14.9 38.5Q13 41.2 11 38.5ZM15 22a1 1 0 1 0 .01 0ZM18.6 27a1 1 0 1 0 .01 0ZM14 31a1 1 0 1 0 .01 0Z"/>`,
    ),
  );
  out.push(
    sym(
      'sym-sil-5', // tall wardrobe edge
      '0 0 60 66',
      `<rect ${dark} x="41" y="20.4" width="9" height="33"/><rect ${dark} x="40" y="19" width="11" height="2.4"/>` +
        `<path d="M45.6 24V50" stroke="${P.ink}" stroke-opacity=".5" stroke-width=".7"/>`,
    ),
  );

  // Carved numerals as stroked paths (no font dependency), drawn in a 20 x 30 box.
  const glyph = (d: string): string =>
    `fill="none" stroke-width="4.4" stroke-linejoin="miter" stroke-linecap="butt"><path d="${d}"/>`;
  const digits = [
    'M10 2.4C3.6 2.4 3.6 27.6 10 27.6C16.4 27.6 16.4 2.4 10 2.4Z',
    'M5.4 7.6L11 2.4V27.6M4.6 27.6H17.4',
    'M3.4 9C3.4 1.6 16.6 1.6 16.6 9C16.6 16 3.4 21.4 3.4 27.6H17',
    'M3.8 3H16.2L9.4 13.6C18.6 12.4 18.2 28.4 3.2 26',
    'M14 27.6V2.6L2.6 20.2H19',
  ];
  digits.forEach((d, i) => {
    out.push(`<symbol id="sym-d${i}" viewBox="0 0 20 30" overflow="visible"><g ${glyph(d)}</g></symbol>`);
  });

  return out.join('');
}

// ---------- gradients, patterns, filter ----------

/** Grain for the flat Practice scenery only. The baked facade carries its own grain, so the live cells are never filtered. */
function paperGrain(): string {
  return (
    `<filter id="paper-grain" filterUnits="userSpaceOnUse" x="0" y="0" width="${ART.W}" height="${ART.H}" color-interpolation-filters="sRGB">` +
    `<feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="3" seed="7" result="fine"/>` +
    `<feColorMatrix in="fine" type="matrix" values=".14 0 0 0 .86  .14 0 0 0 .86  .14 0 0 0 .86  0 0 0 0 1" result="fineTone"/>` +
    `<feTurbulence type="fractalNoise" baseFrequency=".035 .11" numOctaves="2" seed="3" result="fibre"/>` +
    `<feColorMatrix in="fibre" type="matrix" values=".16 0 0 0 .84  .16 0 0 0 .84  .16 0 0 0 .84  0 0 0 0 1" result="fibreTone"/>` +
    `<feBlend in="SourceGraphic" in2="fineTone" mode="multiply" result="a"/>` +
    `<feBlend in="a" in2="fibreTone" mode="multiply" result="b"/>` +
    `<feComposite in="b" in2="SourceGraphic" operator="in"/>` +
    `</filter>` 
  );
}


function defs(withGrain: boolean): string {
  const grad = (id: string, attrs: string, stops: Array<[number, string, number?]>): string =>
    `<${attrs.startsWith('r') ? 'radialGradient' : 'linearGradient'} id="${id}" ${attrs.replace(/^[rl] /, '')}>` +
    stops.map(([o, c, op]) => `<stop offset="${o}" stop-color="${c}"${op === undefined ? '' : ` stop-opacity="${op}"`}/>`).join('') +
    `</${attrs.startsWith('r') ? 'radialGradient' : 'linearGradient'}>`;

  return (
    `<defs>` +
    symbols() +
    (withGrain ? paperGrain() : '') +
    grad('grad-cool', 'l x1="0" y1="0" x2="1" y2="1"', [[0, P.slate], [1, P.ink]]) +
    grad('grad-amber', 'r cx=".5" cy=".62" r=".78"', [[0, P.honey], [0.55, P.honey], [1, P.plum]]) +
    // Warm edge light entering from the side that faces the candle.
    grad('grad-edge-N', 'l x1="0" y1="0" x2="0" y2="1"', [[0, P.honey, 0.85], [1, P.honey, 0]]) +
    grad('grad-edge-S', 'l x1="0" y1="1" x2="0" y2="0"', [[0, P.honey, 0.85], [1, P.honey, 0]]) +
    grad('grad-edge-W', 'l x1="0" y1="0" x2="1" y2="0"', [[0, P.honey, 0.85], [1, P.honey, 0]]) +
    grad('grad-edge-E', 'l x1="1" y1="0" x2="0" y2="0"', [[0, P.honey, 0.85], [1, P.honey, 0]]) +
    grad('grad-spill', 'r cx=".5" cy=".5" r=".5"', [[0, P.honey, 0.8], [0.5, P.honey, 0.38], [1, P.honey, 0]]) +
    `<clipPath id="clip-spill"><rect x="-6" y="63" width="72" height="19"/></clipPath>` +
    grad('grad-glow', 'r cx=".5" cy=".5" r=".5"', [[0, P.parchment, 0.5], [1, P.parchment, 0]]) +
    grad('grad-moon', 'r cx=".4" cy=".36" r=".72"', [[0, P.parchment], [0.55, P.parchment], [1, P.slate]]) +
    grad('grad-halo', 'r cx=".5" cy=".5" r=".5"', [[0.4, P.slate, 0.42], [0.6, P.slate, 0.2], [0.8, P.slate, 0.06], [1, P.slate, 0]]) +
    grad('grad-wall', 'l x1="0" y1="0" x2="1" y2="1"', [[0, P.slate, 0.34], [0.5, P.slate, 0], [1, P.ink, 0.42]]) +
    grad('grad-cornice-shade', 'l x1="0" y1="0" x2="0" y2="1"', [[0, P.ink, 0.65], [1, P.ink, 0]]) +
    grad('grad-roof', 'l x1="0" y1="0" x2="1" y2="0"', [[0, P.slate], [0.55, P.slate, 0.7], [1, P.plum]]) +
    grad('grad-cloud', 'r cx=".5" cy=".5" r=".5"', [[0, P.slate, 0.34], [0.5, P.slate, 0.18], [0.8, P.slate, 0.05], [1, P.slate, 0]]) +
    grad('grad-ground', 'l x1="0" y1="0" x2="0" y2="1"', [[0, P.slate, 0.4], [1, P.slate, 0]]) +
    `<clipPath id="clip-glass"><rect x="11" y="16" width="38" height="37"/></clipPath>` +
    `<pattern id="pat-brick" width="40" height="16" patternUnits="userSpaceOnUse">` +
    `<rect width="40" height="16" fill="${P.plum}"/>` +
    `<use href="#sym-brick-course" width="40" height="8"/>` +
    `<use href="#sym-brick-course" x="10" y="8" width="40" height="8"/>` +
    `<use href="#sym-brick-course" x="-30" y="8" width="40" height="8"/>` +
    `</pattern>` +
    `</defs>`
  );
}

// ---------- scenery ----------

export function sky(): string {
  const rnd = mulberry32(11);
  let stars = '';
  for (let i = 0; i < 26; i++) {
    const x = 6 + rnd() * 332;
    const y = 6 + rnd() * 100;
    const nearMoon = Math.hypot(x - 110, y - 96) < 62;
    const nearChimney = x > 118 && x < 170 && y > 52;
    const nr = rnd();
    if (nearMoon || nearChimney) continue;
    stars += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(0.6 + nr * 0.8)}" fill="${P.parchment}" fill-opacity="${f1(0.3 + nr * 0.45)}"/>`;
  }
  return (
    // no sky fill: the page background is the same ink, so the art has no visible bounding box
    stars +
    // cut-paper cloud strips, kept well away from the roofline
    `<g opacity=".7"><ellipse cx="60" cy="33" rx="52" ry="11" fill="url(#grad-cloud)"/>` +
    `<ellipse cx="92" cy="29" rx="34" ry="8" fill="url(#grad-cloud)"/></g>` +
    `<g opacity=".7"><ellipse cx="268" cy="73" rx="40" ry="8" fill="url(#grad-cloud)"/>` +
    `<ellipse cx="292" cy="68" rx="26" ry="6" fill="url(#grad-cloud)"/></g>`
  );
}

export function moon(): string {
  // Off-centre, upper left; the roof and chimney sit in front of it.
  return (
    `<circle cx="110" cy="96" r="84" fill="url(#grad-halo)"/>` +
    `<circle cx="110" cy="96" r="38" fill="url(#grad-moon)" fill-opacity=".92"/>` +
    `<circle cx="98" cy="84" r="6" fill="${P.slate}" fill-opacity=".3"/>` +
    `<circle cx="118" cy="108" r="4.2" fill="${P.slate}" fill-opacity=".28"/>` +
    `<circle cx="124" cy="82" r="3" fill="${P.slate}" fill-opacity=".24"/>`
  );
}

function sagY(x: number, base: number, sag: number): number {
  const t = (x - 4) / 336;
  return base + sag * 4 * t * (1 - t);
}

export function roofAndChimney(): string {
  const roof = '10,172 56,118 288,118 334,172';
  let courses = '';
  for (let y = 124; y < 172; y += 6) {
    const k = (y - 118) / 54;
    courses += `M${f1(56 - 46 * k)} ${y}H${f1(288 + 46 * k)}`;
  }
  const chimney = '132,128 158,128 156,76 127,72';
  return (
    // cut-paper drop shadows (offset down-right) lift each layer off the one behind
    `<polygon points="${roof}" transform="translate(3 3)" fill="${P.ink}" fill-opacity=".55"/>` +
    `<polygon points="${chimney}" transform="translate(-9 3)" fill="${P.ink}" fill-opacity=".6"/>` +
    `<polygon points="${roof}" fill="url(#grad-roof)"/>` +
    `<path d="${courses}" stroke="${P.ink}" stroke-opacity=".38" stroke-width="1"/>` +
    `<path d="M10 172L56 118H288" fill="none" stroke="${P.parchment}" stroke-opacity=".3" stroke-width="1.2"/>` +
    `<g transform="translate(-12 0)">`+
    `<polygon points="${chimney}" fill="${P.slate}"/>` +
    `<polygon points="148,128 158,128 156,76 146,75" fill="${P.ink}" fill-opacity=".45"/>` +
    `<path d="M127 72L132 128M129 82H157M131 94H157.4M132 106H158M132 118H158" stroke="${P.ink}" stroke-opacity=".4" stroke-width=".9"/>` +
    `<polygon points="122,72 161,77 162,84 123,79" fill="${P.slate}"/>` +
    `<polygon points="122,72 161,77 161,78.2 122,73.2" fill="${P.parchment}" fill-opacity=".3"/>` +
    `<polygon points="123,79 162,84 162,86 123,81" fill="${P.ink}" fill-opacity=".45"/>` +
    `<rect x="130" y="123" width="29" height="6" fill="${P.ink}" fill-opacity=".45"/></g>`
  );
}

export function cornice(): string {
  let dentils = '';
  for (let x = 14; x < 332; x += 12) {
    const y = sagY(x, 186, 8);
    dentils += `<rect x="${x}" y="${f1(y)}" width="6" height="5" fill="${P.slate}"/>`;
  }
  return (
    `<path d="M4 172Q174 180 340 172V186Q174 194 4 186Z" transform="translate(3 3)" fill="${P.ink}" fill-opacity=".5"/>` +
    dentils +
    `<path d="M4 172Q174 180 340 172V186Q174 194 4 186Z" fill="${P.slate}"/>` +
    `<path d="M4 172Q174 180 340 172" fill="none" stroke="${P.parchment}" stroke-opacity=".32" stroke-width="1.2"/>` +
    `<path d="M4 186Q174 194 340 186" fill="none" stroke="${P.ink}" stroke-opacity=".5" stroke-width="1.4"/>`
  );
}

export function wall(): string {
  const w = ART.wall;
  const rnd = mulberry32(5);
  let lighter = '';
  let darker = '';
  for (let row = 0; row * 8 < w.h; row++) {
    const y = w.y + row * 8;
    const off = row % 2 === 0 ? 0 : 10;
    for (let x = w.x - 20 + off; x < w.x + w.w; x += 20) {
      const v = rnd();
      const bx = Math.max(x + 0.8, w.x);
      const bw = Math.min(x + 19.4, w.x + w.w) - bx;
      if (bw <= 0) continue;
      if (v < 0.16) lighter += `M${bx} ${y + 0.6}h${f1(bw)}v6h-${f1(bw)}Z`;
      else if (v > 0.84) darker += `M${bx} ${y + 0.6}h${f1(bw)}v6h-${f1(bw)}Z`;
    }
  }
  return (
    `<rect x="${w.x}" y="${w.y}" width="${w.w}" height="${w.h}" fill="url(#pat-brick)"/>` +
    `<path d="${lighter}" fill="${P.slate}" fill-opacity=".22"/>` +
    `<path d="${darker}" fill="${P.ink}" fill-opacity=".24"/>` +
    `<rect x="${w.x}" y="${w.y}" width="${w.w}" height="${w.h}" fill="url(#grad-wall)"/>` +
    // moonlit left edge, shaded right edge
    `<rect x="${w.x}" y="${w.y}" width="1.8" height="${w.h}" fill="${P.slate}"/>` +
    `<rect x="${w.x + w.w - 3}" y="${w.y}" width="3" height="${w.h}" fill="${P.ink}" fill-opacity=".5"/>` +
    // cornice shadow falling on the top storey
    `<rect x="${w.x}" y="${w.y}" width="${w.w}" height="16" fill="url(#grad-cornice-shade)"/>`
  );
}

export function downpipe(): string {
  const x = 322;
  let brackets = '';
  for (let y = 222; y < 560; y += 66) {
    brackets += `<rect x="${x - 2}" y="${y}" width="10" height="3" fill="${P.slate}"/>`;
  }
  return (
    `<rect x="${x + 3}" y="198" width="6" height="368" fill="${P.ink}" fill-opacity=".5"/>` + // shadow on the wall
    `<rect x="${x - 5}" y="190" width="16" height="10" fill="${P.slate}"/>` + // hopper
    `<rect x="${x - 5}" y="190" width="16" height="1.2" fill="${P.parchment}" fill-opacity=".3"/>` +
    `<rect x="${x}" y="200" width="6" height="364" fill="${P.slate}"/>` +
    `<rect x="${x}" y="200" width="1.4" height="364" fill="${P.parchment}" fill-opacity=".32"/>` +
    `<rect x="${x + 4.6}" y="200" width="1.4" height="364" fill="${P.ink}" fill-opacity=".45"/>` +
    brackets +
    `<path d="M${x} 560H${x + 6}V568H${x + 11}V572H${x - 1}Z" fill="${P.slate}"/>`
  );
}

export function groundFloor(): string {
  const arch = 'M154 578V549Q154 536 172 536Q190 536 190 549V578Z';
  return (
    // plinth
    `<rect x="10" y="566" width="324" height="12" fill="${P.slate}"/>` +
    `<rect x="10" y="566" width="324" height="1.2" fill="${P.parchment}" fill-opacity=".3"/>` +
    `<rect x="10" y="574" width="324" height="4" fill="${P.ink}" fill-opacity=".35"/>` +
    // door surround, door, transom lintel
    `<path d="M150 578V549Q150 532 172 532Q194 532 194 549V578Z" fill="${P.slate}"/>` +
    `<path d="M150 578V549Q150 532 172 532" fill="none" stroke="${P.parchment}" stroke-opacity=".3" stroke-width="1.2"/>` +
    `<path d="${arch}" fill="${P.ink}"/>` +
    `<path d="M172 540V578M160 552V576M184 552V576" stroke="${P.plum}" stroke-width="1" stroke-opacity=".8"/>` +
    `<path d="M154 549Q154 536 172 536" fill="none" stroke="${P.ink}" stroke-width="3" stroke-opacity=".6" transform="translate(1 1)"/>` +
    `<circle cx="178" cy="560" r="1.4" fill="${P.parchment}" fill-opacity=".6"/>` +
    // small porch lantern on its bracket: the one amber thing below the windows
    `<path d="M200 546H212" stroke="${P.slate}" stroke-width="1.4"/>` +
        `<rect x="204.8" y="547" width="6.4" height="10" fill="${P.honey}" fill-opacity=".85" stroke="${P.ink}" stroke-width="1.2"/>` +
    `<rect x="207.6" y="550" width="1.6" height="3.4" fill="${P.core}"/>` +
    // shallow stone doorstep
    `<rect x="141" y="578" width="62" height="10" fill="${P.ink}" fill-opacity=".5" transform="translate(3 2)"/>` +
    `<rect x="141" y="578" width="62" height="10" fill="${P.slate}"/>` +
    `<rect x="141" y="578" width="62" height="1.4" fill="${P.parchment}" fill-opacity=".34"/>` +
    `<rect x="141" y="585.6" width="62" height="2.4" fill="${P.ink}" fill-opacity=".4"/>` +
    // pavement
    `<rect x="0" y="588" width="${ART.W}" height="${ART.H - 588}" fill="url(#grad-ground)"/>` +
    `<rect x="0" y="588" width="${ART.W}" height="1.2" fill="${P.slate}" fill-opacity=".5"/>`
  );
}

// ---------- cells ----------

const use = (id: string, extra = ''): string => `<use href="#${id}" width="60" height="66"${extra ? ' ' + extra : ''}/>`;

function windowCell(r: number, c: number, state: WindowVisual): string {
  const { x, y } = cellRect(r, c);
  const sil = silhouetteFor(r, c);
  return (
    `<g class="win" data-r="${r}" data-c="${c}" data-state="${state}" transform="translate(${x} ${y})">` +
    use('sym-lintel') +
    use('sym-frame') +
    // Cool room: always drawn, never faded. The warm room below fades in on top of it (opacity only).
    `<g class="l-cool">${use('sym-glass-cool')}` +
    (sil >= 0 ? `<g class="sil" clip-path="url(#clip-glass)">${use('sym-sil-' + sil)}</g>` : '') +
    use('sym-curtain', 'class="curtain"') +
    `</g>` +
    // Light layers, in the order the wave reaches them: edge, then interior, then sill.
    `<g class="l-amber">${use('sym-glass-amber')}` +
    `<ellipse class="l-glow" cx="30" cy="32" rx="17" ry="15" fill="url(#grad-glow)"/>` +
    (sil >= 0 ? `<g class="sil" clip-path="url(#clip-glass)">${use('sym-sil-' + sil)}</g>` : '') +
    use('sym-curtain', 'class="curtain"') +
    `</g>` +
    `<g class="l-edge">` +
    `<rect class="e-N" x="11" y="16" width="38" height="14" fill="url(#grad-edge-N)"/>` +
    `<rect class="e-S" x="11" y="39" width="38" height="14" fill="url(#grad-edge-S)"/>` +
    `<rect class="e-W" x="11" y="16" width="14" height="37" fill="url(#grad-edge-W)"/>` +
    `<rect class="e-E" x="35" y="16" width="14" height="37" fill="url(#grad-edge-E)"/>` +
    `</g>` +
    use('sym-rail', 'class="rail"') +
    use('sym-reveal-shadow') +
    `<use class="l-candle" href="#sym-candle" x="18.5" y="20.6" width="23" height="34.5"/>` +
    `<g class="sill">${use('sym-sill-shadow')}${use('sym-sill')}${use('sym-sill-warm', 'class="sill-warm"')}</g>` +
    `<g class="l-sill"><rect x="3" y="57" width="54" height="2.4" fill="${P.honey}" fill-opacity=".55"/>` +
    `<rect x="11" y="47" width="38" height="6" fill="${P.honey}" fill-opacity=".22"/></g>` +
    use('sym-edge-shade', 'class="l-edge-shade"') +
    use('sym-edge', 'class="l-rim"') +
    `</g>`
  );
}

/** Warm wash on the masonry under a burning candle's sill. Drawn after every cell so it also lights the lintel of the window below. */
function spillCell(r: number, c: number, state: WindowVisual): string {
  const { x, y } = cellRect(r, c);
  return `<g class="spill" data-r="${r}" data-c="${c}" data-state="${state}" transform="translate(${x} ${y})">${use('sym-spill')}</g>`;
}

function clueCell(r: number, c: number, clue: number, exceeded: boolean): string {
  const { x, y } = cellRect(r, c);
  const d = `<use href="#sym-d${clue}" x="17" y="15" width="26" height="39"`;
  return (
    `<g class="clue" data-r="${r}" data-c="${c}" data-exceeded="${exceeded ? 1 : 0}" transform="translate(${x} ${y})">` +
    // painted numeral with a carved dark edge at the upper left and a lit edge at the lower right
    `${d} stroke="${P.ink}" stroke-opacity=".85" transform="translate(-1.3 -1.3)"/>` +
    `${d} stroke="${P.slate}" stroke-opacity=".9" transform="translate(1.1 1.1)"/>` +
    `${d} stroke="${P.parchment}" class="clue-face"/>` +
    `<g class="clue-x"><path d="M37 14L30 28L36 34L26 55" fill="none" stroke="${P.ink}" stroke-width="2.4"/>` +
    `<rect x="16" y="57.4" width="28" height="3.2" fill="${P.parchment}"/></g>` +
    `</g>`
  );
}

/** The whole illustration as one SVG string. Baked mode draws only the live cells and spills. */
export function renderHouse(model: HouseModel, opts: { baked?: boolean } = {}): string {
  const { board, visuals, exceeded } = model;
  let cells = '';
  let spills = '';
  for (let r = 0; r < board.rows; r++) {
    for (let c = 0; c < board.cols; c++) {
      const cell = board.cells[r]![c]!;
      if (cell.kind === 'window') {
        cells += windowCell(r, c, visuals[r]?.[c] ?? 'unlit');
        spills += spillCell(r, c, visuals[r]?.[c] ?? 'unlit');
      }
      else if (cell.clue !== null) cells += clueCell(r, c, cell.clue, exceeded?.has(`${r},${c}`) ?? false);
    }
  }
  const w = ART.wall;
  // baked: sky, moon, roof, masonry, cornice, pipe and door come from the facade image (backdrop-art.ts).
  const scenery = opts.baked
    ? ''
    : sky() +
      moon() +
      roofAndChimney() +
      `<rect x="${w.x}" y="${w.y}" width="${w.w}" height="${w.h}" transform="translate(3 3)" fill="${P.ink}" fill-opacity=".5"/>` +
      wall() +
      cornice() +
      downpipe() +
      groundFloor();
  return (
    `<svg class="house-art" viewBox="0 0 ${ART.W} ${ART.H}" role="img" aria-label="A tall five-storey boarding house at night, a pale moon behind its crooked chimney" xmlns="http://www.w3.org/2000/svg">` +
    defs(!opts.baked) +
    // Only the flat Practice scenery is grained, and it never changes. The live cells are unfiltered, so a
    // window toggle repaints a few small shapes, not a turbulence filter over the whole façade.
    `<g id="art">` +
    (scenery ? `<g id="scenery" filter="url(#paper-grain)">${scenery}</g>` : '') +
    `<g id="cells">${cells}</g>` +
    `<g id="spills">${spills}</g>` +
    `</g></svg>`
  );
}
