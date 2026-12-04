import { expect, test, type Page } from '@playwright/test';
import { parseBoard, type Board } from '../src/porchlight/core/board';
import { computeState, posKey } from '../src/porchlight/core/engine';
import { CALENDAR, LAUNCH_DATE } from '../src/porchlight/data/calendar-data';
import { nightFor } from '../src/porchlight/data/daily';
// Task 12.3, updated in task 10.5: stage layout in desktop chromium and webkit. The spec sets its own viewports. The
// mobile projects also match it by default, so it skips itself there.
// "Zoom" below is SIMULATED: a halved viewport at deviceScaleFactor 2 (what 200% browser zoom gives
// in CSS px), plus CSS `zoom: 2` on <html>. It is not real browser zoom.
const DATE = '2027-01-01';
const SIZES = [
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
];
test.beforeEach(({}, info) => {
  test.skip(!['desktop-chromium', 'webkit'].includes(info.project.name), 'layout spec runs in desktop-chromium and webkit');
});
function solve(b: Board): Array<[number, number]> {
  const wins: Array<[number, number]> = [];
  for (let r = 0; r < b.rows; r++) for (let c = 0; c < b.cols; c++) if (b.cells[r]![c]!.kind === 'window') wins.push([r, c]);
  const placed = new Set<string>();
  const out: Array<[number, number]> = [];
  const dfs = (i: number): boolean => {
    const st = computeState(b, placed);
    if (st.conflicts.length > 0 || [...st.clues.values()].some((k) => k.exceeded)) return false;
    if (i === wins.length) return st.solved;
    const [r, c] = wins[i]!;
    placed.add(posKey(r, c));
    out.push([r, c]);
    if (dfs(i + 1)) return true;
    placed.delete(posKey(r, c));
    out.pop();
    return dfs(i + 1);
  };
  if (!dfs(0)) throw new Error('no solution');
  return out;
}
async function open(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize(size);
  await page.goto(`/?now=${DATE}T12:00:00Z`);
  await expect(page.locator('.win-btn').first()).toBeVisible();
}
async function win(page: Page) {
  const parsed = parseBoard(nightFor(DATE, CALENDAR, LAUNCH_DATE)!.board);
  if (!parsed.ok) throw new Error(parsed.error);
  for (const [r, c] of solve(parsed.board)) await page.locator(`.win-btn[data-r="${r}"][data-c="${c}"]`).click();
  await expect(page.locator('#porchlight-root')).toHaveAttribute('data-outcome', 'escaped');
  await expect(page.locator('.result-text')).toBeVisible({ timeout: 12_000 });
}
const scrollDims = (page: Page) =>
  page.evaluate(() => ({
    sh: document.documentElement.scrollHeight,
    sw: document.documentElement.scrollWidth,
    ih: window.innerHeight,
    iw: window.innerWidth,
  }));
async function expectNoScroll(page: Page) {
  const d = await scrollDims(page);
  expect(d.sh).toBeLessThanOrEqual(d.ih);
  expect(d.sw).toBeLessThanOrEqual(d.iw);
}
/** Every Window button: scroll it into view, then the topmost element at its centre must be that button. */
async function expectHitTested(page: Page) {
  const bad = await page.evaluate(() => {
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('.win-btn')) {
      el.scrollIntoView({ block: 'center', inline: 'center' });
      const b = el.getBoundingClientRect();
      const x = b.left + b.width / 2;
      const y = b.top + b.height / 2;
      const inView = x >= 0 && y >= 0 && x <= window.innerWidth && y <= window.innerHeight;
      const hit = document.elementFromPoint(x, y);
      if (!inView || hit !== el) out.push(`${el.dataset['r']},${el.dataset['c']} inView=${inView} hit=${hit?.className ?? hit}`);
    }
    return out;
  });
  expect(bad).toEqual([]);
}
async function expectControlsReachable(page: Page) {
  const bad = await page.evaluate(() => {
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('.title-block button:not([hidden])')) {
      el.scrollIntoView({ block: 'center', inline: 'center' });
      const b = el.getBoundingClientRect();
      const x = b.left + b.width / 2;
      const y = b.top + b.height / 2;
      const hit = document.elementFromPoint(x, y);
      const inView = x >= 0 && y >= 0 && x <= window.innerWidth && y <= window.innerHeight;
      if (b.width === 0 || !inView || !(hit === el || el.contains(hit))) out.push(`${el.textContent} inView=${inView}`);
    }
    return out;
  });
  expect(bad).toEqual([]);
}
/** A real click on a Window is either accepted (a Candle) or judged (a refused placement spends the attempt). */
async function expectClickAccepted(page: Page, r: number, c: number) {
  await page.locator(`.win-btn[data-r="${r}"][data-c="${c}"]`).click({ timeout: 5000 });
  await expect
    .poll(async () => {
      const state = await page.locator(`.win[data-r="${r}"][data-c="${c}"]`).getAttribute('data-state');
      const attempt = await page.locator('#porchlight-root').getAttribute('data-attempt');
      return state === 'candle' || attempt === '2';
    })
    .toBe(true);
}
async function expectBottomRowClickable(page: Page) {
  const rows = await page.evaluate(() => Math.max(...[...document.querySelectorAll<HTMLElement>('.win-btn')].map((e) => Number(e.dataset['r']))));
  const cols = await page.evaluate((r) => [...document.querySelectorAll<HTMLElement>(`.win-btn[data-r="${r}"]`)].map((e) => Number(e.dataset['c'])), rows);
  for (const c of cols) {
    const btn = page.locator(`.win-btn[data-r="${rows}"][data-c="${c}"]`);
    await expect(btn).toBeInViewport({ ratio: 1 });
  }
  const c0 = cols[0]!;
  await expectClickAccepted(page, rows, c0);
}
async function expectControlsInViewport(page: Page) {
  const buttons = page.locator('.title-block button:not([hidden])');
  const n = await buttons.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) await expect(buttons.nth(i)).toBeInViewport({ ratio: 1 });
}
for (const size of SIZES) {
  test.describe(`${size.width}x${size.height}`, () => {
    test('no scroll, House centred, bottom row and controls usable', async ({ page }) => {
      await open(page, size);
      await expectNoScroll(page);
      const box = (await page.locator('.house').boundingBox())!;
      expect(box.height).toBeGreaterThan(size.height - 40);
      expect(box.height).toBeLessThanOrEqual(size.height);
      const cx = box.x + box.width / 2;
      expect(cx / size.width).toBeGreaterThanOrEqual(0.5);
      expect(cx / size.width).toBeLessThanOrEqual(0.62);
      await expectControlsInViewport(page);
      await expectHitTested(page);
      await expectBottomRowClickable(page);
    });
    test('no scroll with Help open', async ({ page }) => {
      await open(page, size);
      await page.getByRole('button', { name: 'Help' }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await expectNoScroll(page);
    });
    test('no scroll after a win with the receipt shown; controls and windows still usable', async ({ page }) => {
      await open(page, size);
      await win(page);
      await expectNoScroll(page);
      await expectControlsInViewport(page);
      // Every visible control must be clickable beside the result.
      const hits = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('.title-block button:not([hidden])')].map((el) => {
          const b = el.getBoundingClientRect();
          const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
          return hit === el || el.contains(hit);
        }),
      );
      expect(hits.length).toBeGreaterThan(0);
      expect(hits.every(Boolean)).toBe(true);
    });
  });
}
test('hit-testing survives resize', async ({ page }) => {
  await open(page, SIZES[0]!);
  await expectHitTested(page);
  await page.setViewportSize(SIZES[1]!);
  await expectHitTested(page);
  await page.setViewportSize({ width: 1100, height: 650 });
  await expectHitTested(page);
});
test('hit-testing survives portrait <-> landscape swap', async ({ page }) => {
  await open(page, { width: 390, height: 844 });
  await expectNoScroll(page);
  await expectHitTested(page);
  await page.setViewportSize({ width: 844, height: 390 });
  await expectHitTested(page);
  await expectControlsReachable(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await expectNoScroll(page);
  await expectHitTested(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.setViewportSize({ width: 720, height: 1280 });
  await expectHitTested(page);
});
test.describe('simulated 200% zoom', () => {
  // Halved viewport at deviceScaleFactor 2: the CSS-pixel layout a 200% zoom produces. Simulated.
  test.use({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 2 });
  test('halved viewport at DPR 2 stays hit-tested and reachable', async ({ page }) => {
    await open(page, { width: 640, height: 360 });
    await expectHitTested(page);
    await expectControlsReachable(page);
  });
  test('CSS zoom 2 on html stays hit-tested', async ({ page }) => {
    await open(page, { width: 1280, height: 720 });
    await page.evaluate(() => {
      (document.documentElement.style as CSSStyleDeclaration & { zoom: string }).zoom = '2';
    });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r(null))));
    await expectHitTested(page);
  });
});
test('44x44 targets at 320x568', async ({ page }) => {
  await open(page, { width: 320, height: 568 });
  const sizes = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.win-btn, .plate, .title-block button:not([hidden])')].map((e) => {
      const b = e.getBoundingClientRect();
      return { n: e.dataset['r'] ? `win ${e.dataset['r']},${e.dataset['c']}` : (e.textContent ?? ''), w: b.width, h: b.height };
    }),
  );
  expect(sizes.length).toBeGreaterThan(15);
  const small = sizes.filter((s) => s.w < 43.99 || s.h < 43.99);
  expect(small).toEqual([]);
});
test('no scroll at 390x844', async ({ page }) => {
  await open(page, { width: 390, height: 844 });
  await expectNoScroll(page);
});
for (const size of [
  { width: 568, height: 320 },
  { width: 1280, height: 400 },
]) {
  test(`short height ${size.width}x${size.height} scrolls with controls reachable and windows hit-tested`, async ({ page }) => {
    await open(page, size);
    const d = await scrollDims(page);
    expect(d.sh).toBeGreaterThan(d.ih); // falls back to scrolling
    await expectControlsReachable(page);
    await expectHitTested(page);
    // a real click on the last-row window after scrolling it into view
    const last = page.locator('.win-btn[data-r="4"]').first();
    const c = await last.getAttribute('data-c');
    await last.scrollIntoViewIfNeeded();
    await expectClickAccepted(page, 4, Number(c));
  });
}
