import type { FrameId } from '../types';

// Remove the frame at `from`, then insert it so that it ends at index `to`.
// All other frames keep their relative order. from === to returns an equal cut.
export function moveFrame(cut: readonly FrameId[], from: number, to: number): FrameId[] {
  const next = cut.slice();
  if (from === to) return next;
  const [f] = next.splice(from, 1);
  next.splice(to, 0, f as FrameId);
  return next;
}
