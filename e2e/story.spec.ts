import { expect, Page, test } from '@playwright/test';
import { readStore } from './storage';

const KEY = 'pitch-legends:legends-story:v1';

const WINDOWS = [[360, 640], [390, 844], [844, 390], [768, 1024], [1366, 768], [2560, 1080]];

/** Words that run out of their box or of the window, and controls too small for a finger. */
const faults = (page: Page) => page.evaluate(() => {
  const found: string[] = [], text = (element: Element) => (element.textContent ?? '').trim().slice(0, 28) || element.className;
  const room = document.querySelector('app-story-page')!;
  for (const control of room.querySelectorAll('button, a, input')) {
    const box = control.getBoundingClientRect(), small = control instanceof HTMLInputElement && control.type === 'checkbox';
    if (!box.width || control.closest('[role=tablist]')) continue;
    if (box.left < -1 || box.right > innerWidth + 1) found.push(`outside: ${text(control)}`);
    if (!small && box.height < 43.5) found.push(`low: ${text(control)} ${box.height}`);
  }
  const walker = document.createTreeWalker(room, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode, parent = node.parentElement!;
    if (!node.textContent?.trim() || parent.closest('svg, [role=tablist], .kit-sr, app-story-face')) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const own = parent.closest('li, td, .paper, .them, .slip, .ticket, .card') ?? parent, box = own.getBoundingClientRect();
    for (const line of range.getClientRects()) if (line.width && (line.right > innerWidth + 1 || line.left < -1 || line.right > box.right + 3 || line.left < box.left - 3)) { found.push(`words: ${text(parent)} in ${own.className || own.tagName}`); break; }
    if (/undefined|NaN|\{\w*\}/.test(node.textContent)) found.push(`broken: ${node.textContent.slice(0, 60)}`);
  }
  return [...new Set(found)];
});

async function everywhere(page: Page, stage: string) {
  for (const [width, height] of WINDOWS) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(80);
    expect(await faults(page), `${stage} at ${width}x${height}`).toEqual([]);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
}

/** Goes on with the first thing that is offered until `stage` stands on the page. Only keys are used. */
async function until(page: Page, stage: string, seen?: (kind: string) => Promise<void>) {
  for (let step = 0; step < 120; step++) {
    const kind = await page.evaluate(() => ['scene', 'match', 'report', 'cards', 'ways', 'ending', 'cup'].find((name) => document.querySelector(`app-story-${name}`)) ?? '');
    await seen?.(kind);
    if (kind === stage) return;
    const button = page.locator('app-story-page').locator('.answer, .ticket, .card, [data-testid=story-watch], [data-testid=story-next]').first();
    await button.focus();
    await page.keyboard.press('Enter');
    if (kind === 'match') await expect(page.locator('app-story-match')).toHaveCount(0, { timeout: 120_000 });
  }
  throw new Error(`never came to ${stage}`);
}

for (const [locale, textScale] of [['de', 1.3], ['en', 1]] as const) {
  test(`the story is played with keys from its first page to the first paper, ${locale}`, async ({ page }) => {
    test.setTimeout(300_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(([textScale, locale]) => { localStorage.setItem('pitch-legends:hud:v1', JSON.stringify({ textScale })); localStorage.setItem('pitch-legends:locale:v1', locale as string); }, [textScale, locale] as const);
    await page.goto('/modes/story');
    await page.getByTestId('story-word').fill('KRAN KREIDE 7');
    await everywhere(page, 'begin');
    await page.getByTestId('story-start').focus();
    await page.keyboard.press('Enter');
    const looked = new Set<string>();
    await until(page, 'report', async (kind) => { if (kind && !looked.has(kind)) { looked.add(kind); await everywhere(page, kind); } });
    for (const kind of ['scene', 'ways', 'match', 'report']) expect(looked).toContain(kind);
    for (const tab of ['team', 'cup', 'schools', 'book']) { await page.locator(`#story-tab-${tab}`).click(); await everywhere(page, tab); }

    // Everything is saved after every step.
    const before = await readStore(page, KEY);
    expect(before.story.waiting[0].is).toBe('report');
    expect(before.story.records).toHaveLength(1);
    await page.reload();
    await expect(page.locator('app-story-report')).toBeVisible();
    expect(await readStore(page, KEY)).toEqual(before);
    expect(errors).toEqual([]);
  });
}

test('a match that was kicked off and left asks what becomes of it, and can be given away', async ({ page }) => {
  test.setTimeout(300_000);
  await page.addInitScript(() => localStorage.setItem('pitch-legends:locale:v1', 'de'));
  await page.goto('/modes/story');
  await page.getByTestId('story-word').fill('KRAN KREIDE 7');
  await page.getByTestId('story-start').click();
  await until(page, 'match');
  await expect(page.getByTestId('story-left')).toHaveCount(0);
  await page.getByTestId('story-play').click();
  await page.waitForURL('**/play');
  const kicked = await readStore(page, KEY);
  expect(kicked.story.waiting[0]).toMatchObject({ is: 'match', kicked: 1 });
  await page.goto('/modes/story');
  await expect(page.getByTestId('story-left')).toBeVisible();
  await expect(page.getByTestId('story-watch')).toHaveCount(0);
  await everywhere(page, 'left');
  // Giving a match away asks once more before it is done.
  await page.getByTestId('story-forfeit').click();
  await expect(page.locator('app-story-report')).toHaveCount(0);
  await page.getByTestId('story-forfeit').click();
  await expect(page.locator('app-story-report')).toBeVisible();
  const after = await readStore(page, KEY);
  expect(after.story.records[0]).toMatchObject({ goals: 0, against: 3, won: false });
});
