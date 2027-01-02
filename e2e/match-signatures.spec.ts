import { expect, test } from '@playwright/test';
import { playerName } from '../src/app/core/ratings';
import { createNewGame } from '../src/app/data/generators';
import { getSignature } from '../src/app/data/signatures';
import { collectErrors } from './console';
import { resetStorage, seedStore } from './storage';

test('shows a real signature activation on the live pitch with reduced motion', async ({ page }) => {
  const errors = collectErrors(page);
  const game = createNewGame({ managerName: 'Signature QA', clubName: 'Signature XI', seed: 3107 });
  const fixture = game.league.fixtures.find((entry) => entry.homeTeamId === game.clubId || entry.awayTeamId === game.clubId)!;
  const defendingTeam = game.teams.find((team) => team.id === fixture.awayTeamId)!;
  const signature = getSignature('hoover')!;
  const starters = defendingTeam.players.filter((player) =>
    player.positionGroup !== 'GK' && defendingTeam.formation.slots.some((slot) => slot.playerId === player.id),
  );
  for (const team of game.teams) for (const player of team.players) if (player.dna) player.dna.signatures = [];
  for (const player of starters) {
    player.dna!.signatures = [{ id: signature.id, name: signature.variants[0], power: 1, level: 1, path: null }];
  }

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await resetStorage(page);
  await seedStore(page, 'pitch-legends:save:v6', game);
  await page.goto('/match');
  await page.getByRole('button', { name: 'Coach', exact: true }).click();
  await page.getByRole('button', { name: /anpfiff|kick off/i }).click();

  const overlay = page.locator('.lower-third[data-kind="signature"]');
  await expect(overlay).toBeVisible({ timeout: 25_000 });
  // The caption is for the eye, the line that is always there for a screen reader.
  await expect(page.getByRole('status').and(page.getByTestId('match-news'))).toContainText(/signatur aktiviert|signature activated/i);
  await expect(overlay).toContainText(/signatur aktiviert|signature activated/i);
  expect(starters.map(playerName)).toContain(await overlay.locator('strong').textContent());
  expect(signature.variants[0]).toContain(await overlay.locator('small').textContent());
  await expect(overlay).toHaveCSS('animation-name', 'none');
  await expect(overlay).toBeHidden({ timeout: 8_000 });
  expect(errors).toEqual([]);
});
