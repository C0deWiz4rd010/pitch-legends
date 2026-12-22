import { expect, test } from '@playwright/test';
import type { GameState } from '../src/app/models/game.model';
import { collectErrors } from './console';
import { readStore, resetStorage } from './storage';

test('uses a weekly template, persists a youth plan and opens the shared scouting dossier', { tag: '@cross' }, async ({ page }) => {
  test.setTimeout(60_000);
  const errors = collectErrors(page);
  await page.goto('/');
  await resetStorage(page);
  await page.reload();
  await page.getByRole('button', { name: 'Verein gründen' }).click();
  await page.getByPlaceholder('Alex Stone').fill('Youth Coach');
  await page.getByPlaceholder('Harbour City').fill('Development FC');
  await page.getByLabel(/Kürzel/).fill('DEV');
  await page.getByLabel(/welt-seed|world seed/i).fill('101010');
  await page.getByRole('button', { name: /karriere starten|start career/i }).click();
  const career = () => readStore<GameState>(page, 'pitch-legends:save:v6');
  await expect.poll(async () => (await career())?.clubId).toBeTruthy();

  await page.goto('/academy');
  const development = page.locator('.scout-form').filter({ hasText: /entwicklungsplan|development plan/i });
  const playerId = await development.getByLabel(/talent|prospect/i).inputValue();
  const position = await development.getByLabel(/zielposition|target position/i).inputValue();
  await development.getByRole('button', { name: /plan speichern|save plan/i }).click();
  await expect(development).toContainText(/0\/100/);
  await expect.poll(async () => {
    const state = await career();
    return [...(state?.academy.prospects ?? []), ...(state?.teams.find((team) => team.id === state.clubId)?.players ?? [])]
      .find((player) => player.id === playerId)?.youthDevelopment?.position;
  }).toBe(position);

  await page.goto('/training');
  await page.getByRole('button', { name: /^(entwicklung|development)$/i }).click();
  const execute = page.locator('.camp-head .execute-button');
  await expect(execute).toBeEnabled();
  await execute.click();
  await expect.poll(async () => (await career())?.trainingWeek.completedSessions.length).toBe(3);

  await page.goto('/transfer');
  const dossier = page.locator('.player-dossier');
  const rating = (await dossier.locator('.hero-rating').innerText()).trim();
  await dossier.getByRole('button', { name: /akte|sheet/i }).click();
  const sheet = page.locator('.deal-dialog[open]');
  await expect(sheet).toContainText(rating);
  await expect(sheet.locator('.attribute-stack > div')).toHaveCount(8);
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);

  await page.goto('/academy');
  await expect(development).toContainText(/positionsvertrautheit|position familiarity/i);
  await page.getByRole('link', { name: /leihentwicklung ansehen|view loan development/i }).click();
  await expect(page.getByRole('heading', { name: /leihentwicklung|loan development/i })).toBeVisible();
  expect(errors).toEqual([]);
});
