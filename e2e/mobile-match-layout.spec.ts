import { expect, Page, test } from '@playwright/test';

async function createCareer(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Verein gründen' }).click();
  await page.getByPlaceholder('Alex Stone').fill('Mobile Tester');
  await page.getByPlaceholder('Harbour City').fill('Safe Area FC');
  await page.getByLabel(/Kürzel/).fill('SAF');
  await page.getByRole('button', { name: /karriere starten|start career/i }).click();
  await expect(page.locator('.match-stage')).toBeVisible();
}

test.describe('mobile landscape match chrome', () => {
  test.use({
    viewport: { width: 844, height: 390 },
    screen: { width: 844, height: 390 },
    hasTouch: true,
  });

  test('mobile match fills the landscape viewport and keeps touch controls usable', { tag: '@cross' }, async ({ page }, testInfo) => {
    test.setTimeout(110_000);
    await createCareer(page);
    await page.locator('.topbar a[href="/match"]').click();
    await page.getByRole('button', { name: /anpfiff/i }).click();
    await page.getByRole('button', { name: /intro/i }).click();

    const handbook = page.locator('dialog[open]');
    await handbook.waitFor({ state: 'visible', timeout: 2_000 }).catch(() => undefined);
    if (await handbook.isVisible()) await handbook.getByRole('button', { name: /verstanden|got it/i }).click();

    await expect(page.locator('body')).toHaveClass(/match-immersive/);
    await expect(page.locator('.fullscreen-chip')).toBeVisible();

    const pitch = page.locator('canvas[aria-label="Live football pitch"]');
    await expect(pitch).toHaveAttribute('data-renderer', 'three-webgl2', { timeout: 30_000 });
    await expect(page.locator('.graphics-loading')).toHaveCount(0, { timeout: 30_000 });
    await expect(page.locator('.touch-controls')).toBeVisible({ timeout: 10_000 });
    // Only the round menu button of the desktop picture is missing: its place is the pause button at the top left.
    await expect(page.locator('.menu-button')).toBeHidden();
    await expect(page.locator('.auto-chip')).toHaveCount(0);

    for (const viewport of [{ width: 844, height: 390 }, { width: 932, height: 430 }]) {
      await page.setViewportSize(viewport);
      await expect.poll(async () => {
        const bounds = await pitch.boundingBox();
        return [bounds?.x, bounds?.y, bounds?.width, bounds?.height];
      }).toEqual([0, 0, viewport.width, viewport.height]);

      const layout = await page.evaluate(() => {
        const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
        const actionButtons = [...document.querySelectorAll('.touch-controls .touch-actions button')].map((button) => button.getBoundingClientRect());
        const stick = rect('.touch-controls .touch-stick');
        const overlaps = actionButtons.some((first, index) => actionButtons.slice(index + 1).some((second) =>
          Math.min(first.right, second.right) > Math.max(first.left, second.left)
          && Math.min(first.bottom, second.bottom) > Math.max(first.top, second.top),
        ));
        const hit = document.elementFromPoint(innerWidth / 2, innerHeight - 16);
        return {
          hitsPitch: hit?.matches('canvas[aria-label="Live football pitch"]'),
          interactiveRatio: [stick, ...actionButtons].reduce((area, item) => area + item.width * item.height, 0) / (innerWidth * innerHeight),
          overlaps,
          inside: [stick, rect('.mobile-match-nav'), rect('.scoreboard'), ...actionButtons].every((item) =>
            item.left >= 0 && item.top >= 0 && item.right <= innerWidth && item.bottom <= innerHeight),
          controlsClearOfScore: rect('.mobile-match-nav').right < rect('.scoreboard').left
            && [stick, ...actionButtons].every((item) => item.top > rect('.scoreboard').bottom),
          scroll: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
        };
      });

      expect(layout).toMatchObject({ hitsPitch: true, overlaps: false, inside: true, controlsClearOfScore: true, scroll: [viewport.width, viewport.height] });
      expect(layout.interactiveRatio).toBeLessThan(0.11);
    }

    await page.getByRole('button', { name: 'Pass oder Tackling', exact: true }).click();
    await expect(pitch).toHaveAttribute('data-match-state', /"rule":"playing"/, { timeout: 15_000 });
    const stick = (await page.locator('.touch-controls .touch-stick').boundingBox())!;
    const x = stick.x + stick.width / 2, y = stick.y + stick.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    try {
      await page.mouse.move(x + stick.width * .8, y, { steps: 5 });
      // At a restart he stands and aims for up to eight seconds; two of them in a row must still fit.
      await expect.poll(async () => {
        const state = JSON.parse((await pitch.getAttribute('data-match-state')) || '{}');
        return Math.hypot(state.vx ?? 0, state.vy ?? 0);
      }, { timeout: 30_000 }).toBeGreaterThan(1);
    } finally { await page.mouse.up(); }

    await page.getByRole('button', { name: 'Match pausieren' }).click();
    const pause = page.getByRole('dialog', { name: 'Pausenmenü' });
    await expect(pause).toBeVisible();
    await pause.getByRole('button', { name: 'Steuerung', exact: true }).click();
    const guide = page.getByRole('dialog', { name: 'So spielst du' });
    await expect(guide.getByRole('button', { name: 'Touch', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await guide.getByRole('button', { name: 'Verstanden', exact: true }).click();
    await expect(guide).toBeHidden();
    // With the AI in charge its chip sits at the top right, clear of the score.
    await pause.getByRole('button', { name: 'KI spielen lassen' }).click();
    await page.getByRole('button', { name: 'Weiterspielen' }).click();
    await expect(pause).toHaveCount(0);
    const auto = page.locator('.auto-chip');
    await expect(auto).toBeVisible();
    const chip = (await auto.boundingBox())!, score = (await page.locator('.scoreboard').boundingBox())!;
    expect(chip.x).toBeGreaterThan(score.x + score.width);
    expect(chip.x + chip.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    expect(chip.y).toBeGreaterThanOrEqual(0);
    await auto.click();
    await expect(page.locator('.touch-controls')).toBeVisible();

    if (process.env['MOBILE_MATCH_SCREENSHOT']) {
      await page.screenshot({ path: testInfo.outputPath('mobile-match-layout.png') });
    }

    await page.mouse.wheel(0, 600);
    await expect.poll(() => page.locator('main.content').evaluate((element) => ({ top: element.scrollTop, left: element.scrollLeft })))
      .toEqual({ top: 0, left: 0 });
  });
});
