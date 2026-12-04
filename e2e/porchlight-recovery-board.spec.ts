import { expect, test, type Page } from '@playwright/test';
// Task 9.6: the fully-lit recovery on the Recovery_Board, through the normal controls only.
// Script of Requirement 22.21 (1-indexed row, col): place r1c3, r2c4, r3c2, r3c5, r4c1; Snuff r1c3; place r1c5.
// Requirements 3.3, 4.15, 7.1, 7.3, 22.22.
const win = (page: Page, r: number, c: number) => page.locator(`.win-btn[data-r="${r - 1}"][data-c="${c - 1}"]`);
const plate = (page: Page, r: number, c: number) => page.locator(`.plate[data-r="${r - 1}"][data-c="${c - 1}"]`);
const root = (page: Page) => page.locator('#porchlight-root');
const snuffControl = (page: Page) => page.locator('[data-snuff-control]');
const candles = (page: Page) => page.locator('.win[data-state="candle"]');

test('Recovery_Board: fully-lit recovery, one Snuff, Escaped 2/3, no rejected placement', async ({ page }) => {
  // Record every attempt value the root ever shows, so a Knock cannot slip by between assertions.
  await page.addInitScript(() => {
    const w = window as unknown as { __attempts: string[] };
    w.__attempts = [];
    const watch = () => {
      const el = document.getElementById('porchlight-root');
      if (!el) return requestAnimationFrame(watch);
      const note = () => {
        if (!el.dataset['attempt']) return; // root exists before the run is booted
        const v = `${el.dataset['attempt']}/${el.dataset['outcome']}`;
        if (w.__attempts[w.__attempts.length - 1] !== v) w.__attempts.push(v);
      };
      note();
      new MutationObserver(note).observe(el, { attributes: true });
    };
    watch();
  });
  await page.goto('/?board=recovery');
  await expect(root(page)).toHaveAttribute('data-route', 'recovery');
  await expect(root(page)).toHaveAttribute('data-attempt', '1');
  await expect(root(page)).toHaveAttribute('data-outcome', 'playing');
  await expect(page.locator('.door-marks').first()).toHaveAttribute('data-spent', '0');

  // Five legal placements, each accepted (a rejected one would add no candle and spend an attempt).
  const script: Array<[number, number]> = [
    [1, 3],
    [2, 4],
    [3, 2],
    [3, 5],
    [4, 1],
  ];
  for (const [i, [r, c]] of script.entries()) {
    await win(page, r, c).click();
    await expect(candles(page)).toHaveCount(i + 1);
    await expect(root(page)).toHaveAttribute('data-attempt', '1');
  }
  await expect(root(page)).toHaveAttribute('data-phase', 'litUnfinished');
  await expect(page.locator('.readout')).toHaveText('All windows lit · 1 seal open');
  await expect(root(page)).toHaveAttribute('data-outcome', 'playing');

  // Plate caption for the open seal (row 2, col 5).
  await plate(page, 2, 5).click();
  await expect(page.locator('.caption-slot')).toHaveText(
    '2 of 3 candles beside this seal. An existing candle needs to move.',
  );
  await page.keyboard.press('Escape');

  // Snuff_Confirmation: label, free cancel with Escape.
  await win(page, 1, 3).click();
  await expect(snuffControl(page)).toHaveCount(1);
  await expect(snuffControl(page)).toHaveText('Snuff candle · costs 1 attempt');
  await page.keyboard.press('Escape');
  await expect(snuffControl(page)).toHaveCount(0);
  await expect(candles(page)).toHaveCount(5);
  await expect(root(page)).toHaveAttribute('data-attempt', '1');
  await expect(page.locator('.door-marks').first()).toHaveAttribute('data-spent', '0');

  // Select again and confirm.
  await win(page, 1, 3).click();
  await expect(snuffControl(page)).toHaveText('Snuff candle · costs 1 attempt');
  await snuffControl(page).click();
  await expect(snuffControl(page)).toHaveCount(0);
  await expect(candles(page)).toHaveCount(4);
  await expect(root(page)).toHaveAttribute('data-attempt', '2');
  await expect(root(page)).toHaveAttribute('data-outcome', 'playing');
  const marks = page.locator('.door-marks').first();
  await expect(marks).toHaveAttribute('aria-label', 'Attempt 2 of 3');
  await expect(marks).toHaveAttribute('data-spent', '1');
  await expect(page.locator('.door-mark.spent')).toHaveCount(1);

  // Final placement: Victory, Escaped 2/3.
  await win(page, 1, 5).click();
  await expect(root(page)).toHaveAttribute('data-outcome', 'escaped');
  await expect(root(page)).toHaveAttribute('data-attempt', '2');
  const result = page.locator('.result-text');
  await expect(result).toBeVisible();
  await expect(result).toHaveText(/Porchlight Reference · Escaped 2\/3/);

  // Whole route: attempt never reached 3, no loss, and exactly one Snuff cost.
  const seen = await page.evaluate(() => (window as unknown as { __attempts: string[] }).__attempts);
  expect(seen.some((s) => s.startsWith('3/'))).toBe(false);
  expect(seen).not.toContain('3/lost');
  expect(seen.filter((s) => s.startsWith('2/')).length).toBeGreaterThan(0);
  expect(seen[0]).toBe('1/playing');
});
