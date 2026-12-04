// Help and Practice_House (Requirements 6 and 9.9). The one-time premise lives in view.ts (mountPremise).
// Help and Practice share one full-page overlay in storybook style. Practice builds its own board state and never reads or writes the daily save.
import { parseBoard } from '../core/board';
import { toggle } from '../core/engine';
import { PRACTICE_HOUSE } from '../data/boards';
import { mountView } from './view';

// The 3x3 Practice_House uses the top-left of the same façade, cropped to its windows.
const PRACTICE_CROP = { x: 4, y: 184, w: 208, h: 222 } as const;

export interface HelpUi {
  open(trigger?: HTMLElement | null): void;
  openPractice(trigger?: HTMLElement | null): void;
  /** Remove the overlay from the page. */
  destroy(): void;
}

const FOCUSABLE = 'button, [href], [tabindex]:not([tabindex="-1"])';

export function createHelp(root: HTMLElement, fallbackFocus: () => HTMLElement | null): HelpUi {
  let overlay: HTMLElement | null = null;
  let returnTo: HTMLElement | null = null;
  let stopPractice: (() => void) | null = null;

  function close(): void {
    if (!overlay) return;
    document.removeEventListener('keydown', onKey, true);
    stopPractice?.();
    stopPractice = null;
    overlay.remove();
    overlay = null;
    root.removeAttribute('inert');
    const target = returnTo && returnTo.isConnected ? returnTo : fallbackFocus();
    returnTo = null;
    target?.focus();
  }

  function onKey(e: KeyboardEvent): void {
    if (!overlay) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = [...overlay.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => !el.hasAttribute('disabled'));
    if (items.length === 0) return;
    const first = items[0]!;
    const last = items[items.length - 1]!;
    const active = document.activeElement;
    if (e.shiftKey && (active === first || !overlay.contains(active))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (active === last || !overlay.contains(active))) {
      e.preventDefault();
      first.focus();
    }
  }

  function openOverlay(trigger: HTMLElement | null | undefined, title: string): HTMLElement {
    if (overlay) close();
    returnTo = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    const el = document.createElement('div');
    el.className = 'page-overlay';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'page-title');
    el.innerHTML = `<div class="page"><h2 id="page-title">${title}</h2></div>`;
    document.body.appendChild(el);
    root.setAttribute('inert', '');
    overlay = el;
    document.addEventListener('keydown', onKey, true);
    return el;
  }

  function button(label: string, cls: string, onClick: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  }

  function open(trigger?: HTMLElement | null): void {
    const el = openOverlay(trigger, 'How the house is lit');
    const page = el.querySelector('.page')!;
    page.insertAdjacentHTML(
      'beforeend',
      `<p class="page-lede">Light every window. Match each seal with candles beside it. Candles that see each other bring a knock.</p>` +
        `<ol class="rules">` +
        `<li>Tap a window to set a candle in it. Tap again to take it away.</li>` +
        `<li>A candle lights its own window and every window in its row and column, until a brick stops the light.</li>` +
        `<li>A numbered brick is a plate. Its sockets show how many candles it needs. A socket fills with a brass disc for each candle in the windows touching it, above, below and to either side. Lit windows do not count. When the count matches the number, the seal is finished. 0 means none.</li>` +
        `<li>The progress line counts windows lit and seals finished. Tap a plate to read its count for free.</li>` +
        `<li>You have 3 attempts. A candle that sees another candle, or overfills a plate, is refused and the Visitor knocks. Each knock spends one attempt, shown by the marks on the door. The third knock ends the night.</li>` +
        `<li>The Visitor stands outside and comes nearer with each attempt spent.</li>` +
        `<li>To take back a burning candle, tap it and choose Snuff candle · costs 1 attempt. On the last attempt it ends the night. Cancelling is free.</li>` +
        `<li>Pencil is a mode for small cross marks on empty windows. Marks give no light and cost nothing.</li>` +
        `<li>Practice: if you lose, finish the same house in practice with no attempts spent. The night stays lost. The Try a small house button opens an unscored practice board.</li>` +
        `</ol>` +
        `<p class="page-done">The night is won when every window is lit, every seal is finished, and no two candles can see each other.</p>`,
    );
    const row = document.createElement('div');
    row.className = 'page-actions';
    const practice = button('Try a small house', 'page-link', () => openPractice(returnTo));
    const done = button('Close', 'page-link', close);
    row.append(practice, done);
    page.appendChild(row);
    done.focus();
  }

  function openPractice(trigger?: HTMLElement | null): void {
    const el = openOverlay(trigger, 'A small house');
    const page = el.querySelector('.page')!;
    page.classList.add('practice');
    const parsed = parseBoard(PRACTICE_HOUSE);
    if (!parsed.ok) throw new Error(parsed.error);
    const board = parsed.board;
    page.insertAdjacentHTML(
      'beforeend',
      `<p class="page-lede">One candle will light all of it. The brick says how many candles touch it.</p>`,
    );
    const stage = document.createElement('div');
    stage.className = 'practice-stage';
    page.appendChild(stage);
    let candles: ReadonlySet<string> = new Set();
    const status = document.createElement('p');
    status.className = 'page-done';
    const view = mountView(
      stage,
      board,
      candles,
      (r, c) => {
        candles = toggle(candles, { r, c }, board);
        const st = view.update(candles, { r, c });
        status.textContent = st.solved ? 'Every window lit.' : '';
      },
      PRACTICE_CROP,
    );
    stage.querySelector('svg.house-art')?.setAttribute('aria-label', 'A small house, three windows across and three down');
    page.appendChild(status);
    const row = document.createElement('div');
    row.className = 'page-actions';
    const skip = button('Skip', 'page-link', close);
    row.appendChild(skip);
    page.appendChild(row);
    stopPractice = () => {
      stage.replaceChildren();
    };
    skip.focus();
  }

  return { open, openPractice, destroy: close };
}
