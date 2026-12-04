import { expect, test, type Page } from '@playwright/test';
import { parseBoard, type Board } from '../src/porchlight/core/board';
import { computeState, posKey } from '../src/porchlight/core/engine';
import { judgePlacement } from '../src/porchlight/core/judge';
import { REFERENCE_BOARD } from '../src/porchlight/data/boards';
// Task 9.8: the Third-Knock loss, reload, "Finish in practice" and the scored X/3 result.
// Real clicks only. Requirements 9.4, 9.5, 9.7, 9.8, 9.14, 9.15, 14.14, 22.1, 22.24.
const URL = '/?board=reference';
const RESULT = 'Porchlight Reference \u00b7 Let in X/3';
const COMPLETE = 'Practice complete. Every window is lit and every seal is finished.';
const GUARD_MS = 450; // clears the 300 ms post-Knock guard

const root = (page: Page) => page.locator('#porchlight-root');
const win = (page: Page, r: number, c: number) => page.locator(`.win-btn[data-r="${r}"][data-c="${c}"]`);
const candles = (page: Page) => page.locator('.win[data-state="candle"]');
const resultText = (page: Page) => page.locator('.result-slot .result-text');
const finish = (page: Page) => page.locator('.result-slot .finish-practice');

type Cell = [number, number];
const board: Board = (() => {
  const p = parseBoard(REFERENCE_BOARD);
  if (!p.ok) throw new Error(p.error);
  return p.board;
})();
const wins: Cell[] = [];
board.cells.forEach((row, r) => row.forEach((cell, c) => cell.kind === 'window' && wins.push([r, c])));

/** The unique solution, in reading order. */
const solution: Cell[] = (() => {
  const chosen = new Set<string>();
  const go = (i: number): boolean => {
    const st = computeState(board, chosen);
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
  return wins.filter(([r, c]) => chosen.has(posKey(r, c)));
})();

const kept = solution[0]!; // the one legal Candle that survives the loss
const keptSet = new Set([posKey(kept[0], kept[1])]);
/** Windows the Judge rejects once `kept` burns: each one is a Knock. */
const rejected: Cell[] = wins.filter(([r, c]) => !keptSet.has(posKey(r, c)) && !judgePlacement(board, keptSet, { r, c }).accepted);
const rest = solution.slice(1);

async function loseTheNight(page: Page) {
  await page.goto(URL);
  await expect(root(page)).toHaveAttribute('data-attempt', '1');
  await win(page, kept[0], kept[1]).click();
  await expect(candles(page)).toHaveCount(1);
  expect(rejected.length).toBeGreaterThanOrEqual(1);
  for (let n = 2; n <= 3; n++) {
    const [r, c] = rejected[(n - 2) % rejected.length]!;
    await page.waitForTimeout(GUARD_MS);
    await win(page, r, c).click();
    await expect(root(page)).toHaveAttribute('data-attempt', String(n));
    await expect(root(page)).toHaveAttribute('data-outcome', 'playing');
    await expect(candles(page)).toHaveCount(1); // a rejected placement leaves no Candle
  }
  await page.waitForTimeout(GUARD_MS);
  const [r, c] = rejected[0]!;
  await win(page, r, c).click();
  await expect(root(page)).toHaveAttribute('data-outcome', 'lost');
  await expect(root(page)).toHaveAttribute('data-attempt', '3');
}

/** The lost result is on screen, with no performance running. */
async function expectLostResult(page: Page) {
  await expect(resultText(page)).toHaveText(RESULT, { timeout: 15_000 });
  await expect(page.locator('.result-slot')).toBeVisible();
  await expect(page.locator('.result-slot')).not.toHaveAttribute('data-pending', /.*/);
  await expect(page.locator('.result-slot')).toHaveAttribute('data-result', 'lost');
}

test.describe('Third-Knock loss, reload and practice (X/3)', () => {
  test('reference board offers rejected placements and a solution to play with', () => {
    expect(rejected.length).toBeGreaterThanOrEqual(1);
    expect(rest.length).toBe(solution.length - 1);
  });

  test('third Knock loses the night with X/3; Windows go inert', async ({ page }) => {
    await loseTheNight(page);
    await expectLostResult(page);
    await expect(page.locator('.result-slot .result-line')).toHaveText('You let it in.');
    await expect(finish(page)).toBeVisible();
    await expect(root(page)).toHaveAttribute('data-practice', 'false');
    await expect(root(page)).toHaveAttribute('data-inert', '');
    await expect(candles(page)).toHaveCount(1);
    // Inert: a tap on a free Window places nothing and spends nothing.
    const free = wins.find(([r, c]) => !keptSet.has(posKey(r, c)))!;
    await win(page, free[0], free[1]).click({ force: true });
    await expect(candles(page)).toHaveCount(1);
    await expect(root(page)).toHaveAttribute('data-outcome', 'lost');
    await expect(root(page)).toHaveAttribute('data-attempt', '3');
  });

  test('reload shows the lost result at once, with no replay (14.14)', async ({ page }) => {
    await loseTheNight(page);
    await expectLostResult(page);
    await page.reload();
    await expect(root(page)).toHaveAttribute('data-outcome', 'lost');
    await expect(root(page)).toHaveAttribute('data-attempt', '3');
    await expect(root(page)).toHaveAttribute('data-practice', 'false');
    // Immediately: result visible, nothing pending, no performance, no caption, no skip button.
    await expect(resultText(page)).toHaveText(RESULT, { timeout: 1500 });
    await expect(page.locator('.result-slot')).toBeVisible();
    await expect(page.locator('.result-slot')).not.toHaveAttribute('data-pending', /.*/);
    await expect(page.locator('.street-scene')).not.toHaveAttribute('data-perf', /.*/);
    await expect(page.locator('.perf-caption')).toHaveCount(0);
    await expect(page.locator('.perf-skip')).toHaveCount(0);
    await expect(finish(page)).toBeVisible();
    // The final still state: every House Window dark, the retained Candle kept in the save.
    const total = await page.locator('.lost-dark-win').count();
    expect(total).toBe(wins.length);
    await expect(page.locator('.lost-dark-win[data-on]')).toHaveCount(total);
    await expect(candles(page)).toHaveCount(1);
  });

  test('"Finish in practice" relights the retained Candles and accepts input; the result stays X/3', async ({ page }) => {
    await loseTheNight(page);
    await expectLostResult(page);
    await finish(page).click();
    await expect(root(page)).toHaveAttribute('data-practice', 'true');
    await expect(root(page)).not.toHaveAttribute('data-inert', /.*/);
    await expect(finish(page)).toHaveCount(0);
    await expect(page.locator('.result-slot .practice-label')).toContainText('Practice');
    await expect(page.locator('.result-slot .practice-label [aria-label="3 of 3 door marks spent"]')).toHaveCount(1);
    await expect(resultText(page)).toHaveText(RESULT);
    // Dark overlay gone, the retained Candle lit again.
    await expect(page.locator('.lost-dark-win[data-on]')).toHaveCount(0);
    await expect(candles(page)).toHaveCount(1);
    await expect(win(page, kept[0], kept[1])).toHaveAttribute('aria-label', /candle/);
    // Input works, and even a placement the Judge would reject costs nothing.
    const [rr, rc] = rejected[0]!;
    await win(page, rr, rc).click();
    await expect(candles(page)).toHaveCount(2);
    await expect(root(page)).toHaveAttribute('data-outcome', 'lost');
    await expect(root(page)).toHaveAttribute('data-attempt', '3');
    await expect(resultText(page)).toHaveText(RESULT);
    await expect(page.locator('.result-slot .practice-complete')).toHaveCount(0);
  });

  test('a Conflict blocks practice completion; clearing it lets the solve finish', async ({ page }) => {
    await loseTheNight(page);
    await expectLostResult(page);
    await finish(page).click();
    await expect(root(page)).toHaveAttribute('data-practice', 'true');
    // Add the Conflict first, then every other solution Candle.
    const [rr, rc] = rejected[0]!;
    await win(page, rr, rc).click();
    await expect(root(page)).toHaveAttribute('data-state', 'conflict');
    for (const [r, c] of rest) await win(page, r, c).click();
    await expect(candles(page)).toHaveCount(solution.length + 1);
    await expect(root(page)).toHaveAttribute('data-state', 'conflict'); // the Conflict stays visible
    await expect(page.locator('.result-slot .practice-complete')).toHaveCount(0);
    await expect(resultText(page)).toHaveText(RESULT);
    // Tapping a Candle in practice removes it directly, at no cost. The Conflict goes, the solve completes.
    await page.waitForTimeout(GUARD_MS);
    await win(page, rr, rc).click();
    await expect(candles(page)).toHaveCount(solution.length);
    await expect(page.locator('.result-slot .practice-complete')).toHaveText(COMPLETE);
    await expect(root(page)).toHaveAttribute('data-state', 'solved');
  });

  test('a complete solve shows the solved House and the scored result reads X/3 after practice and after reloads', async ({ page }) => {
    await loseTheNight(page);
    await expectLostResult(page);
    await finish(page).click();
    await expect(root(page)).toHaveAttribute('data-practice', 'true');
    for (const [r, c] of rest) await win(page, r, c).click();
    await expect(candles(page)).toHaveCount(solution.length);
    await expect(root(page)).toHaveAttribute('data-state', 'solved');
    await expect(page.locator('.result-slot .practice-complete')).toHaveText(COMPLETE);
    // Practice never escapes: the record stays lost, X/3, attempt 3.
    await expect(root(page)).toHaveAttribute('data-outcome', 'lost');
    await expect(root(page)).toHaveAttribute('data-attempt', '3');
    await expect(resultText(page)).toHaveText(RESULT);
    // Solved House: every Window lit.
    await expect(page.locator('.win[data-state="lit"], .win[data-state="candle"]')).toHaveCount(wins.length);

    for (const n of [1, 2]) {
      await page.reload();
      await expect(root(page), `reload ${n}`).toHaveAttribute('data-outcome', 'lost');
      await expect(root(page)).toHaveAttribute('data-attempt', '3');
      await expect(root(page)).toHaveAttribute('data-practice', 'true');
      await expect(root(page)).toHaveAttribute('data-state', 'solved');
      await expect(resultText(page)).toHaveText(RESULT);
      await expect(page.locator('.result-slot .practice-label')).toContainText('Practice');
      await expect(page.locator('.result-slot .practice-complete')).toHaveText(COMPLETE);
      await expect(candles(page)).toHaveCount(solution.length);
      await expect(finish(page)).toHaveCount(0);
    }
  });
});
