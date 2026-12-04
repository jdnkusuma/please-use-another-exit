// Task 10.6: sound-off recording + Visitor_Pose / Lit_Unfinished_State stills, all reached by real clicks.
// Needs a built app served at PROBE_URL (default http://localhost:4173: `npx vite build && npx vite preview --port 4173`).
// Writes .kiro/specs/porchlight-three-knocks/evidence/{recording,screenshots}/ and captures.json (DOM facts at capture time).
import { chromium } from '@playwright/test';
import { mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';

const BASE = process.env.PROBE_URL ?? 'http://localhost:4173';
const OUT = '.kiro/specs/porchlight-three-knocks/evidence';
mkdirSync(`${OUT}/recording`, { recursive: true });
mkdirSync(`${OUT}/screenshots`, { recursive: true });
rmSync(`${OUT}/recording/.tmp`, { recursive: true, force: true });

const SEED = [3, 0]; // legal Candle
const BAD = [3, 2]; // sees SEED along row 3 and sits beside the Zero_Plate: rejected placement
const LIT = [[0, 2], [1, 3], [2, 1], [2, 4]]; // with SEED: the five Candles of the fully-lit state (Req 22.21)
const ESCAPE = [[0, 2], [1, 3], [2, 1], [2, 4], [3, 0]]; // then Snuff (0,2) and place (0,4)
const SIZES = [[320, 568], [1440, 900]];
const captures = [];

const browser = await chromium.launch();
const win = (p, [r, c]) => p.locator(`.win-btn[data-r="${r}"][data-c="${c}"]`);
async function open(w, h, video) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: h }, deviceScaleFactor: 1,
    ...(video ? { recordVideo: { dir: `${OUT}/recording/.tmp`, size: { width: w, height: h } } } : {}),
  });
  await ctx.addInitScript(() => localStorage.setItem('porchlight.muted', '1'));
  const p = await ctx.newPage();
  await p.goto(`${BASE}/?board=recovery`);
  await p.waitForSelector('.win-btn');
  await p.waitForTimeout(1200);
  return { ctx, p };
}
async function facts(p) {
  return p.evaluate(() => {
    const root = document.getElementById('porchlight-root');
    const txt = (s) => { const e = document.querySelector(s); return e ? (e.textContent ?? '').trim() : null; };
    const res = document.querySelector('.result-text');
    const vis = res && res.getBoundingClientRect().width > 0 && getComputedStyle(res).visibility !== 'hidden';
    return {
      pose: document.querySelector('[data-pose]')?.getAttribute('data-pose') ?? null,
      attempt: root?.dataset.attempt ?? null,
      outcome: root?.dataset.outcome ?? null,
      phase: root?.dataset.phase ?? null,
      readout: txt('.readout'),
      doorMarksSpent: document.querySelectorAll('.door-mark.spent').length,
      resultTextVisible: !!vis,
      resultText: vis ? (res.textContent ?? '').trim() : null,
      candles: document.querySelectorAll('.win[data-state="candle"]').length,
    };
  });
}
async function shot(p, file, label, w, h) {
  await p.screenshot({ path: `${OUT}/${file}` });
  captures.push({ file, label, viewport: `${w}x${h}`, ...(await facts(p)) });
}
const settle = (p, ms = 2600) => p.waitForTimeout(ms);

// ---- Recording (1440x900, sound off): first Candle, rejected placement, second Knock, Lit_Unfinished_State
{
  const [w, h] = SIZES[1];
  const { ctx, p } = await open(w, h, true);
  const rec = [];
  const note = async (step) => rec.push({ step, ...(await facts(p)) });
  await note('start');
  await win(p, SEED).click(); await settle(p, 1500); await note('first Candle');
  await win(p, BAD).click(); await settle(p); await note('rejected placement (Knock 1)');
  await win(p, BAD).click(); await settle(p); await note('rejected placement (second Knock)');
  for (const c of LIT) { await win(p, c).click(); await p.waitForTimeout(1200); }
  await settle(p, 2500); await note('Lit_Unfinished_State');
  await p.screenshot({ path: `${OUT}/recording/last-frame-lit-unfinished-1440x900.png` });
  await ctx.close();
  const f = readdirSync(`${OUT}/recording/.tmp`)[0];
  renameSync(`${OUT}/recording/.tmp/${f}`, `${OUT}/recording/first-candle-to-second-knock-sound-off.webm`);
  rmSync(`${OUT}/recording/.tmp`, { recursive: true });
  captures.push({ file: 'recording/first-candle-to-second-knock-sound-off.webm', label: 'recording steps', steps: rec });
}

for (const [w, h] of SIZES) {
  const sz = `${w}x${h}`;
  // quiet -> shoes -> gate -> glass -> inside, one run
  {
    const { ctx, p } = await open(w, h, false);
    await shot(p, `screenshots/pose-quiet-${sz}.png`, 'pose-quiet: fresh run, no Candle', w, h);
    await win(p, SEED).click(); await settle(p, 1500);
    await shot(p, `screenshots/pose-shoes-${sz}.png`, 'pose-shoes: attempt 1, one Candle', w, h);
    await win(p, BAD).click(); await settle(p);
    await shot(p, `screenshots/pose-gate-${sz}.png`, 'pose-gate: after one rejected placement', w, h);
    await win(p, BAD).click(); await settle(p);
    await shot(p, `screenshots/pose-glass-${sz}.png`, 'pose-glass: after second Knock', w, h);
    await win(p, BAD).click();
    await p.waitForSelector('.result-text', { state: 'visible', timeout: 15000 }).catch(() => {});
    await settle(p, 1500);
    await shot(p, `screenshots/pose-inside-${sz}.png`, 'pose-inside: third Knock, night lost', w, h);
    await ctx.close();
  }
  // locked-out: escape via one Snuff
  {
    const { ctx, p } = await open(w, h, false);
    for (const c of ESCAPE) { await win(p, c).click(); await p.waitForTimeout(500); }
    await win(p, [0, 2]).click();
    await p.locator('[data-snuff-control]').click();
    await p.waitForTimeout(1500);
    await win(p, [0, 4]).click();
    await p.waitForSelector('.result-text', { state: 'visible', timeout: 20000 }).catch(() => {});
    await settle(p, 1500);
    await shot(p, `screenshots/pose-locked-out-${sz}.png`, 'pose-locked-out: escaped 2/3', w, h);
    await ctx.close();
  }
  // Lit_Unfinished_State
  {
    const { ctx, p } = await open(w, h, false);
    for (const c of [SEED, ...LIT]) { await win(p, c).click(); await p.waitForTimeout(500); }
    await settle(p, 2000);
    await shot(p, `screenshots/lit-unfinished-${sz}.png`, 'Lit_Unfinished_State at attempt 1', w, h);
    await ctx.close();
  }
}
await browser.close();
writeFileSync(`${OUT}/captures.json`, JSON.stringify(captures, null, 2));
console.log('captures', captures.length);
