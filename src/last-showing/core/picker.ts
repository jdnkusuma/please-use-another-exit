// Pure nearest-hit reducer. No three, no DOM.
// scene/picking.ts maps raycaster intersections to Hit[] and calls nearestHit.

export interface Hit {
  id: string;
  distance: number;
}

/** Returns the hit with the smallest distance (first one wins ties), or null when empty. */
export function nearestHit(hits: readonly Hit[]): Hit | null {
  return hits.reduce<Hit | null>(
    (best, h) => (best === null || h.distance < best.distance ? h : best),
    null,
  );
}
