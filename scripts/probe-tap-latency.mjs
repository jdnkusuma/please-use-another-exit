// Input-to-next-frame probe for the Porchlight tap (task 14.2).
// Needs the built site served at PROBE_URL (default http://localhost:4173), e.g. `npm run preview`.
// Usage: node scripts/probe-tap-latency.mjs [runs]
// Each run is a fresh browser context: tap 1 is the "first tap after load", taps 2-4 are "later taps".
// handler = pointerdown timestamp to the end of the page's pointerdown handlers (bubble listener on window).
// frame   = pointerdown timestamp to the first requestAnimationFrame callback (the next frame start).
import { chromium } from '@playwright/test';
const RUNS = Number(process.argv[2] ?? 12);
const URL = `${process.env.PROBE_URL ?? 'http://localhost:4173'}/?board=reference&review=1`;
const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const browser = await chromium.launch();
const first = [], later = [], firstHandler = [], laterHandler = [];
for (let i = 0; i < RUNS; i++) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  if (process.env.PROBE_NOAUDIO) await page.addInitScript(() => { delete window.AudioContext; delete window.webkitAudioContext; });
  await page.addInitScript(() => {
    window.__taps = [];
    addEventListener(
      'pointerdown',
      (e) => {
        const t0 = e.timeStamp;
        const rec = { handler: 0, frame: 0 };
        window.__taps.push(rec);
        // bubbling listener on window runs after the button's own pointerdown handler
        addEventListener('pointerdown', () => (rec.handler = performance.now() - t0), { once: true });
        requestAnimationFrame(() => (rec.frame = performance.now() - t0));
      },
      true,
    );
  });
  await page.goto(URL);
  await page.waitForSelector('.win-btn');
  await page.waitForTimeout(1500); // settle: idle callbacks, fonts, images
  const pts = await page.$$eval('.win-btn', (bs) =>
    bs.map((b) => {
      const r = b.getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    }),
  );
  // PROBE_CONTROL=1: tap an empty spot first (no game reaction) to see what the browser costs on its own
  if (process.env.PROBE_CONTROL) {
    await page.mouse.click(2, 2);
    await page.waitForTimeout(500);
  }
  for (let k = 0; k < 4; k++) {
    await page.mouse.click(pts[k][0], pts[k][1]);
    await page.waitForTimeout(500);
  }
  const taps = await page.evaluate(() => window.__taps);
  // with PROBE_CONTROL the control tap is dropped and "first" is the first tap that reaches a window
  const real = process.env.PROBE_CONTROL ? taps.slice(1) : taps;
  first.push(real[0].frame);
  firstHandler.push(real[0].handler);
  for (const t of real.slice(1)) {
    later.push(t.frame);
    laterHandler.push(t.handler);
  }
  await ctx.close();
}
const f = (a) => `median ${med(a).toFixed(1)} ms, max ${Math.max(...a).toFixed(1)} ms`;
console.log(`runs=${RUNS}`);
console.log(`first tap  handler: ${f(firstHandler)}\n           frame:   ${f(first)}`);
console.log(`later taps handler: ${f(laterHandler)}\n           frame:   ${f(later)}`);
await browser.close();
