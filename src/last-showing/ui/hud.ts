// HUD: composes back button, held-item silhouette and the Menu button. DOM-only.
import type { Carried, StationId } from '../types';
import { createBackButton, type BackButton } from './back-button';
import { createHeldItem, type HeldItem } from './held-item';

export interface Hud {
  back: BackButton;
  heldItem: HeldItem;
  update(view: { station: StationId; carried: Carried }): void;
}

export function createHud(root: HTMLElement): Hud {
  const backEl = root.querySelector<HTMLButtonElement>('#showing-back');
  if (!backEl) throw new Error('Missing #showing-back');
  let heldEl = root.querySelector<HTMLElement>('#showing-held');
  if (!heldEl) {
    heldEl = root.ownerDocument.createElement('div');
    heldEl.id = 'showing-held';
    heldEl.hidden = true;
    root.appendChild(heldEl);
  }
  const back = createBackButton(backEl);
  const heldItem = createHeldItem(heldEl);
  return {
    back,
    heldItem,
    update({ station, carried }) {
      back.update(station);
      heldItem.update(carried);
    },
  };
}
