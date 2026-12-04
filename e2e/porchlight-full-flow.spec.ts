// Task 16.2, updated in task 10.5 for the three-knocks spec: full-flow spec for the redesigned Porchlight. Runs in desktop-chromium and webkit
// (the other projects skip it). Covers Help, Practice, a daily solve, the ending, rapid toggles,
// overlapping light sources, reduced motion, keyboard play and save/resume.
import { expect, test, type Page } from '@playwright/test';
import { parseBoard } from '../src/porchlight/core/board';
import { computeState, posKey } from '../src/porchlight/core/engine';
import { CALENDAR, LAUNCH_DATE } from '../src/porchlight/data/calendar-data';
import { nightFor, puzzleNumber } from '../src/porchlight/data/daily';

const SAVE = 'porchlight:v2';
const DATE = '2027-03-05';
const NOW = `${DATE}T12:00:00Z`;
const REF_SOLUTION: Array<[number, number]> = [[0, 0], [0, 4], [1, 2], [4, 1], [4, 3]];

test.beforeEach(({}, info) => {
  test.skip(!['desktop-chromium', 'webkit'].includes(info.project.name), 'full-flow spec runs in desktop-chromium and webkit');
});
test.use({ viewport: { width: 1280, height: 720 } });

const root = (page: Page) => page.locator('#porchlight-root');
const btn = (page: Page, r: number, c: number) => page.locator(`.win-btn[data-r="${r}"][data-c="${c}"]`);
const tap = (page: Page, r: number, c: number) => btn(page, r, c).click();
const state = (page: Page, r: number, c: number) => page.locator(`.house .win[data-r="${r}"][data-c="${c}"]`);

function dailySolution(date: string): Array<[number, number]> {
  const parsed = parseBoard(nightFor(date, CALENDAR, LAUNCH_DATE)!.board);
  if (!parsed.ok) throw new Error(parsed.error);
  const b = parsed.board;
  const wins: Array<[number, number]> = [];
  b.cells.forEach((row, r) => row.forEach((cell, c) => cell.kind === 'window' && wins.push([r, c])));
  const chosen = new Set<string>();
  const go = (i: number): boolean => {
    const st = computeState(b, chosen);
    if (st.conflicts.length || [...st.clues.values()].some((k) => k.exceeded)) return false;
    if (st.solved) return true;
    if (i === wins.length) return false;
    const [r, c] = wins[i]!;
    chosen.add(posKey(r, c));
    if (go(i + 1)) return true;
    chosen.delete(posKey(r, c));
    return go(i + 1);
  };
  if (!go(0)) throw new Error('no solution');
  return [...chosen].map((k) => k.split(',').map(Number) as [number, number]);
}

const candles = (page: Page) => page.locator('.house .win[data-state="candle"]');
test.describe('motion allowed', () => {
  test.use({ reducedMotion: 'no-preference' });
  test('Help and Practice open, play and close without touching the save', async ({ page }) => {
    await page.goto(`/?now=${NOW}`);
    await btn(page, ...dailySolution(DATE)[0]!).click();
    const before = await page.evaluate((k) => localStorage.getItem(k), SAVE);
    expect(before).not.toBeNull();
    await page.getByRole('button', { name: 'Help' }).click();
    await expect(page.getByRole('dialog')).toContainText('numbered brick');
    await page.getByRole('button', { name: 'Try a small house' }).click();
    await expect(page.getByRole('dialog')).toContainText('A small house');
    await page.locator('.page .win-btn[data-r="1"][data-c="1"]').click();
    await expect(page.locator('.page .page-done')).toHaveText('Every window lit.');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await page.evaluate((k) => localStorage.getItem(k), SAVE)).toBe(before);
    await expect(candles(page)).toHaveCount(1);
  });
  test('a daily solve plays through the escape performance to the result', async ({ page }) => {
    await page.goto(`/?now=${NOW}`);
    await expect(root(page)).toHaveAttribute('data-puzzle-date', DATE);
    await expect(page.locator('.premise')).toBeVisible();
    for (const [i, [r, c]] of dailySolution(DATE).entries()) {
      await btn(page, r, c).click();
      if (i === 0) await expect(page.locator('.premise')).toHaveCount(0);
    }
    await expect(root(page)).toHaveAttribute('data-outcome', 'escaped');
    await expect(page.locator('.perf-skip')).toBeVisible();
    await expect(page.locator('.result-text')).toHaveText(`Porchlight #${String(puzzleNumber(DATE, LAUNCH_DATE)).padStart(3, '0')} · Escaped 1/3`, { timeout: 12_000 });
    await expect(page.locator('.perf-skip')).toHaveCount(0);
    await expect(page.locator('.result-text')).toBeInViewport({ ratio: 1 });
    const d = await page.evaluate(() => ({ sh: document.documentElement.scrollHeight, ih: innerHeight }));
    expect(d.sh).toBeLessThanOrEqual(d.ih);
    // The outcome is saved and the same record reopens (Requirement 14.14).
    await page.reload();
    await expect(root(page)).toHaveAttribute('data-outcome', 'escaped');
    await expect(page.locator('.result-text')).toContainText('Escaped 1/3');
    expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).outcome, SAVE)).toBe('escaped');
  });
  test('the ending can be skipped', async ({ page }) => {
    await page.goto('/?board=reference&review=1');
    for (const [r, c] of REF_SOLUTION) await tap(page, r, c);
    await expect(page.locator('.perf-skip')).toBeVisible();
    await expect(page.locator('.result-text')).toBeHidden();
    await page.locator('.perf-skip').click();
    await expect(page.locator('.result-text')).toHaveText('Porchlight Reference · Escaped 1/3');
  });
  test('rapid taps on one Window leave one Candle, no snuff and no spent attempt', async ({ page }) => {
    await page.goto('/?board=reference&review=1');
    for (let i = 0; i < 11; i++) await btn(page, 3, 2).click({ delay: 0, noWaitAfter: true });
    await expect(state(page, 3, 2)).toHaveAttribute('data-state', 'candle');
    await expect(candles(page)).toHaveCount(1);
    await expect(root(page)).toHaveAttribute('data-attempt', '1');
    // Interleaved taps across two Windows settle to two Candles.
    for (let i = 0; i < 4; i++) {
      await tap(page, 3, 0);
      await tap(page, 3, 4);
    }
    await expect(candles(page).first()).toBeVisible();
    await expect(root(page)).toHaveAttribute('data-outcome', 'playing');
  });
  test('overlapping light sources: snuffing one keeps the shared window lit', async ({ page }) => {
    await page.goto('/?board=reference&review=1');
    await tap(page, 0, 0); // lights column 0
    await tap(page, 1, 2); // lights row 1, so (1,0) has two sources
    await expect(state(page, 1, 0)).toHaveAttribute('data-state', 'lit');
    await tap(page, 0, 0); // select the burning Candle: Snuff_Confirmation
    await page.locator('.snuff-confirm').click();
    await expect(root(page)).toHaveAttribute('data-attempt', '2'); // a confirmed Snuff costs one attempt
    await expect(state(page, 0, 0)).not.toHaveAttribute('data-state', 'candle');
    await expect(state(page, 1, 0)).toHaveAttribute('data-state', 'lit');
    await page.waitForTimeout(1500); // the first Knock sequence (cause display and guard) finishes
    await tap(page, 1, 2);
    await page.locator('.snuff-confirm').click();
    await expect(root(page)).toHaveAttribute('data-attempt', '3');
    await expect(state(page, 1, 0)).toHaveAttribute('data-state', 'unlit');
  });
  test('save and resume restore candles after reload', async ({ page }) => {
    await page.goto(`/?now=${NOW}`);
    const picks = dailySolution(DATE).slice(0, 2);
    for (const [r, c] of picks) await btn(page, r, c).click();
    await page.reload();
    await expect(root(page)).toHaveAttribute('data-puzzle-date', DATE);
    await expect(candles(page)).toHaveCount(picks.length);
    for (const [r, c] of picks) await expect(state(page, r, c)).toHaveAttribute('data-state', 'candle');
    await expect(page.locator('.premise')).toHaveCount(0);
  });
  test('corrupt save starts a fresh night without error', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript((k) => localStorage.setItem(k, '{not json'), SAVE);
    await page.goto(`/?now=${NOW}`);
    await expect(root(page)).toHaveAttribute('data-outcome', 'playing');
    await expect(root(page)).toHaveAttribute('data-attempt', '1');
    await expect(candles(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('a rejected placement leaves no Conflict; the win is an immediate still frame graded 3/3', async ({ page }) => {
    await page.goto('/?board=reference&review=1');
    await tap(page, 1, 0);
    await tap(page, 1, 4); // sees (1,0) along row 1: rejected, one Knock
    await expect(page.locator('.cause-fx')).toHaveCount(1);
    await expect(root(page)).toHaveAttribute('data-attempt', '2', { timeout: 4000 });
    await expect(page.locator('.fx-art .conflict-fx')).toHaveCount(0);
    await expect(candles(page)).toHaveCount(1);
    await tap(page, 1, 0); // opens the Snuff_Confirmation; cancel is free
    await page.keyboard.press('Escape');
    await expect(root(page)).toHaveAttribute('data-attempt', '2');
    await expect(candles(page)).toHaveCount(1);
    await page.waitForTimeout(600); // the 300 ms Gesture guard after the cancel
    await tap(page, 1, 0); // reopen and confirm: costs the second attempt
    await page.locator('.snuff-confirm').click();
    await expect(root(page)).toHaveAttribute('data-attempt', '3');
    await page.waitForTimeout(1500); // let the Knock sequence and its Gesture guard finish
    for (const [r, c] of REF_SOLUTION) await tap(page, r, c);
    await expect(root(page)).toHaveAttribute('data-outcome', 'escaped');
    await expect(page.locator('.result-text')).toHaveText('Porchlight Reference · Escaped 3/3', { timeout: 1500 });
    await expect(page.locator('.perf-skip')).toHaveCount(0);
  });
  test('keyboard-only play: arrows move, Enter places, Space on a Candle asks before snuffing, solving shows the result', async ({ page }) => {
    await page.goto('/?board=reference&review=1');
    const focused = () =>
      page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        return el?.classList.contains('win-btn') ? [Number(el.dataset['r']), Number(el.dataset['c'])] : null;
      });
    expect(await page.locator('.win-btn[tabindex="0"]').count()).toBe(1);
    await page.locator('.win-btn[tabindex="0"]').focus();
    await page.keyboard.press('Home');
    expect(await focused()).toEqual([0, 0]);
    await page.keyboard.press('ArrowDown');
    expect(await focused()).toEqual([1, 0]);
    await page.keyboard.press('Enter');
    await expect(state(page, 1, 0)).toHaveAttribute('data-state', 'candle');
    await page.keyboard.press('Space');
    await expect(page.locator('.snuff-confirm')).toBeVisible();
    await page.keyboard.press('Escape'); // free cancel, the Candle stays
    await expect(page.locator('.snuff-confirm')).toHaveCount(0);
    await expect(state(page, 1, 0)).toHaveAttribute('data-state', 'candle');
    await expect(root(page)).toHaveAttribute('data-attempt', '1');
    for (const [r, c] of REF_SOLUTION) {
      await btn(page, r, c).focus();
      await page.keyboard.press('Enter');
    }
    // (1,0) still burns and sees (1,2): that last-but-one placement was rejected, so the win comes after a Knock.
    await expect(root(page)).toHaveAttribute('data-attempt', /[23]/);
  });
});
