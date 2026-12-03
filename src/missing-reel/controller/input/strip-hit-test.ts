export interface Rect { x: number; y: number; w: number; h: number }
export interface SlotRects { body: Rect; grip: Rect }
export interface StripLayout { strip: Rect; slots: readonly SlotRects[] }
export type HitTarget =
  | { kind: 'body'; index: number }
  | { kind: 'grip'; index: number }
  | { kind: 'none' };

// Half-open on the right and bottom edges so adjacent rects never both claim a point.
export function contains(r: Rect, x: number, y: number): boolean {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}

// Exact rectangle test, no slop. Gaps and dead zones return `none`.
export function hitTest(layout: StripLayout, x: number, y: number): HitTarget {
  for (let i = 0; i < layout.slots.length; i++) {
    const s = layout.slots[i];
    if (!s) continue;
    if (contains(s.grip, x, y)) return { kind: 'grip', index: i };
    if (contains(s.body, x, y)) return { kind: 'body', index: i };
  }
  return { kind: 'none' };
}

// Drop index for a release at (x, y): null outside the strip rect. Inside the
// strip, the slot whose own rectangles contain the point wins; in a gap the
// slot with the nearest horizontal centre wins.
export function dropIndex(layout: StripLayout, x: number, y: number): number | null {
  if (!contains(layout.strip, x, y) || layout.slots.length === 0) return null;
  const hit = hitTest(layout, x, y);
  if (hit.kind !== 'none') return hit.index;
  let best = 0;
  let bestD = Infinity;
  layout.slots.forEach((s, i) => {
    const left = Math.min(s.body.x, s.grip.x);
    const right = Math.max(s.body.x + s.body.w, s.grip.x + s.grip.w);
    const d = Math.abs((left + right) / 2 - x);
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
}
