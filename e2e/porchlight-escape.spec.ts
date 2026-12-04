import { expect, test, type Page } from '@playwright/test';
import { parseBoard } from '../src/porchlight/core/board';
import { computeState, posKey } from '../src/porchlight/core/engine';
import { REFERENCE_BOARD } from '../src/porchlight/data/boards';
// Task 8.8: clean escape (1/3) on the Reference_Board, zero Knocks, sound off, Reduced_Motion on,
// at 320x568 and 1440x900. Real clicks only. Requirements 12.3, 12.4, 12.5, 22.1.

const win = (page: Page, r: number, c: number) => page.locator(`.win-btn[data-r="${r}"][data-c="${c}"]`);
const root = (page: Page) => page.locator('#porchlight-root');

/** The Reference_Board's solution, found by search (the spec requires a unique one). */
function solution(): Array<[number, number]> {
  const parsed = parseBoard(REFERENCE_BOARD);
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
  return wins.filter(([r, c]) => chosen.has(posKey(r, c)));
}

const SOLUTION = solution();

for (const size of [
  { width: 320, height: 568 },
  { width: 1440, height: 900 },
]) {
  test.describe(`clean escape at ${size.width}x${size.height}`, () => {
    test.use({ viewport: size, reducedMotion: 'reduce' });

    test('Reference_Board, zero Knocks: Grade 1/3 and the final still pose', async ({ page }) => {
      await page.addInitScript(() => {
        localStorage.setItem('porchlight.muted', '1');
        const w = window as unknown as { __ctxCount: number; AudioContext?: new () => unknown };
        w.__ctxCount = 0;
        const Orig = w.AudioContext;
        if (Orig)
          w.AudioContext = class extends (Orig as new () => object) {
            constructor() {
              super();
              w.__ctxCount++;
            }
          } as unknown as new () => unknown;
      });
      await page.goto('/?board=reference');
      // Sound off: the persisted preference the app reads at boot (this route has no Sound button).
      expect(await page.evaluate(() => localStorage.getItem('porchlight.muted'))).toBe('1');
      expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);

      await expect(root(page)).toHaveAttribute('data-route', 'reference');
      for (const [r, c] of SOLUTION) await win(page, r, c).click();

      // Zero Knocks, escaped on attempt 1.
      await expect(root(page)).toHaveAttribute('data-outcome', 'escaped');
      await expect(root(page)).toHaveAttribute('data-attempt', '1');
      await expect(page.locator('.door-marks').first()).toHaveAttribute('data-spent', '0');
      await expect(page.locator('.door-mark.spent')).toHaveCount(0);

      // Muted: no AudioContext was ever created.
      expect(await page.evaluate(() => (window as unknown as { __ctxCount: number }).__ctxCount)).toBe(0);

      // Grade 1/3 in the result.
      const result = page.locator('.result-text');
      await expect(result).toBeVisible();
      await expect(result).toHaveText(/Porchlight Reference · Escaped 1\/3/);

      // Escape performance final still pose: Reduced_Motion shows it at once, no Skip, no mid-performance state.
      const scene = page.locator('.street-scene');
      await expect(scene).toHaveAttribute('data-pose', 'pose-locked-out');
      await expect(scene).not.toHaveAttribute('data-perf', /.*/);
      await expect(page.locator('.perf-skip')).toHaveCount(0);
      await expect(page.locator('#porchlight-root [data-pending]')).toHaveCount(0);

      // The Visitor layers stay clear of the controls: the last Window is still the hit target at its centre.
      const [lr, lc] = SOLUTION[SOLUTION.length - 1]!;
      const box = (await win(page, lr, lc).boundingBox())!;
      const hit = await page.evaluate(
        ({ x, y }) => (document.elementFromPoint(x, y) as HTMLElement | null)?.closest('.win-btn') !== null,
        { x: box.x + box.width / 2, y: box.y + box.height / 2 },
      );
      expect(hit).toBe(true);
    });
  });
}
