// Anchored Snuff_Confirmation (Requirements 4.11, 7.1 to 7.13).
// One small button anchored to the selected burning Candle's Window. Cancelling is free: no Action, no Knock,
// no save. Activation sends one `snuff` Action through the gesture gate; the existing snuff animation (driven by
// the `snuffed` event in view.ts and fx.ts) is the cause display.
import { posKey, type Pos } from '../core/engine';
import { snuffLabel } from '../core/run';
import type { CloseReason, ControllerContext, SnuffPart } from './controller';

/** Minimum touch target in CSS px (Requirement 7.7). */
export const SNUFF_MIN_PX = 44;
export const SNUFF_CANCEL_TEXT = 'Snuff cancelled.';

type Side = 'below' | 'above' | 'right' | 'left';
/** Ordered candidate sides; the first one that fits the viewport and clears every Plate wins. */
export const SNUFF_SIDES: readonly Side[] = ['below', 'above', 'right', 'left'];

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const overlaps = (a: Box, b: Box): boolean => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

const boxOf = (r: DOMRect): Box => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });

/** Pure placement: first side whose box is inside the viewport and clear of `avoid`; falls back to the first side. */
export function placeControl(
  anchor: Box,
  size: { w: number; h: number },
  viewport: { w: number; h: number },
  avoid: readonly Box[],
): { side: Side; left: number; top: number } {
  const gap = 6;
  const at = (side: Side): { left: number; top: number } => {
    const clamp = (v: number, max: number): number => Math.max(0, Math.min(v, max));
    const cx = clamp((anchor.left + anchor.right) / 2 - size.w / 2, viewport.w - size.w);
    const cy = clamp((anchor.top + anchor.bottom) / 2 - size.h / 2, viewport.h - size.h);
    switch (side) {
      case 'below':
        return { left: cx, top: anchor.bottom + gap };
      case 'above':
        return { left: cx, top: anchor.top - size.h - gap };
      case 'right':
        return { left: anchor.right + gap, top: cy };
      default:
        return { left: anchor.left - size.w - gap, top: cy };
    }
  };
  const fits = (p: { left: number; top: number }): boolean => {
    const b: Box = { left: p.left, top: p.top, right: p.left + size.w, bottom: p.top + size.h };
    if (b.left < 0 || b.top < 0 || b.right > viewport.w || b.bottom > viewport.h) return false;
    return !avoid.some((a) => overlaps(a, b));
  };
  const sides = viewport.w >= 1024 ? (['left', 'right', 'below', 'above'] as const) : SNUFF_SIDES;
  for (const side of sides) {
    const p = at(side);
    if (fits(p)) return { side, ...p };
  }
  // Nothing clears every Plate: stay inside the viewport on the first side, clamped.
  const p = at('below');
  return {
    side: 'below',
    left: Math.max(0, Math.min(p.left, viewport.w - size.w)),
    top: Math.max(0, Math.min(p.top, viewport.h - size.h)),
  };
}

export function createSnuffPart(): SnuffPart {
  let ctx: ControllerContext | null = null;
  let control: HTMLButtonElement | null = null;
  let anchor: Pos | null = null;
  let heldKey = false;

  const doc = (): Document => ctx!.root.ownerDocument;

  function position(): void {
    if (!ctx || !control || !anchor) return;
    const win = ctx.windowEl(anchor);
    const layer = ctx.mounts.snuff;
    if (!win) return;
    const lr = layer.getBoundingClientRect();
    const w = Math.max(SNUFF_MIN_PX, control.offsetWidth, control.getBoundingClientRect().width);
    const h = Math.max(SNUFF_MIN_PX, control.offsetHeight, control.getBoundingClientRect().height);
    const view = doc().defaultView;
    const viewport = { w: view?.innerWidth || lr.right || w, h: view?.innerHeight || lr.bottom || h };
    const avoid = Array.from(ctx.root.querySelectorAll<HTMLElement>('.plate')).map((p) => boxOf(p.getBoundingClientRect()));
    const spot = placeControl(boxOf(win.getBoundingClientRect()), { w, h }, viewport, avoid);
    control.dataset['side'] = spot.side;
    control.style.left = `${spot.left - lr.left}px`;
    control.style.top = `${spot.top - lr.top}px`;
  }

  function refreshLabel(): void {
    if (!ctx || !control) return;
    const label = snuffLabel(ctx.getRun().record);
    if (control.textContent !== label) control.textContent = label;
    // The accessible name is the visible text itself: no aria-label that could differ from it.
    control.removeAttribute('aria-label');
  }

  function activate(kind: 'click' | 'key', target: Element, repeat: boolean): void {
    if (!ctx || !anchor || !control) return;
    const pos = anchor;
    const sent = ctx.gesture({ kind, target, repeat }, { t: 'snuff', pos });
    if (!sent) return; // folded click, guard or inert input: nothing sent, stay open
    // One activation is one Action: the control is gone before a second tap can reach it.
    const win = ctx.windowEl(pos);
    remove();
    win?.focus?.();
  }

  function build(): HTMLButtonElement {
    const b = doc().createElement('button');
    b.type = 'button';
    b.className = 'snuff-confirm';
    b.setAttribute('data-snuff-control', '');
    b.addEventListener('click', (e) => {
      if ((e as MouseEvent).detail === 0) activate('key', b, heldKey);
      else activate('click', b, false);
    });
    b.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') heldKey = e.repeat;
    });
    b.addEventListener('keyup', () => {
      heldKey = false;
    });
    return b;
  }

  function remove(): void {
    if (anchor) ctx?.windowEl(anchor)?.removeAttribute('data-snuff-selected');
    control?.remove();
    control = null;
    anchor = null;
    heldKey = false;
  }

  return {
    mount(c) {
      ctx = c;
    },
    open(pos, via) {
      if (!ctx) return;
      if (anchor && anchor.r === pos.r && anchor.c === pos.c) {
        if (via === 'key') control?.focus();
        return;
      }
      if (!control) {
        control = build();
        ctx.mounts.snuff.appendChild(control);
      }
      const moved = anchor !== null && posKey(anchor.r, anchor.c) !== posKey(pos.r, pos.c);
      if (anchor) ctx.windowEl(anchor)?.removeAttribute('data-snuff-selected');
      anchor = pos;
      ctx.windowEl(pos)?.setAttribute('data-snuff-selected', '');
      control.dataset['r'] = String(pos.r);
      control.dataset['c'] = String(pos.c);
      refreshLabel();
      position();
      if (via === 'key' || moved) {
        // keyboard opening moves focus to the control; selecting another Candle moves it, and focus with it
        if (via === 'key' || doc().activeElement === control) control.focus();
      }
    },
    close(reason: CloseReason) {
      if (!control || !anchor) return;
      const win = ctx!.windowEl(anchor);
      const hadFocus = doc().activeElement === control;
      remove();
      if (reason === 'state') return; // the state ended; not a user cancel
      ctx!.announce(SNUFF_CANCEL_TEXT);
      if (reason === 'escape' || (hadFocus && reason !== 'outside')) win?.focus?.();
    },
    isOpen: () => control !== null,
    render() {
      if (!control) return;
      refreshLabel();
      position();
    },
  };
}
