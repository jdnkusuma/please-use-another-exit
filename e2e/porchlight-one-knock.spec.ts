import { expect, test, type Page } from '@playwright/test';
// Task 9.9: one Knock per Gesture. Real pointer, touch and key input only.
// Requirements 5.6, 6.9, 6.10, 6.12, 22.5, 22.6.
//
// Recovery_Board `...../....3/..1../...../..0..`. With a Candle on (3,0), a Candle on (3,2):
//   - sees (3,0) along row 3            -> Conflict
//   - is beside the Zero_Plate (4,2)    -> Overfilled_Plate
// so one placement breaks two rules.
const BASE: readonly [number, number] = [3, 0];
const BAD: readonly [number, number] = [3, 2];

const win = (page: Page, [r, c]: readonly [number, number]) => page.locator(`.win-btn[data-r="${r}"][data-c="${c}"]`);
const root = (page: Page) => page.locator('#porchlight-root');
const spentMarks = (page: Page) => page.locator('.door-mark[data-state="spent"]');
const candles = (page: Page) => page.locator('.win[data-state="candle"]');

/** Open the Recovery_Board with one legal Candle on BASE and attempt 1 intact. */
async function setup(page: Page, tap = false) {
  await page.goto('/?board=recovery');
  await expect(root(page)).toHaveAttribute('data-attempt', '1');
  if (tap) await win(page, BASE).tap();
  else await win(page, BASE).click();
  await expect(candles(page)).toHaveCount(1);
  await expect(root(page)).toHaveAttribute('data-attempt', '1');
}

/** The rejected placement lands one Knock: attempt 2, one spent mark, board restored. And it stays one. */
async function expectExactlyOneKnock(page: Page) {
  await expect(root(page)).toHaveAttribute('data-attempt', '2', { timeout: 5000 });
  await expect(root(page)).toHaveAttribute('data-outcome', 'playing');
  await expect(spentMarks(page)).toHaveCount(1);
  await expect(candles(page)).toHaveCount(1); // the rejected Candle is gone, BASE stays
  await expect(win(page, BAD)).not.toHaveAttribute('data-state', 'candle');
  // Let the contradiction display and the 300 ms Knock guard run out: no late second Knock.
  await page.waitForTimeout(1800);
  await expect(root(page)).toHaveAttribute('data-attempt', '2');
  await expect(root(page)).toHaveAttribute('data-outcome', 'playing');
  await expect(spentMarks(page)).toHaveCount(1);
  await expect(candles(page)).toHaveCount(1);
}

test.describe('one Knock per Gesture (Requirements 6.9, 6.10, 6.12, 22.5)', () => {
  test('rapid double tap on one Window spends at most one attempt', async ({ page }) => {
    await setup(page);
    await win(page, BAD).dblclick({ delay: 20 });
    await expectExactlyOneKnock(page);
  });

  test('two quick separate clicks on the same Window spend at most one attempt', async ({ page }) => {
    await setup(page);
    await win(page, BAD).click();
    await win(page, BAD).click();
    await expectExactlyOneKnock(page);
  });

  test('a repeated Enter key spends at most one attempt', async ({ page }) => {
    await setup(page);
    await win(page, BAD).focus();
    await page.keyboard.down('Enter');
    for (let i = 0; i < 5; i++) await page.keyboard.down('Enter'); // auto-repeat: repeat=true
    await page.keyboard.up('Enter');
    await expectExactlyOneKnock(page);
  });

  test('a mouse pointer event followed by its synthesized click spends one attempt', async ({ page }) => {
    await setup(page);
    // Record that the real click really produced pointerdown then click on the same target.
    await page.evaluate(() => {
      const w = window as unknown as { __seq: string[] };
      w.__seq = [];
      for (const t of ['pointerdown', 'click'])
        document.addEventListener(t, (e) => w.__seq.push(`${e.type}:${(e.target as HTMLElement).closest('.win-btn') ? 'win' : 'other'}`), true);
    });
    await win(page, BAD).click();
    expect(await page.evaluate(() => (window as unknown as { __seq: string[] }).__seq)).toEqual(['pointerdown:win', 'click:win']);
    await expectExactlyOneKnock(page);
  });
});

test.describe('touch: pointer event then synthesized click', () => {
  test.use({ hasTouch: true });

  test('one tap spends one attempt', async ({ page }) => {
    await setup(page, true);
    await win(page, BAD).tap();
    await expectExactlyOneKnock(page);
  });

  test('a double tap spends at most one attempt', async ({ page }) => {
    await setup(page, true);
    await win(page, BAD).tap();
    await win(page, BAD).tap();
    await expectExactlyOneKnock(page);
  });
});

test.describe('one placement that breaks two rules (Requirements 5.6, 22.6)', () => {
  test('Conflict and Overfilled_Plate together cause exactly one Knock', async ({ page }) => {
    await setup(page);
    await win(page, BAD).click();
    // Both causes show together during the contradiction display.
    await expect(page.locator('.cause-fx')).toHaveCount(1, { timeout: 3000 });
    await expectExactlyOneKnock(page);
  });
});
