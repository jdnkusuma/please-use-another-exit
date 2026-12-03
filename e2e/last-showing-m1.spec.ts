// Task 7.6: M1 playthrough of The Last Showing on a 360x640 portrait viewport.
// Requirements 21.1, 21.5. The canvas is not readable, so the test uses the minimal
// `window.__lastShowing` projector and data attributes on #showing-root.
import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 360, height: 640 } });

async function tapInteractable(page: Page, id: string): Promise<void> {
  const pt = await page.evaluate(
    (i) => (window as unknown as { __lastShowing: { project(id: string): { x: number; y: number } | null } }).__lastShowing.project(i),
    id,
  );
  expect(pt, `interactable ${id} is on screen`).not.toBeNull();
  await page.mouse.click(pt!.x, pt!.y);
}

test('M1: bar, ticket pickup, glide to counter, lay ticket, two symbols', async ({ page }) => {
  page.setDefaultTimeout(10_000);
  await page.goto('/last-showing.html?night=one');
  const root = page.locator('#showing-root');
  const fallback = page.locator('#showing-fallback');
  await page.waitForFunction(
    () => (window as unknown as { __lastShowing?: unknown }).__lastShowing !== undefined || !document.getElementById('showing-fallback')?.hidden,
  );
  if (await fallback.isVisible()) {
    throw new Error(`WebGL unavailable in this browser: ${await fallback.innerText()}`);
  }

  // Opening shot: Door_Station, opening text, nothing held, no ticket.
  await expect(root).toHaveAttribute('data-station', 'door');
  await expect(page.locator('#showing-opening')).toBeVisible();
  await expect(root).toHaveAttribute('data-ticket-location', 'none');
  await expect(root).toHaveAttribute('data-held', 'none');
  await expect(page.locator('#showing-back')).toBeHidden();

  // Tap the push bar: the door knocks the brick stop and the ticket slides in.
  await tapInteractable(page, 'pushBar');
  await expect(root).toHaveAttribute('data-ticket-location', 'floor');
  await expect(page.locator('#showing-opening')).toBeHidden();
  await page.waitForTimeout(1500); // slide settles (1.2 s)

  // Pick up the ticket.
  await tapInteractable(page, 'ticket');
  await expect(root).toHaveAttribute('data-held', 'ticket');
  await expect(root).toHaveAttribute('data-ticket-light', '');

  // Tap the Light_Counter: glide to the counter station.
  await tapInteractable(page, 'lightCounter');
  await expect(root).toHaveAttribute('data-station', 'counter');
  await expect.poll(() => page.evaluate(() => (window as unknown as { __lastShowing: { gliding(): boolean } }).__lastShowing.gliding())).toBe(false);
  await expect(page.locator('#showing-back')).toBeVisible();

  // Lay the ticket: it fits the glass and two symbols appear.
  await tapInteractable(page, 'lightCounter');
  await expect(root).toHaveAttribute('data-ticket-location', 'counter');
  await expect(root).toHaveAttribute('data-held', 'none');
  await expect(root).toHaveAttribute('data-ticket-light', 'moon,bell');
});
