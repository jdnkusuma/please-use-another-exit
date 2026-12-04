import { expect, test, type Page } from '@playwright/test';
// Updated in task 10.5: the curtain-close and attic-hand ending of the finished spec is gone (Requirement 12.7).
// The win is now the escape performance: deadbolt, one quiet beat, one handle press, then the result
// "Porchlight Reference · Escaped 1/3" (Requirements 12.1 to 12.6, 12.9). Skip is `.perf-skip`.
const SHOTS = '.kiro/specs/porchlight-three-knocks/evidence/screenshots';
// Reference_Board solution, zero-based (see data/boards.ts).
const SOLUTION: Array<[number, number]> = [[0, 0], [0, 4], [1, 2], [4, 1], [4, 3]];
const tap = (page: Page, r: number, c: number) => page.locator(`.win-btn[data-r="${r}"][data-c="${c}"]`).click();
async function solve(page: Page) {
  await page.goto('/?board=reference&review=1');
  for (const [r, c] of SOLUTION) await tap(page, r, c);
}
const root = (page: Page) => page.locator('#porchlight-root');
const scene = (page: Page) => page.locator('.street-scene');
test.describe('ending, motion allowed', () => {
  test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'no-preference' });
  test('deadbolt, one quiet beat, one handle press, then the result', async ({ page }) => {
    // Time the phases inside the page (MutationObserver), so Playwright polling latency cannot skew the beat.
    await page.addInitScript(() => {
      const w = window as unknown as { __perf: Array<[string, number]> };
      w.__perf = [];
      new MutationObserver((muts) => {
        for (const m of muts) {
          const v = (m.target as HTMLElement).getAttribute('data-perf');
          if (v) w.__perf.push([v, performance.now()]);
        }
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-perf'] });
    });
    await solve(page);
    await expect(root(page)).toHaveAttribute('data-outcome', 'escaped');
    // The result waits for the performance; the solved House stays on screen (Requirement 12.4).
    await expect(scene(page)).toHaveAttribute('data-perf', 'bolt');
    await expect(page.locator('.perf-skip')).toBeVisible();
    await expect(page.locator('.result-text')).toBeHidden();
    // The handle phase is too short to poll for; wait for the result, then read the in-page timeline.
    await expect(page.locator('.result-text')).toBeVisible({ timeout: 5000 });
    const marks = await page.evaluate(() => (window as unknown as { __perf: Array<[string, number]> }).__perf);
    const at = (name: string) => marks.find(([n]) => n === name)?.[1] ?? NaN;
    const beat = at('handle') - at('hold');
    expect(beat).toBeGreaterThanOrEqual(800); // one quiet beat of at least 800 ms
    expect(beat).toBeLessThanOrEqual(1600);
    await expect(page.locator('.result-text')).toHaveText('Porchlight Reference · Escaped 1/3', { timeout: 3000 });
    await expect(scene(page)).not.toHaveAttribute('data-perf', /.*/);
    await expect(page.locator('.perf-skip')).toHaveCount(0);
    await expect(page.locator('.win[data-state="candle"]')).toHaveCount(SOLUTION.length);
    await page.screenshot({ path: `${SHOTS}/ending-result-390x844.png` });
    // The result carries no candle positions.
    expect(await page.locator('.result-text').innerText()).not.toMatch(/row|column|\d,\d/i);
  });
  test('Skip button jumps to the final pose and the result', async ({ page }) => {
    await solve(page);
    await expect(scene(page)).toHaveAttribute('data-perf', /.+/);
    await page.locator('.perf-skip').click();
    await expect(page.locator('.result-text')).toBeVisible();
    await expect(scene(page)).toHaveAttribute('data-pose', 'pose-locked-out');
  });
  test('a key jumps to the final pose and the result', async ({ page }) => {
    await solve(page);
    await expect(scene(page)).toHaveAttribute('data-perf', /.+/);
    await page.keyboard.press('Escape');
    await expect(page.locator('.result-text')).toBeVisible();
    await expect(scene(page)).toHaveAttribute('data-pose', 'pose-locked-out');
  });
});
test.describe('ending, reduced motion', () => {
  test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  test('jumps straight to the final still pose and the result', async ({ page }) => {
    await solve(page);
    await expect(page.locator('.result-text')).toHaveText('Porchlight Reference · Escaped 1/3');
    await expect(scene(page)).toHaveAttribute('data-pose', 'pose-locked-out');
    await expect(scene(page)).not.toHaveAttribute('data-perf', /.*/);
    await expect(page.locator('.perf-skip')).toHaveCount(0);
  });
});
test.describe('ending on a short phone', () => {
  test.use({ viewport: { width: 320, height: 568 }, reducedMotion: 'reduce' });
  test('shows the result in the viewport at 320x568 without scrolling', async ({ page }) => {
    await solve(page);
    await expect(page.locator('.result-text')).toBeVisible();
    await expect(page.locator('.result-text')).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });
});
for (const [w, h] of [[1280, 720], [1440, 900]] as const) {
  test.describe(`result at ${w}x${h}`, () => {
    test.use({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
    test('document does not scroll and the result is in view', async ({ page }) => {
      await solve(page);
      await expect(page.locator('.result-text')).toBeVisible();
      const d = await page.evaluate(() => ({ sh: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth, ih: innerHeight, iw: innerWidth }));
      expect(d.sh).toBeLessThanOrEqual(d.ih);
      expect(d.sw).toBeLessThanOrEqual(d.iw);
      await expect(page.locator('.result-text')).toBeInViewport({ ratio: 1 });
      await expect(page.locator('.controls button').first()).toBeInViewport({ ratio: 1 });
    });
    // Requirements 12.7 and 15.6: the result block mounts the Share control (ui/result.ts).
    test('result offers a clickable Share control (Requirements 12.7, 15.6)', async ({ page }) => {
      await solve(page);
      await page.locator('.share-btn').click({ timeout: 2000 });
      await expect(page.locator('.share-status, .share-text').first()).toBeAttached();
    });
  });
}
