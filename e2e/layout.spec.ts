// Task 4.14: layout measurements in real Chromium at 320 x 568 and 375 x 667 (Requirements 7.1 to 7.5, 7.7, 16.9, 19.4).
// Screenshots go to the proof folder as artifacts. They are NOT human observation: RENDERER-PROOF.md stays PENDING.
import { expect, test, type Page } from '@playwright/test';
import * as path from 'node:path';
import { LAUNCH_SET } from '../src/missing-reel/cases/index';

const PROOF_DIR = path.resolve(process.cwd(), '.kiro/specs/the-missing-reel/proof');
const MIN_HIT = 44;
const MIN_GAP = 8;
const EPS = 0.5;

interface Box { label: string; left: number; top: number; right: number; bottom: number; w: number; h: number }

/** Forces the reported GPU string so the quality monitor either latches low (software) or never does (hardware). */
async function stubRenderer(page: Page, tier: 'standard' | 'low'): Promise<void> {
  const name = tier === 'low' ? 'Google SwiftShader' : 'ANGLE (Test Hardware GPU)';
  await page.addInitScript((renderer) => {
    for (const proto of [WebGL2RenderingContext.prototype, WebGLRenderingContext.prototype]) {
      const orig = proto.getParameter;
      proto.getParameter = function (this: WebGLRenderingContext, p: number) {
        if (p === 0x9246 || p === 0x1f01) return renderer;
        return orig.call(this, p);
      };
    }
  }, name);
}

/** Every visible, unoccluded interactive control (plus the Grip, which is a pointer hit area). */
async function controls(page: Page): Promise<Box[]> {
  return page.evaluate(() => {
    const sel = 'button, textarea, input, select, a[href], [role="button"], .grip';
    const out: Box[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(sel))) {
      if (el.closest('.sr-only')) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (!top || !(el === top || el.contains(top) || top.contains(el))) continue; // covered by an overlay
      const label = `${el.tagName.toLowerCase()}.${el.className.toString().trim().split(/\s+/).join('.')}` +
        `"${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 24)}"`;
      out.push({ label, left: r.left, top: r.top, right: r.right, bottom: r.bottom, w: r.width, h: r.height });
    }
    return out;
  });
}

/** Returns human-readable violations for size, spacing and on-screen position. */
function violations(boxes: Box[], vp: { width: number; height: number }): string[] {
  const bad: string[] = [];
  for (const b of boxes) {
    if (b.w < MIN_HIT - EPS || b.h < MIN_HIT - EPS) bad.push(`size ${b.w.toFixed(1)}x${b.h.toFixed(1)} < 44: ${b.label}`);
    if (b.left < -EPS || b.top < -EPS || b.right > vp.width + EPS || b.bottom > vp.height + EPS) {
      bad.push(`off-screen (${b.left.toFixed(0)},${b.top.toFixed(0)},${b.right.toFixed(0)},${b.bottom.toFixed(0)}): ${b.label}`);
    }
  }
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i]!, b = boxes[j]!;
      const gap = Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom);
      if (gap < MIN_GAP - EPS) bad.push(`gap ${gap.toFixed(1)} < 8 between ${a.label} and ${b.label}`);
    }
  }
  return bad;
}

async function expectLayout(page: Page, state: string): Promise<Box[]> {
  const vp = page.viewportSize()!;
  const boxes = await controls(page);
  expect(boxes.length, `${state}: found controls`).toBeGreaterThan(0);
  expect(violations(boxes, vp), `${state}: control size, gap, bounds`).toEqual([]);
  const overflow = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight,
    iw: window.innerWidth, ih: window.innerHeight,
    bw: document.body.scrollWidth, bh: document.body.scrollHeight,
  }));
  expect(overflow.sw, `${state}: horizontal overflow`).toBeLessThanOrEqual(overflow.iw);
  expect(overflow.sh, `${state}: vertical overflow`).toBeLessThanOrEqual(overflow.ih);
  expect(overflow.bw, `${state}: body horizontal overflow`).toBeLessThanOrEqual(overflow.iw);
  expect(overflow.bh, `${state}: body vertical overflow`).toBeLessThanOrEqual(overflow.ih);
  return boxes;
}

async function enterAndStart(page: Page, caseId: string): Promise<void> {
  await page.goto(`/missing-reel.html?case=${caseId}`);
  await page.locator('#reel-entry').getByRole('button', { name: 'Enter' }).click();
  await page.locator('#reel-intro').getByRole('button', { name: 'Start' }).click();
  await expect(page.locator('#reel-dock')).toBeVisible();
}

const slotNames = (page: Page): Promise<string[]> => page.locator('.slot .frame-body .stamp-name').allTextContents();

/** Reorders to the solution with select + Step buttons (no lever pull). */
async function solveViaUi(page: Page, c: (typeof LAUNCH_SET)[number]): Promise<void> {
  const name = (f: string): string => c.stamps[f]!.spokenName;
  for (let target = 0; target < 4; target++) {
    const want = name(c.solution[target]!);
    let at = (await slotNames(page)).indexOf(want);
    if (at === target) continue;
    await page.locator('.slot .frame-body').nth(at).click();
    while (at > target) {
      await page.locator('.ctl.step').first().click();
      at--;
    }
  }
}

async function state(page: Page): Promise<{ cut: string[]; selected: number; feedback: string; cited: number; compare: string[] }> {
  return {
    cut: await slotNames(page),
    selected: await page.locator('.slot .frame-body').evaluateAll((els) => els.findIndex((e) => e.getAttribute('aria-pressed') === 'true')),
    feedback: (await page.locator('#reel-feedback .feedback-text').textContent()) ?? '',
    cited: await page.locator('.frame-body.is-cited').count(),
    compare: await page.locator('#reel-feedback .compare-button').allTextContents(),
  };
}

for (const c of LAUNCH_SET) {
  test.describe(`layout ${c.caseId}`, () => {
    test('controls meet size, gap, dock and overflow limits in every state; rotation preserves state', async ({ page }) => {
      page.setDefaultTimeout(8000);
      const vp = page.viewportSize()!;
      await page.goto(`/missing-reel.html?case=${c.caseId}`);

      await expectLayout(page, 'entry');
      await page.locator('#reel-entry').getByRole('button', { name: 'Enter' }).click();
      await expectLayout(page, 'intro');
      await page.locator('#reel-intro').getByRole('button', { name: 'Start' }).click();
      await expect(page.locator('#reel-dock')).toBeVisible();

      // Playing: strip, Grips, Move, Steps, Undo, Lever, HUD.
      const playing = await expectLayout(page, 'playing');
      const labels = playing.map((b) => b.label).join('\n');
      expect(playing.filter((b) => b.label.startsWith('button.frame-body')).length).toBe(4);
      expect(playing.filter((b) => b.label.includes('.grip')).length).toBe(4);
      expect(labels).toContain('move-toggle');
      expect(playing.filter((b) => b.label.includes('.step')).length).toBe(2);
      expect(labels).toContain('.undo');
      expect(labels).toContain('.lever');

      // Dock <= 40% of the viewport height (227 px at 320 x 568).
      const dock = await page.locator('#reel-dock').boundingBox();
      expect(dock).not.toBeNull();
      expect(dock!.height, `dock ${dock!.height}px of ${vp.height}px`).toBeLessThanOrEqual(vp.height * 0.4);
      if (vp.height === 568) expect(dock!.height).toBeLessThanOrEqual(227);
      test.info().annotations.push({ type: 'dock', description: `${dock!.height}px at ${vp.width}x${vp.height}` });

      // HUD menus: Cases list and help panel.
      await page.locator('#reel-hud button', { hasText: 'Cases' }).click();
      await expectLayout(page, 'cases list open');
      await page.locator('#reel-hud button', { hasText: 'Cases' }).click();
      await page.locator('#reel-hud .hud-help').click();
      await expectLayout(page, 'help open');
      await page.locator('#reel-hud .hud-help').click();

      // Wrong cut: feedback plus Compare buttons, and the feedback must not cover the dock.
      await page.locator('.lever').click();
      await expect(page.locator('#reel-feedback')).toBeVisible();
      await expect(page.locator('#reel-feedback .compare-button')).toHaveCount(2);
      const afterWrong = await expectLayout(page, 'wrong cut with Compare');
      expect(afterWrong.filter((b) => b.label.includes('compare-button')).length).toBe(2);
      const fb = await page.locator('#reel-feedback').boundingBox();
      expect(fb!.y + fb!.height, 'feedback sits above the dock').toBeLessThanOrEqual(dock!.y + 0.5);
      const hudBox = await page.locator('#reel-hud').boundingBox();
      expect(fb!.y, 'feedback clear of the HUD').toBeGreaterThanOrEqual(hudBox!.y + hudBox!.height - 0.5);

      // Rotation keeps Cut, Selected_Frame and feedback (Requirement 7.7).
      await page.locator('.compare-button').first().click();
      const before = await state(page);
      expect(before.feedback).not.toBe('');
      expect(before.cited).toBe(2);
      await page.setViewportSize({ width: vp.height, height: vp.width });
      await page.waitForTimeout(150);
      expect(await state(page)).toEqual(before);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.setViewportSize(vp);
      await page.waitForTimeout(150);
      expect(await state(page)).toEqual(before);
      await expectLayout(page, 'after rotating back');

      // Solve through the UI, then check the result view and the inspector.
      await solveViaUi(page, c);
      await page.locator('.lever').click();
      const result = page.locator('#reel-result');
      await expect(result.getByRole('heading', { name: c.title })).toBeVisible({ timeout: 45_000 });
      await expectLayout(page, 'result');

      await result.getByRole('button', { name: 'Copy result' }).click();
      await expect(result.locator('.share-fallback').or(result.locator('.copy-status', { hasText: 'Copied.' }))).toBeVisible();
      await expectLayout(page, 'result after copy');

      await result.getByRole('button', { name: 'Play the other reel' }).click();
      await expect(page.locator('#reel-entry')).toBeVisible();
      expect(new URL(page.url()).searchParams.get('case')).not.toBe(c.caseId);
    });

    test('safe-area padding is declared for the foreground controls', async ({ page }) => {
      await page.goto(`/missing-reel.html?case=${c.caseId}`);
      const css = await page.evaluate(() =>
        Array.from(document.styleSheets).flatMap((s) => Array.from(s.cssRules)).map((r) => r.cssText).join('\n'));
      for (const side of ['bottom', 'left', 'right']) expect(css).toContain(`env(safe-area-inset-${side}`);
    });
  });
}

test('projection-booth: glass observation list is the same on the low-quality path as on the standard path', async ({ browser }) => {
  const lists: Record<'standard' | 'low', Record<string, string[]>> = { standard: {}, low: {} };
  for (const tier of ['standard', 'low'] as const) {
    const context = await browser.newContext({ viewport: { width: 320, height: 568 } });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    await stubRenderer(page, tier);
    await enterAndStart(page, 'projection-booth');
    // Give the lazy three.js import time to init and the quality monitor to latch.
    await page.waitForTimeout(1500);
    const names = await slotNames(page);
    for (let i = 0; i < 4; i++) {
      await page.locator('.slot .frame-body').nth(i).click();
      lists[tier][names[i]!] = await page.locator('.fallback-observations li').allTextContents();
    }
    await context.close();
  }
  const glass = (l: Record<string, string[]>): Record<string, string[]> =>
    Object.fromEntries(Object.entries(l).map(([k, v]) => [k, v.filter((t) => /housing glass/i.test(t))]));
  expect(Object.keys(lists.low).length).toBe(4);
  expect(lists.low).toEqual(lists.standard);
  const g = glass(lists.standard);
  expect(Object.values(g).some((v) => v.length > 0), 'booth frames carry housing-glass observations').toBe(true);
  expect(glass(lists.low)).toEqual(g);
});

// Artifacts for the human proof pass. Naming follows RENDERER-PROOF.md: <case>-<frame>-<WxH>-<tier>.png.
// The reveal is not captured here. These files are not observations and prove nothing by themselves.
for (const c of LAUNCH_SET) {
  for (const tier of ['standard', 'low'] as const) {
    test(`screenshots ${c.caseId} ${tier}`, async ({ browser }, testInfo) => {
      const vp = testInfo.project.use.viewport!;
      const context = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 });
      const page = await context.newPage();
      page.setDefaultTimeout(8000);
      await stubRenderer(page, tier);
      await enterAndStart(page, c.caseId);
      for (let i = 0; i < 4; i++) {
        await page.locator('.slot .frame-body').nth(i).click();
        await page.waitForTimeout(400);
        const frame = c.initialShuffle[i]!;
        await page.screenshot({ path: path.join(PROOF_DIR, `${c.caseId}-${frame}-${vp.width}x${vp.height}-${tier === 'low' ? 'low' : 'standard'}.png`) });
      }
      await context.close();
    });
  }
}
