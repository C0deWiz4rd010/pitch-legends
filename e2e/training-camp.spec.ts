import { expect, Page, test } from '@playwright/test';
import type { GameState } from '../src/app/models/game.model';
import { readStore, resetStorage } from './storage';

async function openTraining(page: Page): Promise<void> {
  await page.goto('/');
  await resetStorage(page);
  await page.reload();
  await page.getByPlaceholder('Alex Stone').fill('Camp Tester');
  await page.getByPlaceholder('Harbour City').fill('Camp United');
  await page.getByPlaceholder('HBC').fill('CPU');
  await page.locator('button').filter({ hasText: /start|karriere|begin/i }).first().click();
  await page.goto('/training');
  await expect(page.locator('.training-workspace')).toBeVisible();
}

test('weekly plan can be drafted and executed as one operation', { tag: '@cross' }, async ({ page }) => {
  await openTraining(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('.program-action button').click();
  await expect(page.locator('.session-card').filter({ hasText: /abschluss|finishing/i })).toBeVisible();
  await page.locator('.target-player:not([disabled])').first().click();
  const execute = page.locator('.execute-button');
  await expect(execute).toBeEnabled();
  await execute.click();
  await expect(page.locator('.training-feedback')).toContainText(/erfolgreich|successfully/i);
  await expect(page.locator('.session-card.completed')).toHaveCount(1);
});

test('training panels stay viewport-bound and switch cleanly on mobile', { tag: '@cross' }, async ({ page }) => {
  await openTraining(page);
  for (const viewport of [{ width: 1440, height: 900 }, { width: 1024, height: 768 }, { width: 844, height: 390 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    expect(await page.evaluate(() => ({
      horizontal: document.documentElement.scrollWidth > innerWidth,
      vertical: document.documentElement.scrollHeight > innerHeight,
      contentBottom: Math.round(document.querySelector('main.content')!.getBoundingClientRect().bottom),
    }))).toEqual({ horizontal: false, vertical: false, contentBottom: viewport.height });
  }
  await page.locator('.training-mobile-tabs button').filter({ hasText: /programme|programs/i }).click();
  await expect(page.locator('.program-library')).toBeVisible();
  await expect(page.locator('.week-schedule')).toBeHidden();
  await page.locator('.training-mobile-tabs button').filter({ hasText: /wochenplan|schedule/i }).click();
  await expect(page.locator('.week-schedule')).toBeVisible();
  await expect(page.locator('.mobile-execute')).toBeInViewport();
});

test('an optional practice grade updates the forecast and only settles when the plan runs', async ({ page }) => {
  await openTraining(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('.program-action button').click();
  const start = page.getByRole('button', { name: /praxisdrill spielen|play practice drill/i });
  await expect(start).toBeDisabled();
  await page.locator('.target-player:not([disabled])').first().click();
  const expectedXp = page.locator('.forecast-grid > div').first().locator('b');
  const automaticXp = await expectedXp.textContent();
  const career = () => readStore<GameState>(page, 'pitch-legends:save:v6');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.training-mobile-tabs button').filter({ hasText: /wochenplan|schedule/i }).click();
  await start.click();
  const dialog = page.getByRole('dialog', { name: /abschlussübung|finishing practice/i });
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(start).toBeFocused();

  async function completePractice(): Promise<void> {
    await start.click();
    for (let round = 1; round <= 6; round++) {
      await expect(dialog.getByText(new RegExp('^Situation ' + round + '/6$'))).toBeVisible();
      await dialog.getByRole('button', { name: /freie ecke|falschen fuß|freie bahn zum langen eck|open corner|wrong-footed|clear lane/i }).click();
      await expect(dialog.getByRole('status')).toHaveText(/richtig|correct/i);
      await dialog.getByRole('button', { name: /weiter|next|auswertung|see result/i }).click();
    }
    await expect(dialog.getByRole('status')).toHaveText(/6\/6.*[SA]$/);
    await dialog.getByRole('button', { name: /ergebnis übernehmen|apply result/i }).click();
  }

  await completePractice();
  await expect(page.locator('.practice-actions')).toContainText(/S · \+20 %/);
  await expect(expectedXp).not.toHaveText(automaticXp!);
  expect((await career())?.trainingWeek.slotsUsed).toBe(0);

  await page.locator('.session-options select').selectOption('light');
  await expect(page.locator('.practice-actions')).not.toContainText(/note|grade/i);
  await completePractice();
  await page.locator('.mobile-execute button').click();
  await expect.poll(async () => (await career())?.trainingWeek.slotsUsed).toBe(1);
  expect((await career())?.trainingWeek.completedSessions[0].plan.practiceScore).toBe(6);
  await expect(page.locator('.session-card.completed')).toContainText(/note S|grade S/i);
});
