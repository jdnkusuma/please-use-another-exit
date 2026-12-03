// Task 1.4: the Missing_Reel entry still renders from /index.html alongside The Last Showing (Requirements 1.7, 1.8).
import { expect, test } from '@playwright/test';

test('index.html still renders the Missing_Reel entry', async ({ page }) => {
  await page.goto('/index.html');
  const root = page.locator('#reel-root');
  await expect(root).toBeAttached();
  await expect(root).toBeVisible();
  await expect(page.locator('#webgl-canvas')).toBeAttached();
});
