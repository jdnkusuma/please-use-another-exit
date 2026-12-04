// Task 10.6: sound-off recording (porchlight.muted=1) + Visitor_Pose / Lit_Unfinished_State stills.
// Needs the built app at PROBE_URL (default http://localhost:4173).
import { chromium } from '@playwright/test';
import { mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
const BASE = process.env.PROBE_URL ?? 'http://localhost:4173';
const OUT = '.kiro/specs/porchlight-three-knocks/evidence';
mkdirSync(`${OUT}/recording`, { recursive: true });
mkdirSync(`${OUT}/screenshots`, { recursive: true });
const POSES = ['pose-quiet', 'pose-shoes', 'pose-gate', 'pose-glass', 'pose-inside', 'pose-locked-out'];
const SCRIPT = [[0, 2], [1, 3], [2, 1], [2, 4]]; // remaining Recovery script cells; (3,0) is placed first
const browser = await chromium.launch();
const win = (p, [r, c]) => p.locator(`.win-btn[data-r="${r}"][data-c="${c}"]`);
async function ctxFor(w, h, video) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1,
    ...(video ? { recordVideo: { dir: `${OUT}/recording/.tmp`, size: { width: w, height: h } } } : {}) });
  await ctx.addInitScript(() => localStorage.setItem('porchlight.muted', '1'));
  return ctx;
}
// Recording at 1440x900
{
  const ctx = await ctxFor(1440, 900, true);
  const p = await ctx.newPage();
  await p.goto(`${BASE}/?board=recovery`);
  await p.waitForSelector('.win-btn');
  await p.waitForTimeout(1500);
  await p.locator('#porchlight-root').click({ position: { x: 1, y: 1 } }).catch(() => {});
  const shotSt = async (n) => (await p.locator('#porchlight-root').getAttribute('data-attempt'));
  await win(p, [3, 0]).click(); await p.waitForTimeout(1500);       // first Candle
  await win(p, [3, 2]).click(); await p.waitForTimeout(3000);       // rejected placement -> Knock 1
  await win(p, [3, 2]).click(); await p.waitForTimeout(3000);       // rejected again -> Knock 2
  console.log('attempt', await shotSt());
  for (const c of SCRIPT) { await win(p, c).click(); await p.waitForTimeout(1200); } // Lit_Unfinished_State
  await p.waitForTimeout(2500);
  await p.screenshot({ path: `${OUT}/recording/last-frame-lit-unfinished-1440x900.png` });
  await ctx.close();
  const f = readdirSync(`${OUT}/recording/.tmp`)[0];
  renameSync(`${OUT}/recording/.tmp/${f}`, `${OUT}/recording/first-candle-to-second-knock-sound-off.webm`);
  rmSync(`${OUT}/recording/.tmp`, { recursive: true });
}
for (const [w, h] of [[320, 568], [1440, 900]]) {
  const ctx = await ctxFor(w, h, false);
  const p = await ctx.newPage();
  await p.goto(`${BASE}/?board=recovery&review=1`);
  await p.waitForSelector('.win-btn');
  for (const pose of POSES) {
    await p.evaluate((x) => { const s = document.querySelector('.street-scene'); s.setAttribute('data-instant', ''); s.setAttribute('data-pose', x); }, pose);
    await p.waitForTimeout(500);
    await p.screenshot({ path: `${OUT}/screenshots/${pose}-${w}x${h}.png` });
  }
  // organic Lit_Unfinished_State
  await p.goto(`${BASE}/?board=recovery`);
  await p.waitForSelector('.win-btn');
  for (const c of [[3, 0], ...SCRIPT]) { await win(p, c).click(); await p.waitForTimeout(400); }
  await p.waitForTimeout(1500);
  console.log(w, await p.locator('#porchlight-root').getAttribute('data-pose').catch(() => ''), await p.locator('.street-scene').getAttribute('data-pose'));
  await p.screenshot({ path: `${OUT}/screenshots/lit-unfinished-${w}x${h}.png` });
  await ctx.close();
}
await browser.close();
