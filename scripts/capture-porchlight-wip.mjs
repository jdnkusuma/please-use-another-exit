// Captures the Porchlight stage at four sizes into the evidence wip folder.
// Usage: node scripts/capture-porchlight-wip.mjs [tag] [baseUrl]   (needs a running dev server)
import { chromium } from '@playwright/test';
const tag = process.argv[2] ?? 'chromium';
const base = process.argv[3] ?? 'http://localhost:5199';
const out = '.kiro/specs/porchlight/evidence/redesign/wip';
const browser = await chromium.launch();
for (const [w, h] of [[1440, 900], [1280, 720], [390, 844], [320, 568]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.goto(`${base}/?demo=half`);
  await page.waitForSelector('.win');
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/${tag}-${w}x${h}.png` });
  await ctx.close();
}
await browser.close();
