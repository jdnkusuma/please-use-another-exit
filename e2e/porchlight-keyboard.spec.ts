import { expect, test, type Page } from '@playwright/test';
import { parseBoard } from '../src/porchlight/core/board';
import { computeState, posKey } from '../src/porchlight/core/engine';
import { CALENDAR, LAUNCH_DATE } from '../src/porchlight/data/calendar-data';
import { nightFor } from '../src/porchlight/data/daily';
// Task 7.11, updated in task 10.5: keyboard-only play of a daily board, focus frame, live region, reduced motion.
const SHOTS = '.kiro/specs/porchlight-three-knocks/evidence/screenshots';
const DATE = '2027-03-09';
const NOW = `${DATE}T12:00:00Z`;
function solution(): Array<[number, number]> {
  const parsed = parseBoard(nightFor(DATE, CALENDAR, LAUNCH_DATE)!.board);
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
  return [...chosen].map((k) => k.split(',').map(Number) as [number, number]);
}
const focused = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    return el?.classList.contains('win-btn') ? [Number(el.dataset['r']), Number(el.dataset['c'])] : null;
  });
test.use({ reducedMotion: 'reduce' });
test('keyboard only: roving focus, labels, live region, solve, no timed motion', async ({ page }) => {
  await page.goto(`/?now=${NOW}`);
  const root = page.locator('#porchlight-root');
  // Exactly one window is in the tab order.
  expect(await page.locator('.win-btn[tabindex="0"]').count()).toBe(1);
  expect(await page.locator('.win-btn[tabindex="-1"]').count()).toBeGreaterThan(5);
  const target = solution();
  const wins = await page.locator('.win-btn').evaluateAll((els) => els.map((e) => [Number((e as HTMLElement).dataset['r']), Number((e as HTMLElement).dataset['c'])] as [number, number]));
  // Tab into the façade, then walk to every target with arrows only (reading-order Right, Down at row ends).
  await page.locator('.win-btn[tabindex="0"]').focus();
  await page.keyboard.press('Home');
  expect(await focused(page)).toEqual(wins[0]);
  await expect(page.locator('.win-btn:focus')).toHaveAttribute('aria-label', /^Row \d+, column \d+, (unlit|lit|candle)/);
  const pos = async () => (await focused(page))!;
  const goTo = async (r: number, c: number) => {
    for (let guard = 0; guard < 40; guard++) {
      const [cr, cc] = await pos();
      if (cr === r && cc === c) return;
      const dir = cr < r ? 'ArrowDown' : cr > r ? 'ArrowUp' : cc < c ? 'ArrowRight' : 'ArrowLeft';
      const before = [cr, cc];
      await page.keyboard.press(dir);
      if ((await pos()).join() === before.join()) {
        // blocked by a brick: step sideways towards the target column, then retry
        await page.keyboard.press(cc < c ? 'ArrowRight' : 'ArrowLeft');
      }
    }
    throw new Error(`could not reach ${r},${c}`);
  };
  // First, place a legal Candle, then a window that sees it: the engine finds one. It is rejected and costs one attempt.
  const a = target[0]!;
  const parsed = parseBoard(nightFor(DATE, CALENDAR, LAUNCH_DATE)!.board);
  if (!parsed.ok) throw new Error(parsed.error);
  const bad = wins.find(([r, c]) => !(r === a[0] && c === a[1]) && computeState(parsed.board, new Set([posKey(a[0], a[1]), posKey(r, c)])).conflicts.length > 0);
  if (!bad) throw new Error('no window sees the first target Candle');
  await goTo(a[0], a[1]);
  await page.keyboard.press('Enter');
  await expect(page.locator('.win[data-state="candle"]')).toHaveCount(1);
  await goTo(bad[0], bad[1]);
  await page.keyboard.press('Space');
  const live = page.locator('.readout-live');
  await expect(live).toContainText('see each other');
  await expect(root).toHaveAttribute('data-attempt', '2', { timeout: 4000 });
  await expect(page.locator('.win[data-state="candle"]')).toHaveCount(1);
  // Focus frame is a hairline inside the reveal, not a UI outline.
  const frame = await page.locator('.win-btn:focus').evaluate((el) => {
    const cs = getComputedStyle(el, '::after');
    return { outline: getComputedStyle(el).outlineStyle, border: cs.borderTopWidth, content: cs.content };
  });
  expect(frame.outline).toBe('none');
  expect(frame.border).not.toBe('0px');
  await page.screenshot({ path: `${SHOTS}/keyboard-focus-320x568.png` });
  // Space on a burning Candle only asks; Escape cancels for free (Requirement 7).
  await page.waitForTimeout(1500); // the Knock sequence and its Gesture guard finish
  await goTo(a[0], a[1]);
  await page.keyboard.press('Space');
  await expect(page.locator('.snuff-confirm')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.snuff-confirm')).toHaveCount(0);
  await expect(page.locator('.win[data-state="candle"]')).toHaveCount(1);
  await expect(root).toHaveAttribute('data-attempt', '2');
  await page.waitForTimeout(600);
  // Solve with the keyboard.
  for (const [r, c] of target.slice(1)) {
    await goTo(r, c);
    await page.keyboard.press('Enter');
  }
  await expect(root).toHaveAttribute('data-outcome', 'escaped');
  // Reduced motion: the result frame is immediate and static, graded 2/3.
  await expect(page.locator('.result-text')).toContainText('Escaped 2/3', { timeout: 1500 });
  await expect(page.locator('.perf-skip')).toHaveCount(0);
});
test('an overfilling placement is announced', async ({ page }) => {
  await page.goto('/?board=reference&review=1');
  // Reference board: brick "0" at (2,1); a candle at (2,0) touches it, so the placement is refused.
  await page.locator('.win-btn[data-r="2"][data-c="0"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.readout-live')).toContainText('The plate at row 3, column 2 has too many candles beside it.');
  await expect(page.locator('#porchlight-root')).toHaveAttribute('data-attempt', '2', { timeout: 4000 });
});
