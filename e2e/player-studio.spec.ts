import { expect, test } from '@playwright/test';
import { collectErrors } from './console';

test('procedural studio shares portraits and changes identity, kits and animation', { tag: '@cross' }, async ({ page }, info) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await page.goto('/');
  await Promise.all([
    page.waitForURL('**/players', { timeout: 30_000 }),
    page.getByRole('link', { name: /spielerwerkstatt|player studio/i }).click(),
  ]);
  await expect(page.getByRole('heading',{name:/jeder spieler/i})).toBeVisible();
  const canvas = page.getByRole('img', {name:'Animierte 3D-Spieleransicht'});
  await expect(canvas).toHaveAttribute('data-ready','true');
  const portrait = page.getByAltText('Portrait der ausgewählten Spielfigur');
  await expect(portrait).toHaveAttribute('src',/^data:image\/(webp|png)/, {timeout:30_000});
  const first = await portrait.getAttribute('src');
  await page.getByRole('button',{name:'Spieler 8',exact:true}).click();
  await expect.poll(() => portrait.getAttribute('src')).not.toBe(first);
  await page.getByRole('button',{name:'Kraftschuss',exact:true}).click();
  await expect(page.getByRole('button',{name:'Kraftschuss',exact:true})).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:'Zeitlupe ¼',exact:true}).click();
  await page.screenshot({path:info.outputPath('player-studio.png')});
  await page.getByRole('button',{name:'Hechten',exact:true}).click();
  await page.getByLabel('Bewegungsablauf',{exact:true}).fill('0.24');
  await expect(page.getByRole('button',{name:'▶ Abspielen'})).toBeVisible();
  await page.screenshot({path:info.outputPath('goalkeeper-dive.png')});
  await page.getByRole('button',{name:'Fangen',exact:true}).click();
  await page.getByLabel('Bewegungsablauf',{exact:true}).fill('0.25');
  await page.screenshot({path:info.outputPath('goalkeeper-catch.png')});
  await page.getByRole('button',{name:'Sunset · Auswärts',exact:true}).click();
  await expect(page.getByRole('button',{name:'Sunset · Auswärts',exact:true})).toHaveAttribute('aria-pressed','true');
  // The whole figure stays inside the stage, above the transport bar.
  const stage = await page.locator('.stage').boundingBox();
  expect(stage!.y + stage!.height).toBeLessThanOrEqual((page.viewportSize()?.height ?? 0) + 1);
  await expect(page.getByLabel('Spieler-Seed')).toHaveValue('7');
  await Promise.all([
    page.waitForURL('**/play', { timeout: 30_000 }),
    page.getByRole('link', { name: /auf den platz/i }).click(),
  ]);
  await expect(page.locator('canvas[aria-label="Live football pitch"]')).toHaveAttribute('data-renderer','three-webgl2',{timeout:30_000});
  expect(errors).toEqual([]);
});

test('shows the collar and wrists in motion with short sleeves, long sleeves and keeper gloves', { tag: '@cross' }, async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.goto('/players');
  const figure = page.locator('canvas[data-ready="true"]');
  await expect(figure).toBeVisible();
  await page.getByRole('button', { name: 'Spieler 6', exact: true }).click();
  await page.getByText('Ausrüstung', { exact: true }).click();
  const sleeves = page.getByLabel('Ärmel', { exact: true });
  const rotation = page.getByLabel('Ansicht drehen', { exact: true });
  const timeline = page.getByLabel('Bewegungsablauf', { exact: true });
  const capture = async (pose: string, angle: string, time: string, name: string) => {
    await page.getByRole('button', { name: pose, exact: true }).click();
    await rotation.fill(angle);
    await timeline.fill(time);
    await expect(page.getByRole('button', { name: /abspielen/i })).toBeVisible();
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await figure.screenshot({ path: info.outputPath(`${name}.png`), style: '.transport { visibility: hidden }' });
  };
  await page.getByRole('button', { name: 'Nahaufnahme', exact: true }).click();
  await sleeves.selectOption({ label: 'Kurz' });
  await expect(page.locator('.traits')).not.toContainText('Unterziehshirt');
  await capture('Sprinten', '0', '0.24', 'kurzarm-sprint');
  await capture('Torjubel', '55', '0.36', 'kurzarm-jubel');
  await sleeves.selectOption({ label: 'Lang' });
  await capture('Sprinten', '0', '0.24', 'langarm-sprint');
  await page.getByLabel('Handgelenktape', { exact: true }).selectOption({ label: 'Beidseitig' });
  await capture('Torjubel', '55', '0.36', 'langarm-mit-tape');
  await page.getByLabel('Handgelenktape', { exact: true }).selectOption({ label: 'Keins' });
  await page.getByLabel('Position', { exact: true }).selectOption('GK');
  await capture('Fangen', '42', '0.22', 'langarm-torwart');
  expect(errors).toEqual([]);
});

test('switches between the new and the classic figures; the portrait always shows the man himself', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/players');
  await expect(page.locator('canvas[data-ready="true"]')).toBeVisible();
  const portrait = page.getByAltText('Portrait der ausgewählten Spielfigur');
  await expect(portrait).toHaveAttribute('src', /^data:image\/(webp|png)/, { timeout: 30_000 });
  const choice = page.getByLabel('Spielerfiguren', { exact: true });
  const modelled = await portrait.getAttribute('src');
  await choice.selectOption('classic');
  await page.reload();
  await expect(choice).toHaveValue('classic');
  await choice.selectOption('new');
  await expect(portrait).toHaveAttribute('src', modelled!);
  expect(errors).toEqual([]);
});

test('offers the headband only with hair that can take it', async ({ page }) => {
  await page.goto('/players');
  await expect(page.locator('canvas[data-ready="true"]')).toBeVisible();
  const hair = page.getByLabel('Frisur', { exact: true }), band = page.getByLabel('Kopfbedeckung', { exact: true }).locator('option', { hasText: 'Stirnband' });
  const portrait = page.getByAltText('Portrait der ausgewählten Spielfigur');
  await hair.selectOption('4');
  await expect(band).toHaveJSProperty('disabled', true);
  await hair.selectOption('2');
  await expect(band).toHaveJSProperty('disabled', false);
  await page.getByText('Ausrüstung', { exact: true }).click();
  await expect(portrait).toHaveAttribute('src', /^data:image/);
  await page.getByLabel('Kopfbedeckung', { exact: true }).selectOption({ label: 'Keine' });
  await page.waitForTimeout(1500);
  const bare = await portrait.getAttribute('src');
  await page.getByLabel('Kopfbedeckung', { exact: true }).selectOption({ label: 'Stirnband' });
  await expect(portrait).not.toHaveAttribute('src', bare!);
});
