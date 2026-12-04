import { expect, test, type Page } from '@playwright/test';
// Updated in task 10.5. The persistent conflict marks of the finished spec (`.conflict-fx`, `.scratch-fx`, `.clue-x`)
// are gone from scored play: a Contradiction is shown briefly as the cause display (`.cause-fx`) and then the board is
// restored (Requirements 5.3 to 5.5). The light wave is unchanged.
const SHOTS = '.kiro/specs/porchlight-three-knocks/evidence/screenshots';
const tap = (page: Page, r: number, c: number) => page.locator(`.win-btn[data-r="${r}"][data-c="${c}"]`).click();
for (const reduced of [false, true]) {
  test.describe(`cause display of a rejected placement, reducedMotion=${reduced}`, () => {
    test.use({ viewport: { width: 390, height: 844 }, reducedMotion: reduced ? 'reduce' : 'no-preference' });
    test('neighbouring Candles: a beam and a guttering wick, then the board is restored', async ({ page }) => {
      await page.goto('/?board=reference&review=1');
      await tap(page, 3, 0);
      await tap(page, 4, 0); // sees (3,0)
      await expect(page.locator('.cause-fx')).toHaveCount(1);
      await expect(page.locator('.cause-fx .cause-sightline')).toHaveCount(1);
      await expect(page.locator('.cause-fx .cause-gutter')).toHaveCount(1);
      await expect(page.locator('.cause-fx .cause-overfilled')).toHaveCount(0);
      await page.waitForTimeout(400);
      if (!reduced) await page.screenshot({ path: `${SHOTS}/cause-neighbour-390x844.png` });
      await expect(page.locator('.cause-fx')).toHaveCount(0, { timeout: 2000 });
      await expect(page.locator('.house .win[data-state="candle"]')).toHaveCount(1);
    });
    test('distant Candles: the beam spans the Windows between, shown 600 to 1200 ms', async ({ page }) => {
      await page.goto('/?board=reference&review=1');
      await tap(page, 1, 0);
      await tap(page, 1, 4);
      const t0 = Date.now();
      await expect(page.locator('.cause-fx .cause-sightline')).toHaveCount(1);
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${SHOTS}/cause-distant${reduced ? '-reduced' : ''}-390x844.png` });
      await expect(page.locator('.cause-fx')).toHaveCount(0, { timeout: 2000 });
      const shown = Date.now() - t0;
      expect(shown).toBeGreaterThanOrEqual(550);
      expect(shown).toBeLessThanOrEqual(1400); // 1200 ms plus polling slack
    });
  });
}
test.describe('light travel', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test('light wave staggers per-window delays by distance and leaves no veil layer', async ({ page }) => {
    await page.goto('/?board=reference&review=1');
    await tap(page, 1, 0);
    const delays = await page
      .locator('.win')
      .evaluateAll((els) => els.filter((e) => e.getAttribute('data-state') === 'lit').map((e) => parseFloat((e as HTMLElement).style.getPropertyValue('--wd'))));
    expect(delays.length).toBeGreaterThan(2);
    expect(Math.max(...delays) + 200).toBeLessThanOrEqual(400);
    expect(new Set(delays).size).toBeGreaterThan(1);
    await expect(page.locator('.fx-veils, .fx-art .veil')).toHaveCount(0);
  });
  test('an overfilled Plate shows its indicator during the cause display', async ({ page }) => {
    await page.goto('/?board=reference&review=1');
    await tap(page, 0, 1); // plate (0,2) needs 1: (0,1), (0,3) and (1,2) are its Adjacent_Windows
    await tap(page, 0, 3);
    await expect(page.locator('.cause-fx .cause-overfilled[data-r="0"][data-c="2"]')).toHaveCount(1);
    await page.screenshot({ path: `${SHOTS}/cause-overfilled-390x844.png` });
  });
});
