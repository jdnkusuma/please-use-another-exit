import { expect, test, type Page } from '@playwright/test';
import { solutionForDate } from './porchlight-solve';
// Task 9.2, updated in task 10.5 for the three-knocks spec. Edge cases on the Reference_Board
//   . . 1 . .
//   . . . . .
//   . 0 . 0 .
//   . . . . .
//   . . 2 . .
// Solution (zero-based): (0,0) (0,4) (1,2) (4,1) (4,3).
// Behavior that no longer exists and is not tested here (Requirements 5, 6, 7):
//   - Candles toggled freely, and Conflicts or exceeded Plates persisting on the board (now: rejected placement + one Knock).
//   - Removal by a second tap (now: Snuff_Confirmation, costs an attempt).
const SOLUTION: Array<[number, number]> = [[0, 0], [0, 4], [1, 2], [4, 1], [4, 3]];
const REF_DATE = '2027-01-07'; // a Calendar night; its solution is found with the engine
const root = (page: Page) => page.locator('#porchlight-root');
const win = (page: Page, r: number, c: number) => page.locator(`.win-btn[data-r="${r}"][data-c="${c}"]`);
const art = (page: Page, r: number, c: number) => page.locator(`.house .win[data-r="${r}"][data-c="${c}"]`);
const press = (page: Page, r: number, c: number) => win(page, r, c).click();
const candles = (page: Page) => page.locator('.house .win[data-state="candle"]');
const savedV2 = (page: Page, key = 'porchlight:v2:reference') => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key);
test.describe('rapid taps on one window', () => {
  for (const taps of [5, 4]) {
    test(`${taps} back-to-back taps on a legal Window place one Candle and never spend an attempt`, async ({ page }) => {
      await page.goto('/?board=reference&review=1');
      for (let i = 0; i < taps; i++) await win(page, 0, 0).click({ delay: 0, noWaitAfter: true });
      // A tap on a burning Candle only opens the Snuff_Confirmation; nothing is removed without confirming it.
      await expect(art(page, 0, 0)).toHaveAttribute('data-state', 'candle');
      await expect(candles(page)).toHaveCount(1);
      await expect(root(page)).toHaveAttribute('data-attempt', '1');
      await expect(root(page)).toHaveAttribute('data-outcome', 'playing');
      const s = await savedV2(page);
      expect(s.candles).toEqual(['0,0']);
      expect(s.attempt).toBe(1);
    });
  }
  test('one pointer press equals one placement, keyboard Enter equals one placement', async ({ page }) => {
    await page.goto('/?board=reference&review=1');
    await press(page, 0, 0);
    await expect(art(page, 0, 0)).toHaveAttribute('data-state', 'candle');
    await win(page, 0, 4).focus();
    await page.keyboard.press('Enter');
    await expect(art(page, 0, 4)).toHaveAttribute('data-state', 'candle');
    await expect(candles(page)).toHaveCount(2);
    await expect(root(page)).toHaveAttribute('data-attempt', '1');
  });
});
test.describe('intersecting sightlines', () => {
  test('a placement that sees two Candles shows both sightlines, restores the board and spends one attempt', async ({ page }) => {
    await page.goto('/?board=reference&review=1');
    await press(page, 1, 0); // B
    await press(page, 3, 2); // C
    await expect(root(page)).toHaveAttribute('data-attempt', '1');
    await press(page, 1, 2); // A sees B along the row and C along the column
    await expect(page.locator('.cause-fx')).toHaveCount(1);
    await expect(page.locator('.readout-live')).toContainText('Candles at row 2, column 3 and row 2, column 1 see each other.');
    await expect(page.locator('.readout-live')).toContainText('Candles at row 2, column 3 and row 4, column 3 see each other.');
    await expect(root(page)).toHaveAttribute('data-attempt', '2', { timeout: 4000 });
    // The board is restored: B and C stay, A is not left on the board, and no Conflict persists (Requirement 5.3).
    await expect(candles(page)).toHaveCount(2);
    await expect(art(page, 1, 2)).not.toHaveAttribute('data-state', 'candle');
    for (const [r, c] of [[1, 0], [3, 2]]) await expect(win(page, r, c)).not.toHaveAttribute('aria-label', /in conflict/);
    await expect(page.locator('.door-mark[data-state="spent"]')).toHaveCount(1);
  });
});
test.describe('numbered plate with too many candles', () => {
  test('a placement that overfills a Plate is rejected, marked and announced; the board is restored', async ({ page }) => {
    await page.goto('/?board=reference&review=1');
    // Plate (0,2) has Target 1 and Adjacent_Windows (0,1), (0,3), (1,2). The plate between them blocks sight.
    await press(page, 0, 1);
    await expect(root(page)).toHaveAttribute('data-attempt', '1');
    await press(page, 0, 3);
    await expect(page.locator('.cause-fx')).toHaveCount(1);
    await expect(page.locator('.readout-live')).toContainText('The plate at row 1, column 3 has too many candles beside it.');
    await expect(root(page)).toHaveAttribute('data-attempt', '2', { timeout: 4000 });
    await expect(candles(page)).toHaveCount(1);
    await expect(art(page, 0, 3)).not.toHaveAttribute('data-state', 'candle');
    await expect(root(page)).not.toHaveAttribute('data-outcome', 'escaped');
  });
});
test.describe('refresh mid-puzzle', () => {
  test('resumes the exact candles, attempt and labels, without the premise', async ({ page }) => {
    await page.goto('/?board=reference');
    await expect(page.locator('.premise')).toBeVisible();
    for (const [r, c] of [[0, 1], [4, 0]] as const) await press(page, r, c);
    await press(page, 0, 3); // overfills (0,2): rejected, one Knock
    await expect(root(page)).toHaveAttribute('data-attempt', '2', { timeout: 4000 });
    await page.waitForTimeout(1500); // let the cause display finish before reading labels
    const snapshot = () =>
      page.locator('.win-btn').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-r')},${e.getAttribute('data-c')}:${e.getAttribute('aria-label')}`));
    const before = await snapshot();
    await page.reload();
    await expect(root(page)).toHaveAttribute('data-attempt', '2');
    await expect(root(page)).toHaveAttribute('data-outcome', 'playing');
    expect(await snapshot()).toEqual(before);
    await expect(candles(page)).toHaveCount(2);
    await expect(page.locator('.door-mark[data-state="spent"]')).toHaveCount(1);
    await expect(page.locator('.premise')).toHaveCount(0);
    // And it is still playable: a legal placement is accepted without a new Knock.
    await press(page, 0, 4);
    await expect(candles(page)).toHaveCount(3);
    await expect(root(page)).toHaveAttribute('data-attempt', '2');
  });
});
test.describe('UTC midnight during an active puzzle', () => {
  const DAILY_SOLUTION = solutionForDate(REF_DATE);
  // The switch-control path is also covered by porchlight-midnight.spec.ts.
  test('keeps accepting moves on the old date after a reload past midnight, then offers today after the win', async ({ page }) => {
    await page.goto(`/?now=${REF_DATE}T23:59:00Z`);
    await press(page, ...DAILY_SOLUTION[0]!);
    await page.goto('/?now=2027-01-08T00:01:00Z');
    await expect(root(page)).toHaveAttribute('data-puzzle-date', REF_DATE);
    await expect(page.locator('.switch-today')).toBeVisible();
    await expect(candles(page)).toHaveCount(1);
    for (const [r, c] of DAILY_SOLUTION.slice(1)) await press(page, r, c);
    await expect(root(page)).toHaveAttribute('data-outcome', 'escaped');
    await expect(root(page)).toHaveAttribute('data-puzzle-date', REF_DATE);
    expect((await savedV2(page, 'porchlight:v2')).date).toBe(REF_DATE);
    await page.locator('.perf-skip').click();
    await expect(page.locator('.result-text')).toBeVisible();
    await expect(page.locator('.switch-today')).toHaveText("Today's puzzle");
    await page.locator('.switch-today').click();
    await expect(root(page)).toHaveAttribute('data-puzzle-date', '2027-01-08');
    await expect(root(page)).toHaveAttribute('data-outcome', 'playing');
    await expect(root(page)).toHaveAttribute('data-attempt', '1');
    await expect(candles(page)).toHaveCount(0);
  });
});
test.describe('win with sound off', () => {
  /** Counts AudioContexts and the sound sources they create. */
  async function countAudio(page: Page, muted: boolean): Promise<void> {
    await page.addInitScript((m) => {
      if (m) localStorage.setItem('porchlight.muted', '1');
      const w = window as unknown as Record<string, unknown>;
      const stats = { contexts: 0, sources: 0 };
      w.__audioStats = stats;
      const Base = window.AudioContext;
      class Counting extends Base {
        constructor(...a: ConstructorParameters<typeof AudioContext>) {
          super(...a);
          stats.contexts++;
        }
        createBufferSource() {
          stats.sources++;
          return super.createBufferSource();
        }
        createOscillator() {
          stats.sources++;
          return super.createOscillator();
        }
      }
      window.AudioContext = Counting as unknown as typeof AudioContext;
    }, muted);
  }
  const stats = (page: Page) => page.evaluate(() => (window as unknown as { __audioStats: { contexts: number; sources: number } }).__audioStats);
  async function solve(page: Page): Promise<void> {
    for (const [r, c] of SOLUTION) await press(page, r, c);
    await expect(root(page)).toHaveAttribute('data-outcome', 'escaped');
    await page.locator('.perf-skip').click();
    await expect(page.locator('.result-text')).toBeVisible();
  }
  // The Sound toggle (`.sound-toggle`) writes the persisted `porchlight.muted` preference, which boot reads.
  test('Sound toggle mutes, persists the preference and survives a reload', async ({ page }) => {
    await page.goto('/?board=reference&review=1');
    const btn = page.locator('.sound-toggle');
    await expect(btn).toHaveText('Sound on');
    await btn.click();
    await expect(btn).toHaveText('Sound off');
    expect(await page.evaluate(() => localStorage.getItem('porchlight.muted'))).toBe('1');
    await page.reload();
    await expect(page.locator('.sound-toggle')).toHaveText('Sound off');
  });
  test('muted: the win completes and no sound source is ever created', async ({ page }) => {
    await countAudio(page, true);
    await page.goto('/?board=reference&review=1');
    await solve(page);
    const s = await stats(page);
    expect(s.sources).toBe(0);
    expect(s.contexts).toBe(0);
  });
  test('control: with sound on the same win does create cues', async ({ page }) => {
    await countAudio(page, false);
    await page.goto('/?board=reference&review=1');
    await solve(page);
    expect((await stats(page)).sources).toBeGreaterThan(0);
  });
  test('no AudioContext at all: the win still completes', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'AudioContext', { value: undefined, configurable: true });
      Object.defineProperty(window, 'webkitAudioContext', { value: undefined, configurable: true });
    });
    await page.goto('/?board=reference&review=1');
    await solve(page);
  });
});
