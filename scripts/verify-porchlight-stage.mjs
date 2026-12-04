// Quick stage verification (task 12.1): chromium + webkit, four sizes, resize and rotation.
// Usage: node scripts/verify-porchlight-stage.mjs   (needs `npm run preview -- --port 4173` running)
import { chromium, webkit } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.env.BASE ?? 'http://localhost:4173';
const OUT = '.kiro/specs/porchlight/evidence/redesign/wip';
mkdirSync(OUT, { recursive: true });
const SIZES = [[1440, 900], [1280, 720], [390, 844], [320, 568]];

async function measure(page) {
  return page.evaluate(() => {
    const vw = innerWidth, vh = innerHeight;
    const de = document.documentElement;
    const r = (el) => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, r: b.right, b: b.bottom }; };
    const inside = (b) => b.x >= -0.5 && b.y >= -0.5 && b.r <= vw + 0.5 && b.b <= vh + 0.5;
    const btns = [...document.querySelectorAll('.win-btn')];
    const scrolls = de.scrollHeight > vh;
    const hits = btns.map((b) => {
      // Scroll fallback: a window below the fold must be reachable by scrolling, then hit-tested.
      if (scrolls) b.scrollIntoView({ block: 'center' });
      const q = r(b);
      const el = document.elementFromPoint(q.x + q.w / 2, q.y + q.h / 2);
      return { ok: el === b, w: q.w, h: q.h, in: inside(q), b: q.b };
    });
    const bottom = Math.max(...hits.map((h) => h.b));
    if (scrolls) scrollTo(0, 0);
    const ctrls = [...document.querySelectorAll('.controls button')].map((b) => ({ ...r(b) })).map((q) => ({ in: inside(q), w: q.w, h: q.h }));
    const house = r(document.querySelector('#porchlight-root > .house'));
    return {
      vw, vh, scrollW: de.scrollWidth, scrollH: de.scrollHeight, bodyScrollH: document.body.scrollHeight,
      scene: document.getElementById('porchlight-root').dataset.scene,
      house: { x: Math.round(house.x), w: Math.round(house.w), h: Math.round(house.h), cxPct: +(((house.x + house.w / 2) / vw) * 100).toFixed(1), bottom: Math.round(house.b) },
      title: r(document.querySelector('.title-block')).r < house.x + 1 ? 'left-of-house' : 'above/overlap',
      windows: hits.length, hitsOk: hits.filter((h) => h.ok).length, winsInside: scrolls ? true : hits.every((h) => h.in), scrolls, bottomRowBottom: Math.round(bottom),
      minWin: [Math.min(...hits.map((h) => h.w)).toFixed(1), Math.min(...hits.map((h) => h.h)).toFixed(1)],
      controlsInside: ctrls.every((c) => c.in), controlsMin: [Math.min(...ctrls.map((c) => c.w)).toFixed(1), Math.min(...ctrls.map((c) => c.h)).toFixed(1)],
    };
  });
}

const results = [];
function judge(tag, m, expectNoScroll) {
  const fails = [];
  if (expectNoScroll && (m.scrollW > m.vw || m.scrollH > m.vh)) fails.push('scroll');
  if (!m.winsInside) fails.push('windows outside');
  if (!m.controlsInside) fails.push('controls outside');
  if (m.hitsOk !== m.windows) fails.push(`elementFromPoint ${m.hitsOk}/${m.windows}`);
  results.push({ tag, ...m, fails });
}

for (const [name, type] of [['chromium', chromium], ['webkit', webkit]]) {
  const browser = await type.launch();
  for (const [w, h] of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500 });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/?board=reference&review=1`);
    await page.locator('.win-btn').first().waitFor();
    await page.waitForTimeout(300);
    judge(`${name} ${w}x${h} load`, await measure(page), true);
    await page.screenshot({ path: `${OUT}/${name}-${w}x${h}.png` });
    // resize to every other size, then back
    for (const [w2, h2] of SIZES) {
      if (w2 === w && h2 === h) continue;
      await page.setViewportSize({ width: w2, height: h2 });
      await page.waitForTimeout(80);
      judge(`${name} ${w}x${h} -> resize ${w2}x${h2}`, await measure(page), true);
    }
    // portrait <-> landscape swap
    await page.setViewportSize({ width: w, height: h });
    await page.setViewportSize({ width: h, height: w });
    await page.waitForTimeout(80);
    judge(`${name} ${w}x${h} -> swap ${h}x${w}`, await measure(page), false);
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(80);
    judge(`${name} ${w}x${h} -> swap back`, await measure(page), true);
    await ctx.close();
  }
  await browser.close();
}
writeFileSync(`${OUT}/stage-metrics.json`, JSON.stringify(results, null, 1));
for (const r of results) {
  console.log(`${r.fails.length ? 'FAIL' : 'ok  '} ${r.tag.padEnd(40)} scene=${r.scene} doc=${r.scrollW}x${r.scrollH}/${r.vw}x${r.vh} house=${r.house.w}x${r.house.h}@${r.house.cxPct}% win>=${r.minWin.join('x')} hits=${r.hitsOk}/${r.windows}${r.scrolls ? ' (scroll fallback)' : ''} ${r.fails.join(',')}`);
}
