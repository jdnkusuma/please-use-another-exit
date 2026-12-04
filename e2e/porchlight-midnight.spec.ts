import { expect, test } from '@playwright/test';
// Task 7.6, updated in task 10.5: an unfinished puzzle keeps its own date across UTC midnight, with a switch control.
// The control is `.switch-today` ("Today's puzzle"). It appears when the page loads on a later date than the open run.
test('unfinished puzzle stays on its date after a reload past midnight and can switch to today', async ({ page }) => {
  await page.goto('/?now=2027-03-01T23:59:00Z');
  const root = page.locator('#porchlight-root');
  await expect(root).toHaveAttribute('data-puzzle-date', '2027-03-01');
  await page.locator('.win-btn').first().click();
  await expect(page.locator('.switch-today')).toBeHidden();
  // A reload after midnight resumes the old, unfinished puzzle and offers today's.
  await page.goto('/?now=2027-03-02T00:01:00Z');
  await expect(root).toHaveAttribute('data-puzzle-date', '2027-03-01');
  await expect(page.locator('.switch-today')).toHaveText("Today's puzzle");
  await page.locator('.switch-today').click();
  await expect(root).toHaveAttribute('data-puzzle-date', '2027-03-02');
  await expect(root).toHaveAttribute('data-attempt', '1');
});
// Requirement 14.3: the control is offered while the page is open when the UTC date changes (visibilitychange check in boot.ts).
test('the switch control appears without a reload when the UTC date changes while the page is open', async ({ page }) => {
  await page.goto('/?now=2027-03-01T23:59:00Z');
  await page.locator('.win-btn').first().click();
  await page.evaluate(() => {
    window.__porchlightNow = '2027-03-02T00:01:00Z';
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.locator('.switch-today')).toBeVisible();
});
