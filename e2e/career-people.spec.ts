import { expect, Page, test } from '@playwright/test';
import { readStore } from './storage';

const KEY = 'pitch-legends:save:v6';
const WINDOWS = [[360, 640], [390, 844], [844, 390], [768, 1024], [1280, 720], [1920, 1080]];

async function found(page: Page, locale: 'de' | 'en'): Promise<void> {
  await page.addInitScript((language) => { localStorage.setItem('pitch-legends:locale:v1', language); localStorage.setItem('pitch-legends:tutorial:v1', JSON.stringify({ offer: 'answered' })); }, locale);
  await page.goto('/');
  await page.getByRole('button', { name: /Verein gründen|Create a club/i }).first().click();
  await page.getByPlaceholder('Alex Stone').fill('Otto Halbzeit');
  await page.getByPlaceholder('Harbour City').fill('Prüfstand');
  await page.getByRole('button', { name: /Karriere starten|Start career/i }).click();
  await expect(page.getByTestId('career')).toBeVisible();
  await expect.poll(async () => !!(await readStore(page, KEY))).toBe(true);
}

/** Starts the game anew and goes on with the career. */
async function goOn(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('link', { name: /Karriere fortsetzen|Continue career/i }).click();
}

/** Puts a question, and a rival at the next opponent, into the running career. */
async function meet(page: Page): Promise<{ man: string; rival: string }> {
  const save = (await readStore(page, KEY))!, own = save.teams.find((team: any) => team.id === save.clubId), next = save.league.fixtures.find((one: any) => !one.played && [one.homeTeamId, one.awayTeamId].includes(own.id));
  const other = save.teams.find((team: any) => team.id === (next.homeTeamId === own.id ? next.awayTeamId : next.homeTeamId)), man = own.players[6], rival = other.players.find((player: any) => player.positionGroup === 'ATT' && other.formation.slots.some((slot: any) => slot.playerId === player.id)), keeper = own.players.find((player: any) => player.positionGroup === 'GK');
  save.arcs = [{ id: 'note', stage: 'asked', playerId: man.id, name: man.lastName, age: man.age, need: 3, have: 0, within: 8, played: 0, season: 1, week: save.league.currentWeek, way: 0, rested: 0 }];
  save.settings.controlLearning.introSeen = true;
  save.personalRivals = [{ playerId: rival.id, name: `${rival.firstName} ${rival.lastName}`, clubId: other.id, cause: 'brace', n: 2, oursId: keeper.id, ours: keeper.lastName, marks: 2, rival: true, habit: 'sandwich', fresh: false, next: { text: ['Das Käsebrot hat er wieder dabei.', 'He has brought the cheese sandwich again.'], habit: true }, heat: 60, since: { season: 1, week: 1 }, met: 1, beaten: 0 }];
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [KEY, JSON.stringify(save)]);
  await goOn(page);
  await expect(page.getByTestId('people-rival')).toBeVisible();
  return { man: man.lastName, rival: `${rival.firstName} ${rival.lastName}` };
}

for (const locale of ['de', 'en'] as const) test(`a man asks, the answer stays, and the rival is named (${locale})`, async ({ page }, info) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await found(page, locale);
  const { man, rival } = await meet(page);
  await expect(page.getByTestId('people-rival')).toHaveText(`${rival}: ${locale === 'de' ? 'Das Käsebrot hat er wieder dabei.' : 'He has brought the cheese sandwich again.'}`);
  const question = page.getByTestId('people-question');
  await expect(question).toContainText(man);
  for (const [width, height] of WINDOWS) {
    await page.setViewportSize({ width, height });
    for (const open of [false, true]) {
      if (open) await question.click();
      for (const line of [question, page.getByTestId('people-rival'), ...(open ? [page.getByTestId('people-yes'), page.getByTestId('people-no')] : [])]) {
        const box = (await line.boundingBox())!;
        expect(box.x, `${width}x${height}`).toBeGreaterThanOrEqual(-1);
        expect(box.x + box.width, `${width}x${height}`).toBeLessThanOrEqual(width + 1);
        if ((await line.evaluate((element) => element.tagName)) === 'BUTTON') expect(box.height).toBeGreaterThanOrEqual(43.5);
      }
      // A phone lying down: both answers are there without scrolling the note.
      if (open && width === 844) for (const answer of ['people-yes', 'people-no']) await expect(page.getByTestId(answer)).toBeInViewport({ ratio: 1 });
      await page.screenshot({ path: info.outputPath(`${locale}-${width}x${height}${open ? '-question' : ''}.png`) });
      if (open) await page.keyboard.press('Escape');
    }
    await expect(page.getByTestId('people-yes')).toBeHidden();
    await expect(question).toBeFocused();
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await question.press('Enter');
  await page.getByTestId('people-yes').click();
  await expect(question).toHaveCount(0);
  await expect(page.getByTestId('people-promise')).toBeFocused();
  await expect(page.getByTestId('people-promise')).toContainText(locale === 'de' ? '0 von 3' : '0 of 3');
  await expect.poll(async () => (await readStore(page, KEY)).arcs[0].stage).toBe('promised');
  await goOn(page);
  await expect(page.getByTestId('people-promise')).toContainText(man);
  expect(errors).toEqual([]);
});

test('after a no the focus goes on to the next thing, and in high contrast the ring of an answer stays off the text', async ({ page }) => {
  test.setTimeout(180_000);
  await found(page, 'de');
  await meet(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByTestId('people-question').press('Enter');
  await page.evaluate(() => document.body.classList.add('high-contrast'));
  // The ring reaches 9px beyond the button; the line about the morale starts below it.
  for (const [button, line] of [['people-yes', 0], ['people-no', 1]] as const) {
    const box = (await page.getByTestId(button).boundingBox())!, below = (await page.locator('app-people .answers p').nth(line).boundingBox())!;
    expect(below.y - (box.y + box.height)).toBeGreaterThanOrEqual(9);
  }
  await page.getByTestId('people-no').press('Enter');
  await expect(page.getByTestId('people-question')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => document.activeElement?.tagName)).toMatch(/^(A|BUTTON)$/);
});

test('the lower third introduces the rival at kick-off, and he fits on a phone', async ({ page }, info) => {
  test.setTimeout(180_000);
  await found(page, 'de');
  const { rival } = await meet(page);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/match');
  await page.getByRole('button', { name: /anpfiff/i }).first().click();
  const caption = page.locator('.lower-third[data-kind="rival"]');
  await expect(caption).toContainText(rival, { timeout: 90_000 });
  await expect(caption).toContainText('Das Käsebrot hat er wieder dabei.');
  await page.screenshot({ path: info.outputPath('caption-phone.png') });
  const box = (await caption.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(845);
  expect(box.y + box.height).toBeLessThanOrEqual(391);
  await expect(caption).toHaveCount(0, { timeout: 60_000 });
});

test('the same week in two tabs counts once for a promise and a rival', async ({ page, context }) => {
  test.setTimeout(240_000);
  await found(page, 'de');
  await meet(page);
  await page.getByTestId('people-question').click();
  await page.getByTestId('people-yes').click();
  await expect.poll(async () => (await readStore(page, KEY)).arcs[0].stage).toBe('promised');
  const two = await context.newPage();
  for (const tab of [page, two]) {
    await tab.goto('/match');
    await tab.getByRole('button', { name: 'Sim', exact: true }).click({ timeout: 30_000 });
    await tab.getByRole('button', { name: /anpfiff/i }).first().click();
    await expect(tab.locator('.report-tabs')).toBeVisible({ timeout: 120_000 });
  }
  await page.getByRole('button', { name: /karriere fortsetzen/i }).click();
  await expect(page.getByTestId('career')).toBeVisible({ timeout: 60_000 });
  await expect.poll(async () => (await readStore(page, KEY)).results.length).toBe(1);
  const first = await readStore(page, KEY);
  expect(first.arcs[0].played).toBe(1);
  await two.getByRole('button', { name: /karriere fortsetzen/i }).click({ timeout: 8_000 }).catch(() => undefined);
  await two.waitForTimeout(2_000);
  const second = await readStore(two, KEY);
  expect(second.results).toHaveLength(1);
  expect(second.arcs).toEqual(first.arcs);
  expect(second.personalRivals).toEqual(first.personalRivals);
});
