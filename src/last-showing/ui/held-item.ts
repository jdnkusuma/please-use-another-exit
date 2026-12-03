// Held-item silhouette mirroring Carried. DOM-only.
import type { Carried } from '../types';

export interface HeldItem {
  update(carried: Carried): void;
}

export function createHeldItem(el: HTMLElement): HeldItem {
  return {
    update(carried) {
      const kind = carried ? carried.kind : 'none';
      el.dataset.held = kind;
      el.hidden = kind === 'none';
      el.setAttribute('aria-label', carried ? `Holding: ${kind}` : '');
      if (carried) el.setAttribute('role', 'img');
      else el.removeAttribute('role');
    },
  };
}
