import { expect, test, type Page } from '@playwright/test';
import { parseBoard, type Board } from '../src/porchlight/core/board';
import { computeState, posKey } from '../src/porchlight/core/engine';
import { CALENDAR, LAUNCH_DATE } from '../src/porchlight/data/calendar-data';
import { nightFor, puzzleNumber } from '../src/porchlight/data/daily';

// Task 9.1 (updated in 10.5 for the three-knocks spec): entry-to-completion play-through of all seven daily boards, with real taps (touch
// projects) or clicks (desktop). Runs in mobile-320, mobile-390 and desktop.

// Calendar nights 1..7 from the Launch_Date: the daily route now follows the Calendar (Requirements 1.10, 20.1).
const DATES = Array.from({ length: 7 }, (_, i) => new Date(Date.parse(`${LAUNCH_DATE}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10));

/** Backtracking search over the real engine: reading order, pruned on conflicts and exceeded clues. */
function solve(b: Board): Array<[number, number]> {
  const wins: Array<[number, number]> = [];
  for (let r = 0; r < b.rows; r++) for (let c = 0; c < b.cols; c++) if (b.cells[r]![c]!.kind === 'window') wins.push([r, c]);
  const placed = new Set<string>();
  const out: Array<[number, number]> = [];
  const dfs = (i: number): boolean => {
    const st = computeState(b, placed);
    if (st.conflicts.length > 0 || [...st.clues.values()].some((k) => k.exceeded)) return false;
    if (i === wins.length) return st.solved;
    const [r, c] = wins[i]!;
    placed.add(posKey(r, c));
    out.push([r, c]);
    if (dfs(i + 1)) return true;
    placed.delete(posKey(r, c));
    out.pop();
    return dfs(i + 1);
  };
  if (!dfs(0)) throw new Error('no solution');
  return out;
}

async function press(page: Page, r: number, c: number, touch: boolean) {
  const win = page.locator(`.win-btn[data-r="${r}"][data-c="${c}"]`);
  if (touch) await win.tap();
  else await win.click();
}

for (const date of DATES) {
  test(`plays ${date} from entry to result`, async ({ page, hasTouch }) => {
    const parsed = parseBoard(nightFor(date, CALENDAR, LAUNCH_DATE)!.board);
    if (!parsed.ok) throw new Error(parsed.error);
    const solution = solve(parsed.board);
    const root = page.locator('#porchlight-root');

    await page.goto(`/?now=${date}T12:00:00Z`);
    await expect(root).toHaveAttribute('data-puzzle-date', date);
    await expect(root).toHaveAttribute('data-state', 'playing');
    await expect(page.locator('.imprint')).toContainText(`Porchlight #${puzzleNumber(date, LAUNCH_DATE)} · `);
    // First play: the premise is shown, then retired by the first move.
    await expect(page.locator('.premise')).toBeVisible();

    for (const [i, [r, c]] of solution.entries()) {
      await press(page, r, c, hasTouch);
      if (i === 0) await expect(page.locator('.premise')).toHaveCount(0);
    }

    // No knock on the way (every placement is part of the solution): escaped on attempt 1.
    await expect(root).toHaveAttribute('data-outcome', 'escaped');
    await expect(root).toHaveAttribute('data-attempt', '1');
    await expect(page.locator('.result-text')).toHaveText(`Porchlight #${String(puzzleNumber(date, LAUNCH_DATE)).padStart(3, '0')} · Escaped 1/3`);
  });
}
