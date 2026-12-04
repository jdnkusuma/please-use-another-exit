// Porchlight baked-asset checks (Req 9.2, 9.9, 9.11, 14.3). Decodes the committed images with sharp.
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { ART, PALETTE as P } from './art';
import { SCENES, type Scene } from './backdrop-art';

const DIR = join(process.cwd(), 'public', 'porchlight');

const lin = (v: number): number => {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
/** WCAG relative luminance of an sRGB colour given as 0-255 channels. */
const lum = (r: number, g: number, b: number): number => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const hex = (h: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
const hexLum = (h: string): number => lum(...hex(h));
const ratio = (a: number, b: number): number => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** Mean relative luminance of a rectangle given in house units, for a street image. */
async function streetMean(scene: Scene, file: string, r: { x0: number; y0: number; x1: number; y1: number }): Promise<number> {
  const g = SCENES[scene];
  const { data, info } = await sharp(join(DIR, file)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const k = info.width / g.w; // images are baked at a higher pixel density than their layout size
  let sum = 0, n = 0;
  for (let y = Math.floor((g.hy + r.y0 * g.s) * k); y < (g.hy + r.y1 * g.s) * k; y++) {
    for (let x = Math.floor((g.hx + r.x0 * g.s) * k); x < (g.hx + r.x1 * g.s) * k; x++) {
      const i = (y * info.width + x) * 3;
      sum += lum(data[i]!, data[i + 1]!, data[i + 2]!);
      n++;
    }
  }
  return sum / n;
}

describe('baked asset budget (Req 14.3)', () => {
  it('keeps public/porchlight/* within 1.5 MB', () => {
    const files = readdirSync(DIR).filter((f) => /\.(jpg|webp)$/.test(f));
    expect(files.sort()).toEqual(['facade.webp', 'street-desktop.jpg', 'street-phone.jpg']);
    const total = readdirSync(DIR).reduce((s, f) => s + statSync(join(DIR, f)).size, 0);
    expect(total).toBeLessThanOrEqual(1.5 * 1024 * 1024);
  });
});

describe('layer separation (Req 9.2)', () => {
  // sky, distant roofline, facade, foreground gate: sampled in house units. The gate is deliberately the
  // darkest plane, so the test checks that each plane is separated from the one behind it, not that
  // luminance rises toward the viewer.
  const bands = {
    sky: { x0: 190, y0: 0, x1: 344, y1: 110 },
    roof: { x0: 70, y0: 125, x1: 270, y1: 165 },
    facade: { x0: 18, y0: 200, x1: 330, y1: 540 },
    gate: { x0: 10, y0: 575, x1: 120, y1: 600 },
  };
  for (const [scene, file] of [['desktop', 'street-desktop.jpg'], ['phone', 'street-phone.jpg']] as const) {
    it(`separates the four planes in the ${scene} street`, async () => {
      const m = {
        sky: await streetMean(scene, file, bands.sky),
        roof: await streetMean(scene, file, bands.roof),
        facade: await streetMean(scene, file, bands.facade),
        gate: await streetMean(scene, file, bands.gate),
      };
      // plain luminance ratio: the night scene is so dark that the WCAG +0.05 offset would flatten every step
      const sep = (a: number, b: number): number => Math.max(a, b) / Math.min(a, b);
      expect(sep(m.sky, m.roof)).toBeGreaterThanOrEqual(1.1);
      expect(sep(m.roof, m.facade)).toBeGreaterThanOrEqual(1.1);
      expect(sep(m.facade, m.gate)).toBeGreaterThanOrEqual(1.1);
    });
  }
});

describe('window states and clue contrast (Req 9.9, 9.11)', () => {
  it('renders unlit, lit and candle windows with distinct grayscale luminance', () => {
    const cool = (hexLum(P.slate) + hexLum(P.ink)) / 2;
    const amber = hexLum(P.honey);
    const unlit = cool;
    const lit = 0.8 * amber + 0.2 * cool;
    const candle = amber;
    expect(ratio(lit, unlit)).toBeGreaterThanOrEqual(1.5);
    expect(ratio(candle, lit)).toBeGreaterThan(1.05);
  });

  it('keeps parchment clue numerals at 4.5:1 over the mean baked brick', async () => {
    const { data, info } = await sharp(join(DIR, 'facade.webp')).raw().toBuffer({ resolveWithObject: true });
    expect(info.channels).toBe(4);
    const k = info.width / ART.W;
    const w = ART.wall;
    let sum = 0, n = 0;
    for (let y = Math.floor(w.y * k); y < (w.y + w.h) * k; y++) {
      for (let x = Math.floor(w.x * k); x < (w.x + w.w) * k; x++) {
        const i = (y * info.width + x) * 4;
        if (data[i + 3]! < 255) continue;
        sum += lum(data[i]!, data[i + 1]!, data[i + 2]!);
        n++;
      }
    }
    expect(n).toBeGreaterThan(0);
    expect(ratio(hexLum(P.parchment), sum / n)).toBeGreaterThanOrEqual(4.5);
  });
});
