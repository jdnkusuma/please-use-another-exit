// Pure mapping from the attempt record to the Visitor_Scene pose. No clock input.
import type { AttemptRecord } from './run';

export type VisitorPose =
  | 'pose-quiet'
  | 'pose-shoes'
  | 'pose-gate'
  | 'pose-glass'
  | 'pose-inside'
  | 'pose-locked-out';

/** Total over (record, anyCandle). `anyCandle` only matters on attempt 1 while playing. */
export function visitorPose(r: AttemptRecord, anyCandle: boolean): VisitorPose {
  if (r.outcome === 'escaped') return 'pose-locked-out';
  if (r.outcome === 'lost') return 'pose-inside';
  if (r.attempt === 1) return anyCandle ? 'pose-shoes' : 'pose-quiet';
  if (r.attempt === 2) return 'pose-gate';
  return 'pose-glass';
}
