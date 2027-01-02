import { expect, test } from '@playwright/test';
import type { MatchCheckpoint } from '../src/app/models/match.model';
import { collectErrors } from './console';
import { readStore, seedStore } from './storage';

const checkpointKey = 'pitch-legends:match-checkpoint:v2';

test('redirects a buffered pass after resuming on the live 3D pitch', { tag: '@cross' }, async ({ page }, info) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Verein gründen' }).click();
  await page.getByPlaceholder('Alex Stone').fill('Passing Tester');
  await page.getByPlaceholder('Harbour City').fill('Passing City');
  await page.getByRole('button', { name: /karriere starten|start career/i }).click();
  await expect(page.getByTestId('career')).toBeVisible();
  await page.getByTestId('next-step').click();
  await page.getByRole('button', { name: /anpfiff/i }).click();
  const pitch = page.locator('canvas[aria-label="Live football pitch"]');
  await expect(pitch).toHaveAttribute('data-renderer', 'three-webgl2', { timeout: 30_000 });
  await expect(page.locator('.graphics-loading')).toHaveCount(0, { timeout: 30_000 });
  await expect.poll(() => readStore<MatchCheckpoint>(page, checkpointKey)).not.toBeNull();
  await page.goto('/');
  await page.getByRole('link', { name: 'Karriere fortsetzen' }).click();
  await expect(page.getByTestId('career')).toBeVisible();

  // Seed the buffered release and the final approach of a low pass through the normal match-save format.
  const checkpoint = (await readStore<MatchCheckpoint>(page, checkpointKey))!;
  const receiver = checkpoint.actors.find(actor => actor.id === checkpoint.selectedPlayerId)!;
  const teammate = checkpoint.actors.filter(actor => actor.side === receiver.side && actor.id !== receiver.id)[5];
  checkpoint.tick = 120;
  checkpoint.phase = 'firstHalf';
  checkpoint.rngState = 7413;
  checkpoint.config.camera.reducedMotion = true;
  checkpoint.rule.phase = 'playing';
  checkpoint.rule.restartSide = null;
  for (const actor of checkpoint.actors) actor.active = actor === receiver || actor === teammate;
  for (const [actor, x] of [[receiver, 40], [teammate, 51]] as const) {
    Object.assign(actor, { x, y: 34, vx: 0, vy: 0, intentX: x, intentY: 34, facingX: 1, facingY: 0, fitness: 100, decisionCooldown: 60 });
  }
  Object.assign(checkpoint.ball, { x: 41.6, y: 34, z: 0.11, vx: -8, vy: 0, vz: 0,
    ownerId: null, controlledTouch: 1, lastTouch: receiver.side, lastTouchPlayerId: teammate.id });
  checkpoint.runtime.intendedReceiverId = receiver.id;
  checkpoint.runtime.lastPasser = { id: teammate.id, side: receiver.side, at: checkpoint.elapsed };
  const releaseExpires = checkpoint.tick + 17;
  checkpoint.runtime.football!.queuedAction = { kind: 'pass', receiverId: receiver.id, expiresTick: releaseExpires,
    aimX: 1, aimY: 0, power: 0.35, finesse: false, low: false };
  await seedStore(page, checkpointKey, checkpoint);
  await page.goto('/match');
  await page.getByRole('button', { name: /fortsetzen|resume/i }).click();

  await expect(pitch).toHaveAttribute('data-renderer', 'three-webgl2', { timeout: 30_000 });
  await expect(page.locator('.graphics-loading')).toHaveCount(0, { timeout: 30_000 });
  const state = async () => JSON.parse((await pitch.getAttribute('data-match-state')) ?? '{}');
  await expect.poll(async () => (await state()).lastDirectPassTick, { timeout: 15_000 }).toBeGreaterThan(checkpoint.tick);
  const result = await state();
  expect(result.lastDirectPassTick).toBeLessThanOrEqual(releaseExpires);
  expect(result.completedPasses).toBeGreaterThan(0);
  await info.attach('direct-pass.json', { body: JSON.stringify(result, null, 2), contentType: 'application/json' });
  expect(errors).toEqual([]);
});
