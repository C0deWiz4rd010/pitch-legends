import { expect, test } from '@playwright/test';
import { collectErrors } from './console';
import { storeKeys } from './storage';

test('standalone 3D football renders and accepts movement without creating a career', async ({ page }, info) => {
  test.setTimeout(60_000);
  const errors = collectErrors(page);
  await page.goto('/');
  await page.getByRole('link', { name: /sofort spielen|play now/i }).click();
  const pitch = page.locator('canvas[aria-label="Live football pitch"]');
  await expect(pitch).toHaveAttribute('data-renderer', 'three-webgl2', { timeout: 30_000 });
  await expect(page.locator('.graphics-loading')).toHaveCount(0, { timeout: 30_000 });
  await expect(pitch).toHaveAttribute('data-graphics', /drawCalls/, { timeout: 15_000 });
  await page.keyboard.press('KeyJ');
  await expect(pitch).toHaveAttribute('data-match-state', /"rule":"playing"/, { timeout: 15_000 });
  const before = JSON.parse((await pitch.getAttribute('data-match-state'))!);
  await page.keyboard.down('KeyW');
  await page.keyboard.down('ShiftLeft');
  // Sprint out of the kick-off crowd. Read velocity while the keys are held because the player starts braking on release.
  try {
    await expect.poll(async () => {
      const state = JSON.parse((await pitch.getAttribute('data-match-state'))!);
      return state.tick > before.tick + 10 && state.vy < -1;
    }, { timeout: 15_000 }).toBe(true);
  } finally {
    await page.keyboard.up('ShiftLeft');
    await page.keyboard.up('KeyW');
  }
  const graphics = JSON.parse((await pitch.getAttribute('data-graphics'))!);
  expect(graphics.drawCalls).toBeGreaterThan(20);
  expect(graphics.drawCalls).toBeLessThan(250);
  await page.screenshot({ path: info.outputPath('three-playground.png'), fullPage: false });
  const careerKeys = (await storeKeys(page)).filter(key => /pitch-legends:(save|match-checkpoint)/.test(key));
  expect(careerKeys).toEqual([]);
  expect(errors).toEqual([]);
});
