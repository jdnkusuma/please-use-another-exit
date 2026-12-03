import { describe, expect, it, vi } from 'vitest';
import { drawThumbnail, THUMB_H, THUMB_W } from './thumbnails';
import { lobbyLeak } from '../cases/lobby-leak';
import { projectionBooth } from '../cases/projection-booth';

describe('thumbnails', () => {
  it('degrades gracefully without a 2D context (jsdom)', () => {
    const c = document.createElement('canvas');
    for (const def of [lobbyLeak, projectionBooth])
      for (const f of def.frameOrder) expect(drawThumbnail(c, def.scenes[f]!)).toBe(false);
  });
  it('uses one size for every frame and draws from scene state', () => {
    const fn = vi.fn();
    const ctx = new Proxy({}, { get: (_t, k) => (k === 'canvas' ? null : fn), set: () => true });
    const c = document.createElement('canvas');
    c.getContext = (() => ctx) as never;
    for (const def of [lobbyLeak, projectionBooth])
      for (const f of def.frameOrder) {
        expect(drawThumbnail(c, def.scenes[f]!)).toBe(true);
        expect([c.width, c.height]).toEqual([THUMB_W, THUMB_H]);
      }
    expect(fn).toHaveBeenCalled();
  });
});
