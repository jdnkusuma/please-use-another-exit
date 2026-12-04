// Throwaway: review captures. Usage: node scripts/capture-porchlight-v5.mjs <tag> [baseUrl]
// Reference_Board, settled frames (reduced motion). States: unlit, half-lit (candles burning), conflict, premise (phone).
import { chromium, webkit } from '@playwright/test';
const tag = process.argv[2] ?? 'v5';
const base = process.argv[3] ?? 'http://localhost:5199';
const out = '.kiro/specs/porchlight/evidence/redesign/wip';
const SIZES = [[1440, 900], [1280, 720], [390, 844], [320, 568]];
const STATES = {
  unlit: [],
  'half-lit': [[0, 0], [1, 2], [4, 1]],
  conflict: [[1, 0], [1, 1], [3, 0]],
};
for (const [name, type] of [['chromium', chromium], ['webkit', webkit]]) {
  const browser = await type.launch();
  for (const [w, h] of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => console.log('pageerror', e.message));
    for (const [state, cells] of Object.entries(STATES)) {
      await page.goto(`${base}/?board=reference&review=1`);
      await page.waitForSelector('.win');
      for (const [r, c] of cells) await page.locator(`.win-btn[data-r="${r}"][data-c="${c}"]`).dispatchEvent('pointerdown', { button: 0 });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${out}/${tag}-${name}-${state}-${w}x${h}.png` });
      if (state === 'half-lit' && w === 320) {
        await page.addStyleTag({ content: 'html{filter:grayscale(1)}' });
        await page.screenshot({ path: `${out}/${tag}-${name}-half-lit-gray-${w}x${h}.png` });
      }
    }
    if (w <= 390) {
      await page.goto(`${base}/?now=2025-03-05T12:00:00Z`);
      await page.evaluate(() => localStorage.clear());
      await page.reload();
      await page.waitForSelector('.premise');
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${out}/${tag}-${name}-premise-${w}x${h}.png` });
    }
    await ctx.close();
  }
  await browser.close();
}
