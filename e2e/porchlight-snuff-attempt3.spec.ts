import { expect, test, type Page } from '@playwright/test';
// Task 9.7: the Snuff_Confirmation on Attempt 3 of the Reference_Board. Real clicks and key presses only.
// Requirements 7.1, 7.10, 7.13, 22.23.
//
// Reference_Board '..1../...../.0.0./...../..2..' (row, column from 0). The "0" Plates at (2,1) and (2,3)
// make a Candle at (1,1) or (3,1) an Overfilled_Plate, so each is one rejected placement and one Knock.
// (0,0) is a legal Window that belongs to the unique solution; it is the burning Candle that gets snuffed.
const root = (page: Page) => page.locator('#porchlight-root');
const win = (page: Page, r: number, c: number) => page.locator(`.win-btn[data-r="${r}"][data-c="${c}"]`);
const snuffControl = (page: Page) => page.locator('[data-snuff-control]');
const ATTEMPT3_LABEL = 'Snuff candle · ends this night.';
const GAP_MS = 400; // longer than the 300 ms Knock guard (Requirement 6.13)

/** Two Knocks by two rejected placements, then one legal Candle: Attempt 3, one burning Candle. */
async function reachAttemptThree(page: Page) {
  await page.addInitScript(() => localStorage.setItem('porchlight.muted', '1'));
  await page.goto('/?board=reference');
  await expect(root(page)).toHaveAttribute('data-attempt', '1');
  await win(page, 1, 1).click();
  await expect(root(page)).toHaveAttribute('data-attempt', '2');
  await page.waitForTimeout(GAP_MS);
  await win(page, 3, 1).click();
  await expect(root(page)).toHaveAttribute('data-attempt', '3');
  await expect(root(page)).toHaveAttribute('data-outcome', 'playing');
  await expect(page.locator('.win[data-state="candle"]')).toHaveCount(0);
  await page.waitForTimeout(GAP_MS);
  await win(page, 0, 0).click();
  await expect(win(page, 0, 0)).toHaveAttribute('aria-label', /candle/);
  await expect(page.locator('.win[data-state="candle"]')).toHaveCount(1);
  await expect(root(page)).toHaveAttribute('data-attempt', '3');
}

test.describe('Attempt 3 Snuff_Confirmation (Requirements 7.1, 7.10, 7.13, 22.23)', () => {
  test('after two Knocks the confirmation reads "ends this night."', async ({ page }) => {
    await reachAttemptThree(page);
    await win(page, 0, 0).click();
    await expect(snuffControl(page)).toHaveCount(1);
    await expect(snuffControl(page)).toHaveText(ATTEMPT3_LABEL);
    await expect(snuffControl(page)).toHaveAccessibleName(ATTEMPT3_LABEL); // Requirement 7.12
    // Opening it changes nothing (Requirement 7.1).
    await expect(page.locator('.win[data-state="candle"]')).toHaveCount(1);
    await expect(root(page)).toHaveAttribute('data-attempt', '3');
    await expect(root(page)).toHaveAttribute('data-outcome', 'playing');
  });

  test('keyboard cancel with Escape costs nothing and returns focus (Requirement 7.13)', async ({ page }) => {
    await reachAttemptThree(page);
    await win(page, 0, 0).focus();
    await page.keyboard.press('Enter');
    await expect(snuffControl(page)).toHaveText(ATTEMPT3_LABEL);
    await page.keyboard.press('Escape');
    await expect(snuffControl(page)).toHaveCount(0);
    await expect(win(page, 0, 0)).toBeFocused();
    await expect(page.locator('.win[data-state="candle"]')).toHaveCount(1);
    await expect(root(page)).toHaveAttribute('data-attempt', '3');
    await expect(root(page)).toHaveAttribute('data-outcome', 'playing');
    await expect(page.locator('.door-mark.spent').first()).toBeVisible();
    await expect(page.locator('.result-text')).toHaveCount(0);
  });

  test('tap outside cancels with the board and Attempt_Record unchanged', async ({ page }) => {
    await reachAttemptThree(page);
    await win(page, 0, 0).click();
    await expect(snuffControl(page)).toHaveText(ATTEMPT3_LABEL);
    await page.locator('.title-block h1').click();
    await expect(snuffControl(page)).toHaveCount(0);
    await expect(page.locator('.win[data-state="candle"]')).toHaveCount(1);
    await expect(root(page)).toHaveAttribute('data-attempt', '3');
    await expect(root(page)).toHaveAttribute('data-outcome', 'playing');
    // Still playable: the same Candle can open the confirmation again.
    await win(page, 0, 0).click();
    await expect(snuffControl(page)).toHaveText(ATTEMPT3_LABEL);
  });

  test('confirming causes the third Knock, outcome lost, Grade X/3 (Requirement 7.10)', async ({ page }) => {
    await reachAttemptThree(page);
    await win(page, 0, 0).click();
    await expect(snuffControl(page)).toHaveText(ATTEMPT3_LABEL);
    await snuffControl(page).click();
    await expect(root(page)).toHaveAttribute('data-outcome', 'lost');
    await expect(snuffControl(page)).toHaveCount(0);
    await expect(page.locator('.win[data-state="candle"]')).toHaveCount(0);
    const result = page.locator('.result-text');
    await expect(result).toBeVisible();
    await expect(result).toContainText('Let in X/3');
    await expect(page.locator('.finish-practice')).toBeVisible();
    // The Grade survives a reload.
    await page.reload();
    await expect(root(page)).toHaveAttribute('data-outcome', 'lost');
    await expect(page.locator('.result-text')).toContainText('Let in X/3');
  });
});
