// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { GlassParams } from '../types';
import {
  GLASS_TEX_SIZE,
  GLASS_TINT_ALPHA,
  MIN_BULB_DIAMETER_PX,
  MIN_GLASS_WIDTH_PX,
  bulbDiameterOnScreen,
  computeGlassLayout,
  createLowGlass,
  drawGlassParams,
  handsLayout,
} from './glass-reflection';

const closed: GlassParams = { shelfCase: { lidDeg: 0, bulbInside: true }, hands: { pose: 'none', t: 0 } };
const open: GlassParams = { shelfCase: { lidDeg: 70, bulbInside: false }, hands: { pose: 'none', t: 0 } };

/** Records the 2D calls drawGlassParams makes. */
function recorder() {
  const calls: { op: string; style?: string; alpha?: number; args?: number[] }[] = [];
  let fillStyle = '';
  let globalAlpha = 1;
  const ctx = {
    save() {}, restore() {}, translate() {}, beginPath() {}, stroke() {}, strokeRect() {},
    rotate(a: number) { calls.push({ op: 'rotate', args: [a] }); },
    fillRect(...args: number[]) { calls.push({ op: 'fillRect', style: fillStyle, alpha: globalAlpha, args }); },
    arc(...args: number[]) { calls.push({ op: 'arc', args }); },
    fill() { calls.push({ op: 'fill', style: fillStyle, alpha: globalAlpha }); },
    set fillStyle(v: string) { fillStyle = v; },
    get fillStyle() { return fillStyle; },
    set globalAlpha(v: number) { globalAlpha = v; },
    get globalAlpha() { return globalAlpha; },
    set strokeStyle(_v: string) {}, set lineWidth(_v: number) {},
  } as unknown as CanvasRenderingContext2D;
  return { ctx, calls };
}

describe('glass layout', () => {
  it('tilts the lid 0 vs 70 degrees and drops the bulb when open', () => {
    expect(computeGlassLayout(closed).lidDeg).toBe(0);
    expect(computeGlassLayout(open).lidDeg).toBe(70);
    expect(computeGlassLayout(closed).bulb).not.toBeNull();
    expect(computeGlassLayout(open).bulb).toBeNull();
  });

  it('keeps the bulb disc at least 12 px across at the narrowest glass width', () => {
    const d = bulbDiameterOnScreen(computeGlassLayout(closed), MIN_GLASS_WIDTH_PX);
    expect(d).toBeGreaterThanOrEqual(MIN_BULB_DIAMETER_PX);
  });

  it('keeps the whole open lid inside the 256 px texture', () => {
    const L = computeGlassLayout(open);
    const tipY = L.hinge.y - L.lidLength * Math.sin((70 * Math.PI) / 180);
    expect(tipY).toBeGreaterThanOrEqual(0);
    expect(L.hinge.x - L.lidLength).toBeGreaterThanOrEqual(0);
  });

  it('places hands only for hand poses, and moves them with t', () => {
    expect(handsLayout('none', 0.5)).toEqual([]);
    for (const pose of ['lift', 'carry', 'seat', 'withdraw'] as const) {
      const a = handsLayout(pose, 0);
      const b = handsLayout(pose, 1);
      expect(a.length).toBeGreaterThan(0);
      expect(a).not.toEqual(b);
    }
  });

  it('hides the bulb while hands carry it', () => {
    const p: GlassParams = { shelfCase: { lidDeg: 70, bulbInside: true }, hands: { pose: 'carry', t: 0.5 } };
    expect(computeGlassLayout(p).bulb).toBeNull();
  });
});

describe('drawGlassParams', () => {
  it('draws the bulb disc only for the closed case and ends with a 20 percent tint', () => {
    const c = recorder();
    drawGlassParams(c.ctx, closed);
    const o = recorder();
    drawGlassParams(o.ctx, open);
    const bulbArcs = (r: ReturnType<typeof recorder>) => r.calls.filter((x) => x.op === 'arc').length;
    expect(bulbArcs(c)).toBeGreaterThan(bulbArcs(o));
    const tint = c.calls[c.calls.length - 1]!;
    expect(tint.op).toBe('fillRect');
    expect(tint.style).toContain(`${GLASS_TINT_ALPHA}`);
    expect(tint.args).toEqual([0, 0, GLASS_TEX_SIZE, GLASS_TEX_SIZE]);
    expect(GLASS_TINT_ALPHA).toBeLessThanOrEqual(0.2);
  });

  it('rotates the lid by the declared angle', () => {
    const o = recorder();
    drawGlassParams(o.ctx, open);
    expect(o.calls.find((x) => x.op === 'rotate')!.args![0]).toBeCloseTo((70 * Math.PI) / 180);
  });
});

describe('low tier texture', () => {
  it('builds a 256 x 256 canvas texture without a render target and updates safely under jsdom', async () => {
    const T = await import('three');
    const g = createLowGlass(T);
    expect(g.tier).toBe('low');
    const image = g.texture.image as HTMLCanvasElement;
    expect(image.width).toBe(256);
    expect(image.height).toBe(256);
    expect(() => g.update(closed)).not.toThrow();
    g.dispose();
  });
});
