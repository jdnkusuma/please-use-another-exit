export type KeyIntent =
  | { type: 'focus'; index: number }
  | { type: 'pickUp' }
  | { type: 'preview' }
  | { type: 'move'; to: number }
  | { type: 'drop' }
  | { type: 'cancel' }
  | { type: 'undo' };

export interface KeyContext {
  pickedUp: boolean;
  /** Focused slot index (0-based). */
  slot: number;
  slotCount: number;
  /** True when focus is inside a text field; Undo is then left to the field. */
  inTextField?: boolean;
}

export interface KeyInput {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
}

// Design B7. Returns null when the key has no meaning in this context
// (including arrows at either end of the strip: no wrap).
export function keyToIntent(ctx: KeyContext, e: KeyInput): KeyIntent | null {
  const key = e.key;
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && key.toLowerCase() === 'z') {
    return ctx.inTextField ? null : { type: 'undo' };
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return null;

  const step = key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : 0;
  if (step !== 0) {
    const to = ctx.slot + step;
    if (to < 0 || to >= ctx.slotCount) return null;
    return ctx.pickedUp ? { type: 'move', to } : { type: 'focus', index: to };
  }
  if (ctx.pickedUp) {
    if (key === ' ' || key === 'Spacebar' || key === 'Enter') return { type: 'drop' };
    if (key === 'Escape') return { type: 'cancel' };
    return null;
  }
  if (key === ' ' || key === 'Spacebar') return { type: 'pickUp' };
  if (key === 'Enter' || key === 'p' || key === 'P') return { type: 'preview' };
  return null;
}
