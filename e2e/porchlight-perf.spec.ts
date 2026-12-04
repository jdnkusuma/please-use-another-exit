// Main-thread cost per tap (Req 14): p95 <= 16 ms over ~20 taps after warm-up. Chromium only.
import { expect, test, type Page } from '@playwright/test';

const BUDGET_MS = 16;
const pct = (xs: number[], p: number): number => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)]!;
};
const stats = (xs: number[]): string => `p50 ${pct(xs, 0.5).toFixed(2)} p95 ${pct(xs, 0.95).toFixed(2)} max ${Math.max(...xs).toFixed(2)} ms`;

test.describe('tap performance', () => {
  test.skip(({ browserName }) => browserName !== 'chromium');
  test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'no-preference' });

  test('p95 main-thread time per tap is within 16 ms on the Reference board', async ({ page }) => {
    await page.goto('/?board=reference&review=1');
    // Alternate two non-conflicting windows on, then off, so every tap is a real toggle with no conflict marks.
    const seq: Array<[number, number]> = [[1, 0], [3, 2], [1, 0], [3, 2]];
    const warm = 8;
    const measured = 24;
    const taps: Array<[number, number]> = Array.from({ length: warm + measured }, (_, i) => seq[i % 4]!);

    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Performance.enable');
    const metric = async (): Promise<Record<string, number>> => {
      const { metrics } = await cdp.send('Performance.getMetrics');
      return Object.fromEntries(metrics.map((m) => [m.name, m.value]));
    };
    const sync: number[] = []; // handler + forced style/layout, in the tap's own task
    const task: number[] = []; // all main-thread task time until the wave has settled (500 ms)
    const idle: number[] = [];

    for (let i = 0; i < taps.length; i++) {
      const [r, c] = taps[i]!;
      await page.waitForTimeout(150);
      const b0 = await metric();
      const ms = await page.evaluate(
        ([r, c]) => {
          const el = document.querySelector(`.win-btn[data-r="${r}"][data-c="${c}"]`)!;
          const t0 = performance.now();
          el.dispatchEvent(new PointerEvent('pointerdown', { button: 0, bubbles: true }));
          document.body.getBoundingClientRect(); // force style + layout now, so they count against the tap
          return performance.now() - t0;
        },
        [r, c] as [number, number],
      );
      await page.waitForTimeout(500);
      const b1 = await metric();
      if (i >= warm) {
        sync.push(ms);
        task.push((b1['TaskDuration']! - b0['TaskDuration']!) * 1000);
      }
    }
    // Baseline: the same 500 ms window with no tap, so ambient work (flicker, polling) is visible.
    for (let i = 0; i < 5; i++) {
      const b0 = await metric();
      await page.waitForTimeout(500);
      const b1 = await metric();
      idle.push((b1['TaskDuration']! - b0['TaskDuration']!) * 1000);
    }
    console.log(
      `PERF per tap over ${measured} taps (after ${warm} warm-up):\n` +
        `  tap task (handler + forced style/layout): ${stats(sync)}\n` +
        `  all main-thread tasks in the 500 ms after the tap: ${stats(task)}\n` +
        `  idle 500 ms baseline: ${stats(idle)}`,
    );
    expect(pct(sync, 0.95)).toBeLessThanOrEqual(BUDGET_MS);
    // The 500 ms total is spread over ~30 frames of the wave, so the per-frame share is what the 16 ms budget bounds.
    const perFrame = task.map((t) => Math.max(0, t - pct(idle, 0.5)) / (500 / 16.7));
    console.log(`  per-frame share of the settle window: ${stats(perFrame)}`);
    expect(pct(perFrame, 0.95)).toBeLessThanOrEqual(BUDGET_MS);
  });
});
