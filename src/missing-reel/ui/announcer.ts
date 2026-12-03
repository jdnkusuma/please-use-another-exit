export interface Announcer {
  /** Moves and drops: aria-live="assertive". */
  move(text: string): void;
  /** Previews: aria-live="polite". */
  preview(text: string): void;
}

export function createAnnouncer(host: HTMLElement): Announcer {
  host.textContent = '';
  const make = (live: 'assertive' | 'polite'): HTMLElement => {
    const el = document.createElement('div');
    el.setAttribute('aria-live', live);
    el.setAttribute('aria-atomic', 'true');
    host.appendChild(el);
    return el;
  };
  const assertive = make('assertive');
  const polite = make('polite');
  let flip = false;
  const say = (el: HTMLElement, text: string): void => {
    // Alternate a trailing space so repeating the same text is announced again.
    flip = !flip;
    el.textContent = flip ? text : `${text}\u00a0`;
  };
  return {
    move: (t) => say(assertive, t),
    preview: (t) => say(polite, t),
  };
}
