import { expect, Page, test } from '@playwright/test';
import { collectErrors } from './console';
import { readStore, resetStorage, storeKeys } from './storage';

const SETTINGS = 'pitch-legends:free-training:v1', CANVAS = 'canvas[aria-label="Live football pitch"]';

const state = async (page: Page) => JSON.parse((await page.locator(CANVAS).getAttribute('data-match-state'))!);
const situation = (page: Page, id: string) => page.locator(`[data-situation="${id}"]`);
const count = (page: Page, key: 'own' | 'opponents') => page.locator(`[data-count="${key}"]`);

async function onToThePitch(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Auf den Platz' }).click();
  await expect(page.locator('.graphics-loading')).toHaveCount(0, { timeout: 30_000 });
  await expect(page.locator('app-training-panel .panel')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(CANVAS)).toHaveAttribute('data-match-state', /"rule":"playing"/, { timeout: 15_000 });
}

/** Away from the starting place, so that a repeat shows. */
async function runOff(page: Page, from: { x: number }, push: (on: boolean) => Promise<void>): Promise<void> {
  await push(true);
  await expect.poll(async () => (await state(page)).x, { timeout: 20_000 }).toBeLessThan(from.x - 4);
  await push(false);
}

test('free training is set up, repeated by key, button and pause menu, and remembered', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = collectErrors(page);
  await page.goto('/');
  await resetStorage(page);
  await page.goto('/free-training');
  await situation(page, 'oneOnOne').click();
  await expect(situation(page, 'oneOnOne')).toHaveAttribute('aria-pressed', 'true');
  await count(page, 'own').getByRole('button', { name: 'Einer mehr bei dir' }).click();
  await expect(count(page, 'own').getByRole('button', { name: 'Einer weniger bei dir' })).toBeEnabled();
  await count(page, 'opponents').getByRole('button', { name: 'Ein Gegner weniger' }).click();
  await expect(count(page, 'opponents').getByRole('button', { name: 'Ein Gegner weniger' })).toBeDisabled();
  await page.getByRole('button', { name: 'Schwer' }).click();
  await page.getByRole('button', { name: 'Auf Knopfdruck' }).click();
  await expect(page.locator('.go strong')).toHaveText('2 gegen 0 mit Torwart');
  await onToThePitch(page);

  const start = await state(page), panel = page.locator('app-training-panel');
  expect(start.activePlayers).toBe(3);
  await page.locator(CANVAS).evaluate((canvas) => canvas.setAttribute('data-qa', 'first'));
  const back = (on: boolean) => on ? page.keyboard.down('KeyA') : page.keyboard.up('KeyA');
  const again = async () => {
    await expect.poll(async () => Math.abs((await state(page)).x - start.x), { timeout: 10_000 }).toBeLessThan(1);
    await expect(panel).toContainText('Versuch 1');
  };
  await runOff(page, start, back);
  await page.keyboard.press('Backspace');
  await again();
  await runOff(page, start, back);
  await panel.getByRole('button', { name: 'Noch mal von vorn' }).click();
  await again();
  await runOff(page, start, back);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Aufgeben' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Noch mal von vorn' }).click();
  await again();
  // One match and one picture for all of it.
  await expect(page.locator(CANVAS)).toHaveAttribute('data-qa', 'first');

  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Training ändern' }).click();
  await expect(page).toHaveURL(/\/free-training$/);
  await page.reload();
  await expect(page.locator('.go strong')).toHaveText('2 gegen 0 mit Torwart');
  await expect(page.getByRole('button', { name: 'Schwer' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Auf Knopfdruck' })).toHaveAttribute('aria-pressed', 'true');
  expect(await readStore(page, SETTINGS)).toMatchObject({ situation: 'oneOnOne', level: 'hard', autoRepeat: false });
  expect((await storeKeys(page)).filter((key) => /:(save|match-checkpoint|legends):/.test(key))).toEqual([]);
  expect(errors).toEqual([]);
});

test('whoever holds a key runs on after a repeat and after a pause, and a reload brings the training back', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = collectErrors(page);
  await page.goto('/free-training');
  await situation(page, 'finishing').click();
  await page.getByRole('button', { name: 'Auf Knopfdruck' }).click();
  await onToThePitch(page);
  const start = await state(page), x = async () => (await state(page)).x;
  const runsOff = () => expect.poll(x, { timeout: 20_000 }).toBeLessThan(start.x - 4);
  await page.keyboard.down('KeyA');
  // The page tells his place once a second, and by then he is off again: only from far away does the way back show for sure.
  await expect.poll(x, { timeout: 20_000 }).toBeLessThan(start.x - 12);
  await page.keyboard.press('Backspace');
  await expect.poll(x, { timeout: 10_000, intervals: [100] }).toBeGreaterThan(start.x - 9);
  await runsOff();
  // The clock of the match stands still in the pause, and the key that is still down steers again afterwards.
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Weiterspielen' })).toBeFocused();
  const { tick } = await state(page);
  await page.waitForTimeout(1500);
  expect((await state(page)).tick - tick).toBeLessThan(90);
  const before = await x();
  await page.keyboard.press('Escape');
  await expect.poll(x, { timeout: 20_000 }).toBeLessThan(before - 4);
  await page.keyboard.up('KeyA');

  await page.reload();
  await expect(page.locator('app-training-panel .panel')).toContainText('Abschluss', { timeout: 40_000 });
  await expect(page.locator(CANVAS)).toHaveAttribute('data-match-state', /"activePlayers":2/, { timeout: 15_000 });
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Training ändern' }).click();
  await expect(situation(page, 'finishing')).toHaveAttribute('aria-pressed', 'true');
  await page.goBack();
  await expect(page.locator('app-training-panel .panel')).toContainText('Abschluss', { timeout: 40_000 });
  expect(errors).toEqual([]);
});

test('a controller in the second place of the list repeats a try with the directional pad', async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => {
    const axes = [0, 0, 0, 0], buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    Object.defineProperty(navigator, 'getGamepads', { value: () => [null, { id: 'Match QA', index: 1, mapping: 'standard', connected: true, axes, buttons }] });
  });
  await page.goto('/free-training');
  await situation(page, 'finishing').click();
  await page.getByRole('button', { name: 'Auf Knopfdruck' }).click();
  await onToThePitch(page);
  const start = await state(page);
  const button = (down: boolean) => page.evaluate((down) => { Object.assign(navigator.getGamepads()[1]!.buttons[12], { pressed: down, value: down ? 1 : 0 }); }, down);
  await runOff(page, start, (on) => page.evaluate((x) => { (navigator.getGamepads()[1]!.axes as number[])[0] = x; }, on ? -1 : 0));
  await button(true);
  await expect.poll(async () => Math.abs((await state(page)).x - start.x), { timeout: 10_000 }).toBeLessThan(1);
  await button(false);
  await expect(page.locator('app-training-panel kbd')).toBeVisible();
});

test('on a phone the panel leaves the controls free and its button repeats', async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const context = await browser.newContext({ baseURL, viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto('/free-training');
  // The way on is in sight without scrolling.
  await expect(page.getByRole('button', { name: 'Auf den Platz' })).toBeInViewport({ ratio: 1 });
  await onToThePitch(page);
  const panel = (await page.locator('app-training-panel .panel').boundingBox())!;
  const buttons = await page.locator('app-touch-controls button').all();
  expect(buttons.length).toBeGreaterThan(4);
  for (const button of buttons) {
    const other = await button.boundingBox();
    if (!other) continue;
    const apart = other.x >= panel.x + panel.width || other.x + other.width <= panel.x || other.y >= panel.y + panel.height || other.y + other.height <= panel.y;
    expect(apart, `${await button.getAttribute('aria-label') ?? await button.textContent()}`).toBe(true);
  }
  await page.locator('app-training-panel').getByRole('button', { name: 'Noch mal von vorn' }).tap();
  await expect(page.locator('app-training-panel')).toContainText('Versuch 1');
  await context.close();
});

test('a new player finds the tutorial and free training', async ({ page }) => {
  await page.goto('/');
  await page.locator('.guide-link[href="/tutorial"]').click();
  await expect(page.locator('li[data-lesson]')).toHaveCount(6);
  await page.locator('app-tutorial').getByRole('link', { name: 'Freies Training' }).click();
  await expect(page).toHaveURL(/\/free-training$/);
  await page.goto('/modes');
  await expect(page.locator('a.tile[href="/tutorial"]')).toBeVisible();
  await page.locator('a.tile[href="/free-training"]').click();
  await expect(situation(page, 'penalty')).toBeVisible();
});

test('the first match of a career offers the tutorial once and waits for the player', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await page.getByRole('button', { name: 'Verein gründen' }).click();
  await page.getByPlaceholder('Alex Stone').fill('Tina Test');
  await page.getByPlaceholder('Harbour City').fill('Lernstadt');
  await page.getByRole('button', { name: 'Karriere starten' }).click();
  await expect(page.getByTestId('career')).toBeVisible();
  await page.goto('/match');
  const offer = page.locator('app-tutorial-offer');
  await offer.getByRole('button', { name: 'Erst das Tutorial' }).click();
  await expect(page.locator('app-lesson-panel .panel')).toBeVisible({ timeout: 40_000 });
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Zum ersten Spiel' }).click();
  await expect(page).toHaveURL(/\/match$/);
  await expect(page.locator('.preview')).toBeVisible();
  await expect(offer).toHaveCount(0);
});
