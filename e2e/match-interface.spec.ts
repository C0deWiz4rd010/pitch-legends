import { expect, Page, test } from '@playwright/test';
import { collectErrors } from './console';
import { readStore } from './storage';

const HUD_PREFS = 'pitch-legends:hud:v1';
const SECTIONS = ['Taktik', 'Wechsel', 'Kamera', 'Anzeige', 'Ton', 'Statistik'];

async function openMatch(page: Page): Promise<void> {
  await page.goto('/play');
  await expect(page.locator('canvas[aria-label="Live football pitch"]')).toHaveAttribute('data-renderer', 'three-webgl2', { timeout: 30_000 });
  await expect(page.locator('.graphics-loading')).toHaveCount(0, { timeout: 30_000 });
  await expect(page.locator('.scoreboard')).toBeVisible();
}

const pause = (page: Page) => page.getByRole('dialog', { name: 'Pausenmenü' });
const section = (page: Page, name: string) => pause(page).getByRole('tab', { name: new RegExp(`^${name}`) });

test('the live picture holds the score, the menu button and the key hints only', async ({ page }) => {
  const errors = collectErrors(page);
  await openMatch(page);
  await expect(page.getByRole('button', { name: 'Match pausieren' })).toBeVisible();
  // Player card and minimap are drawn on the canvas; everything else that can be pressed waits in the pause menu.
  const pressable = page.locator('app-match').locator('button:visible, a:visible, input:visible, select:visible');
  await expect(pressable).toHaveCount(1);
  await expect(page.locator('.pause-layer, .quick-wheel, .auto-chip, .coach-strip')).toHaveCount(0);
  // Score, menu and hints stay at the edges: the middle of the picture belongs to the game.
  const free = await page.evaluate(() => [.25, .4, .5, .6, .75].every(y => [.05, .3, .5, .7, .95].every(x =>
    document.elementFromPoint(innerWidth * x, innerHeight * y)?.matches('canvas[aria-label="Live football pitch"]'))));
  expect(free).toBe(true);
  expect(errors).toEqual([]);
});

test('key hints follow the possession and can be switched off', async ({ page }) => {
  test.setTimeout(120_000);
  await openMatch(page);
  const hints = page.locator('app-match-hints');
  await page.keyboard.press('KeyJ', { delay: 400 });
  // Own ball: passing options. Ball at the other side: defending keys.
  await expect(hints).toContainText(/Steilpass|Mitspieler in die Tiefe schicken/, { timeout: 45_000 });
  await expect(async () => {
    // Shooting from the centre gives the ball away.
    await page.keyboard.press('KeyL', { delay: 300 });
    await expect(hints).toContainText(/Stellen/, { timeout: 4_000 });
  }).toPass({ timeout: 60_000 });
  await page.keyboard.press('Escape');
  await section(page, 'Anzeige').click();
  const toggle = pause(page).getByRole('button', { name: 'Tastenhinweise' });
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Weiterspielen' }).click();
  await expect(pause(page)).toHaveCount(0);
  await expect(page.locator('.scoreboard')).toBeVisible();
  // Long enough for the ball to change hands several times.
  await page.waitForTimeout(1500);
  await expect(hints).toHaveCount(0);
});

test('the pause menu works with the keyboard alone', async ({ page }) => {
  await openMatch(page);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Weiterspielen' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(section(page, 'Taktik')).toBeFocused();
  for (const name of [...SECTIONS.slice(1), SECTIONS[0]]) {
    await page.keyboard.press('ArrowDown');
    await expect(section(page, name)).toBeFocused();
    await expect(section(page, name)).toHaveAttribute('aria-selected', 'true');
    await expect(pause(page).getByRole('tab', { selected: true })).toHaveCount(1);
  }
  await page.keyboard.press('ArrowUp');
  await expect(section(page, 'Statistik')).toHaveAttribute('aria-selected', 'true');
  // Focus does not leave the menu in either direction.
  await page.getByRole('button', { name: 'Weiterspielen' }).focus();
  await page.keyboard.press('Shift+Tab');
  expect(await pause(page).evaluate(menu => menu.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Weiterspielen' })).toBeFocused();
  await page.keyboard.press('KeyQ');
  await expect(section(page, 'Taktik')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(pause(page)).toHaveCount(0);
});

test('display options apply at once and survive a reload', async ({ page }) => {
  await openMatch(page);
  await page.keyboard.press('Escape');
  await section(page, 'Anzeige').click();
  const menu = pause(page);
  await menu.getByRole('button', { name: 'Unten links' }).click();
  await menu.getByRole('button', { name: 'Blau und Orange' }).click();
  await menu.getByRole('button', { name: '115 %' }).click();
  await menu.getByRole('button', { name: 'Hoher Kontrast' }).click();
  await menu.getByRole('slider', { name: 'Größe der Spielanzeige' }).fill('120');
  await expect(page.locator('body')).toHaveClass(/high-contrast/);
  const stored = { minimap: 'bottom-left', safeColors: true, textScale: 1.15, highContrast: true, scale: 1.2 };
  await expect.poll(() => readStore(page, HUD_PREFS)).toMatchObject(stored);

  await page.reload();
  await expect(page.locator('.graphics-loading')).toHaveCount(0, { timeout: 30_000 });
  await expect(page.locator('.scoreboard')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('body')).toHaveClass(/high-contrast/);
  await page.keyboard.press('Escape');
  await section(page, 'Anzeige').click();
  for (const name of ['Unten links', 'Blau und Orange', '115 %', 'Hoher Kontrast']) {
    await expect(menu.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
  }
  await expect(menu.getByRole('slider', { name: 'Größe der Spielanzeige' })).toHaveValue('120');
  await menu.getByRole('button', { name: 'Anzeige zurücksetzen' }).click();
  await expect(page.locator('body')).not.toHaveClass(/high-contrast/);
});

for (const viewport of [{ width: 1280, height: 720 }, { width: 844, height: 390 }]) {
  test.describe(`pause menu at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport, screen: viewport, hasTouch: viewport.height < 500 });

    test('sections and rail stay apart and inside the picture', async ({ page }) => {
      await openMatch(page);
      await page.getByRole('button', { name: 'Match pausieren' }).click();
      for (const name of SECTIONS) {
        await section(page, name).click();
        await expect(section(page, name)).toHaveAttribute('aria-selected', 'true');
        const layout = await pause(page).evaluate(menu => {
          const rect = (selector: string) => menu.querySelector(selector)!.getBoundingClientRect();
          const content = menu.querySelector<HTMLElement>('.section')!, rail = menu.querySelector<HTMLElement>('.rail')!;
          const panel = rect('.panel'), left = content.getBoundingClientRect().left, right = content.getBoundingClientRect().right;
          return {
            apart: rect('.rail').right <= left + .5,
            inside: panel.left >= 0 && panel.top >= 0 && panel.right <= innerWidth && panel.bottom <= innerHeight,
            sideways: [content.scrollWidth - content.clientWidth, rail.scrollWidth - rail.clientWidth],
            sticksOut: [...content.querySelectorAll('button, input, label, h3')].filter(element => {
              const box = element.getBoundingClientRect();
              return box.width > 0 && (box.left < left - .5 || box.right > right + .5);
            }).length,
          };
        });
        expect(layout, name).toEqual({ apart: true, inside: true, sideways: [0, 0], sticksOut: 0 });
      }
      // Every entry of the rail can be reached, on a phone by scrolling.
      const leave = pause(page).getByRole('link');
      await leave.scrollIntoViewIfNeeded();
      await expect(leave).toBeInViewport({ ratio: 1 });
    });
  });
}

test('the camera comes closer in three steps, by key and in the pause menu, and remembers it', async ({ page }) => {
  const errors = collectErrors(page);
  await openMatch(page);
  await page.keyboard.press('c');
  await expect(page.locator('.zoom-note')).toHaveText('Kamera: Weit');
  await expect.poll(() => readStore(page, HUD_PREFS).then((prefs) => prefs?.cameraZoom)).toBe('wide');
  await page.getByRole('button', { name: 'Match pausieren' }).click();
  await section(page, 'Kamera').click();
  const steps = pause(page).getByRole('group', { name: 'Wie nah' });
  await expect(steps.getByRole('button', { name: /^Weit/ })).toHaveAttribute('aria-pressed', 'true');
  await steps.getByRole('button', { name: /^Hautnah/ }).click();
  await expect(steps.locator('[aria-pressed="true"]')).toHaveCount(1);
  await expect.poll(() => readStore(page, HUD_PREFS).then((prefs) => prefs?.cameraZoom)).toBe('tight');
  await page.reload();
  await expect(page.locator('.scoreboard')).toBeVisible({ timeout: 30_000 });
  expect((await readStore(page, HUD_PREFS))?.cameraZoom).toBe('tight');
  expect(errors).toEqual([]);
});
