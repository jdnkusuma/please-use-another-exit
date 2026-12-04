import { expect, test, type Page } from '@playwright/test';
import { RECOVERY_SCRIPT } from '../src/porchlight/data/recovery-board';
// Task 10.4: Lit_Unfinished_State at 320x568 and 1440x900. Requirements 3.12, 4.16, 4.17, 22.20.
const win = (page: Page, r: number, c: number) => page.locator(`.win-btn[data-r="${r}"][data-c="${c}"]`);
const plate = (page: Page, r: number, c: number) => page.locator(`.plate[data-r="${r}"][data-c="${c}"]`);
const CAPTION = 'An existing candle needs to move.';

for (const vp of [
  { width: 320, height: 568 },
  { width: 1440, height: 900 },
]) {
  test(`Lit_Unfinished_State at ${vp.width}x${vp.height}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize(vp);
    await page.addInitScript(() => {
      localStorage.setItem('porchlight.muted', '1');
      (window as unknown as { __ac: number }).__ac = 0;
      for (const k of ['AudioContext', 'webkitAudioContext']) {
        const Orig = (window as unknown as Record<string, unknown>)[k] as (new () => object) | undefined;
        if (!Orig) continue;
        (window as unknown as Record<string, unknown>)[k] = function (this: unknown) {
          (window as unknown as { __ac: number }).__ac++;
          return new Orig();
        };
      }
    });
    await page.goto('/?board=recovery');
    const root = page.locator('#porchlight-root');
    await expect(root).toHaveAttribute('data-attempt', '1');
    for (const [i, [r, c]] of RECOVERY_SCRIPT.reachFullyLit.entries()) {
      await win(page, r, c).click();
      await expect(page.locator('.win[data-state="candle"]')).toHaveCount(i + 1);
    }
    await expect(root).toHaveAttribute('data-phase', 'litUnfinished');

    // Reqs 3.3, 3.5, 3.6, 4.15, 22.7: lit-unfinished is not a loss and not a win.
    await expect(root).toHaveAttribute('data-outcome', 'playing');
    await expect(root).toHaveAttribute('data-attempt', '1');
    expect(await page.locator('.door-mark.spent').count()).toBe(0);
    expect(await page.locator('.perf-skip').count()).toBe(0);
    expect(await page.locator('.result-text').count()).toBe(0);
    expect(await page.locator('[data-pose]').first().getAttribute('data-pose')).not.toBe('pose-locked-out');
    const openPlate = plate(page, ...(RECOVERY_SCRIPT.openPlate as [number, number]));
    await expect(openPlate).toHaveAttribute('data-state', 'open');
    await expect(openPlate.locator('.latch-bar')).toHaveAttribute('transform', 'rotate(-35)');
    await expect(openPlate.locator('.latch-bolt')).toHaveCount(0);
    await expect(openPlate.locator('.socket-hollow')).toHaveCount(1);
    expect(await page.evaluate(() => (window as unknown as { __ac: number }).__ac)).toBe(0);

    // Readout: one line, not clipped.
    const readout = page.locator('.readout');
    await expect(readout).toHaveText('All windows lit · 1 seal open');
    const m = await readout.evaluate((e) => {
      const cs = getComputedStyle(e);
      const range = document.createRange();
      range.selectNodeContents(e);
      const lines = new Set(Array.from(range.getClientRects()).map((q) => Math.round(q.top)));
      return { sw: e.scrollWidth, cw: e.clientWidth, lines: lines.size, lh: parseFloat(cs.lineHeight), h: e.getBoundingClientRect().height };
    });
    expect(m.sw).toBeLessThanOrEqual(m.cw);
    expect(m.lines).toBe(1);
    if (!Number.isNaN(m.lh)) expect(m.h).toBeLessThan(m.lh * 1.5);

    // Caption appears in the slot with no layout shift.
    const rects = () =>
      page.evaluate(() => {
        const q = (s: string) => {
          const e = document.querySelector(s);
          if (!e) return null;
          const b = e.getBoundingClientRect();
          return [b.x, b.y, b.width, b.height];
        };
        return { house: q('.house'), slot: q('.caption-slot'), readout: q('.readout'), root: q('#porchlight-root') };
      });
    const before = await rects();
    const [pr, pc] = RECOVERY_SCRIPT.openPlate;
    await plate(page, pr, pc).click();
    const slot = page.locator('.caption-slot');
    await expect(slot).toContainText(CAPTION);
    const after = await rects();
    expect(after).toEqual(before);

    // No outline animates.
    const anim = await page.evaluate(() => {
      const inspected = Array.from(document.querySelectorAll('[data-inspected]'));
      return {
        count: inspected.length,
        anims: inspected.flatMap((e) => e.getAnimations()).map((a) => (a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? a.id),
        trans: inspected.map((e) => {
          const cs = getComputedStyle(e);
          return cs.transitionDuration.split(',').every((d) => parseFloat(d) === 0) || cs.transitionProperty === 'none';
        }),
      };
    });
    expect(anim.count).toBeGreaterThan(0);
    expect(anim.anims).toEqual([]);
    expect(anim.trans.every(Boolean)).toBe(true);

    // Accessible name of the open plate includes the caption.
    await expect(plate(page, pr, pc)).toHaveAttribute('aria-label', new RegExp(CAPTION.replace('.', '\\.')));

    // Every Window and Plate is hit at its centre.
    const misses = await page.evaluate(() => {
      const bad: string[] = [];
      for (const e of Array.from(document.querySelectorAll('.win-btn, .plate'))) {
        const b = e.getBoundingClientRect();
        const x = b.x + b.width / 2;
        const y = b.y + b.height / 2;
        const hit = document.elementFromPoint(x, y);
        if (!hit || !(hit === e || e.contains(hit))) bad.push(`${e.className}@${(e as HTMLElement).dataset['r']},${(e as HTMLElement).dataset['c']}->${hit?.className ?? 'null'}`);
      }
      return bad;
    });
    expect(misses).toEqual([]);
    await expect(root).toHaveAttribute('data-outcome', 'playing');
    await expect(root).toHaveAttribute('data-attempt', '1');
    expect(await page.locator('.result-text').count()).toBe(0);
    expect(await page.evaluate(() => (window as unknown as { __ac: number }).__ac)).toBe(0);
  });
}
