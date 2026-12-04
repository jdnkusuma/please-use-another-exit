import { expect, test } from '@playwright/test';
import { solutionForDate } from './porchlight-solve';

// Task 9.3. Requirements 1.2, 1.4, 3.8, 3.9, 11.4.

test.describe('touch targets at 320x568', () => {
  test.use({ viewport: { width: 320, height: 568 } });

  test('every window button and control is at least 44x44', async ({ page }) => {
    await page.goto('/?board=reference&review=1');
    const wins = page.locator('.win-btn');
    await expect(wins.first()).toBeVisible();
    const n = await wins.count();
    expect(n).toBeGreaterThan(0);
    for (let i = 0; i < n; i++) {
      const box = await wins.nth(i).boundingBox();
      expect(box, `window ${i}`).not.toBeNull();
      expect(box!.width, `window ${i} width`).toBeGreaterThanOrEqual(44);
      expect(box!.height, `window ${i} height`).toBeGreaterThanOrEqual(44);
    }
    const controls = page.locator('.controls button:visible');
    const m = await controls.count();
    expect(m).toBeGreaterThanOrEqual(2); // Help and Sound
    for (let i = 0; i < m; i++) {
      const box = await controls.nth(i).boundingBox();
      expect(box, `control ${i}`).not.toBeNull();
      expect(box!.width, `control ${i} width`).toBeGreaterThanOrEqual(44);
      expect(box!.height, `control ${i} height`).toBeGreaterThanOrEqual(44);
    }
  });

  // Updated in task 10.5: the Skip button, `.switch-btn`, `.share-btn` in the Title_Block and `data-win-phase` are gone.
  // Help, Sound and the switch control stay in the Title_Block; Share and `.perf-skip` live elsewhere.
  test('Help, Sound, switch, Share and Skip controls are at least 44x44', async ({ page }) => {
    const SOLUTION = solutionForDate('2027-01-07');
    const check = async (loc: ReturnType<typeof page.locator>, label: string) => {
      const n = await loc.count();
      expect(n, label).toBeGreaterThan(0);
      for (let i = 0; i < n; i++) {
        const box = await loc.nth(i).boundingBox();
        expect(box, `${label} ${i}`).not.toBeNull();
        expect(box!.width, `${label} ${i} width`).toBeGreaterThanOrEqual(44);
        expect(box!.height, `${label} ${i} height`).toBeGreaterThanOrEqual(44);
      }
    };
    await page.goto('/?now=2027-01-07T23:59:00Z');
    await expect(page.locator('.win-btn').first()).toBeVisible();
    await check(page.locator('.title-block .controls button:visible'), 'help/sound');
    for (const [r, c] of SOLUTION) await page.locator(`.win-btn[data-r="${r}"][data-c="${c}"]`).click();
    await page.evaluate(() => {
      window.__porchlightNow = '2027-01-08T00:01:00Z';
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(page.locator('#porchlight-root')).toHaveAttribute('data-outcome', 'escaped');
    await check(page.locator('.perf-skip'), 'skip');
    await check(page.locator('.title-block .switch-today'), 'switch');
    await page.locator('.perf-skip').click();
    await expect(page.locator('.result-text')).toBeVisible();
    await check(page.locator('.share-btn'), 'share');
    await check(page.locator('.title-block .switch-today'), 'switch (result)');
    await check(page.locator('.title-block .controls button:visible'), 'help/sound (result)');
  });
  test('bricks and clues contain no interactive element', async ({ page }) => {
    await page.goto('/?board=reference&review=1');
    await expect(page.locator('.win-btn').first()).toBeVisible();
    const interactive = await page.locator('.clue, .brick').evaluateAll((els) =>
      els.filter((e) =>
        e.matches('button, a, input, [role="button"], [tabindex]') ||
        e.querySelector('button, a, input, [role="button"], [tabindex]'),
      ).length);
    expect(interactive).toBe(0);
    // Only window buttons and Plate buttons (Overfilled_Plate indicators, Requirement 6) live in the hit layer.
    const stray = await page.locator('.hit-layer > :not(.win-btn):not(.plate)').count();
    expect(stray).toBe(0);
  });

  test('plays with WebGL disabled', async ({ page }) => {
    await page.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        if (/webgl/i.test(type)) return null;
        return (orig as (...a: unknown[]) => unknown).call(this, type, ...rest);
      } as typeof orig;
    });
    await page.goto('/?board=reference&review=1');
    const btn = page.locator('.win-btn[data-r="0"][data-c="0"]');
    await expect(btn).toBeVisible();
    await btn.click();
    await expect(page.locator('.win[data-state="candle"]')).toHaveCount(1);
  });
});

test.describe('coexistence', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('index.html is Porchlight', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle('Porchlight');
    await expect(page.locator('#porchlight-root')).toBeAttached();
    await expect(page.locator('.win-btn').first()).toBeVisible();
  });

  test('missing-reel.html still loads its game', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/missing-reel.html');
    await expect(page).toHaveTitle('The Missing Reel');
    await expect(page.locator('#reel-root')).toBeAttached();
    await page.waitForTimeout(500);
    expect(errors).toEqual([]);
  });

  test('last-showing.html?night=one still loads its game', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/last-showing.html?night=one');
    await expect(page).toHaveTitle('The Last Showing');
    await expect(page.locator('#showing-root')).toBeAttached();
    await expect(page.locator('#showing-menu-button')).toBeVisible();
    await page.waitForTimeout(500);
    expect(errors).toEqual([]);
  });
});
