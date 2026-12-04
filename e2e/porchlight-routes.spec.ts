import { expect, test, type Page } from '@playwright/test';
import { parseBoard } from '../src/porchlight/core/board';
import { computeState, posKey } from '../src/porchlight/core/engine';
import { dayIndex } from '../src/porchlight/core/daily';
import { DAILY_BOARDS, REFERENCE_BOARD } from '../src/porchlight/data/boards';
import { RECOVERY_SCRIPT } from '../src/porchlight/data/recovery-board';
// Task 7.9: route smoke and input tests. Real clicks and key presses only.
// Requirements 1.1, 1.3, 1.9, 1.11, 4.15, 7.3, 7.6, 8.2, 22.6.
const DATE = '2025-03-05';
const NOW = `${DATE}T12:00:00Z`;

const win = (page: Page, r: number, c: number) => page.locator(`.win-btn[data-r="${r}"][data-c="${c}"]`);
const plate = (page: Page, r: number, c: number) => page.locator(`.plate[data-r="${r}"][data-c="${c}"]`);
const root = (page: Page) => page.locator('#porchlight-root');
const toggle = (page: Page) => page.locator('.pencil-toggle');
const snuffControl = (page: Page) => page.locator('[data-snuff-control]');
const focusedWindow = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    return el?.classList.contains('win-btn') ? [Number(el.dataset['r']), Number(el.dataset['c'])] : null;
  });

/** First Window (reading order) that belongs to the unique solution of a board text. */
function firstSolutionCell(text: string): [number, number] {
  const parsed = parseBoard(text);
  if (!parsed.ok) throw new Error(parsed.error);
  const b = parsed.board;
  const wins: Array<[number, number]> = [];
  b.cells.forEach((row, r) => row.forEach((cell, c) => cell.kind === 'window' && wins.push([r, c])));
  const chosen = new Set<string>();
  const go = (i: number): boolean => {
    const st = computeState(b, chosen);
    if (st.conflicts.length) return false;
    if (st.solved) return true;
    if (i === wins.length) return false;
    const [r, c] = wins[i]!;
    chosen.add(posKey(r, c));
    if (go(i + 1)) return true;
    chosen.delete(posKey(r, c));
    return go(i + 1);
  };
  if (!go(0)) throw new Error('no solution');
  const first = wins.find(([r, c]) => chosen.has(posKey(r, c)));
  return first!;
}

async function placeAll(page: Page, cells: readonly (readonly [number, number])[]) {
  for (const [r, c] of cells) await win(page, r, c).click();
}

test.describe('route smoke: each route loads and accepts a legal placement', () => {
  const routes: Array<{ name: string; url: string; cell: [number, number]; kind: string }> = [
    { name: 'reference', url: '/?board=reference', cell: firstSolutionCell(REFERENCE_BOARD), kind: 'reference' },
    { name: 'recovery', url: '/?board=recovery', cell: [...RECOVERY_SCRIPT.reachFullyLit[0]!] as [number, number], kind: 'recovery' },
    { name: 'daily', url: `/?now=${NOW}`, cell: firstSolutionCell(DAILY_BOARDS[dayIndex(DATE)]!), kind: 'daily' },
  ];
  for (const { name, url, cell, kind } of routes) {
    test(`${name} route loads and takes a legal placement`, async ({ page }) => {
      await page.goto(url);
      await expect(root(page)).toHaveAttribute('data-route', kind);
      await expect(root(page)).toHaveAttribute('data-state', 'playing');
      await expect(root(page)).toHaveAttribute('data-attempt', '1');
      await expect(root(page)).toHaveAttribute('data-outcome', 'playing');
      await expect(page.locator('.win-btn').first()).toBeVisible();
      await expect(page.locator('.win[data-state="candle"]')).toHaveCount(0);
      await win(page, cell[0], cell[1]).click();
      await expect(page.locator('.win[data-state="candle"]')).toHaveCount(1);
      await expect(root(page)).toHaveAttribute('data-attempt', '1'); // legal: no Knock
      await expect(root(page)).toHaveAttribute('data-outcome', 'playing');
      await expect(win(page, cell[0], cell[1])).toHaveAttribute('aria-label', /candle/);
    });
  }
});

test.describe('Pencil (Requirement 8.2)', () => {
  test('by click: toggle, mark a Window with no candle and no attempt spent', async ({ page }) => {
    await page.goto('/?board=recovery');
    await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false');
    await toggle(page).click();
    await expect(toggle(page)).toHaveAttribute('aria-pressed', 'true');
    await win(page, 0, 0).click();
    await expect(win(page, 0, 0)).toHaveAttribute('data-pencil', 'marked');
    await expect(win(page, 0, 0).locator('.pencil-mark')).toHaveCount(1);
    await expect(page.locator('.win[data-state="candle"]')).toHaveCount(0);
    await expect(root(page)).toHaveAttribute('data-attempt', '1');
    // A second tap erases the mark.
    await win(page, 0, 0).click();
    await expect(win(page, 0, 0)).not.toHaveAttribute('data-pencil', 'marked');
    await toggle(page).click();
    await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false');
  });

  for (const key of ['Enter', 'Space'] as const) {
    test(`by ${key}: toggle and mark with the keyboard`, async ({ page }) => {
      await page.goto('/?board=recovery');
      await toggle(page).focus();
      await page.keyboard.press(key);
      await expect(toggle(page)).toHaveAttribute('aria-pressed', 'true');
      await win(page, 1, 0).focus();
      await page.keyboard.press(key);
      await expect(win(page, 1, 0)).toHaveAttribute('data-pencil', 'marked');
      await expect(page.locator('.win[data-state="candle"]')).toHaveCount(0);
      await expect(root(page)).toHaveAttribute('data-attempt', '1');
      await toggle(page).focus();
      await page.keyboard.press(key);
      await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false');
    });
  }

  test('by P: toggles from the Window and from the page, and marks', async ({ page }) => {
    await page.goto('/?board=recovery');
    await win(page, 2, 0).focus();
    await page.keyboard.press('p');
    await expect(toggle(page)).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Enter');
    await expect(win(page, 2, 0)).toHaveAttribute('data-pencil', 'marked');
    await expect(page.locator('.win[data-state="candle"]')).toHaveCount(0);
    await page.keyboard.press('P');
    await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false');
    await expect(root(page)).toHaveAttribute('data-attempt', '1');
  });
});

test.describe('Snuff_Confirmation free cancel (Requirements 7.3, 7.6)', () => {
  const [sr, sc] = RECOVERY_SCRIPT.snuff;

  test('keyboard open, Escape cancels, focus returns to the Window', async ({ page }) => {
    await page.goto('/?board=recovery');
    await placeAll(page, [RECOVERY_SCRIPT.reachFullyLit[0]!]);
    await expect(win(page, sr, sc)).toHaveAttribute('aria-label', /candle/);
    await win(page, sr, sc).focus();
    await page.keyboard.press('Enter');
    await expect(snuffControl(page)).toHaveCount(1);
    await expect(snuffControl(page)).toBeFocused();
    await expect(snuffControl(page)).toHaveText('Snuff candle · costs 1 attempt');
    await page.keyboard.press('Escape');
    await expect(snuffControl(page)).toHaveCount(0);
    await expect(win(page, sr, sc)).toBeFocused();
    expect(await focusedWindow(page)).toEqual([sr, sc]);
    // Free: the candle stays, no Knock, attempt unchanged.
    await expect(page.locator('.win[data-state="candle"]')).toHaveCount(1);
    await expect(root(page)).toHaveAttribute('data-attempt', '1');
    await expect(root(page)).toHaveAttribute('data-outcome', 'playing');
  });

  test('click open, tap outside cancels with the board unchanged', async ({ page }) => {
    await page.goto('/?board=recovery');
    await placeAll(page, RECOVERY_SCRIPT.reachFullyLit.slice(0, 2));
    await win(page, sr, sc).click();
    await expect(snuffControl(page)).toHaveCount(1);
    await expect(page.locator('.win[data-state="candle"]')).toHaveCount(2);
    await page.locator('.title-block h1').click();
    await expect(snuffControl(page)).toHaveCount(0);
    await expect(page.locator('.win[data-state="candle"]')).toHaveCount(2);
    await expect(root(page)).toHaveAttribute('data-attempt', '1');
    await expect(root(page)).toHaveAttribute('data-outcome', 'playing');
  });
});

test.describe('Plate inspection in the Lit_Unfinished_State (Requirements 4.15, 22.6)', () => {
  test('open Plate shows both caption sentences; a finished Plate shows one', async ({ page }) => {
    await page.goto('/?board=recovery');
    await placeAll(page, RECOVERY_SCRIPT.reachFullyLit);
    await expect(root(page)).toHaveAttribute('data-phase', 'litUnfinished');
    await expect(root(page)).toHaveAttribute('data-attempt', '1');
    await expect(root(page)).toHaveAttribute('data-outcome', 'playing');
    const [pr, pc] = RECOVERY_SCRIPT.openPlate;
    const caption = page.locator('.caption-slot');
    await expect(caption).toHaveText('');
    await plate(page, pr, pc).click();
    await expect(caption).toHaveText('2 of 3 candles beside this seal. An existing candle needs to move.');
    await expect(page.locator('.win-btn[data-inspected]')).toHaveCount(3);
    // Inspection is free: board, attempt and phase are unchanged.
    await expect(page.locator('.win[data-state="candle"]')).toHaveCount(RECOVERY_SCRIPT.reachFullyLit.length);
    await expect(root(page)).toHaveAttribute('data-attempt', '1');
    await expect(root(page)).toHaveAttribute('data-phase', 'litUnfinished');
    // A finished Plate (the "1" at row 2, column 2) gets the single sentence only.
    await plate(page, 2, 2).click();
    await expect(caption).toHaveText('1 of 1 candle beside this seal.');
    await page.keyboard.press('Escape');
    await expect(caption).toHaveText('');
  });
});
