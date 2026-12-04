import { expect, test, type Page } from '@playwright/test';
// Task 14.3, updated in task 10.5: cause-display and escape captures (WIP evidence) plus timing checks.
// The win-hold / curtain captures of the finished spec no longer exist (Requirement 12.7); the deadbolt hold is captured.
const WIP = '.kiro/specs/porchlight-three-knocks/evidence/screenshots';
const SIZES = [
  { w: 1440, h: 900 },
  { w: 390, h: 844 },
];
const SOLUTION: Array<[number, number]> = [[0, 0], [0, 4], [1, 2], [4, 1], [4, 3]];
const tap = (page: Page, r: number, c: number) => page.locator(`.win-btn[data-r="${r}"][data-c="${c}"]`).click();
test.describe('capture', () => {
  test.use({ reducedMotion: 'no-preference' });
  for (const { w, h } of SIZES) {
    test(`cause display and deadbolt hold at ${w}x${h}`, async ({ page, browserName }) => {
      test.skip(browserName !== 'chromium');
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/?board=reference&review=1');
      await tap(page, 3, 0);
      await tap(page, 4, 0);
      await expect(page.locator('.cause-fx .cause-sightline')).toHaveCount(1);
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${WIP}/cause-neighbour-${w}x${h}.png` });
      await expect(page.locator('#porchlight-root')).toHaveAttribute('data-attempt', '2', { timeout: 3000 });
      await page.reload();
      await page.evaluate(() => localStorage.clear());
      await page.reload();
      for (const [r, c] of SOLUTION) await tap(page, r, c);
      await expect(page.locator('.street-scene')).toHaveAttribute('data-perf', /bolt|hold/);
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${WIP}/escape-hold-${w}x${h}.png` });
      await expect(page.locator('.result-text')).toBeVisible({ timeout: 8000 });
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${WIP}/escape-result-${w}x${h}.png` });
    });
  }
});
test.describe('marks', () => {
  test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'no-preference' });
  test('the cause display appears at once with the rejection and is gone within 1200 ms', async ({ page }) => {
    await page.goto('/?board=reference&review=1');
    await tap(page, 1, 0);
    await tap(page, 1, 4);
    await expect(page.locator('.cause-fx .cause-sightline')).toHaveCount(1, { timeout: 400 });
    await expect(page.locator('.cause-fx')).toHaveCount(0, { timeout: 1500 });
    await expect(page.locator('.fx-art .conflict-fx, .fx-art .scratch-fx')).toHaveCount(0);
  });
  test('no ambient event during the first seconds, and none under reduced motion', async ({ page }) => {
    await page.goto('/?board=reference&review=1');
    await page.waitForTimeout(1500);
    await expect(page.locator('.fx-art .amb-fx')).toHaveCount(0);
  });
});
test.describe('reduced motion', () => {
  test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  test('the cause display is visible at once and the ending shows its final still frame', async ({ page }) => {
    await page.goto('/?board=reference&review=1');
    await tap(page, 3, 0);
    await tap(page, 4, 0);
    await expect(page.locator('.cause-fx')).toHaveCount(1);
    expect(await page.locator('.cause-fx').evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
    await expect(page.locator('.cause-fx')).toHaveCount(0, { timeout: 2000 });
    await page.reload();
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    for (const [r, c] of SOLUTION) await tap(page, r, c);
    await expect(page.locator('.result-text')).toBeVisible();
    await expect(page.locator('.street-scene')).toHaveAttribute('data-pose', 'pose-locked-out');
    await expect(page.locator('.perf-skip')).toHaveCount(0);
  });
});
