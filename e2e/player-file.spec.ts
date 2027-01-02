import { expect, test } from '@playwright/test';
import type { GameState } from '../src/app/models/game.model';
import { collectErrors } from './console';
import { readStore, resetStorage } from './storage';

test('opens the file of a player by keyboard, shoots a ball and gives the focus back', { tag: '@cross' }, async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await resetStorage(page);
  await page.reload();
  await page.getByRole('button', { name: 'Verein gründen' }).click();
  await page.getByPlaceholder('Alex Stone').fill('File Coach');
  await page.getByPlaceholder('Harbour City').fill('File FC');
  await page.getByLabel(/Kürzel/).fill('FIL');
  await page.getByRole('button', { name: /karriere starten|start career/i }).click();
  await page.locator('.sidebar a[href="/squad"]').click();
  const squad = async () => { const state = await readStore<GameState>(page, 'pitch-legends:save:v6'); return state!.teams.find((team) => team.id === state!.clubId)!.players; };
  await expect(page.locator('.pcard').first()).toBeVisible();
  // Whoever has the most to hand out can pay for something.
  const man = (await squad()).sort((a, b) => b.skillPoints - a.skillPoints)[0];
  expect(man.skillPoints).toBeGreaterThan(0);
  const peg = page.locator('.pcard').filter({ hasText: `${man.firstName} ${man.lastName}` });
  await peg.focus();
  await page.keyboard.press('Enter');
  const file = page.locator('app-player-detail dialog[open]');
  await expect(file).toBeVisible();

  // A hole he can pay for takes its balls, and the career keeps it.
  await file.locator('.target:not([aria-disabled])').first().click();
  await expect.poll(async () => (await squad()).find((player) => player.id === man.id)!.skillPoints).toBeLessThan(man.skillPoints);

  // The index cards know the arrow keys.
  await file.getByRole('tab', { name: 'Übersicht' }).focus();
  await page.keyboard.press('End');
  await expect(file.getByRole('tab', { name: 'Training' })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowLeft');
  await expect(file.getByRole('tab', { name: 'Talente' })).toBeFocused();
  await expect(file.locator('.node')).toHaveCount(9);

  await page.setViewportSize({ width: 390, height: 844 });
  for (const tab of await file.getByRole('tab').all()) {
    await tab.click();
    expect(await file.evaluate((dialog) => dialog.scrollWidth - dialog.clientWidth)).toBeLessThanOrEqual(0);
  }
  await page.keyboard.press('Escape');
  await expect(file).toHaveCount(0);
  await expect(peg).toBeFocused();
  expect(errors).toEqual([]);
});
