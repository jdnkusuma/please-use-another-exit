import { afterEach, describe, it, vi } from 'vitest';
import * as fc from 'fast-check';
import { createGameLoop } from './game-loop';

describe('game loop dirty-gated rendering', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // Feature: the-last-showing, Property 27: Render happens exactly when the frame is dirty
  // **Validates: Requirements 16.6**
  it('renders on a frame iff onFrame returned dirty, and onFrame runs every frame', () => {
    fc.assert(
      fc.property(fc.array(fc.boolean(), { minLength: 1, maxLength: 100 }), (flags) => {
        let pending: ((ts: number) => void) | null = null;
        vi.stubGlobal('requestAnimationFrame', (cb: (ts: number) => void) => {
          pending = cb;
          return 1;
        });
        vi.stubGlobal('cancelAnimationFrame', () => {
          pending = null;
        });

        let frame = -1;
        const onFrameCalls: number[] = [];
        const renderCalls: number[] = [];
        const loop = createGameLoop({
          onFrame: () => {
            frame++;
            onFrameCalls.push(frame);
            return flags[frame] ?? false;
          },
          render: () => renderCalls.push(frame),
        });

        loop.start();
        for (let i = 0; i < flags.length; i++) {
          const cb = pending as ((ts: number) => void) | null;
          if (!cb) return false;
          pending = null;
          cb(i * 16);
        }
        loop.pause();

        const expected = flags.map((f, i) => (f ? i : -1)).filter((i) => i >= 0);
        return (
          onFrameCalls.length === flags.length &&
          renderCalls.length === expected.length &&
          renderCalls.every((r, i) => r === expected[i])
        );
      }),
      { numRuns: 100 },
    );
  });
});
