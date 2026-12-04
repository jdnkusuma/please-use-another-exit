import { expect, test, type Page } from '@playwright/test';
import { parseBoard } from '../src/porchlight/core/board';
import { computeState, posKey } from '../src/porchlight/core/engine';
import { REFERENCE_BOARD } from '../src/porchlight/data/boards';
// Task 9.5: the two recovery grades on the Reference_Board through the real controls.
// One Knock then a win is Escaped 2/3; two Knocks then a win is Escaped 3/3.
// Requirements 6.5, 6.6, 9.2, 10.6, 10.7, 22.1.

const win = (page: Page, r: number, c: number) => page.locator(`.win-btn[data-r="${r}"][data-c="${c}"]`);
const root = (page: Page) => page.locator('#porchlight-root');
const scene = (page: Page) => page.locator('.street-scene');
const marks = (page: Page) => page.locator('.door-marks').first();

const parsed = parseBoard(REFERENCE_BOARD);
if (!parsed.ok) throw new Error(parsed.error);
const board = parsed.board;
const WINDOWS: Array<[number, number]> = [];
board.cells.forEach((row, r) => row.forEach((cell, c) => cell.kind === 'window' && WINDOWS.push([r, c])));

/** The Reference_Board's unique solution, found by search. */
function solution(): Array<[number, number]> {
  const chosen = new Set<string>();
  const go = (i: number): boolean => {
    const st = computeState(board, chosen);
    if (st.conflicts.length) return false;
    if (st.solved) return true;
    if (i === WINDOWS.length) return false;
    const [r, c] = WINDOWS[i]!;
    chosen.add(posKey(r, c));
    if (go(i + 1)) return true;
    chosen.delete(posKey(r, c));
    return go(i + 1);
  };
  if (!go(0)) throw new Error('no solution');
  return WINDOWS.filter(([r, c]) => chosen.has(posKey(r, c)));
}
const SOLUTION = solution();
const SOLUTION_KEYS = new Set(SOLUTION.map(([r, c]) => posKey(r, c)));

/** A non-solution Window that, placed beside the first solution Candle, creates a Conflict. */
function conflictingCell(): [number, number] {
  const [fr, fc] = SOLUTION[0]!;
  for (const [r, c] of WINDOWS) {
    if (SOLUTION_KEYS.has(posKey(r, c))) continue;
    if (computeState(board, new Set([posKey(fr, fc), posKey(r, c)])).conflicts.length > 0) return [r, c];
  }
  throw new Error('no conflicting window');
}
const BAD = conflictingCell();

const T = 8000;

/** Reject a placement (one Knock) and wait for the whole Knock sequence to settle on attempt `next`. */
async function knock(page: Page, next: 2 | 3) {
  await win(page, BAD[0], BAD[1]).click();
  await expect(root(page)).toHaveAttribute('data-attempt', String(next), { timeout: T });
  // The Door_Mark and pose follow the ~1 s cause display; wait for them rather than sleeping.
  await expect(marks(page)).toHaveAttribute('data-spent', String(next - 1), { timeout: T });
  await expect(scene(page)).toHaveAttribute('data-pose', next === 2 ? 'pose-gate' : 'pose-glass', { timeout: T });
  await expect(page.locator('#porchlight-root [data-pending]')).toHaveCount(0, { timeout: T });
  // The rejected placement was restored: the Window holds no candle.
  await expect(win(page, BAD[0], BAD[1])).not.toHaveAttribute('aria-label', /candle/);
}

test.describe('recovery grades on the Reference_Board', () => {
  test.use({ reducedMotion: 'reduce' });

  test('one Knock then a win: Grade 2/3', async ({ page }) => {
    await page.goto('/?board=reference');
    await expect(root(page)).toHaveAttribute('data-route', 'reference');
    await expect(root(page)).toHaveAttribute('data-attempt', '1');
    await expect(marks(page)).toHaveAttribute('data-spent', '0');
    await expect(marks(page)).toHaveAttribute('aria-label', 'Attempt 1 of 3');

    // A legal first Candle, then a placement that sees it: one rejected placement, one Knock.
    const [fr, fc] = SOLUTION[0]!;
    await win(page, fr, fc).click();
    await expect(win(page, fr, fc)).toHaveAttribute('aria-label', /candle/);
    await expect(root(page)).toHaveAttribute('data-attempt', '1');
    await knock(page, 2);
    await expect(root(page)).toHaveAttribute('data-outcome', 'playing');
    await expect(marks(page)).toHaveAttribute('aria-label', 'Attempt 2 of 3');
    await expect(page.locator('.door-mark.spent')).toHaveCount(1);
    // The earlier legal Candle survives the Knock.
    await expect(win(page, fr, fc)).toHaveAttribute('aria-label', /candle/);

    for (const [r, c] of SOLUTION.slice(1)) {
      await win(page, r, c).click();
      await expect(win(page, r, c)).toHaveAttribute('aria-label', /candle/);
    }
    await expect(root(page)).toHaveAttribute('data-outcome', 'escaped', { timeout: T });
    await expect(root(page)).toHaveAttribute('data-attempt', '2');
    await expect(page.locator('.result-text')).toHaveText(/Porchlight Reference · Escaped 2\/3/, { timeout: T });
    await expect(scene(page)).toHaveAttribute('data-pose', 'pose-locked-out', { timeout: T });
    await expect(marks(page)).toHaveAttribute('data-spent', '1');
    await expect(page.locator('.door-mark.spent')).toHaveCount(1);
  });

  test('two Knocks then a win: Grade 3/3', async ({ page }) => {
    await page.goto('/?board=reference');
    await expect(root(page)).toHaveAttribute('data-attempt', '1');
    const [fr, fc] = SOLUTION[0]!;
    await win(page, fr, fc).click();
    await expect(win(page, fr, fc)).toHaveAttribute('aria-label', /candle/);

    await knock(page, 2);
    await expect(marks(page)).toHaveAttribute('aria-label', 'Attempt 2 of 3');
    await expect(page.locator('.door-mark.spent')).toHaveCount(1);

    await knock(page, 3);
    await expect(root(page)).toHaveAttribute('data-outcome', 'playing');
    await expect(marks(page)).toHaveAttribute('aria-label', 'Attempt 3 of 3');
    await expect(page.locator('.door-mark.spent')).toHaveCount(2);
    await expect(win(page, fr, fc)).toHaveAttribute('aria-label', /candle/);

    for (const [r, c] of SOLUTION.slice(1)) {
      await win(page, r, c).click();
      await expect(win(page, r, c)).toHaveAttribute('aria-label', /candle/);
    }
    await expect(root(page)).toHaveAttribute('data-outcome', 'escaped', { timeout: T });
    await expect(root(page)).toHaveAttribute('data-attempt', '3');
    await expect(page.locator('.result-text')).toHaveText(/Porchlight Reference · Escaped 3\/3/, { timeout: T });
    await expect(scene(page)).toHaveAttribute('data-pose', 'pose-locked-out', { timeout: T });
    await expect(marks(page)).toHaveAttribute('data-spent', '2');
    await expect(page.locator('.door-mark.spent')).toHaveCount(2);
    await expect(page.locator('.door-mark')).toHaveCount(3);
  });
});
