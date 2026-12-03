// Back button: visible only away from the Door station. DOM-only.
import type { StationId } from '../types';

export interface BackButton {
  update(station: StationId): void;
  onPress(handler: () => void): void;
}

export function createBackButton(el: HTMLButtonElement): BackButton {
  let handler: (() => void) | null = null;
  el.addEventListener('click', () => handler?.());
  return {
    update(station) {
      el.hidden = station === 'door';
    },
    onPress(h) {
      handler = h;
    },
  };
}
