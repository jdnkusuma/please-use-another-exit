# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: layout.spec.ts >> layout lobby-leak >> controls meet size, gap, dock and overflow limits in every state; rotation preserves state
- Location: e2e/layout.spec.ts:121:5

# Error details

```
TimeoutError: locator.click: Timeout 8000ms exceeded.
Call log:
  - waiting for locator('#reel-entry').getByRole('button', { name: 'Enter' })

```

# Page snapshot

```yaml
- main [ref=e2]:
  - region "Enter the game" [ref=e5]:
    - generic [ref=e6]: Orpheum Picture House
    - heading "The Missing Reel" [level=1] [ref=e7]
    - paragraph [ref=e8]: Four photos from one night are out of order. Put them in time order, oldest on the left, to see what the camera missed.
    - button "Enter" [active] [ref=e9] [cursor=pointer]
```

# Test source

```ts
  27  | 
  28  | /** Every visible, unoccluded interactive control (plus the Grip, which is a pointer hit area). */
  29  | async function controls(page: Page): Promise<Box[]> {
  30  |   return page.evaluate(() => {
  31  |     const sel = 'button, textarea, input, select, a[href], [role="button"], .grip';
  32  |     const out: Box[] = [];
  33  |     for (const el of Array.from(document.querySelectorAll<HTMLElement>(sel))) {
  34  |       if (el.closest('.sr-only')) continue;
  35  |       const r = el.getBoundingClientRect();
  36  |       if (r.width === 0 || r.height === 0) continue;
  37  |       const cs = getComputedStyle(el);
  38  |       if (cs.visibility === 'hidden' || cs.display === 'none') continue;
  39  |       const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  40  |       if (!top || !(el === top || el.contains(top) || top.contains(el))) continue; // covered by an overlay
  41  |       const label = `${el.tagName.toLowerCase()}.${el.className.toString().trim().split(/\s+/).join('.')}` +
  42  |         `"${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 24)}"`;
  43  |       out.push({ label, left: r.left, top: r.top, right: r.right, bottom: r.bottom, w: r.width, h: r.height });
  44  |     }
  45  |     return out;
  46  |   });
  47  | }
  48  | 
  49  | /** Returns human-readable violations for size, spacing and on-screen position. */
  50  | function violations(boxes: Box[], vp: { width: number; height: number }): string[] {
  51  |   const bad: string[] = [];
  52  |   for (const b of boxes) {
  53  |     if (b.w < MIN_HIT - EPS || b.h < MIN_HIT - EPS) bad.push(`size ${b.w.toFixed(1)}x${b.h.toFixed(1)} < 44: ${b.label}`);
  54  |     if (b.left < -EPS || b.top < -EPS || b.right > vp.width + EPS || b.bottom > vp.height + EPS) {
  55  |       bad.push(`off-screen (${b.left.toFixed(0)},${b.top.toFixed(0)},${b.right.toFixed(0)},${b.bottom.toFixed(0)}): ${b.label}`);
  56  |     }
  57  |   }
  58  |   for (let i = 0; i < boxes.length; i++) {
  59  |     for (let j = i + 1; j < boxes.length; j++) {
  60  |       const a = boxes[i]!, b = boxes[j]!;
  61  |       const gap = Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom);
  62  |       if (gap < MIN_GAP - EPS) bad.push(`gap ${gap.toFixed(1)} < 8 between ${a.label} and ${b.label}`);
  63  |     }
  64  |   }
  65  |   return bad;
  66  | }
  67  | 
  68  | async function expectLayout(page: Page, state: string): Promise<Box[]> {
  69  |   const vp = page.viewportSize()!;
  70  |   const boxes = await controls(page);
  71  |   expect(boxes.length, `${state}: found controls`).toBeGreaterThan(0);
  72  |   expect(violations(boxes, vp), `${state}: control size, gap, bounds`).toEqual([]);
  73  |   const overflow = await page.evaluate(() => ({
  74  |     sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight,
  75  |     iw: window.innerWidth, ih: window.innerHeight,
  76  |     bw: document.body.scrollWidth, bh: document.body.scrollHeight,
  77  |   }));
  78  |   expect(overflow.sw, `${state}: horizontal overflow`).toBeLessThanOrEqual(overflow.iw);
  79  |   expect(overflow.sh, `${state}: vertical overflow`).toBeLessThanOrEqual(overflow.ih);
  80  |   expect(overflow.bw, `${state}: body horizontal overflow`).toBeLessThanOrEqual(overflow.iw);
  81  |   expect(overflow.bh, `${state}: body vertical overflow`).toBeLessThanOrEqual(overflow.ih);
  82  |   return boxes;
  83  | }
  84  | 
  85  | async function enterAndStart(page: Page, caseId: string): Promise<void> {
  86  |   await page.goto(`/missing-reel.html?case=${caseId}`);
  87  |   await page.locator('#reel-entry').getByRole('button', { name: 'Enter' }).click();
  88  |   await page.locator('#reel-intro').getByRole('button', { name: 'Start' }).click();
  89  |   await expect(page.locator('#reel-dock')).toBeVisible();
  90  | }
  91  | 
  92  | const slotNames = (page: Page): Promise<string[]> => page.locator('.slot .frame-body .stamp-name').allTextContents();
  93  | 
  94  | /** Reorders to the solution with select + Step buttons (no lever pull). */
  95  | async function solveViaUi(page: Page, c: (typeof LAUNCH_SET)[number]): Promise<void> {
  96  |   const name = (f: string): string => c.stamps[f]!.spokenName;
  97  |   for (let target = 0; target < 4; target++) {
  98  |     const want = name(c.solution[target]!);
  99  |     let at = (await slotNames(page)).indexOf(want);
  100 |     if (at === target) continue;
  101 |     await page.locator('.slot .frame-body').nth(at).click();
  102 |     while (at > target) {
  103 |       await page.locator('.ctl.step').first().click();
  104 |       at--;
  105 |     }
  106 |   }
  107 | }
  108 | 
  109 | async function state(page: Page): Promise<{ cut: string[]; selected: number; feedback: string; cited: number; compare: string[] }> {
  110 |   return {
  111 |     cut: await slotNames(page),
  112 |     selected: await page.locator('.slot .frame-body').evaluateAll((els) => els.findIndex((e) => e.getAttribute('aria-pressed') === 'true')),
  113 |     feedback: (await page.locator('#reel-feedback .feedback-text').textContent()) ?? '',
  114 |     cited: await page.locator('.frame-body.is-cited').count(),
  115 |     compare: await page.locator('#reel-feedback .compare-button').allTextContents(),
  116 |   };
  117 | }
  118 | 
  119 | for (const c of LAUNCH_SET) {
  120 |   test.describe(`layout ${c.caseId}`, () => {
  121 |     test('controls meet size, gap, dock and overflow limits in every state; rotation preserves state', async ({ page }) => {
  122 |       page.setDefaultTimeout(8000);
  123 |       const vp = page.viewportSize()!;
  124 |       await page.goto(`/missing-reel.html?case=${c.caseId}`);
  125 | 
  126 |       await expectLayout(page, 'entry');
> 127 |       await page.locator('#reel-entry').getByRole('button', { name: 'Enter' }).click();
      |                                                                                ^ TimeoutError: locator.click: Timeout 8000ms exceeded.
  128 |       await expectLayout(page, 'intro');
  129 |       await page.locator('#reel-intro').getByRole('button', { name: 'Start' }).click();
  130 |       await expect(page.locator('#reel-dock')).toBeVisible();
  131 | 
  132 |       // Playing: strip, Grips, Move, Steps, Undo, Lever, HUD.
  133 |       const playing = await expectLayout(page, 'playing');
  134 |       const labels = playing.map((b) => b.label).join('\n');
  135 |       expect(playing.filter((b) => b.label.startsWith('button.frame-body')).length).toBe(4);
  136 |       expect(playing.filter((b) => b.label.includes('.grip')).length).toBe(4);
  137 |       expect(labels).toContain('move-toggle');
  138 |       expect(playing.filter((b) => b.label.includes('.step')).length).toBe(2);
  139 |       expect(labels).toContain('.undo');
  140 |       expect(labels).toContain('.lever');
  141 | 
  142 |       // Dock <= 40% of the viewport height (227 px at 320 x 568).
  143 |       const dock = await page.locator('#reel-dock').boundingBox();
  144 |       expect(dock).not.toBeNull();
  145 |       expect(dock!.height, `dock ${dock!.height}px of ${vp.height}px`).toBeLessThanOrEqual(vp.height * 0.4);
  146 |       if (vp.height === 568) expect(dock!.height).toBeLessThanOrEqual(227);
  147 |       test.info().annotations.push({ type: 'dock', description: `${dock!.height}px at ${vp.width}x${vp.height}` });
  148 | 
  149 |       // HUD menus: Cases list and help panel.
  150 |       await page.locator('#reel-hud button', { hasText: 'Cases' }).click();
  151 |       await expectLayout(page, 'cases list open');
  152 |       await page.locator('#reel-hud button', { hasText: 'Cases' }).click();
  153 |       await page.locator('#reel-hud .hud-help').click();
  154 |       await expectLayout(page, 'help open');
  155 |       await page.locator('#reel-hud .hud-help').click();
  156 | 
  157 |       // Wrong cut: feedback plus Compare buttons, and the feedback must not cover the dock.
  158 |       await page.locator('.lever').click();
  159 |       await expect(page.locator('#reel-feedback')).toBeVisible();
  160 |       await expect(page.locator('#reel-feedback .compare-button')).toHaveCount(2);
  161 |       const afterWrong = await expectLayout(page, 'wrong cut with Compare');
  162 |       expect(afterWrong.filter((b) => b.label.includes('compare-button')).length).toBe(2);
  163 |       const fb = await page.locator('#reel-feedback').boundingBox();
  164 |       expect(fb!.y + fb!.height, 'feedback sits above the dock').toBeLessThanOrEqual(dock!.y + 0.5);
  165 |       const hudBox = await page.locator('#reel-hud').boundingBox();
  166 |       expect(fb!.y, 'feedback clear of the HUD').toBeGreaterThanOrEqual(hudBox!.y + hudBox!.height - 0.5);
  167 | 
  168 |       // Rotation keeps Cut, Selected_Frame and feedback (Requirement 7.7).
  169 |       await page.locator('.compare-button').first().click();
  170 |       const before = await state(page);
  171 |       expect(before.feedback).not.toBe('');
  172 |       expect(before.cited).toBe(2);
  173 |       await page.setViewportSize({ width: vp.height, height: vp.width });
  174 |       await page.waitForTimeout(150);
  175 |       expect(await state(page)).toEqual(before);
  176 |       expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  177 |       await page.setViewportSize(vp);
  178 |       await page.waitForTimeout(150);
  179 |       expect(await state(page)).toEqual(before);
  180 |       await expectLayout(page, 'after rotating back');
  181 | 
  182 |       // Solve through the UI, then check the result view and the inspector.
  183 |       await solveViaUi(page, c);
  184 |       await page.locator('.lever').click();
  185 |       const result = page.locator('#reel-result');
  186 |       await expect(result.getByRole('heading', { name: c.title })).toBeVisible({ timeout: 45_000 });
  187 |       await expectLayout(page, 'result');
  188 | 
  189 |       await result.getByRole('button', { name: 'Copy result' }).click();
  190 |       await expect(result.locator('.share-fallback').or(result.locator('.copy-status', { hasText: 'Copied.' }))).toBeVisible();
  191 |       await expectLayout(page, 'result after copy');
  192 | 
  193 |       await result.getByRole('button', { name: 'Play the other reel' }).click();
  194 |       await expect(page.locator('#reel-entry')).toBeVisible();
  195 |       expect(new URL(page.url()).searchParams.get('case')).not.toBe(c.caseId);
  196 |     });
  197 | 
  198 |     test('safe-area padding is declared for the foreground controls', async ({ page }) => {
  199 |       await page.goto(`/missing-reel.html?case=${c.caseId}`);
  200 |       const css = await page.evaluate(() =>
  201 |         Array.from(document.styleSheets).flatMap((s) => Array.from(s.cssRules)).map((r) => r.cssText).join('\n'));
  202 |       for (const side of ['bottom', 'left', 'right']) expect(css).toContain(`env(safe-area-inset-${side}`);
  203 |     });
  204 |   });
  205 | }
  206 | 
  207 | test('projection-booth: glass observation list is the same on the low-quality path as on the standard path', async ({ browser }) => {
  208 |   const lists: Record<'standard' | 'low', Record<string, string[]>> = { standard: {}, low: {} };
  209 |   for (const tier of ['standard', 'low'] as const) {
  210 |     const context = await browser.newContext({ viewport: { width: 320, height: 568 } });
  211 |     const page = await context.newPage();
  212 |     page.setDefaultTimeout(8000);
  213 |     await stubRenderer(page, tier);
  214 |     await enterAndStart(page, 'projection-booth');
  215 |     // Give the lazy three.js import time to init and the quality monitor to latch.
  216 |     await page.waitForTimeout(1500);
  217 |     const names = await slotNames(page);
  218 |     for (let i = 0; i < 4; i++) {
  219 |       await page.locator('.slot .frame-body').nth(i).click();
  220 |       lists[tier][names[i]!] = await page.locator('.fallback-observations li').allTextContents();
  221 |     }
  222 |     await context.close();
  223 |   }
  224 |   const glass = (l: Record<string, string[]>): Record<string, string[]> =>
  225 |     Object.fromEntries(Object.entries(l).map(([k, v]) => [k, v.filter((t) => /housing glass/i.test(t))]));
  226 |   expect(Object.keys(lists.low).length).toBe(4);
  227 |   expect(lists.low).toEqual(lists.standard);
```