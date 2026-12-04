import { expect, test, type Page } from '@playwright/test';
// Task 10.2: layout budget and elementFromPoint, reusing the probing logic of scripts/probe-layout-10-1.mjs.
// Viewports are set in-test; the spec runs once (mobile-320 project) so it is not repeated per project.
// Validates: Requirements 9.13, 10.12, 13.9, 13.10, 13.11, 13.12, 22.15, 22.19.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== 'mobile-320', 'sets its own viewports; run once');
});

const POSES = ['pose-quiet', 'pose-shoes', 'pose-gate', 'pose-glass', 'pose-inside', 'pose-locked-out'];
const HIT_VIEWPORTS = [
  { width: 320, height: 568 },
  { width: 1440, height: 900 },
];
const ALL_VIEWPORTS = [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 1280, height: 720 }, { width: 1440, height: 900 }];

// Returns problems for every Window and Plate hit-target: size >= 44, clear of Visitor_Layers, hit by elementFromPoint.
const MEASURE = () => {
  const issues: string[] = [];
  const rc = (el: Element) => el.getBoundingClientRect();
  const wins = [...document.querySelectorAll<HTMLElement>('.win-btn')];
  const plates = [...document.querySelectorAll<HTMLElement>('.plate')];
  if (wins.length === 0) issues.push('no windows found');
  for (const e of [...wins, ...plates]) {
    const b = rc(e);
    if (b.width < 43.99 || b.height < 43.99) issues.push(`${e.className} ${b.width.toFixed(1)}x${b.height.toFixed(1)} < 44`);
  }
  for (const e of wins) {
    const b = rc(e);
    const t = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
    if (t !== e) issues.push(`elementFromPoint win ${e.dataset.r}${e.dataset.c} -> ${t && (t.className || t.tagName)}`);
  }
  for (const e of plates) {
    const b = rc(e);
    const t = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
    if (!(t === e || e.contains(t))) issues.push(`elementFromPoint plate -> ${t && (t.className || t.tagName)}`);
  }
  const hit: Array<[string, Element]> = [...wins.map((e): [string, Element] => ['win ' + e.dataset.r + e.dataset.c, e]), ...plates.map((e): [string, Element] => ['plate', e])];
  for (const v of document.querySelectorAll('.visitor-layer')) {
    const a = rc(v);
    for (const [n, e] of hit) {
      const b = rc(e);
      if (a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y) issues.push(`${v.className} overlaps ${n}`);
    }
  }
  return issues;
};

const DOC = () => {
  const de = document.documentElement;
  return { sw: de.scrollWidth, iw: innerWidth, sh: de.scrollHeight, ih: innerHeight };
};

async function setPose(page: Page, pose: string) {
  await page.evaluate((p) => {
    const s = document.querySelector('.street-scene')!;
    s.setAttribute('data-instant', '');
    s.setAttribute('data-pose', p);
  }, pose);
  await page.waitForTimeout(450);
}

async function expectNoScroll(page: Page, label: string) {
  const d = await page.evaluate(DOC);
  expect(d.sw, `${label} scrollWidth`).toBeLessThanOrEqual(d.iw);
  expect(d.sh, `${label} scrollHeight`).toBeLessThanOrEqual(d.ih);
}

for (const vp of HIT_VIEWPORTS) {
  test(`hit-targets in every Visitor_Pose at ${vp.width}x${vp.height}`, async ({ page }) => {
    await page.setViewportSize(vp);
    await page.goto('/?board=recovery&review=1');
    await page.waitForSelector('.win-btn');
    const bad: string[] = [];
    for (const p of POSES) {
      await setPose(page, p);
      for (const i of await page.evaluate(MEASURE)) bad.push(`${p}: ${i}`);
    }
    expect(bad).toEqual([]);
  });

  test(`hit-targets in the Lit_Unfinished_State at ${vp.width}x${vp.height}`, async ({ page }) => {
    await page.setViewportSize(vp);
    await page.goto('/?board=recovery&review=1');
    await page.waitForSelector('.win-btn');
    for (const [r, c] of [[0, 2], [1, 3], [2, 1], [2, 4], [3, 0]]) await page.locator(`.win-btn[data-r="${r}"][data-c="${c}"]`).click();
    await page.waitForTimeout(450);
    expect(await page.evaluate(MEASURE)).toEqual([]);
  });
}

for (const vp of ALL_VIEWPORTS) {
  test(`no document scroll at ${vp.width}x${vp.height}`, async ({ page }) => {
    await page.setViewportSize(vp);
    for (const board of ['reference', 'recovery']) {
      await page.goto(`/?board=${board}`);
      await page.waitForSelector('.win-btn');
      await page.waitForTimeout(450);
      await expectNoScroll(page, `${board} premise`);
      await page.goto(`/?board=${board}&review=1`);
      await page.waitForSelector('.win-btn');
      for (const p of POSES) {
        await setPose(page, p);
        await expectNoScroll(page, `${board} ${p}`);
      }
    }
  });
}

test('Door_Marks are at least 24x24 at 320x568', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/?board=recovery');
  await page.waitForSelector('.win-btn');
  const sizes = await page.evaluate(() =>
    [...document.querySelectorAll('.house > .door-marks .door-mark')].map((m) => {
      const b = m.getBoundingClientRect();
      return { w: b.width, h: b.height };
    }),
  );
  expect(sizes.length).toBeGreaterThan(0);
  for (const s of sizes) {
    expect(s.w).toBeGreaterThanOrEqual(23.99);
    expect(s.h).toBeGreaterThanOrEqual(23.99);
  }
});
