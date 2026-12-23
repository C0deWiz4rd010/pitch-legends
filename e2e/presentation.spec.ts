import { expect, Page, test } from '@playwright/test';
import { collectErrors } from './console';

async function createCareer(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Verein gründen' }).click();
  await page.getByPlaceholder('Alex Stone').fill('Pixel Coach');
  await page.getByPlaceholder('Harbour City').fill('Neon Harbour');
  await page.getByLabel(/Kürzel/).fill('NHC');
  await page.getByRole('button', { name: /karriere starten|start career/i }).click();
  await expect(page.locator('.match-stage')).toBeVisible();
}

test('command centre stays responsive and keeps the primary match action visible', { tag: '@cross' }, async ({ page }) => {
  await createCareer(page);
  for (const viewport of [{ width: 1440, height: 900 }, { width: 1024, height: 768 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await expect(page.locator('.match-stage .primary-action').first()).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  }
});

test('mobile career objectives clamp progress without horizontal overflow', { tag: '@cross' }, async ({ page }) => {
  await createCareer(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const objectives = page.locator('.objectives');
  await objectives.scrollIntoViewIfNeeded();
  await expect(objectives).toBeVisible();
  const firstProgress = objectives.locator('.objective > i > em').first();
  const dimensions = await firstProgress.evaluate((bar) => ({
    bar: bar.getBoundingClientRect().width,
    track: bar.parentElement!.getBoundingClientRect().width,
    objectivesScroll: (bar.closest('.objectives') as HTMLElement).scrollWidth,
    objectivesClient: (bar.closest('.objectives') as HTMLElement).clientWidth,
  }));
  expect(dimensions.bar).toBeLessThanOrEqual(dimensions.track);
  expect(dimensions.objectivesScroll).toBeLessThanOrEqual(dimensions.objectivesClient);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
});

test('PWA manifest exposes branded regular and maskable install icons', { tag: '@cross' }, async ({ page, request }) => {
  await page.goto('/');
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', 'manifest.webmanifest');
  const manifestResponse = await request.get('/manifest.webmanifest');
  expect(manifestResponse.ok()).toBe(true);
  const manifest = await manifestResponse.json();
  expect(manifest.name).toBe('Pitch Legends');
  expect(manifest.display).toBe('fullscreen');
  expect(manifest.display_override).toEqual(expect.arrayContaining(['fullscreen', 'standalone']));
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute('content', /viewport-fit=cover/);
  expect(manifest.icons).toEqual(expect.arrayContaining([
    expect.objectContaining({ sizes: '192x192', purpose: 'any' }),
    expect.objectContaining({ sizes: '512x512', purpose: 'any' }),
    expect.objectContaining({ sizes: '512x512', purpose: 'maskable' }),
  ]));
  for (const icon of manifest.icons) {
    const iconResponse = await request.get(`/${icon.src}`);
    expect(iconResponse.ok()).toBe(true);
    expect(iconResponse.headers()['content-type']).toContain('image/png');
  }
});

test('handbook exposes the real pass binding and keeps focus inside its native dialog', { tag: '@cross' }, async ({ page }) => {
  await createCareer(page);
  await page.getByRole('button', { name: /steuerung/i }).first().click();
  const dialog = page.locator('dialog[open]');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Dein erster Spielzug' })).toBeVisible();
  const pass = dialog.locator('article').filter({ hasText: 'Kurzpass / Stellungstackling' });
  await expect(pass.locator('kbd')).toHaveText('J');
  await dialog.getByRole('button', { name: 'Touch', exact: true }).click();
  await expect(pass.locator('kbd')).toHaveText('Pass');
  await expect(dialog.getByRole('img', { name: /vorschau des touch-layouts/i })).toBeVisible();
  expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('the main menu takes players to career setup, the studio and the current controls guide', { tag: '@cross' }, async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /pitch legends/i })).toBeVisible();
  await expect(page.getByRole('link', { name: /sofort spielen/i })).toHaveAttribute('href', '/play');
  await expect(page.getByRole('link', { name: /spielerwerkstatt/i })).toHaveAttribute('href', '/players');
  await page.getByRole('button', { name: 'Verein gründen' }).click();
  await expect(page.getByRole('heading', { name: 'Deine Karriere' })).toBeFocused();
  const clubStudio = page.getByRole('region', { name: 'Vereinsstudio' });
  const designs = clubStudio.locator('app-club-crest, app-mini-kit');
  await expect(designs).toHaveCount(4);
  const firstDesign = await designs.evaluateAll(items => items.map(item => item.innerHTML));
  await clubStudio.getByRole('button', { name: /design würfeln/i }).click();
  await expect.poll(() => designs.evaluateAll(items => items.map(item => item.innerHTML))).not.toEqual(firstDesign);
  await page.getByRole('link', { name: 'Steuerung', exact: true }).click();
  await page.getByRole('button', { name: 'Ändern: Kurzpass / Stellungstackling' }).click();
  await page.keyboard.press('KeyN');
  await page.getByRole('button', { name: 'Spielanleitung öffnen' }).click();
  const dialog = page.getByRole('dialog', { name: 'So spielst du' });
  await expect(dialog.locator('article').filter({ hasText: 'Kurzpass / Stellungstackling' }).locator('kbd')).toHaveText('N');
  await dialog.getByRole('button', { name: 'Gamepad', exact: true }).click();
  await dialog.getByRole('button', { name: 'Taktik', exact: true }).click();
  await expect(dialog.locator('article').filter({ hasText: 'Quick-Taktik' }).locator('kbd')).toHaveText('Pause → Taktik');
  await page.keyboard.press('Escape');
  await page.getByRole('tab', { name: 'Touch' }).click();
  await expect(page.getByRole('img', { name: 'Vorschau der Touch-Steuerung' })).toBeVisible();
  await page.getByRole('button', { name: 'Spielanleitung öffnen' }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Touch', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('player identity loads offline and live AUTO remains reversible', { tag: '@cross' }, async ({ page }) => {
  const errors = collectErrors(page);
  await createCareer(page);
  await page.goto('/squad');
  await page.locator('.pcard').first().click();
  const portrait = page.locator('.player-visuals img').first();
  await expect(portrait).toHaveAttribute('src', /^data:image\/(?:png|svg\+xml)/, {timeout:30_000});
  expect(await portrait.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);

  await page.goto('/');
  await page.setViewportSize({ width: 844, height: 390 });
  await page.getByRole('link', { name: /auto-match/i }).click();
  await expect(page.locator('canvas[aria-label="Live football pitch"]')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('.graphics-loading')).toHaveCount(0, { timeout: 30_000 });
  await page.getByRole('button', { name: /intro/i }).click();
  const auto = page.locator('.auto-chip');
  await expect(auto).toContainText('KI spielt');
  await auto.click();
  await expect(auto).toHaveCount(0);
  await page.keyboard.press('Escape');
  const autoToggle = page.locator('.pause-layer').getByRole('button', { name: 'KI spielen lassen' });
  await expect(autoToggle).toHaveAttribute('aria-pressed', 'false');
  await autoToggle.click();
  await expect(autoToggle).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Weiterspielen' }).click();
  await expect(auto).toContainText('KI spielt');
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  expect(errors).toEqual([]);
});
