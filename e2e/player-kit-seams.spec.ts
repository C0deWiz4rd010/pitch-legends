import { expect, test } from '@playwright/test';
import { collectErrors } from './console';
import { readStore } from './storage';

test('renders small and tall players in posed close-ups and a live match', { tag: '@cross' }, async ({ page }, info) => {
  test.setTimeout(150_000);
  const errors = collectErrors(page);
  const figure = page.locator('canvas[data-ready="true"]');
  const pitch = page.locator('canvas[aria-label="Live football pitch"]');
  const timeline = page.getByLabel('Bewegungsablauf', { exact: true });
  const rotation = page.getByLabel('Ansicht drehen', { exact: true });
  const studioViewport = page.viewportSize()!;
  const renderFrame = () => page.evaluate(() => new Promise<void>(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  }));

  for (const sample of [
    { height: 169, frame: 'Schlank', fit: 'Eingesteckt', layer: 'Ohne', role: 'ATT', sleeves: 'Kurz', lower: 'Grätsche', lowerAngle: 'Seite' },
    { height: 193, frame: 'Kräftig', fit: 'Lose', layer: 'Mit', role: 'GK', sleeves: 'Lang', lower: 'Hechten', lowerAngle: 'Vorn' },
  ]) {
    await page.setViewportSize(studioViewport);
    await page.goto('/players');
    await expect(figure).toBeVisible();
    await page.getByRole('button', { name: 'Spieler 6', exact: true }).click();
    await page.getByText('Körper', { exact: true }).click();
    await page.getByLabel('Körpergröße', { exact: true }).selectOption({ label: `${sample.height} cm` });
    await page.getByLabel('Körperlinie', { exact: true }).selectOption({ label: sample.frame });
    await page.getByText('Ausrüstung', { exact: true }).click();
    await page.getByLabel('Trikotbund', { exact: true }).selectOption({ label: sample.fit });
    await page.getByLabel('Ärmel', { exact: true }).selectOption({ label: sample.sleeves });
    await page.getByLabel('Unterziehshorts', { exact: true }).selectOption({ label: sample.layer });
    await page.getByLabel('Position', { exact: true }).selectOption('ATT');
    await expect(page.locator('.stage .card')).toContainText(`${(sample.height / 100).toFixed(2)} m`);

    await page.getByRole('button', { name: 'Nahaufnahme' }).click();
    await page.getByRole('button', { name: 'Sprinten', exact: true }).click();
    for (const [angle, time, view] of [['0', '0.24', 'vorn'], ['42', '0.48', 'schraeg']]) {
      await rotation.fill(angle);
      await timeline.fill(time);
      await expect(page.getByRole('button', { name: /abspielen/i })).toBeVisible();
      await renderFrame();
      await figure.screenshot({ path: info.outputPath(`${sample.layer.toLowerCase()}-sprint-${view}.png`) });
    }

    await page.getByRole('button', { name: 'Ganze Figur' }).click();
    await page.getByLabel('Position', { exact: true }).selectOption(sample.role);
    await page.getByRole('button', { name: sample.lowerAngle, exact: true }).click();
    await page.getByRole('button', { name: sample.lower, exact: true }).click();
    await timeline.fill('0.24');
    await renderFrame();
    await figure.screenshot({ path: info.outputPath(`${sample.height}-shorts.png`) });

    const lastName = sample.height === 169 ? 'Klein' : 'Gross';
    await page.getByLabel('Position', { exact: true }).selectOption('ATT');
    await page.getByLabel('Vorname', { exact: true }).fill('Noa');
    await page.getByLabel('Nachname', { exact: true }).fill(lastName);
    await page.getByRole('button', { name: 'Figur speichern' }).click();
    await expect.poll(async () => (await readStore(page, 'pitch-legends:player-library:v1'))?.find(
      (entry: { lastName: string }) => entry.lastName === lastName,
    )?.look.gear.underShorts).toBe(sample.layer === 'Mit');
    await page.getByRole('link', { name: 'Im Schnellspiel aufstellen' }).click();
    await page.getByRole('button', { name: /5 v 5/ }).click();
    await page.getByRole('button', { name: 'Tag', exact: true }).click();
    if (!(await page.getByLabel('Figur für ST').isVisible())) await page.getByText('Figuren und Aufstellung').click();
    await page.getByLabel('Figur für ST').selectOption({ label: `Noa ${lastName}` });
    await page.getByRole('button', { name: /ansto(ß|ss)/i }).click();
    // Give the live camera room above and below the sprint across the pitch.
    await page.setViewportSize({ width: 1280, height: 1080 });
    await expect(pitch).toHaveAttribute('data-renderer', 'three-webgl2', { timeout: 30_000 });
    await expect(page.locator('.graphics-loading')).toHaveCount(0, { timeout: 30_000 });
    await expect(pitch).toHaveAttribute('data-match-state', /"activePlayers":10/);
    await page.keyboard.press('Escape');
    await page.getByRole('tab', { name: 'Kamera' }).click();
    const cameras = page.getByRole('group', { name: 'Kamera' });
    for (const view of [/^Arcade/, /^TV/, /^Taktik/, /^Spieler/]) {
      await cameras.getByRole('button', { name: view }).click();
      await expect(cameras.getByRole('button', { name: view })).toHaveAttribute('aria-pressed', 'true');
    }
    await page.getByRole('button', { name: 'Weiterspielen' }).click();
    await page.keyboard.press('KeyJ', { delay: 450 });
    await expect(pitch).toHaveAttribute('data-match-state', /"rule":"playing"/);
    await page.keyboard.down('ShiftLeft');
    let sprinted = false;
    try {
      // A defender can close one lane after the kickoff. Try another direction before capturing the sprint.
      for (const key of ['KeyA', 'KeyW', 'KeyS'] as const) {
        const before = JSON.parse((await pitch.getAttribute('data-match-state')) ?? '{}');
        await page.keyboard.down(key);
        try {
          sprinted = await page.waitForFunction(({ key, tick }) => {
            const state = JSON.parse(document.querySelector('canvas[data-match-state]')?.getAttribute('data-match-state') ?? '{}');
            const speed = key === 'KeyA' ? -state.vx * state.attackDirection : key === 'KeyW' ? -state.vy : state.vy;
            return state.tick > tick && state.rule === 'playing' && speed > 2;
          }, { key, tick: before.tick }, { timeout: 6_000 }).then(() => true, (error: Error) => {
            if (error.name !== 'TimeoutError') throw error;
            return false;
          });
          if (sprinted) {
            await pitch.screenshot({ path: info.outputPath(`${sample.layer.toLowerCase()}-live-match.png`) });
            break;
          }
        } finally { await page.keyboard.up(key); }
      }
    } finally {
      await page.keyboard.up('ShiftLeft');
    }
    expect(sprinted).toBe(true);
  }
  expect(errors).toEqual([]);
});
