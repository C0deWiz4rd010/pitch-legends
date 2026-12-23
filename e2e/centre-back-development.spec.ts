import { expect, test } from '@playwright/test';
import type { GameState } from '../src/app/models/game.model';
import { readStore, resetStorage } from './storage';

const careerKey = 'pitch-legends:save:v6';

test('a centre-back goes from development planning to a committed worker match report', { tag: '@cross' }, async ({ page }) => {
  test.setTimeout(120_000);
  page.setDefaultTimeout(15_000);
  const workers: string[] = [];
  page.on('worker', (worker) => workers.push(worker.url()));
  await page.goto('/');
  await resetStorage(page);
  await page.reload();
  await page.getByRole('button', { name: 'Verein gründen' }).click();
  await page.getByPlaceholder('Alex Stone').fill('Spezialisierung');
  await page.getByPlaceholder('Harbour City').fill('Reference FC');
  await page.getByLabel(/Kürzel/).fill('REF');
  // A world in which he wins at least one ball in his first match; about half of them do. Any change to the engine may need a new one.
  await page.getByLabel(/welt-seed|world seed/i).fill('101013');
  await page.getByRole('button', { name: /karriere starten|start career/i }).click();

  const entry = page.getByTestId('centre-back-focus');
  const playerId = new URL((await entry.getAttribute('href'))!, page.url()).searchParams.get('player')!;
  const getCareer = () => readStore<GameState>(page, careerKey);
  await expect.poll(async () => (await getCareer())?.clubId).toBeTruthy();
  const save = (await getCareer())!;
  const defender = save.teams.find((team) => team.id === save.clubId)!.players.find((player) => player.id === playerId)!;
  const name = `${defender.firstName} ${defender.lastName}`;
  expect(defender.age).toBeLessThanOrEqual(23);

  await entry.click();
  const sheet = page.getByTestId('anticipation-sheet');
  await expect(sheet.getByRole('button', { name: /vorstopper|stopper/i })).toBeVisible();
  await sheet.getByRole('button', { name: /aufbauspieler|ball-playing defender/i }).click();
  await expect(sheet.getByRole('button', { name: /aufbauspieler|ball-playing defender/i })).toHaveAttribute('aria-pressed', 'true');
  await sheet.getByRole('link', { name: /training planen|plan training/i }).click();

  const training = page.getByTestId('anticipation-training');
  await expect(training).toContainText(name);
  await expect(training).toContainText(/-\d+ fitness/i);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(training).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(training.getByRole('button', { name: /regeneration einplanen|schedule recovery/i })).toBeEnabled();
  await training.getByRole('button', { name: /stellungsspiel einplanen|schedule positioning/i }).click();
  await page.locator('.camp-head .execute-button').click();
  await expect(training).toContainText(/stellungsspiel absolviert|positioning session complete/i);
  await training.getByRole('link', { name: /zum matchcenter|open match centre/i }).click();

  await page.getByRole('link', { name: /taktik & aufstellung|tactics & line-up/i }).click();
  await expect(page.locator('.tactics-workspace')).toBeVisible();
  const benchEntry = page.locator('.bench-player').filter({ hasText: name });
  const centreBackSlot = page.locator('.formation-slot').filter({ has: page.locator('.slot-copy i').filter({ hasText: /^(CB|LCB|RCB)$/ }) }).first();
  if (await benchEntry.count()) {
    await centreBackSlot.click();
    await benchEntry.click();
  }
  await expect(page.locator('.formation-slot').filter({ has: page.getByText(defender.lastName, { exact: true }) })).toBeVisible();
  await page.locator('.inspector-tabs').getByRole('button', { name: /spielidee|game plan/i }).click();
  await page.getByLabel(/defensivlinie|defensive line/i).selectOption('high');
  await expect.poll(async () => {
    const current = await getCareer();
    const team = current?.teams.find((candidate) => candidate.id === current.clubId);
    return team?.tactics.defensiveLine === 'high' && team.formation.slots.some((slot) => slot.playerId === playerId);
  }).toBe(true);

  await page.locator('nav a[href="/match"]').first().click();
  const lineup = page.getByTestId('anticipation-lineup');
  await expect(lineup).toContainText(/rollenpassung|role fit/i);
  await expect(lineup).toContainText(/passfehler|pass error/i);
  await page.getByRole('button', { name: 'Sim', exact: true }).click();
  await page.getByRole('button', { name: /anpfiff|kick off/i }).click();
  const report = page.getByTestId('anticipation-report');
  await expect(report).toContainText(/startelf|starter/i, { timeout: 45_000 });
  expect(workers.some((url) => /(?:match[.-]worker|worker-[a-z0-9]+\.js)/i.test(url))).toBe(true);
  await expect(report).toContainText(/abwehrbeitrag|defensive contribution/i);
  await expect(report).toContainText(/match-xp gesamt|total match xp/i);
  await page.getByRole('tab', { name: /entwicklung|development/i }).click();
  const roleReport = page.getByTestId('role-development-report');
  for (const group of ['GK', 'DEF', 'MID', 'ATT']) {
    await expect(roleReport.locator(`[data-position-group="${group}"]`).first()).toBeVisible();
  }
  await roleReport.locator('[data-position-group="MID"] summary').first().click();
  await expect(roleReport.getByText(/angekommene progressive pässe|completed progressive passes/i).first()).toBeVisible();
  await roleReport.locator('[data-position-group="MID"][open]').getByText(/rollenbeitrag|role contribution/i).waitFor();
  await page.getByRole('tab', { name: /übersicht|overview/i }).click();
  await report.getByRole('button', { name: /spielerakte öffnen|open player sheet/i }).click();
  await expect(sheet).toContainText(/training absolviert|training complete/i, { timeout: 45_000 });

  await expect.poll(async () => {
    const current = await getCareer();
    const match = current?.results[0];
    return match?.centreBackDevelopment?.find((row) => row.playerId === playerId)?.status;
  }).toBe('starter');
  const committed = (await getCareer())!.results[0];
  expect(new Set(committed.roleDevelopment!.map((entry) => entry.group))).toEqual(new Set(['GK', 'DEF', 'MID', 'ATT']));
  const progress = committed.centreBackDevelopment!.find((row) => row.playerId === playerId)!;
  expect(progress.minutes).toBeGreaterThan(0);
  expect(progress.interceptions).toBeGreaterThan(0);
  expect(progress.interceptions).toBe(committed.participation![playerId].interceptions);
  await expect(sheet).toContainText(`${progress.progress}/5`);
  await page.reload();
  await expect(sheet).toContainText(`${progress.progress}/5`);
});
