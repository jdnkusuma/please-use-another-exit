import { expect, test, type Page } from '@playwright/test';
import { RECOVERY_SCRIPT } from '../src/porchlight/data/recovery-board';
// Task 10.3: Reduced_Motion and muted sound across all six Visitor_Poses, reached through real play on the Recovery_Board.
// no candle = pose-quiet, a candle = pose-shoes, one Knock = pose-gate, two = pose-glass, three = pose-inside (lost),
// a solve = pose-locked-out. Requirements 10.13, 13.3, 13.5, 22.8.
//
// Recovery_Board `...../....3/..1../...../..0..`: a Candle on BASE (3,0) is legal; a Candle on BAD (3,2) is a Knock.
const BASE: readonly [number, number] = [3, 0];
const BAD: readonly [number, number] = [3, 2];
const win = (page: Page, r: number, c: number) => page.locator(`.win-btn[data-r="${r}"][data-c="${c}"]`);
const root = (page: Page) => page.locator('#porchlight-root');
const candles = (page: Page) => page.locator('.win[data-state="candle"]');
const LAYERS = ['lamp-pool', 'gate', 'shoes', 'coat', 'glass-print', 'handle'];

interface Frame {
  pose: string;
  layers: Record<string, { opacity: string; transform: string }>;
  label: string | null;
  spent: string | null;
  spentMarks: number;
  readout: string;
  attempt: string | null;
  outcome: string | null;
}

/** Wait until every transition and animation has finished and any escape or loss performance is gone. */
async function settle(page: Page) {
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            (document.querySelector('.street-scene') as HTMLElement).getAnimations({ subtree: true }).length === 0 &&
            !document.querySelector('.street-scene[data-perf]') &&
            !document.querySelector('.perf-skip') &&
            !document.querySelector('.cause-fx'),
        ),
      { timeout: 15000 },
    )
    .toBe(true);
  await page.waitForTimeout(150);
}

async function frame(page: Page, pose: string): Promise<Frame> {
  await expect(page.locator('.street-scene')).toHaveAttribute('data-pose', pose);
  await settle(page);
  const f = await page.evaluate((names) => {
    const scene = document.querySelector('.street-scene') as HTMLElement;
    const layers: Record<string, { opacity: string; transform: string }> = {};
    for (const n of names) {
      const cs = getComputedStyle(scene.querySelector(`.vl-${n}`) as Element);
      layers[n] = { opacity: cs.opacity, transform: cs.transform };
    }
    const marks = document.querySelector('.door-marks') as HTMLElement;
    const r = document.getElementById('porchlight-root') as HTMLElement;
    return {
      pose: scene.dataset['pose'] ?? '',
      layers,
      label: marks.getAttribute('aria-label'),
      spent: marks.getAttribute('data-spent'),
      spentMarks: document.querySelectorAll('.door-mark.spent, .door-mark[data-state="spent"]').length,
      readout: (document.querySelector('.readout')?.textContent ?? '').trim(),
      attempt: r.dataset['attempt'] ?? null,
      outcome: r.dataset['outcome'] ?? null,
    };
  }, LAYERS);
  return f;
}

async function knock(page: Page, nextAttempt: string) {
  await win(page, ...BAD).click();
  if (nextAttempt !== 'lost') await expect(root(page)).toHaveAttribute('data-attempt', nextAttempt);
  else await expect(root(page)).toHaveAttribute('data-outcome', 'lost', { timeout: 5000 });
}

/** Play the six poses with real input and record the settled final frame of each. */
async function playAll(page: Page): Promise<Frame[]> {
  const out: Frame[] = [];
  await page.goto('/?board=recovery');
  await expect(root(page)).toHaveAttribute('data-attempt', '1');
  out.push(await frame(page, 'pose-quiet'));
  await win(page, ...BASE).click();
  await expect(candles(page)).toHaveCount(1);
  out.push(await frame(page, 'pose-shoes'));
  await knock(page, '2');
  out.push(await frame(page, 'pose-gate'));
  await knock(page, '3');
  out.push(await frame(page, 'pose-glass'));
  await knock(page, 'lost');
  out.push(await frame(page, 'pose-inside'));
  // A fresh run, solved through the normal controls (Requirement 22.21 script, one Snuff).
  await page.evaluate(() => localStorage.clear());
  await page.goto('/?board=recovery');
  await expect(root(page)).toHaveAttribute('data-attempt', '1');
  await expect(root(page)).toHaveAttribute('data-outcome', 'playing');
  const place = async (r: number, c: number, n: number) => {
    await win(page, r - 1, c - 1).click();
    await expect(candles(page)).toHaveCount(n);
  };
  await place(1, 3, 1);
  await place(2, 4, 2);
  await place(3, 2, 3);
  await place(3, 5, 4);
  await place(4, 1, 5);
  await win(page, 0, 2).click();
  await page.locator('[data-snuff-control]').click();
  await expect(candles(page)).toHaveCount(4);
  await expect(page.locator('[data-snuff-control]')).toHaveCount(0);
  await page.waitForTimeout(500);
  await win(page, 0, 4).click();
  await expect(root(page)).toHaveAttribute('data-outcome', 'escaped');
  out.push(await frame(page, 'pose-locked-out'));
  return out;
}

const muteInit = () => {
  localStorage.setItem('porchlight.muted', '1');
  const w = window as unknown as Record<string, unknown> & { __ac: number };
  w.__ac = 0;
  for (const k of ['AudioContext', 'webkitAudioContext']) {
    const Orig = w[k] as (new (...a: unknown[]) => unknown) | undefined;
    if (!Orig) continue;
    w[k] = function (this: unknown, ...a: unknown[]) {
      w.__ac++;
      return new Orig(...a);
    };
  }
};

const EXPECTED = ['pose-quiet', 'pose-shoes', 'pose-gate', 'pose-glass', 'pose-inside', 'pose-locked-out'];
const frames: Record<string, Frame[]> = {};

for (const mode of ['no-preference', 'reduce'] as const) {
  test.describe(`six poses, reducedMotion=${mode}, sound muted`, () => {
    test.use({ reducedMotion: mode, viewport: { width: 1280, height: 720 } });
    test('every pose is reached, identifiable with sound off, and no AudioContext is created', async ({ page }) => {
      await page.addInitScript(muteInit);
      const fs = await playAll(page);
      frames[mode] = fs;
      expect(fs.map((f) => f.pose)).toEqual(EXPECTED);
      // Muted: the preference stayed set and no AudioContext was ever constructed.
      expect(await page.evaluate(() => localStorage.getItem('porchlight.muted'))).toBe('1');
      expect(await page.evaluate(() => (window as unknown as { __ac: number }).__ac)).toBe(0);
      // Each state is identifiable without sound: attempt label, door marks, readout and the visible layers.
      const labels = fs.map((f) => f.label);
      expect(labels.every((l) => !!l)).toBe(true);
      expect(labels[0]).toBe('Attempt 1 of 3');
      expect(labels[1]).toBe('Attempt 1 of 3');
      expect(labels[2]).toBe('Attempt 2 of 3');
      expect(labels[3]).toBe('Attempt 3 of 3');
      expect(fs.map((f) => f.spent).slice(0, 4)).toEqual(['0', '0', '1', '2']);
      expect(fs[4]!.spent).toBe('3');
      expect(fs[4]!.outcome).toBe('lost');
      expect(fs[5]!.outcome).toBe('escaped');
      expect(fs[5]!.spent).toBe('1');
      // Poses are told apart by their visible layer set (quiet vs shoes by lamp pool and shoes).
      const visible = fs.map((f) => LAYERS.filter((n) => f.layers[n]!.opacity !== '0').join('+'));
      expect(new Set(visible).size).toBe(6);
      expect(fs.every((f) => f.readout.length > 0)).toBe(true);
    });
  });
}

test('final still frames under Reduced_Motion equal the full-motion final frames (10.13, 13.3)', async () => {
  const full = frames['no-preference'];
  const reduced = frames['reduce'];
  test.skip(!full || !reduced, 'needs both mode runs above (run the whole file in one worker)');
  for (let i = 0; i < EXPECTED.length; i++) {
    expect(reduced![i]!.pose).toBe(full![i]!.pose);
    expect(reduced![i]!.layers, `layers of ${EXPECTED[i]}`).toEqual(full![i]!.layers);
    expect(reduced![i]!.label).toBe(full![i]!.label);
    expect(reduced![i]!.readout).toBe(full![i]!.readout);
  }
});
test.describe.configure({ mode: 'serial' });

// Lit_Unfinished_State (Recovery_Board position P): instant still pose, no cue, identifiable without sound.
// Requirements 10.14, 13.5, 13.6, 22.6, 22.7. Independent of the serial tests above (own page, own state).
test.describe('Lit_Unfinished_State, reducedMotion=reduce, sound muted', () => {
  test.use({ reducedMotion: 'reduce', viewport: { width: 1280, height: 720 } });
  test('shown as an instant still pose with no cue', async ({ page }) => {
    await page.addInitScript(muteInit);
    await page.goto('/?board=recovery');
    await expect(root(page)).toHaveAttribute('data-attempt', '1');
    for (const [i, [r, c]] of RECOVERY_SCRIPT.reachFullyLit.entries()) {
      await win(page, r, c).click();
      await expect(candles(page)).toHaveCount(i + 1);
    }
    await expect(root(page)).toHaveAttribute('data-phase', 'litUnfinished');
    // Identifiable without sound: the readout and the still scene state say it.
    await expect(page.locator('.readout')).toHaveText('All windows lit · 1 seal open');
    await expect(root(page)).toHaveAttribute('data-outcome', 'playing');
    const [or, oc] = RECOVERY_SCRIPT.openPlate;
    await expect(page.locator(`.plate[data-r="${or}"][data-c="${oc}"]`)).toHaveCount(1);

    // No running animation on plates, latch or the handle layer; anything present is already finished.
    const running = await page.evaluate(() => {
      const els = Array.from(document.querySelectorAll('.plate, [class*="latch"], .vl-handle'));
      return els.flatMap((e) =>
        e
          .getAnimations({ subtree: true })
          .filter((a) => a.playState === 'running' || a.playState === 'pending')
          .map((a) => `${(e as HTMLElement).className}:${a.playState}`),
      );
    });
    expect(running).toEqual([]);
    expect(await page.locator('.plate').count()).toBeGreaterThan(0);
    // Whole scene stays still too, and no cue effect or performance is on screen.
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (document.querySelector('.street-scene') as HTMLElement).getAnimations({ subtree: true }).filter(
              (a) => a.playState === 'running',
            ).length,
        ),
      )
      .toBe(0);
    await expect(page.locator('.street-scene[data-perf], .perf-skip, .cause-fx')).toHaveCount(0);
    // Muted: no AudioContext was ever constructed, and the preference stayed set.
    expect(await page.evaluate(() => (window as unknown as { __ac: number }).__ac)).toBe(0);
    expect(await page.evaluate(() => localStorage.getItem('porchlight.muted'))).toBe('1');
  });
});
