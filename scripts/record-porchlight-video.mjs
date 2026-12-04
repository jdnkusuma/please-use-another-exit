// Task 15.3: record the Reference_Board light sequence as .webm (Playwright recordVideo) plus still frames.
// Needs the built site at PROBE_URL (default http://localhost:4173): `npm run build && npm run preview -- --port 4173`.
// Usage: node scripts/record-porchlight-video.mjs
// Output: .kiro/specs/porchlight/evidence/redesign/video/{*.webm,frames/*,timeline-*.json}
import { chromium } from '@playwright/test';
import { mkdirSync, renameSync, rmSync, writeFileSync, readdirSync } from 'node:fs';
const BASE = process.env.PROBE_URL ?? 'http://localhost:4173';
const OUT = '.kiro/specs/porchlight/evidence/redesign/video';
const FRAMES = `${OUT}/frames`;
mkdirSync(FRAMES, { recursive: true });
const PAUSE = 900;

// Reference_Board (row,col zero-based):  ..1.. / ..... / .0.0. / ..... / ..2..
// A (0,0): long reach, down column 0 four steps; row 0 stops at the numbered brick (0,2).
// B (3,1): overlaps A at (3,0); its column stops at the brick (2,1) above.
// C (3,4): sees B along row 3 -> Conflict.
const A = [0, 0], B = [3, 1], C = [3, 4];

async function run(name, ctxOpts, tap, withFrames) {
  const ctx = await ctxOpts.browser.newContext({
    viewport: ctxOpts.viewport,
    ...(withFrames ? {} : { recordVideo: { dir: `${OUT}/.tmp-${name}`, size: ctxOpts.viewport } }),
    reducedMotion: 'no-preference',
    hasTouch: ctxOpts.touch,
    isMobile: ctxOpts.touch,
    deviceScaleFactor: 1,
  });
  const page = await ctx.newPage();
  // Stills: freeze every running CSS transition at an exact offset from the pointerdown, so a screenshot
  // (which itself takes 100+ ms) shows the light as it was at that moment. Only used in the frames pass.
  await page.addInitScript(() => {
    // At the first offset (set by the script before each tap) pause every running transition. The pause is
    // scheduled inside the page, because the Playwright round trip after a click is itself >200 ms.
    addEventListener('pointerdown', () => {
      window.__t0 = performance.now();
      window.__frozen = false;
      setTimeout(() => {
        document.getAnimations().forEach((a) => a.pause());
        window.__frozenAt = performance.now() - window.__t0;
        window.__frozen = true;
      }, window.__firstOffset ?? 120);
    }, true);
  });
  const t0 = Date.now();
  const timeline = [];
  const mark = (label) => timeline.push({ t_ms: Date.now() - t0, label });
  await page.goto(`${BASE}/?board=reference&review=1`);
  await page.locator('.win-btn').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  mark('page loaded (unlit board)');
  await page.waitForTimeout(PAUSE * 2);
  const center = async ([r, c]) => {
    const b = (await page.locator(`.win-btn[data-r="${r}"][data-c="${c}"]`).boundingBox());
    return [b.x + b.width / 2, b.y + b.height / 2];
  };
  const act = async ([r, c]) => {
    const [x, y] = await center([r, c]);
    await tap(page, x, y);
  };
  // Per-window layer opacity, to back up what the frames show.
  const sample = () =>
    page.evaluate(() => {
      const o = {};
      for (const w of document.querySelectorAll('.win')) {
        const k = `${w.dataset.r},${w.dataset.c}`;
        const v = (cls) => { const e = w.querySelector(`.${cls}`); return e ? +parseFloat(getComputedStyle(e).opacity).toFixed(2) : null; };
        o[k] = { edge: v('l-edge'), amber: v('l-amber'), sill: v('l-sill') };
      }
      return o;
    });
  const tapWithFrames = async (cell, label, offsets) => {
    const tapAt = Date.now();
    mark(`tap ${label} (r${cell[0]} c${cell[1]})`);
    await page.evaluate((o) => { window.__firstOffset = o; }, offsets[0]);
    await act(cell);
    const shots = [];
    if (withFrames) {
      await page.waitForFunction(() => window.__frozen);
      let prev = offsets[0];
      for (const off of offsets) {
        // advance the paused transitions from the first offset to this one (deterministic, no timers)
        await page.evaluate((d) => document.getAnimations().forEach((a) => { a.currentTime = Number(a.currentTime) + d; }), off - prev);
        prev = off;
        const ops = await sample();
        const file = `${name}-${label}-${off}ms.png`;
        await page.screenshot({ path: `${FRAMES}/${file}` });
        shots.push({ file, target_ms: off, layers: ops });
        mark(`frame ${file}`);
      }
      await page.evaluate(() => { document.getAnimations().forEach((a) => a.play()); window.__frozen = false; });
    }
    const left = PAUSE - (Date.now() - tapAt);
    if (left > 0) await page.waitForTimeout(left);
    return shots;
  };
  const frames = {};
  frames.A = await tapWithFrames(A, '1-place-A', [120, 260]); // mid-wave captures; the wave takes 250-400 ms
  await page.waitForTimeout(PAUSE);
  mark('settled: A lit down column 0, row 0 stops at brick');
  if (withFrames) await page.screenshot({ path: `${FRAMES}/${name}-1-place-A-settled.png` });
  frames.B = await tapWithFrames(B, '2-place-B-overlap', [120, 260]);
  await page.waitForTimeout(PAUSE);
  mark('settled: A and B overlap at (3,0)');
  if (withFrames) await page.screenshot({ path: `${FRAMES}/${name}-2-place-B-settled.png` });
  frames.removeA = await tapWithFrames(A, '3-remove-A', [120, 260]);
  await page.waitForTimeout(PAUSE);
  mark('settled: dark only where B does not reach; (3,0) stays lit');
  if (withFrames) await page.screenshot({ path: `${FRAMES}/${name}-3-remove-A-settled.png` });
  frames.C = await tapWithFrames(C, '4-conflict-C', [120, 260]);
  await page.waitForTimeout(PAUSE);
  mark('conflict held (curtain twitch, silhouette, sill marks)');
  if (withFrames) await page.screenshot({ path: `${FRAMES}/${name}-4-conflict-settled.png` });
  frames.removeC = await tapWithFrames(C, '5-remove-C', [120, 260]);
  await page.waitForTimeout(PAUSE);
  mark('marks cleared');
  if (withFrames) await page.screenshot({ path: `${FRAMES}/${name}-5-remove-C-settled.png` });
  await page.waitForTimeout(PAUSE);
  mark('end');
  const total = Date.now() - t0;
  const video = page.video();
  await ctx.close();
  let final = null;
  if (video) {
    final = `${OUT}/porchlight-reference-${name}.webm`;
    await video.saveAs(final);
    rmSync(`${OUT}/.tmp-${name}`, { recursive: true, force: true });
  }
  writeFileSync(`${OUT}/timeline-${name}${withFrames ? '-frames' : ''}.json`, JSON.stringify({ wall_clock_ms: total, timeline, frames }, null, 1));
  return { final, total };
}

const browser = await chromium.launch();
const out = [];
const desk = { browser, viewport: { width: 1440, height: 900 }, touch: false };
const mob = { browser, viewport: { width: 390, height: 844 }, touch: true };
const mouse = async (page, x, y) => { await page.mouse.move(x, y); await page.waitForTimeout(150); await page.mouse.click(x, y); };
const touch = async (page, x, y) => { await page.touchscreen.tap(x, y); };
for (const frames of [false, true]) {
  out.push(await run('desktop-1440x900', desk, mouse, frames));
  out.push(await run('mobile-390x844-touch', mob, touch, frames));
}
await browser.close();
console.log(out);
