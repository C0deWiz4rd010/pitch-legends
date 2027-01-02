import { BrowserContext, expect, Page, test } from '@playwright/test';
import { readStore } from './storage';

const STORY = 'pitch-legends:legends-story:v1', STORY_MATCH = 'pitch-legends:legends-story-match:v1', CAREER_MATCH = 'pitch-legends:match-checkpoint:v2';

interface Now { phase: 'intro' | 'match'; tick: number }
/** What the page itself shows and publishes about once a second. The component cannot be asked in a production build. */
const now = (page: Page): Promise<Now | null> => page.evaluate(() => {
  if (document.querySelector('app-match .intro-skip')) return { phase: 'intro' as const, tick: 0 };
  const state = document.querySelector<HTMLCanvasElement>('app-match canvas[data-match-state]')?.dataset['matchState'];
  return state ? { phase: 'match' as const, tick: JSON.parse(state).tick as number } : null;
});

/** Cuts the walk-on short, lets the ball roll for a moment and stops the clock, which writes the checkpoint. */
async function playABit(page: Page, from = 0): Promise<Now> {
  await expect.poll(async () => (await now(page))?.phase, { timeout: 60_000 }).toMatch(/intro|match/);
  await expect(page.locator('.graphics-loading')).toHaveCount(0, { timeout: 90_000 });
  if ((await now(page))!.phase === 'intro') await page.keyboard.press('Enter');
  await expect.poll(async () => (await now(page))?.phase, { timeout: 30_000 }).toBe('match');
  const help = page.getByRole('button', { name: /verstanden|schließen|got it|close/i }).first();
  if (await help.isVisible().catch(() => false)) await help.click();
  await expect.poll(async () => (await now(page))!.tick, { timeout: 60_000 }).toBeGreaterThan(from + 120);
  await page.keyboard.press('Escape');
  // Long enough for the tick it stopped at to be published.
  await page.waitForTimeout(2500);
  return (await now(page))!;
}

/** Up to the first match of a story, always with the first thing that is offered. */
async function toTheMatch(page: Page): Promise<void> {
  await page.goto('/modes/story');
  await page.getByTestId('story-word').fill('KRAN KREIDE 7');
  await page.getByTestId('story-start').click();
  await expect(async () => {
    if (await page.getByTestId('story-play').count()) return;
    await page.locator('app-story-page').locator('.answer, .ticket, .card, [data-testid=story-next]').first().click();
    throw new Error('not there yet');
  }).toPass({ timeout: 60_000, intervals: [60] });
}

async function goOn(page: Page, left: Now): Promise<Now> {
  await expect(page.getByTestId('story-left')).toBeVisible();
  await expect(page.getByTestId('story-left')).toContainText('Es geht dort weiter, wo es stand.');
  await page.getByTestId('story-play').click();
  // No preview, no walk-on, not from the start.
  await expect.poll(async () => (await now(page))?.phase, { timeout: 30_000 }).toBe('match');
  expect((await now(page))!.tick).toBeGreaterThanOrEqual(left.tick);
  return playABit(page, left.tick);
}

const inGerman = (context: BrowserContext) => context.addInitScript(() => localStorage.setItem('pitch-legends:locale:v1', 'de'));

test('a match of the story goes on where it was left: after Back, a reload and a closed tab', async ({ page, context }) => {
  test.setTimeout(420_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await inGerman(context);
  await toTheMatch(page);
  await page.getByTestId('story-play').click();
  let left = await playABit(page);
  expect((await readStore(page, STORY_MATCH)).tick).toBe(left.tick);
  expect(await readStore(page, CAREER_MATCH)).toBeNull();

  await page.goBack();
  left = await goOn(page, left);

  await page.reload();
  await page.waitForURL('**/modes/story');
  left = await goOn(page, left);

  await page.close();
  const next = await context.newPage();
  next.on('pageerror', (error) => errors.push(error.message));
  await next.goto('/modes/story');
  left = await goOn(next, left);

  // Enough: the match is given away, and asked about only once more.
  await next.goBack();
  await next.getByTestId('story-forfeit').click();
  await expect(next.locator('app-story-report')).toHaveCount(0);
  await next.getByTestId('story-forfeit').click();
  await expect(next.locator('app-story-report')).toBeVisible();
  const story = await readStore(next, STORY);
  expect(story.story.records).toHaveLength(1);
  expect(story.story.records[0]).toMatchObject({ goals: 0, against: 3, won: false });
  expect(await readStore(next, STORY_MATCH)).toBeNull();
  expect(errors).toEqual([]);
});

test('a match of the career keeps its checkpoint as before, also while the story plays', async ({ page, context }) => {
  test.setTimeout(420_000);
  await inGerman(context);
  await context.addInitScript(() => localStorage.setItem('pitch-legends:tutorial:v1', JSON.stringify({ offer: 'answered' })));
  await page.goto('/');
  await page.getByRole('button', { name: 'Verein gründen' }).click();
  await page.getByPlaceholder('Alex Stone').fill('Otto Halbzeit');
  await page.getByPlaceholder('Harbour City').fill('Zwischenstand');
  await page.getByRole('button', { name: 'Karriere starten' }).click();
  await expect(page.getByTestId('career')).toBeVisible();
  const resume = () => page.locator('.resume-card').getByRole('button', { name: 'Fortsetzen' });
  await page.goto('/match');
  await page.getByRole('button', { name: 'Anpfiff' }).click();
  let left = await playABit(page);
  for (const leave of ['back', 'reload', 'close'] as const) {
    if (leave === 'back') { await page.goto('/'); await page.goBack(); }
    else if (leave === 'reload') await page.reload();
    else { const next = await context.newPage(); await page.close(); page = next; await page.goto('/match'); }
    await expect(resume()).toBeVisible();
    await resume().click();
    await expect.poll(async () => (await now(page))?.phase, { timeout: 30_000 }).toBe('match');
    expect((await now(page))!.tick).toBeGreaterThanOrEqual(left.tick);
    left = await playABit(page, left.tick);
  }
  const before = await readStore(page, CAREER_MATCH);
  expect(before.tick).toBe(left.tick);
  await toTheMatch(page);
  await page.getByTestId('story-play').click();
  await playABit(page);
  await page.goBack();
  await expect(page.getByTestId('story-left')).toBeVisible();
  expect(await readStore(page, CAREER_MATCH)).toEqual(before);
});
