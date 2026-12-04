// Updated in task 10.5: a Candle is removed only by a confirmed Snuff (Requirement 7) and a refused placement leaves no
// persistent mark (Requirement 5.3), so removal waves go through `.snuff-confirm` and the conflict/exceeded tests became
// cause-display tests.
// Light wave (Req 7): per-frame opacity of .l-edge / .l-amber / .l-sill. Chromium and webkit (see the webkit project).
import { expect, test, type Page } from '@playwright/test';

type Layer = 'edge' | 'amber' | 'sill';
interface Frame { t: number; w: Record<string, Record<Layer, number>>; tapped?: boolean }

/** Dispatch `taps` (at the given ms offsets) and record every layer's computed opacity each animation frame. */
async function record(page: Page, taps: Array<{ at: number; r: number; c: number; sel?: string }>, watch: string[], ms = 700): Promise<Frame[]> {
  return page.evaluate(
    ({ taps, watch, ms }) =>
      new Promise<Frame[]>((resolve) => {
        const op = (k: string, cls: string): number => {
          const [r, c] = k.split(',');
          const el = document.querySelector(`.win[data-r="${r}"][data-c="${c}"] .${cls}`)!;
          return parseFloat(getComputedStyle(el).opacity);
        };
        const sample = (): Frame['w'] => {
          const w: Frame['w'] = {};
          for (const k of watch) w[k] = { edge: op(k, 'l-edge'), amber: op(k, 'l-amber'), sill: op(k, 'l-sill') };
          return w;
        };
        const frames: Frame[] = [];
        const t0 = performance.now();
        const fire = (r: number, c: number, sel?: string): void => {
          document.querySelector(sel ?? `.win-btn[data-r="${r}"][data-c="${c}"]`)!.dispatchEvent(
            new PointerEvent('pointerdown', { button: 0, bubbles: true }),
          );
        };
        const pending = [...taps];
        const tick = (): void => {
          const t = performance.now() - t0;
          let tapped = false;
          while (pending.length && pending[0]!.at <= t) {
            const p = pending.shift()!;
            fire(p.r, p.c, p.sel);
            tapped = true;
          }
          frames.push({ t, w: sample(), tapped });
          if (t < ms) requestAnimationFrame(tick);
          else resolve(frames);
        };
        requestAnimationFrame(tick);
      }),
    { taps, watch, ms },
  );
}

/**
 * The first placement pays one-off costs (style cache, JIT); warm them on a window that the tests do not read, then
 * snuff it again (a confirmed Snuff costs one attempt, so the run is at attempt 2 afterwards).
 */
async function warmUp(page: Page): Promise<void> {
  const b = page.locator('.win-btn[data-r="3"][data-c="4"]');
  await b.dispatchEvent('pointerdown', { button: 0 });
  await page.waitForTimeout(600);
  await b.dispatchEvent('pointerdown', { button: 0 });
  await page.locator('.snuff-confirm').dispatchEvent('pointerdown', { button: 0 });
  await expect(page.locator('#porchlight-root')).toHaveAttribute('data-attempt', '2');
  await page.waitForTimeout(1500); // the Knock sequence and its Gesture guard finish
}
const first = (fr: Frame[], k: string, l: Layer, pred: (v: number) => boolean): number => fr.find((f) => pred(f.w[k]![l]))?.t ?? NaN;

test.describe('light wave', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('a tap lights neighbours 1..4 steps away in order, edge then interior then sill, within 400 ms', async ({ page }) => {
    await page.goto('/?board=reference&review=1');
    await warmUp(page);
    const watch = ['1,1', '1,2', '1,3', '1,4'];
    const fr = await record(page, [{ at: 40, r: 1, c: 0 }], watch);
    // Time zero is the frame in which the tap was dispatched (its computed-style read starts the transitions).
    const t0 = fr.find((f) => f.tapped)!.t;
    const rows: string[] = [];
    let prevStart = -1;
    let lastDone = 0;
    for (const k of watch) {
      const start = (['edge', 'amber', 'sill'] as Layer[]).map((l) => first(fr, k, l, (v) => v > 0.01) - t0);
      const done = (['edge', 'amber', 'sill'] as Layer[]).map((l) => {
        const final = fr[fr.length - 1]!.w[k]![l];
        return first(fr, k, l, (v) => Math.abs(v - final) < 0.01) - t0;
      });
      rows.push(`${k} start e/a/s=${start.map((n) => n.toFixed(0)).join('/')} done e/a/s=${done.map((n) => n.toFixed(0)).join('/')}`);
      expect(start[0]!).toBeLessThan(start[1]!);
      expect(start[1]!).toBeLessThan(start[2]!);
      expect(start[0]!).toBeGreaterThan(prevStart);
      prevStart = start[0]!;
      lastDone = Math.max(lastDone, ...done);
      const final = fr[fr.length - 1]!.w[k]!;
      expect(final.amber).toBeCloseTo(0.8, 2);
    }
    console.log(rows.join('\n') + `\nwave complete at ${lastDone.toFixed(0)} ms after the tap`);
    expect(lastDone).toBeLessThanOrEqual(400 + 20);
  });

  test('snuffing one of two overlapping candles never dims the shared window, not even for a frame', async ({ page }) => {
    await page.goto('/?board=reference&review=1');
    await warmUp(page);
    await page.locator('.win-btn[data-r="1"][data-c="0"]').dispatchEvent('pointerdown', { button: 0 });
    await page.locator('.win-btn[data-r="3"][data-c="2"]').dispatchEvent('pointerdown', { button: 0 });
    await page.waitForTimeout(600);
    await page.locator('.win-btn[data-r="1"][data-c="0"]').dispatchEvent('pointerdown', { button: 0 }); // select: opens the Snuff_Confirmation
    await expect(page.locator('.snuff-confirm')).toBeVisible();
    const watch = ['1,1', '1,2', '1,3', '1,4'];
    const fr = await record(page, [{ at: 40, r: 1, c: 0, sel: '.snuff-confirm' }], watch);
    // (1,2) is also lit by the Candle at (3,2) along column 2.
    const shared = fr.map((f) => f.w['1,2']!);
    for (const s of shared) {
      expect(s.edge).toBeCloseTo(0.45, 3);
      expect(s.amber).toBeCloseTo(0.8, 3);
      expect(s.sill).toBeCloseTo(0.6, 3);
    }
    const last = fr[fr.length - 1]!.w;
    expect(last['1,1']!.amber).toBeLessThan(0.01);
    expect(last['1,4']!.amber).toBeLessThan(0.01);
    console.log(`shared window (1,2) held steady over ${fr.length} frames; (1,1),(1,4) went dark`);
  });
  test('a second placement mid-wave retargets from the current opacity with no jump', async ({ page }) => {
    await page.goto('/?board=reference&review=1');
    await warmUp(page);
    const watch = ['1,1', '1,2', '1,3', '1,4'];
    // (3,2) lights column 2, so (1,2) gains a second source while the first wave is still travelling.
    const fr = await record(page, [{ at: 40, r: 1, c: 0 }, { at: 140, r: 3, c: 2 }], watch, 800);
    let maxStep = 0;
    for (let i = 1; i < fr.length; i++) {
      for (const k of watch) {
        for (const l of ['edge', 'amber', 'sill'] as Layer[]) {
          maxStep = Math.max(maxStep, Math.abs(fr[i]!.w[k]![l] - fr[i - 1]!.w[k]![l]));
        }
      }
    }
    console.log(`largest frame-to-frame opacity step during retarget: ${maxStep.toFixed(3)}`);
    expect(maxStep).toBeLessThan(0.3);
    for (const k of watch) expect(fr[fr.length - 1]!.w[k]!.amber).toBeCloseTo(0.8, 2);
  });
});
// ---------- Task 14.4 additions ----------
const tapIn = (page: Page, r: number, c: number) =>
  page.locator(`.win-btn[data-r="${r}"][data-c="${c}"]`).dispatchEvent('pointerdown', { button: 0 });
const FRAME = 17; // one frame at 60 Hz; timing tolerances below are +-1 frame

test.describe('light wave, more', () => {
  test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'no-preference' });

  test('rapid taps: opacity stays in range, steps stay small, and the Candle stays lit (later taps only select it)', async ({ page }) => {
    await page.goto('/?board=reference&review=1');
    await warmUp(page);
    const watch = ['1,1', '1,2', '1,3', '1,4'];
    // 7 taps 30 ms apart on one Window: the first places the Candle; later taps only select it and never remove it.
    const taps = Array.from({ length: 7 }, (_, i) => ({ at: 40 + i * 30, r: 1, c: 0 }));
    const fr = await record(page, taps, watch, 1000);
    let maxStep = 0;
    for (let i = 0; i < fr.length; i++) {
      for (const k of watch) {
        for (const l of ['edge', 'amber', 'sill'] as Layer[]) {
          const v = fr[i]!.w[k]![l];
          expect(v).toBeGreaterThanOrEqual(-0.001);
          expect(v).toBeLessThanOrEqual(1.001);
          if (i) maxStep = Math.max(maxStep, Math.abs(v - fr[i - 1]!.w[k]![l]));
        }
      }
    }
    console.log(`rapid toggles: largest frame step ${maxStep.toFixed(3)}`);
    expect(maxStep).toBeLessThan(0.3);
    const last = fr[fr.length - 1]!.w;
    for (const k of watch) expect(last[k]!.amber).toBeCloseTo(0.8, 2);
    // settled within 400 ms (+1 frame) after the last tap
    const lastTapT = fr.filter((f) => f.tapped).pop()!.t;
    const settled = fr.find((f) => f.t >= lastTapT && watch.every((k) => Math.abs(f.w[k]!.amber - 0.8) < 0.01 && Math.abs(f.w[k]!.sill - 0.6) < 0.01))!;
    expect(settled.t - lastTapT).toBeLessThanOrEqual(400 + FRAME);
  });

  test('a refused placement leaves no residue: the cause display ends within 1200 ms and the rejected Window is not a Candle', async ({ page }) => {
    await page.goto('/?board=reference&review=1');
    await warmUp(page);
    await tapIn(page, 1, 0);
    await page.waitForTimeout(600);
    await tapIn(page, 1, 4); // sees (1,0): refused
    const t0 = Date.now();
    await expect(page.locator('.cause-fx .cause-sightline')).toHaveCount(1);
    await expect(page.locator('.cause-fx')).toHaveCount(0, { timeout: 1500 });
    expect(Date.now() - t0).toBeLessThanOrEqual(1200 + 2 * FRAME + 100);
    await expect(page.locator('.house .win[data-r="1"][data-c="4"]')).toHaveAttribute('data-state', 'lit');
    await expect(page.locator('.fx-art .scratch-fx, .fx-art .conflict-fx')).toHaveCount(0);
    await expect(page.locator('#porchlight-root')).toHaveAttribute('data-attempt', '3');
  });
  test('an overfilling placement shows its Plate indicator, then the Plate is clean again', async ({ page }) => {
    await page.goto('/?board=reference&review=1');
    await warmUp(page);
    await tapIn(page, 0, 1);
    await page.waitForTimeout(600);
    await tapIn(page, 0, 3); // plate (0,2) already has (0,1) beside it and needs 1
    await expect(page.locator('.cause-fx .cause-overfilled[data-r="0"][data-c="2"]')).toHaveCount(1);
    await expect(page.locator('.cause-fx')).toHaveCount(0, { timeout: 1500 });
    await expect(page.locator('.house .win[data-r="0"][data-c="3"]')).not.toHaveAttribute('data-state', 'candle');
  });
  test('keyboard Enter runs the same wave as a pointer tap', async ({ page }) => {
    await page.goto('/?board=reference&review=1');
    await warmUp(page);
    const watch = ['1,1', '1,2', '1,3', '1,4'];
    const offsets = async (fr: Frame[]): Promise<number[]> => {
      const t0 = first(fr, '1,1', 'edge', (v) => v > 0.01);
      return watch.map((k) => first(fr, k, 'amber', (v) => v > 0.01) - t0);
    };
    const pointer = await offsets(await record(page, [{ at: 40, r: 1, c: 0 }], watch));
    await page.waitForTimeout(600);
    await tapIn(page, 1, 0); // select the Candle
    await page.locator('.snuff-confirm').dispatchEvent('pointerdown', { button: 0 }); // back to dark (costs attempt 3)
    await page.waitForTimeout(1500);
    await page.locator('.win-btn[data-r="1"][data-c="0"]').focus();
    await page.evaluate(() => {
      const w = window as unknown as { __fr: Frame[] };
      w.__fr = [];
      const t0 = performance.now();
      const op = (k: string, cls: string): number => {
        const [r, c] = k.split(',');
        return parseFloat(getComputedStyle(document.querySelector(`.win[data-r="${r}"][data-c="${c}"] .${cls}`)!).opacity);
      };
      const loop = (): void => {
        const t = performance.now() - t0;
        const wv: Frame['w'] = {};
        for (const k of ['1,1', '1,2', '1,3', '1,4']) wv[k] = { edge: op(k, 'l-edge'), amber: op(k, 'l-amber'), sill: op(k, 'l-sill') };
        w.__fr.push({ t, w: wv });
        if (t < 700) requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    });
    await page.waitForTimeout(40);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(800);
    const kfr = await page.evaluate(() => (window as unknown as { __fr: Frame[] }).__fr);
    const key = await offsets(kfr);
    console.log(`amber start offsets from first edge, pointer=${pointer.map((n) => n.toFixed(0))} keyboard=${key.map((n) => n.toFixed(0))}`);
    for (let i = 0; i < watch.length; i++) expect(Math.abs(key[i]! - pointer[i]!)).toBeLessThanOrEqual(2 * FRAME);
    for (let i = 1; i < key.length; i++) expect(key[i]!).toBeGreaterThan(key[i - 1]! - 1);
    for (const k of watch) expect(kfr[kfr.length - 1]!.w[k]!.amber).toBeCloseTo(0.8, 2);
  });
});

test.describe('light wave, reduced motion', () => {
  test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

  test('the final state is immediate: no intermediate opacity, for light or for removal', async ({ page }) => {
    await page.goto('/?board=reference&review=1');
    await warmUp(page);
    const watch = ['1,1', '1,2', '1,3', '1,4'];
    const on = await record(page, [{ at: 40, r: 1, c: 0 }], watch, 300);
    const tf = on.findIndex((f) => f.tapped);
    // sampled in the same task as the tap, or at the next frame at the latest
    for (const k of watch) {
      const f = on[tf + 1]!.w[k]!;
      expect(f.edge).toBeCloseTo(0.45, 2);
      expect(f.amber).toBeCloseTo(0.8, 2);
      expect(f.sill).toBeCloseTo(0.6, 2);
    }
    await page.waitForTimeout(600);
    await tapIn(page, 1, 0); // select the Candle
    await page.locator('.snuff-confirm').dispatchEvent('pointerdown', { button: 0 });
    await page.waitForTimeout(100);
    const off = await page.evaluate((watch) => {
      const op = (k: string, cls: string): number => {
        const [r, c] = k.split(',');
        return parseFloat(getComputedStyle(document.querySelector(`.win[data-r="${r}"][data-c="${c}"] .${cls}`)!).opacity);
      };
      return watch.map((k) => [op(k, 'l-edge'), op(k, 'l-amber'), op(k, 'l-sill')]);
    }, watch);
    for (const f of off) for (const v of f) expect(v).toBeLessThan(0.01);
  });
});
