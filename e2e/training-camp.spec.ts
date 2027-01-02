import { expect, Page, test } from '@playwright/test';
import { createNewGame } from '../src/app/data/generators';
import type { MetaState } from '../src/app/models/meta.model';
import type { GameState } from '../src/app/models/game.model';
import { readStore, resetStorage, seedStore } from './storage';

async function openTraining(page: Page): Promise<void> {
  await page.goto('/');
  await resetStorage(page);
  await page.reload();
  await page.getByRole('button', { name: 'Verein gründen' }).click();
  await page.getByPlaceholder('Alex Stone').fill('Camp Tester');
  await page.getByPlaceholder('Harbour City').fill('Camp United');
  await page.getByLabel(/Kürzel/).fill('CPU');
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

  await page.locator('.session-options').getByRole('button', { name: /^(leicht|light)$/i }).click();
  await expect(page.locator('.practice-actions')).not.toContainText(/note|grade/i);
  await completePractice();
  await page.locator('.mobile-execute button').click();
  await expect.poll(async () => (await career())?.trainingWeek.slotsUsed).toBe(1);
  expect((await career())?.trainingWeek.completedSessions[0].plan.practiceScore).toBe(6);
  await expect(page.locator('.session-card.completed')).toContainText(/note S|grade S/i);
});

test('manual career saving keeps training and a match in sync with the profile', async ({ page }) => {
  test.setTimeout(90_000);
  page.setDefaultTimeout(15_000);
  const careerKey = 'pitch-legends:save:v6';
  const metaKey = 'pitch-legends:meta:v1';
  const game = createNewGame({ managerName: 'Manual Save QA', clubName: 'Continuity FC', seed: 3107 });
  game.settings.autoSave = false;
  await page.goto('/');
  await resetStorage(page);
  await seedStore(page, careerKey, game);
  await page.goto('/training');
  const train = async () => {
    await page.locator('.program-action button').click();
    await page.locator('.target-player:not([disabled])').first().click();
    await page.locator('.execute-button').click();
    await expect(page.locator('.session-card.completed')).toHaveCount(1);
  };

  await train();
  await page.reload();
  await expect(page.locator('.training-workspace')).toBeVisible();
  await expect(page.locator('.session-card.completed')).toHaveCount(0);
  expect((await readStore<MetaState>(page, metaKey))?.counters['trainings'] ?? 0).toBe(0);

  await train();
  await page.locator('nav a[href="/match"]').first().click();
  await page.getByRole('button', { name: 'Sim', exact: true }).click();
  await page.getByRole('button', { name: /anpfiff|kick off/i }).click();
  await expect(page.locator('.report-tabs')).toBeVisible({ timeout: 45_000 });
  await page.getByRole('button', { name: /karriere fortsetzen|continue career/i }).click();
  await expect(page.getByTestId('career')).toBeVisible({ timeout: 20_000 });
  const unsaved = await readStore<GameState>(page, careerKey);
  expect(unsaved?.results).toHaveLength(0);
  expect((await readStore<MetaState>(page, metaKey))?.counters['matches'] ?? 0).toBe(0);
  await page.locator('nav a[href="/settings"]').first().click();
  await page.getByRole('button', { name: /jetzt speichern|save now/i }).click();
  await expect.poll(async () => (await readStore<GameState>(page, careerKey))?.results.length).toBe(1);
  await page.reload();
  const profile = await readStore<MetaState>(page, metaKey);
  expect(profile?.counters['trainings']).toBe(1);
  expect(profile?.counters['matches']).toBe(1);
});
