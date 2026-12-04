import { expect, test } from '@playwright/test';

// Task 7.9: premise, Practice_House and Help. Captures go to the evidence folder.
const SHOTS = '.kiro/specs/porchlight-three-knocks/evidence/screenshots';
// Updated in task 10.5: premise text of Requirement 9.3, no Premise Skip/Practice links (the premise takes no input),
// v2 save key, reference route for a known-legal first move.
const SAVE = 'porchlight:v2:reference';
const NOW = '2027-03-05T12:00:00Z';

test.describe('premise and help', () => {
  test('premise shows once, does not block the first tap, and is not shown on reload', async ({ page }) => {
    await page.goto('/?board=reference');
    const premise = page.locator('.premise');
    await expect(premise).toHaveText('Light every window. Match each seal with candles beside it. Candles that see each other bring a knock.');
    await expect(premise).not.toContainText('Keep the candles out of sight');
    await expect(page.locator('.imprint')).toHaveText('Reference house');
    // The premise holds no controls and needs no dismissal (Requirement 9.3).
    await expect(premise.locator('button, a, input')).toHaveCount(0);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/premise-320x568.png` });
    // The very first tap lands on a window with the premise still on screen.
    await page.locator('.win-btn[data-r="1"][data-c="0"]').click();
    await expect(page.locator('.win[data-r="1"][data-c="0"]')).toHaveAttribute('data-state', 'candle');
    await expect(premise).toHaveCount(0);
    expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).premiseSeen, SAVE)).toBe(true);
    await page.reload();
    await expect(page.locator('.house')).toBeVisible();
    await expect(page.locator('.premise')).toHaveCount(0);
  });

  test('the daily route shows its Calendar night and date imprint', async ({ page }) => {
    await page.goto(`/?now=${NOW}`);
    await expect(page.locator('.imprint')).toHaveText(/^Porchlight #\d+ · 5 March 2027$/);
    await expect(page.locator('.premise')).toBeVisible();
  });
  test('review mode shows no premise over the art', async ({ page }) => {
    await page.goto('/?board=reference&review=1');
    await expect(page.locator('.house')).toBeVisible();
    await expect(page.locator('.premise')).toHaveCount(0);
  });

  test('Help opens, traps focus, closes on Escape and returns focus; Practice leaves the save alone', async ({ page }) => {
    await page.goto('/?board=reference&review=1');
    await page.locator('.win-btn[data-r="1"][data-c="0"]').click();
    const before = await page.evaluate((k) => localStorage.getItem(k), SAVE);
    const helpBtn = page.getByRole('button', { name: 'Help' });
    await helpBtn.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('numbered brick');
    await expect(page.getByRole('button', { name: 'Close' })).toBeFocused();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${SHOTS}/help-320x568.png` });
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('[role=dialog]'))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(helpBtn).toBeFocused();

    // Reopen Practice from Help and solve it.
    await helpBtn.click();
    await page.getByRole('button', { name: 'Try a small house' }).click();
    await expect(page.getByRole('dialog')).toContainText('A small house');
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/practice-320x568.png` });
    await page.locator('.page .win-btn[data-r="1"][data-c="1"]').click();
    await expect(page.locator('.page .page-done')).toHaveText('Every window lit.');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await page.evaluate((k) => localStorage.getItem(k), SAVE)).toBe(before);
    // Main board untouched: only the one candle placed before Help.
    await expect(page.locator('.house .win[data-state="candle"]')).toHaveCount(1);
  });
});
