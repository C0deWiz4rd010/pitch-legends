import { expect, Page, test } from '@playwright/test';
import { collectErrors } from './console';
import { readStore, resetStorage, seedStore, storeKeys } from './storage';

const PROGRESS = 'pitch-legends:tutorial:v1';
type Device = 'keyboard' | 'gamepad';
const CANVAS = 'canvas[aria-label="Live football pitch"]';

/** Hands that steer the first lesson from inside the page, where a slow picture does not make them late: by keys, or by a controller in the second place of the list. */
async function installHands(page: Page, device: Device): Promise<void> {
  await page.addInitScript((device) => {
    const axes = [0, 0, 0, 0], buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    if (device === 'gamepad') Object.defineProperty(navigator, 'getGamepads', { value: () => [null, { id: 'Match QA', index: 1, mapping: 'standard', connected: true, axes, buttons }] });
    const held = new Set<string>();
    const key = (code: string, down: boolean) => {
      if (held.has(code) === down) return;
      if (down) held.add(code); else held.delete(code);
      document.body.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code, bubbles: true }));
    };
    const button = (index: number, down: boolean) => Object.assign(buttons[index], { pressed: down, value: down ? 1 : 0 });
    const push = (x: number, y: number, sprint: boolean) => {
      if (device === 'gamepad') { axes[0] = x; axes[1] = y; button(7, sprint); return; }
      const near = 0.38;
      key('KeyD', x > near); key('KeyA', x < -near); key('KeyS', y > near); key('KeyW', y < -near); key('ShiftLeft', sprint);
    };
    let stage = 0;
    const hands = { playing: false, press: (index: number, down: boolean) => { button(index, down); } };
    Object.assign(window, { hands });
    window.setInterval(() => {
      const state = JSON.parse(document.querySelector<HTMLElement>('canvas[aria-label="Live football pitch"]')?.dataset['matchState'] ?? 'null');
      const panel = document.querySelector('app-lesson-panel .panel');
      if (!hands.playing || !state || !panel) { push(0, 0, false); return; }
      const step = Number(/\d/.exec(panel.querySelector('.step')!.textContent!)![0]), at = panel.querySelectorAll('.count .done').length;
      let target: number[] | undefined;
      if (step === 1) target = [[50, 26], [60, 41], [70, 34]][at];
      else if (step === 2) target = [68, 34];
      // Lets go when the way he still needs to stop ends in the circle.
      else if (state.x + state.vx * 0.35 < 56) { target = [58, 34]; stage = 0; } else stage = 1;
      if (!target || stage && step === 3) { push(0, 0, false); return; }
      const x = target[0] - state.x, y = target[1] - state.y, gap = Math.hypot(x, y) || 1;
      push(x / gap, y / gap, step > 1);
    }, 16);
  }, device);
}

/** A button of the controller, down long enough for a slow picture to see it. */
async function tapButton(page: Page, index: number): Promise<void> {
  const press = (down: boolean) => page.evaluate(([index, down]) => { (window as unknown as { hands: { press(index: number, down: boolean): void } }).hands.press(index as number, down as boolean); }, [index, down] as const);
  await press(true);
  await page.waitForTimeout(200);
  await press(false);
}

const hands = (page: Page, playing: boolean) => page.evaluate((value) => { (window as unknown as { hands: { playing: boolean } }).hands.playing = value; }, playing);

async function openLesson(page: Page, id: string): Promise<void> {
  await page.goto('/tutorial');
  await page.locator(`li[data-lesson="${id}"]`).getByRole('button').click();
  await expect(page.locator('.graphics-loading')).toHaveCount(0, { timeout: 30_000 });
  await expect(page.locator('app-lesson-panel .panel')).toBeVisible({ timeout: 20_000 });
}

for (const device of ['keyboard', 'gamepad'] as const) {
  test(`the first lesson can be played by ${device}, repeated and left, and never touches the career`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors = collectErrors(page);
    await installHands(page, device);
    await page.goto('/');
    await resetStorage(page);
    await openLesson(page, 'move');
    const panel = page.locator('app-lesson-panel'), done = panel.locator('.count .done');
    await expect(panel).toContainText('Schritt 1/3');

    await hands(page, true);
    await expect(done).toHaveCount(1, { timeout: 40_000 });
    await expect(panel.locator('p kbd')).toHaveCount(device === 'keyboard' ? 1 : 0);
    // The same try from the start: the circle has to be reached again.
    await hands(page, false);
    if (device === 'keyboard') await page.keyboard.press('Backspace');
    else await page.evaluate(() => (window as unknown as { hands: { press(index: number, down: boolean): void } }).hands.press(12, true));
    await expect(done).toHaveCount(0);
    if (device === 'gamepad') await page.evaluate(() => (window as unknown as { hands: { press(index: number, down: boolean): void } }).hands.press(12, false));
    expect(await readStore(page, PROGRESS)).toBeNull();

    await hands(page, true);
    await expect(panel).toContainText('Schritt 2/3', { timeout: 60_000 });
    const result = page.locator('app-lesson-result');
    await expect(result).toBeVisible({ timeout: 90_000 });
    await expect(result).toContainText('1 von 6');
    await expect(result.getByRole('button', { name: /^weiter/i })).toBeFocused();
    expect(await readStore(page, PROGRESS)).toEqual({ move: true });
    expect((await storeKeys(page)).filter((key) => /:(save|match-checkpoint|legends):/.test(key))).toEqual([]);

    // On to the next one, out again half-way, and the list knows what has been played.
    await hands(page, false);
    await page.waitForTimeout(500);
    if (device === 'keyboard') await page.keyboard.press('Enter');
    else await tapButton(page, 0);
    await expect(panel).toContainText('Schritt 1/2', { timeout: 40_000 });
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Aufgeben' })).toHaveCount(0);
    await page.getByRole('link', { name: 'Alle Lektionen' }).click();
    await expect(page.locator('li[data-lesson="move"]')).toContainText('Gespielt');
    await expect(page.locator('li.next')).toHaveAttribute('data-lesson', 'pass');
    expect(errors).toEqual([]);
  });
}

for (const [hand, touch] of Object.entries({ right: { scale: 1, leftHanded: false }, 'left, with large buttons': { scale: 1.3, leftHanded: true } })) test(`a phone gets the names of its own buttons, and the panel leaves the controls free (${hand})`, async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const context = await browser.newContext({ baseURL, viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto('/');
  await seedStore(page, 'pitch-legends:controls:v1', { version: 1, keyboard: {}, gamepad: {}, touch });
  await openLesson(page, 'pass');
  await expect(page.locator('app-lesson-panel p kbd')).toHaveText('Pass');
  const box = async (selector: string) => (await page.locator(selector).first().boundingBox())!;
  const panel = await box('app-lesson-panel .panel');
  const buttons = await page.locator('app-touch-controls button').all();
  expect(buttons.length).toBeGreaterThan(4);
  for (const button of buttons) {
    const other = await button.boundingBox();
    if (!other) continue;
    const apart = other.x >= panel.x + panel.width || other.x + other.width <= panel.x || other.y >= panel.y + panel.height || other.y + other.height <= panel.y;
    expect(apart, `${await button.getAttribute('aria-label') ?? await button.textContent()}`).toBe(true);
  }
  await context.close();
});

test('a lesson names the buttons of whatever opened it, and changes with the hands', async ({ page }) => {
  test.setTimeout(120_000);
  await installHands(page, 'gamepad');
  await page.goto('/tutorial');
  const open = page.locator('li[data-lesson="pass"]').getByRole('button'), name = page.locator('app-lesson-panel p kbd').last();
  // The controller lies there, but the lesson is opened by key.
  await open.press('Enter');
  await expect(name).toHaveText('J', { timeout: 40_000 });
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Alle Lektionen' }).click();
  await open.focus();
  await tapButton(page, 0);
  await expect(name).toHaveText('A', { timeout: 40_000 });
  await page.keyboard.press('KeyW');
  await expect(name).toHaveText('J');
});

test('reload, back and forward bring the lesson back and never turn it into a match', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page), panel = page.locator('app-lesson-panel .panel'), list = page.locator('li[data-lesson]');
  const lesson = async () => {
    await expect(panel).toBeVisible({ timeout: 40_000 });
    await expect(panel).toContainText('Schritt 1/2');
    await expect(panel).toHaveAttribute('aria-label', 'Pass und Steilpass');
  };
  await installHands(page, 'gamepad');
  await page.goto('/');
  await resetStorage(page);
  await openLesson(page, 'pass');
  await page.reload();
  await lesson();
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Alle Lektionen' }).click();
  await expect(list).toHaveCount(6);
  await page.goBack();
  await lesson();
  await page.goBack();
  await expect(list).toHaveCount(6);
  await page.goForward();
  await lesson();
  // B on the controller goes back as well.
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Alle Lektionen' }).click();
  await expect(list).toHaveCount(6);
  await tapButton(page, 1);
  await lesson();
  // "Play now" is a match all the same.
  await page.goto('/play');
  await expect(page.locator(CANVAS)).toBeVisible({ timeout: 40_000 });
  await expect(panel).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a phone held upright waits until it is turned, and a reload keeps the language', async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage(), clock = page.locator('.challenge-hud b').first();
  await page.goto('/');
  await resetStorage(page);
  await page.reload();
  await page.getByRole('button', { name: 'EN', exact: true }).tap();
  await page.goto('/challenges');
  await page.locator('article.card').nth(1).getByRole('button', { name: 'Start' }).tap();
  await expect(page.locator('.graphics-loading')).toHaveCount(0, { timeout: 30_000 });
  await expect(page.locator('.rotate-notice')).toContainText('Rotate device');
  await page.waitForTimeout(1500);
  await expect(clock).toHaveText('60.0');
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator('.rotate-notice')).toBeHidden();
  await expect(clock).not.toHaveText('60.0', { timeout: 15_000 });
  await page.reload();
  await expect(page.locator('.challenge-hud')).toContainText('Passes', { timeout: 40_000 });
  await context.close();
});

test('a lesson goes by the keys the player has chosen', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/');
  // V would pick the team-mate on the left.
  await seedStore(page, 'pitch-legends:controls:v1', { version: 1, keyboard: { pass: 'KeyV', 'move-right': 'KeyM' }, gamepad: {} });
  await openLesson(page, 'move');
  await expect(page.locator('app-lesson-panel p kbd')).toHaveText('W A S M');
  await openLesson(page, 'pass');
  await expect(page.locator('app-lesson-panel p kbd')).toHaveText(['W A S M', 'V']);
  for (const key of ['KeyM', 'KeyW', 'KeyV']) await page.keyboard.down(key);
  await page.waitForTimeout(150);
  await page.evaluate(() => { for (const code of ['KeyM', 'KeyW', 'KeyV']) document.body.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); });
  await expect(page.locator('app-lesson-panel .count .done')).toHaveCount(1, { timeout: 10_000 });
  for (const key of ['KeyM', 'KeyW', 'KeyV']) await page.keyboard.up(key);
});

test('after the way into the tutorial Tab goes on inside the page', async ({ page }) => {
  await page.goto('/modes');
  await page.locator('a.tile[href="/tutorial"]').press('Enter');
  await expect(page.locator('li[data-lesson]')).toHaveCount(6);
  await expect(page.locator('main')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('app-tutorial').getByRole('link').first()).toBeFocused();
});

test('the pass lesson can be done with the keys alone, however long somebody reads first', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = collectErrors(page);
  await page.goto('/');
  await resetStorage(page);
  await openLesson(page, 'pass');
  const panel = page.locator('app-lesson-panel'), done = panel.locator('.count .done'), result = page.locator('app-lesson-result');
  const directions = [['KeyD', 'KeyW'], ['KeyD', 'KeyS'], ['KeyW']];
  /** Reads, charges with the direction held and lets go of everything together. */
  const play = async (sides: number, button: string) => {
    await page.waitForTimeout(2500);
    if (await result.isVisible()) return;
    const keys = [...directions[await done.count() % sides], button];
    for (const key of keys) await page.keyboard.down(key);
    await page.waitForTimeout(150);
    await page.evaluate((codes) => { for (const code of codes) document.body.dispatchEvent(new KeyboardEvent('keyup', { code, key: code, bubbles: true })); }, keys);
    for (const key of keys) await page.keyboard.up(key);
  };
  let tries = 0;
  for (; tries < 8 && (await panel.textContent())?.includes('Schritt 1/2'); tries++) await play(3, 'KeyJ');
  await expect(panel).toContainText('Schritt 2/2');
  for (; tries < 14 && !(await result.isVisible()); tries++) await play(2, 'KeyK');
  await expect(result).toBeVisible({ timeout: 10_000 });
  expect(tries).toBeLessThanOrEqual(7);
  expect(errors).toEqual([]);
});
