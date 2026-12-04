import { describe, expect, it } from 'vitest';
import type { AttemptRecord } from './run';
import { visitorPose } from './visitor';

const rec = (attempt: 1 | 2 | 3, outcome: 'playing' | 'lost' | 'escaped') =>
  ({ attempt, outcome }) as AttemptRecord;

describe('visitorPose (Visitor_Pose table)', () => {
  it('playing, attempt 1, no candle -> pose-quiet', () => {
    expect(visitorPose(rec(1, 'playing'), false)).toBe('pose-quiet');
  });

  it('playing, attempt 1, any candle -> pose-shoes', () => {
    expect(visitorPose(rec(1, 'playing'), true)).toBe('pose-shoes');
  });

  it('playing, attempt 2 -> pose-gate regardless of candles', () => {
    expect(visitorPose(rec(2, 'playing'), false)).toBe('pose-gate');
    expect(visitorPose(rec(2, 'playing'), true)).toBe('pose-gate');
  });

  it('playing, attempt 3 -> pose-glass regardless of candles', () => {
    expect(visitorPose(rec(3, 'playing'), false)).toBe('pose-glass');
    expect(visitorPose(rec(3, 'playing'), true)).toBe('pose-glass');
  });

  it('lost, attempt 3 -> pose-inside regardless of candles', () => {
    expect(visitorPose(rec(3, 'lost'), false)).toBe('pose-inside');
    expect(visitorPose(rec(3, 'lost'), true)).toBe('pose-inside');
  });

  it('escaped, attempts 1 to 3 -> pose-locked-out regardless of candles', () => {
    for (const a of [1, 2, 3] as const) {
      expect(visitorPose(rec(a, 'escaped'), false)).toBe('pose-locked-out');
      expect(visitorPose(rec(a, 'escaped'), true)).toBe('pose-locked-out');
    }
  });

  it('pose-quiet/pose-shoes boundary: only the candle flag differs', () => {
    const r = rec(1, 'playing');
    expect(visitorPose(r, false)).not.toBe(visitorPose(r, true));
  });
});
