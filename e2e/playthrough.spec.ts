import { expect, test, type Page } from '@playwright/test';
import { LAUNCH_SET } from '../src/missing-reel/cases/index';

const SHARE_RE = /^The Missing Reel · [a-z0-9-]+ · \d+ cuts?( · discovery found)?$/;

async function slotNames(page: Page): Promise<string[]> {
  return page.locator('.slot .frame-body .stamp-name').allTextContents();
}

for (const c of LAUNCH_SET) {
  test.describe(`playthrough ${c.caseId}`, () => {
    test('entry, start, wrong cut, solve, reveal, share', async ({ page, context }) => {
      page.setDefaultTimeout(8000);
      await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => undefined);
      await page.goto(`/missing-reel.html?case=${c.caseId}`);

      // Entry_Screen: title, no Stamp, strip inert.
      const entry = page.locator('#reel-entry');
      await expect(entry).toBeVisible();
      await expect(entry.getByRole('heading', { name: 'The Missing Reel' })).toBeVisible();
      await expect(entry.locator('.stamp-glyph, .stamp-name')).toHaveCount(0);
      const entryText = (await entry.textContent()) ?? '';
      for (const s of Object.values(c.stamps)) expect(entryText).not.toContain(s.spokenName);
      await expect(page.locator('#reel-dock')).toBeHidden();
      for (const b of await page.locator('.slot .frame-body').all()) await expect(b).toBeDisabled();
      await expect(page.locator('.lever')).toBeDisabled();

      // Enter, then Start.
      await entry.getByRole('button', { name: 'Enter' }).click();
      await expect(page.locator('#reel-intro')).toBeVisible();
      await expect(page.locator('#reel-dock')).toBeHidden();
      await page.locator('#reel-intro').getByRole('button', { name: 'Start' }).click();
      await expect(page.locator('#reel-dock')).toBeVisible();
      await expect(page.locator('.lever')).toBeEnabled();

      const name = (f: string): string => c.stamps[f]!.spokenName;
      expect(await slotNames(page)).toEqual(c.initialShuffle.map(name));

      // Wrong cut: the starting order is not the solution.
      await page.locator('.lever').click();
      const feedback = page.locator('#reel-feedback');
      await expect(feedback).toBeVisible();
      await expect(feedback.locator('.feedback-text')).not.toBeEmpty();
      const compare = feedback.locator('.compare-button');
      expect(await compare.count()).toBe(2);
      await expect(page.locator('.frame-body.is-cited')).toHaveCount(2);
      await compare.first().click(); // Compare_Control previews the cited frame
      await expect(page.locator('#reel-result')).toBeHidden();

      // Reorder to the solution through the UI: select a frame, then step it left.
      for (let target = 0; target < 4; target++) {
        const want = name(c.solution[target]!);
        let at = (await slotNames(page)).indexOf(want);
        expect(at).toBeGreaterThanOrEqual(target);
        if (at === target) continue;
        await page.locator('.slot .frame-body').nth(at).click();
        while (at > target) {
          await page.locator('.ctl.step').first().click();
          at--;
          expect((await slotNames(page))[at]).toBe(want);
        }
      }
      expect(await slotNames(page)).toEqual(c.solution.map(name));

      // Pull the lever: reveal, then the result view (fallback presenter is accepted when WebGL is absent).
      await page.locator('.lever').click();
      const result = page.locator('#reel-result');
      await expect(result.getByRole('heading', { name: c.title })).toBeVisible({ timeout: 45_000 });
      await expect(result.locator('.result-count')).toHaveText('Solved in 2 submitted cuts.');
      await expect(page.locator('.lever')).toBeDisabled();

      await expect(result.getByRole('button', {name: 'Play the other reel'})).toBeVisible();

      // Share text.
      await result.getByRole('button', { name: 'Copy result' }).click();
      const fallback = result.locator('.share-fallback');
      const copied = result.locator('.copy-status');
      await expect(fallback.or(copied.filter({ hasText: 'Copied.' }))).toBeVisible();
      const text = (await fallback.count())
        ? await fallback.inputValue()
        : await page.evaluate(() => navigator.clipboard.readText());
      expect(text).toMatch(SHARE_RE);
      expect(text).toBe(`The Missing Reel · ${c.caseId} · 2 cuts`);
    });
  });
}

test('a new player can try the ticket pair, compare a real photo and move it', async ({ page }) => {
  await page.goto('/missing-reel.html?case=lobby-leak');
  await page.locator('#reel-entry .primary').click();
  const sample = page.locator('.ticket-example');
  await sample.getByRole('button', { name: 'Photo of a torn ticket' }).click();
  await expect(sample.getByRole('status')).toContainText('Try the unbroken ticket');
  await sample.getByRole('button', { name: 'Photo of a whole ticket' }).click();
  await expect(sample.getByRole('status')).toContainText('Whole → torn');
  await page.locator('#reel-intro .primary').click();
  const guidance = page.locator('.bench-instruction');
  await expect(guidance).toContainText('Tap Comet');
  const comet = page.locator('.frame-body').filter({ hasText: 'Comet' });
  await comet.click();
  await expect(guidance).toContainText('Move Comet left or right');
  await page.locator('.step').first().click();
  await expect(page.locator('.stamp-name').nth(2)).toHaveText('Comet');
  await expect(guidance).toContainText('Check order');
  await page.locator('.undo').click();
  await expect(page.locator('.stamp-name').nth(3)).toHaveText('Comet');
  await page.reload();
  await page.locator('#reel-entry .primary').click();
  await expect(page.locator('#reel-intro')).toBeVisible();
  await expect(sample).toHaveCount(0);
});
