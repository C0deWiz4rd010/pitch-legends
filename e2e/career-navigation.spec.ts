import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Verein gründen' }).click();
  await page.getByPlaceholder('Alex Stone').fill('Nora Navi');
  await page.getByPlaceholder('Harbour City').fill('Navi City');
  await page.getByRole('button', { name: 'Karriere starten' }).click();
  await expect(page.getByTestId('career')).toBeVisible();
});

test('areas lead to their pages and list the sub pages as tabs', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(page.locator('.sidebar nav a')).toHaveCount(7);
  await page.locator('.sidebar nav').getByRole('link', { name: 'Team', exact: true }).click();
  await expect(page).toHaveURL(/\/squad$/);
  await page.locator('.area-tabs').getByRole('link', { name: 'Taktik' }).click();
  await expect(page).toHaveURL(/\/tactics$/);
  await expect(page.locator('.sidebar nav a[aria-current]')).toHaveText(/Team/);
  const formation = page.locator('.command-head select');
  await expect(formation).toHaveValue(/./);
  const shown = await formation.evaluate((select: HTMLSelectElement) => select.selectedOptions[0].text.trim());
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Taktik, ${shown}`);
});

test('the phone menu opens sub pages and closes on the current page too', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const menu = page.locator('.sidebar');
  const burger = page.locator('.topbar button').first();
  await expect(menu).toBeHidden();
  for (let visit = 0; visit < 2; visit++) {
    await burger.click();
    await expect(menu).toBeVisible();
    await menu.getByRole('link', { name: 'Finanzen' }).click();
    await expect(page).toHaveURL(/\/finances$/);
    await expect(menu).toBeHidden();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('the cabinet of a phone takes the focus, closes with Escape and goes away when the window grows', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const burger = page.getByRole('button', { name: 'Menü öffnen' }), cabinet = page.getByRole('dialog', { name: 'Menü' });
  await burger.click();
  await expect(cabinet.getByRole('link', { name: 'Zentrale' })).toHaveAttribute('aria-current', 'true');
  expect(await cabinet.evaluate((element) => element.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(cabinet).toBeHidden();
  await expect(burger).toBeFocused();
  await burger.click();
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(cabinet).toHaveCount(0);
  await expect(page.locator('.sidebar nav a')).toHaveCount(7);
});
