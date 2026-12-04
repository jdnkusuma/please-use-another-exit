// Task 10.5 app fixes: Share control, Sound toggle, in-page midnight detection.
// Requirements 13 (sound preference), 14.3 (switch control), 15.6 (share).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { boot } from '../boot';
import { MUTE_KEY } from './audio';

function fresh(search: string): HTMLElement {
  localStorage.clear();
  delete window.__porchlightNow;
  history.replaceState(null, '', search);
  document.body.innerHTML = '<div id="porchlight-root"></div>';
  return document.getElementById('porchlight-root')!;
}

describe('Sound toggle', () => {
  it('toggles the label, writes porchlight.muted and starts muted from the preference', () => {
    const root = fresh('/?board=reference&review=1');
    boot(root);
    const btn = root.querySelector<HTMLButtonElement>('.sound-toggle')!;
    expect(btn.textContent).toBe('Sound on');
    btn.click();
    expect(btn.textContent).toBe('Sound off');
    expect(localStorage.getItem(MUTE_KEY)).toBe('1');
    const again = document.createElement('div');
    document.body.replaceChildren(again);
    boot(again);
    expect(again.querySelector('.sound-toggle')!.textContent).toBe('Sound off');
    again.querySelector<HTMLButtonElement>('.sound-toggle')!.click();
    expect(localStorage.getItem(MUTE_KEY)).toBe('0');
  });
});

describe('midnight detection', () => {
  it('shows .switch-today when the tab becomes visible on a later UTC date', () => {
    const root = fresh('/?now=2025-03-01T23:59:00Z&review=1');
    boot(root);
    const sw = root.querySelector<HTMLButtonElement>('.switch-today')!;
    expect(sw.hidden).toBe(true);
    window.__porchlightNow = '2025-03-02T00:01:00Z';
    document.dispatchEvent(new Event('visibilitychange'));
    expect(sw.hidden).toBe(false);
  });
  it('stays hidden when the date is unchanged', () => {
    const root = fresh('/?now=2025-03-01T23:59:00Z&review=1');
    boot(root);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(root.querySelector<HTMLButtonElement>('.switch-today')!.hidden).toBe(true);
  });
});

describe('Share control', () => {
  const SOLUTION: Array<[number, number]> = [[0, 0], [0, 4], [1, 2], [4, 1], [4, 3]];
  let writeText: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  });
  afterEach(() => vi.restoreAllMocks());
  function solved(): HTMLElement {
    const root = fresh('/?board=reference&review=1');
    boot(root);
    for (const [r, c] of SOLUTION) root.querySelector<HTMLElement>(`.win-btn[data-r="${r}"][data-c="${c}"]`)!.click();
    return root;
  }
  it('copies the share line to the clipboard when navigator.share is missing', async () => {
    const root = solved();
    const line = root.querySelector('.result-text')?.textContent ?? '';
    expect(line).toMatch(/^Porchlight Reference · Escaped \d\/3$/);
    root.querySelector<HTMLButtonElement>('.share-btn')!.click();
    await Promise.resolve();
    expect(writeText).toHaveBeenCalledWith(line);
  });
  it('uses navigator.share when available', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    const root = solved();
    root.querySelector<HTMLButtonElement>('.share-btn')!.click();
    await Promise.resolve();
    expect(share).toHaveBeenCalledWith({ text: root.querySelector('.result-text')!.textContent });
  });
  it('falls back to a readonly textarea when the clipboard is unavailable', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    const root = solved();
    root.querySelector<HTMLButtonElement>('.share-btn')!.click();
    await new Promise((r) => setTimeout(r, 0));
    expect(root.querySelector('textarea.share-text')).not.toBeNull();
  });
});
