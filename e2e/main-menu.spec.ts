import { expect, Page, test } from '@playwright/test';

async function startCareer(page: Page, club: string) {
  await page.getByRole('button', { name: /verein gründen|neue karriere/i }).click();
  await page.getByPlaceholder('Alex Stone').fill('Mara Menu');
  await page.getByPlaceholder('Harbour City').fill(club);
}

test('the main menu is driven by arrow keys, and the career form opens and closes', { tag: '@cross' }, async ({ page }) => {
  await page.goto('/');
  const menu = page.getByRole('navigation', { name: 'Hauptmenü' });
  await expect(menu.getByRole('link', { name: 'Sofort spielen' })).toBeVisible();
  // The first key press takes the highlighted entry, the next ones move on; upwards it wraps around.
  await page.keyboard.press('ArrowDown');
  await expect(menu.getByRole('link', { name: 'Sofort spielen' })).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(menu.getByRole('link', { name: 'Erfolge' })).toBeFocused();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
  await expect(menu.getByRole('link', { name: 'Endstation' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(menu.getByRole('button', { name: 'Verein gründen' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Deine Karriere' })).toBeFocused();
  await page.getByRole('button', { name: 'Karriere starten' }).click();
  await expect(page.getByRole('alert')).toContainText('Vereinsnamen');
  await page.keyboard.press('Escape');
  await expect(menu.getByRole('button', { name: 'Verein gründen' })).toBeFocused();
});

test('the menu never scrolls sideways and keeps every entry on screen', async ({ page }) => {
  for (const [width, height] of [[1920, 1080], [1280, 720], [768, 1024], [390, 844], [844, 390], [360, 640]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('.entry').last()).toBeInViewport({ ratio: 1 });
    const wide = () => page.evaluate(() => [...document.querySelectorAll('.start, .setup, .form')].some((element) => element.scrollWidth > element.clientWidth + 1));
    expect(await wide(), `${width}x${height}`).toBe(false);
    await page.getByRole('button', { name: 'Verein gründen' }).click();
    expect(await wide(), `career ${width}x${height}`).toBe(false);
  }
});

test('a running career is offered first in the menu and is only replaced after a second click', async ({ page }) => {
  await page.goto('/');
  await startCareer(page, 'Verne City');
  await page.getByRole('button', { name: 'Karriere starten' }).click();
  await page.locator('.sidebar').getByRole('link', { name: 'Hauptmenü' }).click();
  await expect(page).toHaveURL(/\/menu$/);
  await expect(page.locator('.entry').first()).toHaveText('Karriere fortsetzen');
  await expect(page.locator('.hint')).toContainText('Verne City');
  await startCareer(page, 'Other Town');
  await page.getByRole('button', { name: 'Karriere starten' }).click();
  await page.getByRole('button', { name: 'Alte Karriere wirklich ersetzen' }).waitFor();
  await page.getByRole('button', { name: 'Hauptmenü' }).click();
  await page.getByRole('link', { name: 'Karriere fortsetzen' }).click();
  await expect(page.locator('.sidebar .brand')).toContainText('Verne City');
});

test('the footballer on the stage wears the kit that is being designed', async ({ page }) => {
  test.slow();
  await page.goto('/');
  const stage = page.locator('app-start canvas');
  await expect(stage).toHaveAttribute('data-ready', 'true', { timeout: 60_000 });
  await page.getByRole('button', { name: 'Verein gründen' }).click();
  const colour = () => page.locator('.start').evaluate((element) => getComputedStyle(element).getPropertyValue('--club'));
  const before = await colour();
  await page.getByRole('button', { name: /auswärts/i }).click();
  await expect.poll(colour).not.toBe(before);
});
