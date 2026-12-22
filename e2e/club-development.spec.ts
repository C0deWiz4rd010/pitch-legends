import { expect, test } from '@playwright/test';
import type { GameState } from '../src/app/models/game.model';
import { collectErrors } from './console';
import { readStore, resetStorage, seedStore } from './storage';

const careerKey = 'pitch-legends:save:v6';

test('keeps the manager path and shows the club budget and archived season on mobile', { tag: '@cross' }, async ({ page }) => {
  test.setTimeout(60_000);
  const errors = collectErrors(page);
  await page.goto('/');
  await resetStorage(page);
  await page.reload();
  await page.getByRole('button', { name: 'Verein gründen' }).click();
  await page.getByPlaceholder('Alex Stone').fill('Club Manager');
  await page.getByPlaceholder('Harbour City').fill('Growth FC');
  await page.getByLabel(/Kürzel/).fill('GRO');
  await page.getByLabel(/welt-seed|world seed/i).fill('101010');
  await page.getByRole('button', { name: /karriere starten|start career/i }).click();
  await expect.poll(async () => (await readStore<GameState>(page, careerKey))?.clubId).toBeTruthy();

  await page.goto('/office');
  const path = page.getByRole('button', { name: /^Nachwuchs|^Youth development/ });
  await path.click();
  await expect(path).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: /^Kaderführung|^Squad leadership/ })).toBeDisabled();
  await expect.poll(async () => (await readStore<GameState>(page, careerKey))?.manager.careerPath?.id).toBe('academy');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/finances');
  await expect(page.getByRole('heading', { name: /laufender wochenhaushalt|recurring weekly budget/i })).toBeVisible();
  await expect(page.getByText(/rücklage für vier wochen|four-week reserve/i)).toBeVisible();
  await page.goto('/facilities');
  await expect(page.getByText(/Unterhalt\/Woche|upkeep\/week/i).first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

  const completed = (await readStore<GameState>(page, careerKey))!;
  for (const fixture of completed.league.fixtures) {
    Object.assign(fixture, { played: true, homeScore: 2, awayScore: 1 });
  }
  completed.league.currentWeek = completed.league.totalWeeks + 1;
  completed.clubSeasonLog = { season: completed.league.season, teamId: completed.clubId, movements: [], youthMinutes: 450 };
  await seedStore(page, careerKey, completed);
  await page.goto('/season-review');
  const report = page.locator('app-club-season-report');
  await expect(report).toContainText('450');
  await expect(report).toContainText(/nachwuchs|youth development/i);
  await page.getByRole('button', { name: /neue saison|next season|start season/i }).click();
  await page.goto('/league');
  await page.getByRole('tab', { name: /archiv|archive/i }).click();
  await page.locator('.archive-row').getByText(/vereinsentwicklung|club development/i).click();
  await expect(page.locator('.archive-row app-club-season-report')).toContainText('450');
  expect(errors).toEqual([]);
});
