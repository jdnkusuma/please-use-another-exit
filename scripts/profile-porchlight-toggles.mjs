// Measures rAF frame times while toggling 20 window candles. Usage: node scripts/profile-porchlight-toggles.mjs <label> [baseUrl]
// Runs at 1440x900 and 390x844, 4x CPU throttle (the filter cost is paint work, so it scales with CPU).
import { chromium } from '@playwright/test';
const label = process.argv[2] ?? 'run';
const base = process.argv[3] ?? 'http://localhost:5199';
const browser = await chromium.launch();
const result = {};
for (const [w, h] of [[1440, 900], [390, 844]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto(`${base}/?board=reference&review=1`);
  await page.waitForSelector('.win');
  await page.waitForTimeout(800);
  const cells = [[0, 0], [1, 2], [4, 1], [2, 4], [3, 3]];
  const runs = [];
  for (let pass = 0; pass < 3; pass++) {
    const m = await page.evaluate(async (cells) => {
      const raf = () => new Promise((r) => requestAnimationFrame(r));
      const frames = [];
      const perToggle = [];
      let last = performance.now();
      for (let i = 0; i < 20; i++) {
        const [r, c] = cells[i % cells.length];
        const btn = document.querySelector(`.win-btn[data-r="${r}"][data-c="${c}"]`);
        const t0 = performance.now();
        btn.dispatchEvent(new PointerEvent('pointerdown', { button: 0, bubbles: true }));
        const tSync = performance.now() - t0; // script cost of the toggle
        await raf();
        await raf(); // the frame that paints the new state
        const t1 = performance.now();
        perToggle.push(t1 - t0);
        frames.push(t1 - last);
        last = t1;
        await new Promise((r) => setTimeout(r, 60));
        last = performance.now();
      }
      return { perToggle, tSyncLast: 0 };
    }, cells);
    runs.push(m.perToggle);
  }
  const all = runs.flat().sort((a, b) => a - b);
  const avg = all.reduce((a, b) => a + b, 0) / all.length;
  result[`${w}x${h}`] = {
    toggles: all.length,
    mean_ms: +avg.toFixed(1),
    median_ms: +all[Math.floor(all.length / 2)].toFixed(1),
    p90_ms: +all[Math.floor(all.length * 0.9)].toFixed(1),
    max_ms: +all[all.length - 1].toFixed(1),
  };
  await ctx.close();
}
await browser.close();
console.log(label, JSON.stringify(result, null, 1));
