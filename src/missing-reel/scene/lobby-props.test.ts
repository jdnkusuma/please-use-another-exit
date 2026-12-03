import { describe, expect, it } from 'vitest';
import { LAUNCH_SET } from '../cases/index';
import type { LobbySceneState } from '../types';
import { applyTicketCurl, drawShoeprint, floorToMask, rasteriseWaterMask, ticketCurlLift } from './lobby-props';
import { FrameScene } from './frame-scene';

/** Records calls on a 2D context so the raster order can be asserted without a canvas. */
function recorder() {
  const calls: string[] = [];
  const pts: [number, number][] = [];
  const state: Record<string, unknown> = { globalCompositeOperation: 'source-over' };
  const ctx = new Proxy(state, {
    get(t, k: string) {
      if (k in t) return t[k];
      return (...a: unknown[]) => {
        const op = t.globalCompositeOperation;
        calls.push(k === 'fill' || k === 'stroke' ? `${k}:${String(op)}` : k);
        if (k === 'moveTo' || k === 'lineTo') pts.push([a[0] as number, a[1] as number]);
      };
    },
    set(t, k: string, v) { t[k] = v; return true; },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, calls, pts };
}

const lobby = (id: string): LobbySceneState => {
  const s = LAUNCH_SET.find((c) => c.caseId === 'lobby-leak')!.scenes[id];
  if (!s || s.kind !== 'lobby-leak') throw new Error('not lobby');
  return s;
};

describe('rasteriseWaterMask', () => {
  it('leaves the canvas clear and returns false with no water', () => {
    const r = recorder();
    expect(rasteriseWaterMask(r.ctx, lobby('comet'))).toBe(false);
    expect(r.calls).toEqual(['setTransform', 'clearRect']);
  });

  it('fills the polygon, subtracts the dry ellipse, then strokes the rim', () => {
    const r = recorder();
    expect(rasteriseWaterMask(r.ctx, lobby('ladder'))).toBe(true);
    const fills = r.calls.filter((c) => c.startsWith('fill'));
    expect(fills).toEqual(['fill:source-over', 'fill:destination-out']);
    expect(r.calls.indexOf('ellipse')).toBeGreaterThan(r.calls.indexOf('fill:source-over'));
    expect(r.calls.filter((c) => c === 'stroke:source-over').length).toBe(2);
    expect(r.calls.lastIndexOf('stroke:source-over')).toBeGreaterThan(r.calls.indexOf('fill:destination-out'));
  });

  it('keeps the dry footprint in key even though the umbrella is gone', () => {
    const key = lobby('key');
    expect(key.umbrella.present).toBe(false);
    const r = recorder();
    rasteriseWaterMask(r.ctx, key);
    expect(r.calls).toContain('fill:destination-out');
  });

  it('draws different geometry per frame, not one rectangle at different opacity', () => {
    const ys = (id: string) => {
      const r = recorder();
      rasteriseWaterMask(r.ctx, lobby(id));
      return Math.min(...r.pts.map((p) => p[1]));
    };
    const [a, l, k] = [ys('anchor'), ys('ladder'), ys('key')];
    const seamY = floorToMask(0, 0)[1];
    expect(a).toBeGreaterThan(seamY); // anchor stops short of the seam
    expect(l).toBeLessThan(seamY);
    expect(k).toBeLessThan(l);
  });
});

describe('floorToMask', () => {
  it('maps the floor corners to the mask corners', () => {
    expect(floorToMask(-2.2, -2.2, 512)).toEqual([0, 0]);
    expect(floorToMask(2.2, 2.2, 512)).toEqual([512, 512]);
  });
});

describe('ticket curl morph', () => {
  it('is flat at zero curl and rises monotonically toward the corner', () => {
    expect(ticketCurlLift(1, 1, 0)).toBe(0);
    expect(ticketCurlLift(0, 0, 1)).toBe(0);
    expect(ticketCurlLift(1, 1, 0.8)).toBeGreaterThan(ticketCurlLift(0.8, 0.8, 0.8));
    expect(ticketCurlLift(1, 1, 1)).toBeGreaterThan(ticketCurlLift(1, 1, 0.4));
  });

  it('writes z for every vertex of a segmented plane', () => {
    const seg = 4;
    const arr = new Array((seg + 1) ** 2 * 3).fill(0);
    applyTicketCurl(arr, seg, 1);
    const zs = arr.filter((_, i) => i % 3 === 2);
    expect(Math.max(...zs)).toBeGreaterThan(0);
    applyTicketCurl(arr, seg, 0);
    expect(arr.filter((_, i) => i % 3 === 2).every((z) => z === 0)).toBe(true);
  });
});

describe('drawShoeprint', () => {
  it('draws nothing at progress 0 and wipes from the heel (bottom) at partial progress', () => {
    const r0 = recorder();
    drawShoeprint(r0.ctx, 128, 256, 0);
    expect(r0.calls).not.toContain('fill:source-over');
    const r = recorder();
    drawShoeprint(r.ctx, 128, 256, 0.5);
    expect(r.calls).toContain('clip');
    expect(r.calls.filter((c) => c === 'fill:source-over').length).toBe(2);
  });
});

describe('FrameScene with lobby state', () => {
  it('tolerates a lobby frame before init', () => {
    const scene = new FrameScene();
    expect(() => scene.applyFrameState('key', lobby('key'))).not.toThrow();
    expect(scene.currentFrame).toBe('key');
  });
});
