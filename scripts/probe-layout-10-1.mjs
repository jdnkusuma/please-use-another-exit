// Task 10.1 layout probe: measures overflow, overlaps and tap targets at four viewports.
// Usage: node scripts/probe-layout-10-1.mjs [baseURL]   (needs a running dev/preview server)
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:4173';
const VIEWPORTS = [[320, 568], [390, 844], [1280, 720], [1440, 900]];
const POSES = ['pose-quiet', 'pose-shoes', 'pose-gate', 'pose-glass', 'pose-inside', 'pose-locked-out'];
const SHOTS = process.env.SHOTS ?? '/tmp/p101';
mkdirSync(SHOTS, { recursive: true });

const MEASURE = () => {
  const r = (el) => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, r: b.right, b: b.bottom }; };
  const de = document.documentElement;
  const out = { issues: [], nums: {} };
  const iw = innerWidth, ih = innerHeight;
  out.nums.doc = { sw: de.scrollWidth, iw, sh: de.scrollHeight, ih };
  if (de.scrollWidth > iw) out.issues.push(`scrollWidth ${de.scrollWidth} > ${iw}`);
  if (de.scrollHeight > ih) out.issues.push(`scrollHeight ${de.scrollHeight} > ${ih}`);
  const inView = (name, el) => {
    if (!el) return;
    const b = r(el);
    if (b.w === 0 && b.h === 0) return;
    if (b.x < -0.5 || b.y < -0.5 || b.r > iw + 0.5 || b.b > ih + 0.5) out.issues.push(`${name} outside viewport ${JSON.stringify(b)}`);
  };
  const wins = [...document.querySelectorAll('.win-btn')];
  const plates = [...document.querySelectorAll('.plate')];
  const small = (name, els, min) => els.forEach((e) => { const b = r(e); if (b.w < min - 0.01 || b.h < min - 0.01) out.issues.push(`${name} ${b.w.toFixed(1)}x${b.h.toFixed(1)} < ${min}`); });
  small('window', wins, 44); small('plate', plates, 44);
  out.nums.winMin = Math.min(...wins.map((e) => Math.min(r(e).w, r(e).h))).toFixed(1);
  out.nums.plateMin = plates.length ? Math.min(...plates.map((e) => Math.min(r(e).w, r(e).h))).toFixed(1) : 'none';
  const marks = [...document.querySelectorAll('.house > .door-marks .door-mark')];
  small('doormark', marks, 24);
  out.nums.marks = marks.map((m) => `${r(m).w.toFixed(0)}x${r(m).h.toFixed(0)}`).join(',');
  const dm = document.querySelector('.house > .door-marks');
  const door = document.querySelector('.house');
  if (dm) { inView('door-marks', dm); out.nums.doorMarksBox = r(dm); }
  const tg = document.querySelector('.pencil-toggle');
  if (tg) { const b = r(tg); out.nums.pencil = `${b.w.toFixed(0)}x${b.h.toFixed(0)}`; small('pencil', [tg], 44); inView('pencil', tg); }
  for (const [n, sel] of [['readout', '.readout'], ['caption', '.caption-slot'], ['result', '.result-slot'], ['premise', '.premise'], ['house', '#porchlight-root > .house'], ['title', '.title-block']]) {
    const e = document.querySelector(sel);
    if (e && !e.hidden) { inView(n, e); out.nums[n] = (({ x, y, w, h }) => `${x.toFixed(0)},${y.toFixed(0)} ${w.toFixed(0)}x${h.toFixed(0)}`)(r(e)); }
  }
  const ro = document.querySelector('.readout');
  if (ro) {
    if (ro.scrollWidth > ro.clientWidth) out.issues.push(`readout truncated ${ro.scrollWidth}>${ro.clientWidth}`);
    out.nums.readoutFont = getComputedStyle(ro).fontSize + ' text=' + ro.textContent;
    out.nums.readoutW = `${ro.scrollWidth}/${ro.clientWidth}`;
  }
  for (const b of document.querySelectorAll('#porchlight-root button')) {
    const bb = r(b); if (bb.w === 0 || b.closest('[hidden]')) continue;
    if (b.classList.contains('win-btn')) continue;
    inView('button.' + b.className, b);
    if (!b.classList.contains('plate') && (bb.w < 43.99 || bb.h < 43.99)) out.issues.push(`button .${b.className} ${bb.w.toFixed(1)}x${bb.h.toFixed(1)} < 44`);
  }
  // visitor layers vs windows and plates (all six, regardless of opacity)
  const vl = [...document.querySelectorAll('.visitor-layer')].filter((e) => !e.classList.contains('vl-lamp-pool') || true);
  const hit = [...wins.map((e) => ['win ' + e.dataset.r + e.dataset.c, e]), ...plates.map((e) => ['plate ' + (e.dataset.key ?? ''), e])];
  for (const v of vl) {
    const a = r(v);
    for (const [n, e] of hit) {
      const b = r(e);
      if (a.x < b.r && a.r > b.x && a.y < b.b && a.b > b.y) out.issues.push(`${v.className.replace('visitor-layer ', '')} overlaps ${n}`);
    }
  }
  // door marks vs windows/plates, and door marks vs door art
  for (const [n, e] of hit) { if (!dm) break; const a = r(dm), b = r(e); if (a.x < b.r && a.r > b.x && a.y < b.b && a.b > b.y) out.issues.push(`door-marks overlap ${n}`); }
  // elementFromPoint
  for (const e of wins) { const b = r(e); const t = document.elementFromPoint(b.x + b.w / 2, b.y + b.h / 2); if (t !== e) out.issues.push(`elementFromPoint win ${e.dataset.r}${e.dataset.c} -> ${t && (t.className || t.tagName)}`); }
  for (const e of plates) { const b = r(e); const t = document.elementFromPoint(b.x + b.w / 2, b.y + b.h / 2); if (!(t === e || e.contains(t))) out.issues.push(`elementFromPoint plate -> ${t && (t.className?.baseVal ?? t.className ?? t.tagName)}`); }
  // layer boxes
  out.nums.vl = vl.map((v) => v.className.replace('visitor-layer ', '').replace('vl-', '') + ':' + [r(v).x, r(v).y, r(v).w, r(v).h].map((n) => n.toFixed(0)).join('/')).join(' ');
  out.nums.captionH = document.querySelector('.caption-slot') ? r(document.querySelector('.caption-slot')).h : null;
  return out;
};

const browser = await chromium.launch();
let total = 0;
for (const [w, h] of VIEWPORTS) {
  for (const board of ['reference', 'recovery']) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500, isMobile: w < 500, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const tag = `${w}x${h} ${board}`;
    const report = async (label, shot) => {
      await page.waitForTimeout(450);
      const m = await page.evaluate(MEASURE);
      total += m.issues.length;
      console.log(`\n[${tag}] ${label}  issues=${m.issues.length}`);
      for (const i of m.issues) console.log('   !', i);
      if (process.env.V) console.log('   ', JSON.stringify(m.nums));
      if (shot) await page.screenshot({ path: `${SHOTS}/${board}-${w}x${h}-${label.replace(/\W+/g, '_')}.png` });
    };
    // 1) first visit: premise showing
    await page.goto(`${base}/?board=${board}`);
    await page.waitForSelector('.win-btn');
    await report('premise', true);
    // 2) review route: every pose via data-pose
    await page.goto(`${base}/?board=${board}&review=1`);
    await page.waitForSelector('.win-btn');
    for (const p of POSES) {
      await page.evaluate((pose) => { const s = document.querySelector('.street-scene'); s.setAttribute('data-instant', ''); s.setAttribute('data-pose', pose); }, p);
      await report(p, p === 'pose-quiet' || p === 'pose-locked-out');
    }
    // pencil on
    await page.locator('.pencil-toggle').click();
    await report('pencil-on', false);
    await page.locator('.pencil-toggle').click();
    // caption shown
    await page.locator('.plate').first().click();
    await report('caption-shown', true);
    if (board === 'recovery') {
      for (const [r, c] of [[0, 2], [1, 3], [2, 1], [2, 4], [3, 0]]) await page.locator(`.win-btn[data-r="${r}"][data-c="${c}"]`).click();
      await page.locator('.plate[data-key="1,4"], .plate').nth(0).click().catch(() => {});
      await report('lit-unfinished', true);
    }
    // lose: three knocks by sightline conflicts
    await page.goto(`${base}/?board=${board}&review=1`);
    await page.waitForSelector('.win-btn');
    const click = (r, c) => page.locator(`.win-btn[data-r="${r}"][data-c="${c}"]`).click({ force: true });
    const cells = [[0, 0], [0, 1], [3, 3], [3, 4], [1, 0], [1, 1], [4, 4], [4, 3], [2, 2]];
    for (const [r, c] of cells) {
      await click(r, c);
      await page.waitForTimeout(250);
      const o = await page.locator('#porchlight-root').getAttribute('data-outcome');
      const a = await page.locator('#porchlight-root').getAttribute('data-attempt');
      if (o === 'lost') break;
    }
    await page.waitForTimeout(4000);
    const o = await page.locator('#porchlight-root').getAttribute('data-outcome');
    await report('outcome-' + o, true);
    await ctx.close();
  }
}
await browser.close();
console.log('\nTOTAL ISSUES', total);
