import { expect, test } from '@playwright/test';
import { DRAFT_REWARDS, DRAFT_ROUNDS, createLegendsState } from '../src/app/core/legends/legends-engine';
import { slotPositions } from '../src/app/core/legends/squad';
import type { LegendsState } from '../src/app/models/legends.model';
import type { MetaState } from '../src/app/models/meta.model';
import { collectErrors } from './console';
import { readStore, resetStorage, seedStore } from './storage';

const LEGENDS = 'pitch-legends:legends:v1';
const META = 'pitch-legends:meta:v1';

test('previews an upgrade, keeps spare variants and settles Rivals progression after reload', { tag: '@cross' }, async ({ page }) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await page.goto('/');
  await resetStorage(page);
  const state = createLegendsState('Progress XI', 3107, Date.now());
  const card = state.cards.find((entry) => entry.tier === 'bronze' && state.squad.slots.includes(entry.id))!;
  const duplicate = { ...structuredClone(card), id: 'spare-copy', acquiredAt: state.cardSerial++ };
  state.cards.push(duplicate);
  state.cardXp = { [card.baseId]: 160 };
  state.tokens = 2;
  state.tokenMatches = 2;
  await seedStore(page, LEGENDS, state);
  await page.goto('/legends');
  await page.getByRole('tab', { name: /sammlung|collection/i }).click();
  const entry = page.locator(`.card-cell[data-card-id="${card.id}"]`);
  await entry.getByRole('button', { name: /^(entwicklung|development)$/i }).click();
  const dialog = page.locator('.development-dialog[open]');
  await expect(dialog).toContainText(/160 XP/);
  await expect(dialog).toContainText(/kopien mit gemeinsamem xp-stand|copies sharing this xp/i);
  await expect(dialog.getByRole('button', { name: /kopien verbrauchen|consume copies/i })).toBeEnabled();
  await dialog.getByRole('button', { name: /marken einsetzen|spend tokens/i }).click();
  await expect(dialog).toContainText(/silber|silver/i);
  await expect.poll(async () => (await readStore<LegendsState>(page, LEGENDS))?.cards.find((item) => item.id === card.id)?.tier).toBe('silver');
  const promoted = (await readStore<LegendsState>(page, LEGENDS))!;
  expect(promoted.tokens).toBe(0);
  expect(promoted.cards.some((item) => item.id === duplicate.id)).toBe(true);
  expect(promoted.cards.find((item) => item.id === card.id)?.player.dna?.signatures?.[0].id).toBe(card.player.dna?.signatures?.[0].id);
  expect(promoted.albumCards?.filter((item) => item.baseId === card.baseId).map((item) => item.tier)).toEqual(['bronze', 'silver']);
  await page.keyboard.press('Escape');
  await page.getByRole('tab', { name: /übersicht|hub/i }).click();
  await page.getByRole('button', { name: /rivals-spiel|rivals match/i }).click();
  await page.getByRole('button', { name: 'SIM', exact: true }).click();
  await page.getByRole('button', { name: /anpfiff|kick.off/i }).click();
  await expect(page.locator('.report-tabs')).toBeVisible({ timeout: 60_000 });
  await page.getByRole('button', { name: /ergebnis übernehmen|continue/i }).click();
  await expect(page.locator('.report')).toContainText(/aufstiegsmarke|upgrade token/i);
  await expect(page.getByText(/kartenfortschritt|card progression/i)).toBeVisible();
  await page.reload();
  expect((await readStore<MetaState>(page, META))?.counters['matches']).toBe(1);
  const finished = (await readStore<LegendsState>(page, LEGENDS))!;
  expect(finished.rivals.matchSerial).toBe(1);
  expect(finished.tokens).toBe(1);
  expect(finished.cardXp?.[card.baseId]).toBeGreaterThan(160);
  expect(errors).toEqual([]);
});

test('plays a complete Draft and returns to its round results and single reward', async ({ page }) => {
  test.setTimeout(120_000);
  page.setDefaultTimeout(15_000);
  const errors = collectErrors(page);
  await page.clock.setFixedTime(new Date('2026-06-15T12:00:00Z'));
  await page.goto('/');
  await resetStorage(page);
  const state = createLegendsState('Draft XI', 3107, Date.now());
  state.coins = 4000;
  await seedStore(page, LEGENDS, state);
  await page.goto('/legends');
  const draftTab = page.getByRole('tab', { name: 'DRAFT', exact: true });
  await draftTab.click();
  await page.getByRole('button', { name: /starten|start/i }).click();

  async function stored() {
    return (await readStore<LegendsState>(page, LEGENDS))!;
  }
  for (let slot = 0; slot < 11; slot++) {
    await expect.poll(async () => (await stored()).draft?.picks.filter((pick) => pick.chosenId).length).toBe(slot);
    const draft = (await stored()).draft!;
    const picks = draft.picks;
    expect(picks[slot].options.map((card) => card.player.position)).toEqual(Array(5).fill(slotPositions(draft.formationId)[slot]));
    const used = new Set(picks.map((pick) => pick.options.find((option) => option.id === pick.chosenId)?.baseId));
    const option = picks[slot].options.findIndex((card) => !used.has(card.baseId));
    await page.locator('.card-button').nth(option).click();
  }

  let played = 0;
  const playRound = page.getByRole('button', { name: /runde spielen|play round/i });
  while (played < DRAFT_ROUNDS) {
    await playRound.click();
    await page.getByRole('button', { name: 'SIM', exact: true }).click();
    const kickOff = page.getByRole('button', { name: /anpfiff|kick off/i });
    await expect(kickOff).toBeEnabled();
    await kickOff.click();
    await expect(page.locator('.report-tabs')).toBeVisible({ timeout: 45_000 });
    await page.getByRole('button', { name: /ergebnis übernehmen|continue/i }).click();
    await expect(draftTab).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('heading', { name: /draft-ergebnisse|draft results/i })).toBeVisible();
    played++;
    await expect.poll(async () => (await stored()).draft?.results?.length).toBe(played);
    if ((await stored()).draft!.eliminated) break;
  }
  const completed = await stored();
  const reward = DRAFT_REWARDS[completed.draft!.wins];
  const claim = page.getByRole('button', { name: /belohnung abholen|collect reward/i });
  await claim.click();
  await expect(claim).toHaveCount(0);
  await expect.poll(async () => (await stored()).coins).toBe(completed.coins + reward.coins);
  await page.reload();
  await expect(draftTab).toHaveAttribute('aria-selected', 'true');
  await expect(claim).toHaveCount(0);
  const resumed = await stored();
  expect(resumed.draft?.rewardClaimed).toBe(true);
  expect(resumed.draft?.results).toHaveLength(played);
  expect(resumed.cards.map((card) => card.id)).toEqual(state.cards.map((card) => card.id));
  expect(resumed.cardXp).toEqual(state.cardXp);
  expect((await readStore<MetaState>(page, META))?.counters['matches']).toBe(played);
  expect(errors).toEqual([]);
});
