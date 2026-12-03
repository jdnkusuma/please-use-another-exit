import { describe, it } from 'vitest';
import * as fc from 'fast-check';
import { glideDuration } from './stations';

describe('glideDuration properties', () => {
  it('stays within 0.8-1.4 s normally for any distance input', () => {
    // Feature: the-last-showing, Property 5: Glide duration is always within range (0.8-1.4 s normal, <=0.25 s reduced)
    // **Validates: Requirements 4.4, 4.9**
    fc.assert(
      fc.property(fc.double({ noNaN: false }), (w) => {
        const d = glideDuration(false, w);
        return Number.isFinite(d) && d >= 0.8 && d <= 1.4;
      }),
      { numRuns: 200 },
    );
  });

  it('is at most 0.25 s under reduced motion for any distance input', () => {
    // Feature: the-last-showing, Property 5: Glide duration is always within range (0.8-1.4 s normal, <=0.25 s reduced)
    // **Validates: Requirements 4.4, 4.9**
    fc.assert(
      fc.property(fc.double(), (w) => {
        const d = glideDuration(true, w);
        return d > 0 && d <= 0.25;
      }),
      { numRuns: 200 },
    );
  });
});
