import { expect, Page, test } from '@playwright/test';
import { resetStorage } from './storage';

async function createCareer(page: Page): Promise<void> {
  await page.goto('/');
  await resetStorage(page);
  await page.reload();
  await page.getByRole('button', { name: 'Verein gründen' }).click();
  await page.getByPlaceholder('Alex Stone').fill('Tactical Tester');
  await page.getByPlaceholder('Harbour City').fill('Tactic Town');
  await page.getByLabel(/Kürzel/).fill('TCT');
  const start = page.locator('button').filter({ hasText: /start|karriere|begin/i }).first();
  await start.click();
  await page.goto('/tactics');
  await expect(page.locator('.tactic-pitch')).toBeVisible();
}

test('tactics workspace stays inside the app viewport and keeps its controls reachable', { tag: '@cross' }, async ({ page }) => {
  await createCareer(page);
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 1024, height: 768 },
    { width: 844, height: 390 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    expect(await page.evaluate(() => ({
      horizontal: document.documentElement.scrollWidth > innerWidth,
      vertical: document.documentElement.scrollHeight > innerHeight,
      contentBottom: Math.round(document.querySelector('main.content')!.getBoundingClientRect().bottom),
      viewportBottom: innerHeight,
    }))).toEqual({ horizontal: false, vertical: false, contentBottom: viewport.height, viewportBottom: viewport.height });
    await expect(page.locator('.command-head')).toBeInViewport();
  }
});

test('presets, lineup swap and keyboard shape editing are interactive', { tag: '@cross' }, async ({ page }) => {
  await createCareer(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('tab', { name: /spielidee|game plan/i }).click();
  const counter = page.locator('.preset-grid button').filter({ hasText: /konter|counter/i });
  await counter.click();
  await expect(counter).toHaveAttribute('aria-pressed', 'true');

  const slots = page.locator('.formation-slot');
  const firstName = await slots.nth(1).locator('.slot-copy b').textContent();
  const secondName = await slots.nth(2).locator('.slot-copy b').textContent();
  await slots.nth(1).dragTo(slots.nth(2));
  await expect(slots.nth(1).locator('.slot-copy b')).toHaveText(secondName!);
  await expect(slots.nth(2).locator('.slot-copy b')).toHaveText(firstName!);

  const modeToggle = page.locator('.mode-toggle');
  await modeToggle.click();
  await expect(modeToggle).toHaveAttribute('aria-pressed', 'true');
  await slots.nth(3).focus();
  const before = await slots.nth(3).evaluate((element: HTMLElement) => element.style.left);
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => slots.nth(3).evaluate((element: HTMLElement) => element.style.left)).not.toBe(before);
});

const nameOn = (page: Page, place: number) => page.locator('.formation-slot .slot-copy b').nth(place);

test('the keyboard swaps two men, puts one back and takes a step back', { tag: '@cross' }, async ({ page }) => {
  await createCareer(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const slots = page.locator('.formation-slot'), first = (await nameOn(page, 1).textContent())!, second = (await nameOn(page, 2).textContent())!;
  await slots.nth(1).focus();
  await page.keyboard.press('Enter');
  await expect(slots.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Enter');
  await expect(slots.nth(1)).toHaveClass(/kit-armed/);
  await page.keyboard.press('Escape');
  await expect(slots.nth(1)).not.toHaveClass(/kit-armed/);
  await page.keyboard.press('Enter');
  // Arrows walk from magnet to magnet: below the left-back stands the centre-back.
  await page.keyboard.press('ArrowDown');
  await expect(slots.nth(2)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(nameOn(page, 1)).toHaveText(second);
  await expect(nameOn(page, 2)).toHaveText(first);
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(nameOn(page, 1)).toHaveText(first);
  await expect(page.getByRole('button', { name: 'Rückgängig' })).toBeDisabled();
});

test('men come from the bench and go back to it by pushing', { tag: '@cross' }, async ({ page }) => {
  await createCareer(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const slots = page.locator('.formation-slot'), bench = page.locator('.bench-player'), off = (await nameOn(page, 9).textContent())!, sits = await bench.count();
  await slots.nth(9).dragTo(page.locator('.bench h2'));
  await expect(nameOn(page, 9)).toHaveText('frei');
  await expect(bench).toHaveCount(sits + 1);
  await expect(page.locator('.facts')).toContainText('10/11');
  // With a man missing the best eleven is the next step, and only then.
  await expect(page.locator('.kit-band.auto')).toBeVisible();
  await bench.filter({ hasText: off }).dragTo(slots.nth(9));
  await expect(nameOn(page, 9)).toHaveText(off);
  await expect(page.locator('.kit-band.auto')).toHaveCount(0);
});

test('orders change what the chalk shows', async ({ page }) => {
  await createCareer(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('.formation-slot').nth(10).click();
  await page.getByRole('tab', { name: 'Rollen' }).click();
  const drawn = () => page.locator('path.run').evaluateAll((paths) => paths.map((path) => path.getAttribute('d')).join());
  const before = await drawn();
  await page.getByRole('checkbox', { name: 'Position halten' }).check();
  await expect(page.locator('#brief')).toContainText('Bleibt in der Nähe seines Platzes');
  await expect.poll(drawn).not.toBe(before);
  await page.getByRole('button', { name: 'Ohne Ball' }).click();
  await expect(page.locator('.legend')).toContainText('auf den Ball');
});

test('on a phone the pitch stands upright and the other tabs take its place', { tag: '@cross' }, async ({ page }) => {
  await createCareer(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const pitch = page.locator('.tactic-pitch'), bounds = (await pitch.boundingBox())!;
  expect(bounds.height).toBeGreaterThan(bounds.width);
  // The own goal is at the lower end: the keeper stands below the striker.
  const top = async (place: number) => (await page.locator('.formation-slot').nth(place).boundingBox())!.y;
  expect(await top(0)).toBeGreaterThan(await top(10));
  await expect(page.locator('.bench-player').first()).toBeInViewport();
  for (const tab of ['Spielidee', 'Rollen', 'Standards']) {
    await page.getByRole('tab', { name: tab }).click();
    await expect(pitch).toBeHidden();
    await expect(page.locator('.inspector')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Beste Elf' })).toBeInViewport();
  }
});

test.describe('with a finger', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test('a man is pushed from the bench onto the pitch', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'only this browser lets a test draw with a finger');
    await createCareer(page);
    const client = await page.context().newCDPSession(page), from = (await page.locator('.bench-player').first().boundingBox())!, to = (await page.locator('.formation-slot').nth(5).boundingBox())!;
    const name = (await page.locator('.bench-player .of b').first().evaluate((element) => element.lastChild!.textContent))!;
    const start = { x: from.x + from.width / 2, y: from.y + 30 }, end = { x: to.x + to.width / 2, y: to.y + to.height / 2 };
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
    for (let step = 1; step <= 12; step++) await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: start.x + ((end.x - start.x) * step) / 12, y: start.y + ((end.y - start.y) * step) / 12 }] });
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(nameOn(page, 5)).toHaveText(name);
    await expect(page.locator('[data-ghost]')).toHaveCount(0);
  });
});
