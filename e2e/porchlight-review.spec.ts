import { expect, test, webkit, chromium, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
// Task 15.1: Reference_Board review captures. Viewport screenshots (not fullPage): what the player sees without scrolling.
const AFTER = '.kiro/specs/porchlight-three-knocks/evidence/review';
mkdirSync(AFTER, { recursive: true });
const SIZES = [
  { w: 1440, h: 900 },
  { w: 1280, h: 720 },
  { w: 390, h: 844 },
];
const METRIC_SIZES = [...SIZES, { w: 320, h: 568 }];
// Updated in task 10.5: Conflicts never persist (Requirement 5.3), so the `conflict` state is now a refused placement
// (the board is restored, attempt 2); `data-state` / `data-win-phase` became `data-outcome` plus the result line.
// Zero-based (row, col). Reference_Board solution is (0,0) (0,4) (1,2) (4,1) (4,3).
const SOLUTION: Array<[number, number]> = [[0, 0], [0, 4], [1, 2], [4, 1], [4, 3]];
const STATES: Record<string, { cells: Array<[number, number]>; data: string }> = {
  unlit: { cells: [], data: 'playing' },
  'half-lit': { cells: [[0, 0], [1, 2], [4, 1]], data: 'playing' },
  // (0,0) then (0,1) share a row: the second is refused and the board is restored.
  refused: { cells: [[0, 0], [0, 1]], data: 'playing' },
  solved: { cells: SOLUTION, data: 'escaped' },
};
const win = (page: Page, r: number, c: number) => page.locator(`.win-btn[data-r="${r}"][data-c="${c}"]`);
const settle = async (page: Page) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
};
// Same definitions as before/metrics-*.json.
const measure = (page: Page) =>
  page.evaluate(() => {
    const de = document.documentElement;
    const bottoms = (sel: string) => Math.max(...[...document.querySelectorAll(sel)].map((e) => e.getBoundingClientRect().bottom));
    return {
      scrollW: de.scrollWidth,
      scrollH: de.scrollHeight,
      lastRowBottom: Math.round(bottoms('.win-btn')),
      controlsBottom: Math.round(bottoms('.controls button')),
      houseW: Math.round(document.querySelector('#porchlight-root > .house')!.getBoundingClientRect().width),
    };
  });

test.describe('reference board screenshots (chromium)', () => {
  test.use({ reducedMotion: 'reduce', isMobile: false, hasTouch: false, deviceScaleFactor: 1 });
  for (const { w, h } of SIZES) {
    for (const [name, { cells, data }] of Object.entries(STATES)) {
      test(`capture ${name} at ${w}x${h}`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: h });
        await page.goto('/?board=reference&review=1');
        for (const [r, c] of cells) await win(page, r, c).click();
        const root = page.locator('#porchlight-root');
        await expect(root).toHaveAttribute('data-outcome', data);
        if (name === 'solved') {
          await expect(page.locator('.result-text')).toBeVisible();
        }
        await settle(page);
        await page.screenshot({ path: `${AFTER}/${name}-${w}x${h}.png` });
      });
    }
  }
});

test('record metrics for chromium and webkit', async () => {
  for (const [name, type] of [['chromium', chromium], ['webkit', webkit]] as const) {
    const browser = await type.launch();
    const out = [];
    for (const { w, h } of METRIC_SIZES) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500, baseURL: 'http://localhost:4173', reducedMotion: 'reduce' });
      const page = await ctx.newPage();
      await page.goto('/?board=reference&review=1');
      await page.locator('.win-btn').first().waitFor();
      await settle(page);
      out.push({ browser: name, w, h, ...(await measure(page)) });
      await ctx.close();
    }
    await browser.close();
    writeFileSync(`${AFTER}/metrics-${name}.json`, JSON.stringify(out, null, 1));
  }
});

test.describe('320x568 playthrough by real taps', () => {
  test.use({ reducedMotion: 'reduce', isMobile: true, hasTouch: true, viewport: { width: 320, height: 568 } });
  test('play the reference board to completion', async ({ page }) => {
    await page.goto('/?board=reference&review=1');
    await page.locator('.win-btn').first().waitFor();
    await settle(page);
    const shot = (n: string) => page.screenshot({ path: `${AFTER}/playthrough-320x568-${n}.png` });
    await shot('00-unlit');
    let i = 1;
    for (const [r, c] of SOLUTION) {
      const box = (await win(page, r, c).boundingBox())!;
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(450);
      await shot(`${String(i++).padStart(2, '0')}-tap-r${r}c${c}`);
    }
    const root = page.locator('#porchlight-root');
    await expect(root).toHaveAttribute('data-outcome', 'escaped');
    await expect(page.locator('.result-text')).toBeVisible();
    await settle(page);
    await shot(`${String(i).padStart(2, '0')}-solved-receipt`);
  });
});
