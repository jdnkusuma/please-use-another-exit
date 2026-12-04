import { expect, test, type Page } from '@playwright/test';
import { parseBoard } from '../src/porchlight/core/board';
import { dayIndex } from '../src/porchlight/core/daily';
import { DAILY_BOARDS } from '../src/porchlight/data/boards';
import { solutionForDate, solveBoard } from './porchlight-solve';

// Task 14.7 (Requirements 22.16, 22.17). Dates are on or after LAUNCH_DATE (2026-12-04).
const D1 = '2026-12-04';
const D2 = '2026-12-11';
const TODAY = '2026-12-09';
const V1_DATE = '2026-12-03'; // the v1 record's date: a different date from TODAY, so the boards differ
const root = (page: Page) => page.locator('#porchlight-root');

// A structural fingerprint of the board on screen: every window button and every plate target.
const fingerprint = (page: Page) =>
  page.evaluate(() => {
    const wins = [...document.querySelectorAll<HTMLElement>('.win-btn')].map((b) => `w${b.dataset['r']},${b.dataset['c']}`);
    const plates = [...document.querySelectorAll<HTMLElement>('[data-target]')].map((b) => `p${b.dataset['r']},${b.dataset['c']}=${b.dataset['target']}`);
    return [...wins, ...plates].sort().join('|');
  });
const candleKeys = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.house .win[data-state="candle"]')].map((w) => `${w.dataset['r']},${w.dataset['c']}`).sort(),
  );

test.describe('distinct daily boards (Requirement 22.16)', () => {
  test('two dates one week apart show different Boards and imprints', async ({ page }) => {
    await page.goto(`/?now=${D1}T12:00:00Z&review=1`);
    await expect(root(page)).toHaveAttribute('data-puzzle-date', D1);
    const a = await fingerprint(page);
    const impA = await page.locator('.imprint').innerText();
    expect(a.length).toBeGreaterThan(0);
    await page.goto(`/?now=${D2}T12:00:00Z&review=1`);
    await expect(root(page)).toHaveAttribute('data-puzzle-date', D2);
    const b = await fingerprint(page);
    const impB = await page.locator('.imprint').innerText();
    expect(b).not.toBe(a);
    expect(impB).not.toBe(impA);
  });
});

test.describe('Legacy_Run reopening (Requirement 22.17)', () => {
  test('an unfinished v1 save reopens its Legacy_Board unscored; no Candle leaks into the daily v2 save', async ({ page }) => {
    const legacyText = DAILY_BOARDS[dayIndex(V1_DATE)]!;
    const parsed = parseBoard(legacyText);
    if (!parsed.ok) throw new Error(parsed.error);
    const solution = solveBoard(parsed.board).map(([r, c]) => `${r},${c}`);
    const saved = solution.slice(0, -1);
    const last = solution[solution.length - 1]!.split(',').map(Number) as [number, number];

    // Seed the v1 record before the app boots. Plain `addInitScript` would reseed on reload, so seed once.
    await page.goto('/?board=reference&review=1');
    await page.evaluate((v1) => {
      localStorage.clear();
      localStorage.setItem('porchlight:v1', JSON.stringify(v1));
    }, { v: 1, date: V1_DATE, candles: saved, completed: false, premiseSeen: true, muted: false });

    await page.goto(`/?now=${TODAY}T12:00:00Z&review=1`);
    // The Legacy_Board, not today's: same structure as the legacy board text.
    const legacyPrint = await fingerprint(page);
    await expect(page.locator('.imprint')).toContainText('House');
    await expect(page.locator('.imprint')).toContainText('3 December 2026');
    expect(await candleKeys(page)).toEqual([...saved].sort());
    // Unscored: no Door_Marks, no result grade, still playing.
    await expect(page.locator('.door-mark')).toHaveCount(0);
    await expect(page.locator('.result-text')).toHaveCount(0);
    await expect(root(page)).not.toHaveAttribute('data-outcome', 'escaped');
    // The v1 record is still the one in storage, and no v2 record was created.
    const store = await page.evaluate(() => ({ v1: localStorage.getItem('porchlight:v1'), v2: localStorage.getItem('porchlight:v2') }));
    expect(store.v2).toBeNull();
    expect(JSON.parse(store.v1!).candles).toEqual(saved);

    // Differs from today's Calendar board (opened on another storage-free context below).
    const ctx = await page.context().browser()!.newContext({ viewport: page.viewportSize() ?? undefined });
    const other = await ctx.newPage();
    const base = new URL(page.url()).origin;
    await other.goto(`${base}/?now=${TODAY}T12:00:00Z&review=1`);
    expect(await fingerprint(other)).not.toBe(legacyPrint);
    await ctx.close();

    // Finish the Legacy_Run, then switch to today: today's v2 save holds none of the legacy Candles.
    await page.locator(`.win-btn[data-r="${last[0]}"][data-c="${last[1]}"]`).click();
    await expect(page.locator('.switch-today')).toBeVisible();
    await page.locator('.switch-today').click();
    await expect(root(page)).toHaveAttribute('data-puzzle-date', TODAY);
    await expect(page.locator('.door-mark').first()).toBeAttached();
    expect(await fingerprint(page)).not.toBe(legacyPrint);
    expect(await candleKeys(page)).toEqual([]);
    const readV2 = () => page.evaluate(() => JSON.parse(localStorage.getItem('porchlight:v2') ?? 'null'));
    // The switch writes no v2 record until the first change; either way no legacy Candle is in it.
    const before = await readV2();
    expect(before?.candles ?? []).toEqual([]);
    // One Candle on today's board is saved alone, under today's board id, and none of the legacy Candles appear.
    const [r, c] = solutionForDate(TODAY)[0]!;
    await page.locator(`.win-btn[data-r="${r}"][data-c="${c}"]`).click();
    await expect.poll(async () => (await readV2())?.candles).toEqual([`${r},${c}`]);
    const v2 = await readV2();
    expect(v2.date).toBe(TODAY);
    expect(v2.marks).toEqual([]);
    expect(v2.attempt).toBe(1);
    expect(v2.outcome).toBe('playing');
    expect(v2.boardId).not.toBe('reference');
    expect(await candleKeys(page)).toEqual([`${r},${c}`]);
  });
});
