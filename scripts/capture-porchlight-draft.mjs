// Throwaway: capture draft screenshots of the Porchlight art. Usage: node scripts/capture-porchlight-draft.mjs <tag> [baseUrl]
import { chromium } from '@playwright/test';
const tag = process.argv[2] ?? 'v1';
const base = process.argv[3] ?? 'http://localhost:5199';
const out = '.kiro/specs/porchlight/evidence/screens/draft';
const browser = await chromium.launch();
for (const [w, h] of [[320, 568], [390, 844]]) {
  for (const demo of ['half', 'unlit', 'conflict']) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => console.log('pageerror', e.message));
    await page.goto(`${base}/?demo=${demo}`);
    await page.waitForSelector('.win');
    await page.screenshot({ path: `${out}/${tag}-${demo}-${w}x${h}.png`, fullPage: true });
    if (demo === 'half') {
      await page.addStyleTag({ content: 'html{filter:grayscale(1)}' });
      await page.screenshot({ path: `${out}/${tag}-${demo}-${w}x${h}-gray.png`, fullPage: true });
    }
    await ctx.close();
  }
}
await browser.close();
