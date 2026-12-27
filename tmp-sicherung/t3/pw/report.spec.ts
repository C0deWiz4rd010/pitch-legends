import { expect, test } from '@playwright/test';
import { createNewGame } from '../../../src/app/data/generators';
import { PHILOSOPHY_TACTICS } from '../../../src/app/data/philosophies';
import { resetStorage, seedStore } from '../../../e2e/storage';
for (const [name, width, height, locale] of [['de-390', 390, 844, 'de'], ['en-844', 844, 390, 'en'], ['de-1280', 1280, 800, 'de']] as const) test(`report ${name}`, async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width, height } })).newPage();
  const game: any = createNewGame({ managerName: 'Test', clubName: 'Aurora FC', seed: 3107 }); game.settings.locale = locale;
  // The longest of the hints.
  for (const team of game.teams) if (team.id !== game.clubId) Object.assign(team.tactics, PHILOSOPHY_TACTICS.possession);
  await page.goto('/'); await resetStorage(page); await seedStore(page, 'pitch-legends:save:v6', game); await page.goto('/match');
  const hint = page.getByText(/^(Spielweise|Style)$/).locator('xpath=..'); await hint.waitFor(); await hint.scrollIntoViewIfNeeded(); await page.waitForTimeout(400);
  console.log(name, JSON.stringify(await hint.innerText()), JSON.stringify(await hint.boundingBox()), 'overflow', await page.evaluate(() => document.documentElement.scrollWidth - innerWidth));
  await page.screenshot({ path: `tmp/t3/shots/hint-${name}.png` });
});
