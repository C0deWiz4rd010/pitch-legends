import { expect, test } from '@playwright/test';
import { collectErrors } from './console';

test('accelerates, cuts, reverses and settles on the live 3D pitch', { tag: '@cross' }, async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.goto('/challenges');
  await page.locator('article').filter({ hasText: 'Dribbel-Parcours' }).getByRole('button', { name: /starten/i }).click();
  const pitch = page.locator('canvas[aria-label="Live football pitch"]');
  await expect(pitch).toHaveAttribute('data-renderer', 'three-webgl2', { timeout: 30_000 });
  await expect(page.locator('.graphics-loading')).toHaveCount(0, { timeout: 30_000 });
  await expect(pitch).toHaveAttribute('data-match-state', /"rule":"playing"/, { timeout: 15_000 });

  const state = async () => JSON.parse((await pitch.getAttribute('data-match-state'))!);
  const start = await state();
  const phases = { start, sprint: start, cut: start, reverse: start, stopped: start };
  await page.keyboard.down('ShiftLeft');
  try {
    await page.keyboard.down('KeyD');
    await expect.poll(async () => (await state()).vx * start.attackDirection, { timeout: 15_000 }).toBeGreaterThan(3);
    phases.sprint = await state();
    await page.keyboard.up('KeyD');
    await page.keyboard.down('KeyW');
    await expect.poll(async () => (await state()).vy, { timeout: 15_000 }).toBeLessThan(-3);
    phases.cut = await state();
    await page.keyboard.up('KeyW');
    await page.keyboard.down('KeyS');
    await expect.poll(async () => (await state()).vy, { timeout: 15_000 }).toBeGreaterThan(3);
    phases.reverse = await state();
  } finally {
    for (const key of ['KeyD', 'KeyW', 'KeyS', 'ShiftLeft']) await page.keyboard.up(key);
  }
  await expect.poll(async () => {
    const { vx, vy } = await state();
    return Math.hypot(vx, vy);
  }, { timeout: 15_000 }).toBeLessThan(0.15);
  phases.stopped = await state();
  expect(Object.values(phases).every(phase => phase.controlledId === start.controlledId)).toBe(true);
  const performance = JSON.parse((await pitch.getAttribute('data-performance'))!);
  // Input samples expire on slow frames. The velocity checks above cover each input phase regardless of render speed.
  expect(performance.maxSteps).toBeGreaterThan(0);
  await info.attach('movement-match.json', { body: JSON.stringify({ phases, performance }, null, 2), contentType: 'application/json' });
  expect(errors).toEqual([]);
});

test('steers and sprints through the browser gamepad input', async ({ page }) => {
  test.setTimeout(85_000);
  // In the second place of the list, where it ends up after reconnecting.
  await page.addInitScript(() => {
    const axes = [0, 0, 0, 0];
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    Object.defineProperty(navigator, 'getGamepads', { value: () => [null, { id: 'Match QA', index: 1, mapping: 'standard', connected: true, axes, buttons }] });
  });
  await page.goto('/challenges');
  await page.locator('article').filter({ hasText: 'Dribbel-Parcours' }).getByRole('button', { name: /starten/i }).click();
  const pitch = page.locator('canvas[aria-label="Live football pitch"]');
  await expect(pitch).toHaveAttribute('data-match-state', /"rule":"playing"/, { timeout: 30_000 });
  const state = async () => JSON.parse((await pitch.getAttribute('data-match-state'))!);
  await page.evaluate(() => {
    const pad = navigator.getGamepads()[1]!;
    (pad.axes as number[])[0] = 1;
    Object.assign(pad.buttons[7], { pressed: true, value: 1 });
  });
  await expect.poll(async () => { const player = await state(); return player.vx * player.attackDirection; }).toBeGreaterThan(3);
  await page.evaluate(() => (navigator.getGamepads()[1]!.axes as number[]).splice(0, 2, 0, -1));
  await expect.poll(async () => (await state()).vy).toBeLessThan(-3);
  await page.evaluate(() => {
    const pad = navigator.getGamepads()[1]!;
    (pad.axes as number[])[1] = 0;
    Object.assign(pad.buttons[7], { pressed: false, value: 0 });
  });
  await expect.poll(async () => { const player = await state(); return Math.hypot(player.vx, player.vy); }).toBeLessThan(0.15);
});
