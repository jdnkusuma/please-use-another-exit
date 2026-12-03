import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as fc from 'fast-check';
import { createGameLoop } from './game-loop';

/**
 * **Validates: Requirements 16.5**
 */
describe('game loop hidden-tab clamp', () => {
  let queue: Map<number, FrameRequestCallback>;
  let nextId: number;

  beforeEach(() => {
    queue = new Map();
    nextId = 1;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      const id = nextId++;
      queue.set(id, cb);
      return id;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => {
      queue.delete(id);
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** Fire the single pending rAF callback at the given timestamp. */
  const fire = (ts: number): void => {
    const [id, cb] = [...queue.entries()][0]!;
    queue.delete(id);
    cb(ts);
  };

  const gaps = fc.array(
    fc.oneof(
      fc.double({ min: 0, max: 100, noNaN: true }),
      fc.double({ min: 0, max: 1e9, noNaN: true }),
    ),
    { minLength: 1, maxLength: 30 },
  );

  // Feature: the-last-showing, Property 26: Hidden-tab Frame_Delta is always clamped
  it('delta is always <= 0.1 s and 0 on the first frame after start/resume', () => {
    fc.assert(
      fc.property(
        gaps,
        gaps,
        fc.double({ min: 0, max: 1e9, noNaN: true }),
        (before, after, hiddenMs) => {
          queue.clear();
          const deltas: number[] = [];
          const loop = createGameLoop({
            onFrame: (d) => {
              deltas.push(d);
              return false;
            },
            render: () => {},
          });

          let t = 1000;
          loop.start();
          for (const g of before) {
            t += g;
            fire(t);
          }
          expect(deltas[0]).toBe(0);
          for (const d of deltas) {
            expect(d).toBeLessThanOrEqual(0.1);
            expect(d).toBeGreaterThanOrEqual(0);
          }

          // Hidden tab: pause, a long gap passes, then resume.
          loop.pause();
          t += hiddenMs;
          deltas.length = 0;
          loop.start();
          for (const g of after) {
            t += g;
            fire(t);
          }
          expect(deltas[0]).toBe(0);
          for (const d of deltas) {
            expect(d).toBeLessThanOrEqual(0.1);
            expect(d).toBeGreaterThanOrEqual(0);
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  // Feature: the-last-showing, Property 26: Hidden-tab Frame_Delta is always clamped
  it('a large gap without pause is still clamped to 0.1 s', () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 1e12, noNaN: true }), (gapMs) => {
        queue.clear();
        const deltas: number[] = [];
        const loop = createGameLoop({
          onFrame: (d) => {
            deltas.push(d);
            return false;
          },
          render: () => {},
        });
        loop.start();
        fire(0);
        fire(gapMs);
        expect(deltas[1]).toBeLessThanOrEqual(0.1);
        expect(deltas[1]).toBeCloseTo(Math.min(0.1, gapMs / 1000), 9);
      }),
      { numRuns: 100 },
    );
  });
});
