import { expect, Page, test } from '@playwright/test';
import { collectErrors } from './console';

async function startMatch(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Verein gründen' }).click();
  await page.getByPlaceholder('Alex Stone').fill('Sprite Tester');
  await page.getByPlaceholder('Harbour City').fill('Sprite City');
  await page.getByLabel(/Kürzel/).fill('SP2');
  await page.locator('button').filter({ hasText: /start|karriere|begin/i }).first().click();
  await expect(page.locator('.match-stage')).toBeVisible();
  await page.locator('.topbar a[href="/match"]').click();
  await page.getByRole('button', { name: /anpfiff/i }).click();
  await page.getByRole('button', { name: /intro/i }).click();
  const handbook = page.locator('dialog[open]');
  await handbook.waitFor({ state: 'visible', timeout: 1500 }).catch(() => undefined);
  if (await handbook.isVisible()) await handbook.getByRole('button', { name: /verstanden|got it/i }).click();
  await expect(page.locator('canvas[aria-label="Live football pitch"]')).toBeVisible();
}

test('career football uses the shared 3D renderer and all 22 active players', { tag: '@cross' }, async ({ page }, testInfo) => {
  const errors = collectErrors(page);
  await startMatch(page);
  const canvas = page.locator('canvas[aria-label="Live football pitch"]');
  await expect(canvas).toHaveAttribute('data-renderer','three-webgl2',{timeout:30_000});
  await expect(page.locator('.graphics-loading')).toHaveCount(0, { timeout: 30_000 });
  await expect(canvas).toHaveAttribute('data-match-state', /"activePlayers":22/, { timeout: 15_000 });
  // The controlled side may have the kick-off. Release a pass before testing movement.
  await page.keyboard.press('KeyJ', { delay: 450 });
  await expect(canvas).toHaveAttribute('data-match-state', /"rule":"playing"/, { timeout: 15_000 });
  // Move laterally out of the kick-off crowd before checking that the live player responds.
  await page.keyboard.down('KeyW');
  try {
    await expect.poll(async () => JSON.parse((await canvas.getAttribute('data-match-state'))!).vy, { timeout: 15_000 }).toBeLessThan(-1);
  } finally { await page.keyboard.up('KeyW'); }
  const layout = await page.evaluate(() => {
    const score = document.querySelector('.scoreboard')!.getBoundingClientRect();
    const pitch = document.querySelector('canvas[aria-label="Live football pitch"]')!.getBoundingClientRect();
    return {scoreCenter:score.left+score.width/2,center:innerWidth/2,pitchWidth:pitch.width,pitchHeight:pitch.height,width:innerWidth,height:innerHeight};
  });
  expect(Math.abs(layout.scoreCenter-layout.center)).toBeLessThan(2);
  expect(layout.pitchWidth).toBe(layout.width);
  expect(layout.pitchHeight).toBe(layout.height);
  await page.getByRole('button',{name:'KAMERA · ARCADE'}).click();
  await expect(page.getByRole('button',{name:'KAMERA · TV'})).toBeVisible();
  await page.getByRole('button',{name:'KAMERA · TV'}).click();
  await page.getByRole('button',{name:'KAMERA · TAKTIK'}).click();
  await page.screenshot({ path: testInfo.outputPath('career-three-live.png'), fullPage: false });
  expect(errors).toEqual([]);
});
