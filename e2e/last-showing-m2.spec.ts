// Task 9.11: M2 playthrough of The Last Showing on a 360x640 portrait viewport.
// Requirements 21.2, 21.5. Real pointer events at positions from window.__lastShowing.project(id).
import { dailyNight } from '../src/last-showing/config/daily';
import { NIGHT_ONE } from '../src/last-showing/config/night-one';
import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 360, height: 640 } });

type Hook = {
  project(id: string): { x: number; y: number } | null;
  gliding(): boolean;
  /** Interactable id the Picker returns at a client point, or null. */
  pick(x: number, y: number): string | null;
};

async function point(page: Page, id: string): Promise<{ x: number; y: number }> {
  const pt = await page.evaluate((i) => (window as unknown as { __lastShowing: Hook }).__lastShowing.project(i), id);
  expect(pt, `interactable ${id} is on screen`).not.toBeNull();
  return pt!;
}

async function tap(page: Page, id: string): Promise<void> {
  const pt = await point(page, id);
  await page.mouse.click(pt.x, pt.y);
}

async function settled(page: Page): Promise<void> {
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __lastShowing: Hook }).__lastShowing.gliding()))
    .toBe(false);
}

for (const nightly of [false,true]) test(nightly ? 'Daily archive to street exit at 320 px' : 'Double-punch archive to street exit at 360 px', async ({ page }) => {
  const date = new Date('2026-12-03T12:00:00Z');
  const night = nightly ? dailyNight(date.getTime()) : NIGHT_ONE;
  if (nightly) {
    await page.setViewportSize({width:320,height:568});
    await page.clock.setFixedTime(date);
  }
  const {row,column} = night.ticketHoles;
  page.setDefaultTimeout(10_000);
  await page.goto(nightly ? '/last-showing.html' : '/last-showing.html?night=one');
  const root = page.locator('#showing-root');
  await page.waitForFunction(
    () => (window as unknown as { __lastShowing?: unknown }).__lastShowing !== undefined || !document.getElementById('showing-fallback')?.hidden,
  );
  if (await page.locator('#showing-fallback').isVisible()) {
    throw new Error(`WebGL unavailable in this browser: ${await page.locator('#showing-fallback').innerText()}`);
  }
  const num = async (name: string): Promise<number> => Number(await root.getAttribute(`data-${name}`));

  await tap(page,'pushBar');
  await expect(root).toHaveAttribute('data-ticket-location','floor');
  await page.waitForTimeout(1300);
  await tap(page,'ticket');
  await tap(page,'lightCounter');
  await settled(page);
  await tap(page,'lightCounter');
  await expect(root).toHaveAttribute('data-ticket-light',row+','+column);
  await page.locator('#showing-back').click();
  await settled(page);
  await tap(page,'drawer-'+column+'-'+row);
  await settled(page);
  await tap(page,'drawer-'+column+'-'+row);
  await expect(root).toHaveAttribute('data-drawer',column+'-'+row);
  await tap(page,'drawer-'+night.reelDrawer);
  await page.waitForTimeout(650);
  await tap(page,'reel');
  await expect(root).toHaveAttribute('data-held','reel');
  await page.locator('#showing-back').click();
  await settled(page);
  await tap(page,'spindle');
  await settled(page);

  // Seat it on the spindle, then switch on.
  await tap(page, 'spindle');
  await expect(root).toHaveAttribute('data-reel-seated', 'true');
  await expect(root).toHaveAttribute('data-held', 'none');
  await expect(root).toHaveAttribute('data-motor', 'off');
  // Each projector part's projected centre picks that part (no Hit_Area overlap, Req 17.5).
  for (const id of ['spindle', 'projectorSwitch', 'trackLeft', 'trackRight', 'carriage', 'collarLeft', 'collarRight']) {
    const p = await point(page, id);
    expect(await page.evaluate(([x, y]) => (window as unknown as { __lastShowing: Hook }).__lastShowing.pick(x!, y!), [p.x, p.y]), id).toBe(id);
  }
  await tap(page, 'projectorSwitch');
  await expect(root).toHaveAttribute('data-switch', 'on');
  await expect(root).toHaveAttribute('data-motor', 'spinningUp');
  await expect(root).toHaveAttribute('data-motor', 'full');
  await expect(root).toHaveAttribute('data-aligned', 'false');
  await expect(root).toHaveAttribute('data-focused', 'false');

  // Drag the carriage with real pointer events, holding the pointer down throughout. The
  // pointer-to-track mapping goes through the camera, so bisect on the live carriage value
  // (aligned at 380 mm, tolerance 25 mm).
  const start = await point(page, 'carriage');
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  let lo = start.x - 20; // left of the carriage: clamps to the track minimum
  let hi = (page.viewportSize()?.width ?? 360)-2; // inside the 360 px viewport, past the aligned position
  for (let i = 0; i < 12; i += 1) {
    const mid = (lo + hi) / 2;
    await page.mouse.move(mid, start.y);
    await page.waitForTimeout(60); // at least one Game_Loop frame
    if ((await num('carriage')) < night.track.alignedAt) lo = mid;
    else hi = mid;
  }
  await page.mouse.move((lo + hi) / 2, start.y);
  await page.waitForTimeout(100);
  await page.mouse.up();
  await expect(root).toHaveAttribute('data-aligned', 'true');
  expect(Math.abs((await num('carriage')) - night.track.alignedAt)).toBeLessThanOrEqual(25);

  // Tap-step the collar (6 degrees per tap) until sharp (140 degrees, tolerance 8).
  for (let i = 0; i < 40 && (await root.getAttribute('data-focused')) !== 'true'; i += 1) {
    await tap(page, 'collarRight');
    await page.waitForTimeout(30);
  }
  await expect(root).toHaveAttribute('data-focused', 'true');
  await expect(root).toHaveAttribute('data-aligned', 'true');
  await expect(root).toHaveAttribute('data-motor', 'full');
  await expect(root).toHaveAttribute('data-released','true');
  await page.locator('#showing-back').click();
  await settled(page);
  await tap(page,'pushBar');
  await expect(root).toHaveAttribute('data-escaped','true',{timeout:12000});
});
