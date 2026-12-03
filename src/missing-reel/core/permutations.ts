import type { FrameId } from '../types';

// All orderings of the given frames (24 for four frames).
export function permutations(frames: readonly FrameId[]): FrameId[][] {
  if (frames.length <= 1) return [frames.slice()];
  const out: FrameId[][] = [];
  frames.forEach((f, i) => {
    const rest = [...frames.slice(0, i), ...frames.slice(i + 1)];
    for (const p of permutations(rest)) out.push([f, ...p]);
  });
  return out;
}
