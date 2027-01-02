import { expect, test } from '@playwright/test';
import { collectErrors } from './console';
import { readStore } from './storage';

const LIBRARY = 'pitch-legends:player-library:v1';
const CAREER = 'pitch-legends:save:v6';
const LEGENDS = 'pitch-legends:legends:v1';
const BRAIDED_PONYTAIL = 28;

test('builds a player, preserves locked face, reuses a preset in the different modes', { tag: '@cross' }, async ({ page }, info) => {
  // This flow reloads persisted data and starts three independent WebGL matches.
  test.setTimeout(210_000);
  const errors = collectErrors(page);
  await page.goto('/players');
  await expect(page.locator('canvas[data-ready="true"]')).toBeVisible();
  await page.getByLabel('Kopf', { exact: true }).selectOption('6');
  await page.getByRole('button', { name: 'Beim Würfeln sperren' }).first().click();
  await page.getByRole('button', { name: 'Neue Figur würfeln' }).click();
  await expect(page.getByLabel('Kopf', { exact: true })).toHaveValue('6');
  await page.getByLabel('Frisur', { exact: true }).selectOption(String(BRAIDED_PONYTAIL));
  await page.getByText('Körper', { exact: true }).click();
  await page.getByLabel('Körpergröße', { exact: true }).selectOption({ label: '193 cm' });
  await page.getByLabel('Position', { exact: true }).selectOption('GK');
  await page.getByRole('button', { name: 'Bereit', exact: true }).click();
  await page.getByRole('button', { name: 'Nahaufnahme' }).click();
  await page.getByRole('button', { name: 'Vorn', exact: true }).click();
  const portrait = page.getByAltText('Portrait der ausgewählten Spielfigur');
  await expect(portrait).toHaveAttribute('src', /^data:image\/(webp|png)/);
  await page.screenshot({ path: info.outputPath('player-builder-close-up.png') });
  await page.getByLabel('Vorname').fill('Noa');
  await page.getByLabel('Nachname').fill('Verne');
  await page.getByRole('button', { name: 'Figur speichern' }).click();
  await expect.poll(async () => (await readStore(page, LIBRARY))?.[0]?.look.hair.style).toBe(BRAIDED_PONYTAIL);
  const saved = (await readStore(page, LIBRARY))![0];
  expect(saved.look.body.heightCm).toBe(193);
  await page.reload();
  await expect(page.getByText('Noa Verne')).toBeVisible();
  await page.getByRole('button', { name: 'Bearbeiten', exact: true }).click();
  await expect(page.getByLabel('Kopf', { exact: true })).toHaveValue('6');
  await expect(page.getByLabel('Frisur', { exact: true })).toHaveValue(String(BRAIDED_PONYTAIL));

  await page.getByRole('button', { name: 'Im Trainingsspiel aufstellen' }).click();
  await expect(page).toHaveURL(/\/play$/, { timeout: 30_000 });
  const pitch = page.locator('canvas[aria-label="Live football pitch"]');
  const graphicsLoading = page.locator('.graphics-loading');
  const exitMatch = page.locator('.pause-layer').getByRole('link');
  await expect(pitch).toHaveAttribute('data-renderer', 'three-webgl2', { timeout: 30_000 });
  await expect(graphicsLoading).toHaveCount(0, { timeout: 30_000 });

  await page.keyboard.press('Escape');
  await expect(exitMatch).toHaveText(/Spielerwerkstatt/);
  await exitMatch.click();
  await page.getByRole('link', { name: 'Im Schnellspiel aufstellen' }).click();
  for (const format of ['11 v 11', /5 v 5/]) {
    await page.getByRole('button', { name: format }).click();
    if (!(await page.getByLabel('Figur für GK').isVisible())) await page.getByText('Figuren und Aufstellung').click();
    await page.getByLabel('Figur für GK').selectOption(saved.id);
    await expect(page.getByLabel('Figur für GK')).toHaveValue(saved.id);
    await page.getByRole('button', { name: /ansto(ß|ss)|kick off/i }).click();
    await expect(pitch).toHaveAttribute('data-renderer', 'three-webgl2', { timeout: 30_000 });
    await expect(graphicsLoading).toHaveCount(0, { timeout: 30_000 });
    await page.keyboard.press('Escape');
    await exitMatch.click();
  }
  expect(await readStore(page, CAREER)).toBeNull();

  await page.getByRole('link', { name: /hauptmenü|main menu/i }).click();
  await page.getByRole('button', { name: 'Verein gründen' }).click();
  await page.getByPlaceholder('Alex Stone').fill('Noa Coach');
  await page.getByPlaceholder('Harbour City').fill('Verne City');
  await page.getByLabel(/Kürzel/).fill('VER');
  await page.getByRole('button', { name: /karriere starten|start career/i }).click();
  await page.locator('.sidebar a[href="/squad"]').click();
  await page.locator('.pcard').first().click();
  await page.getByRole('tab', { name: 'Mensch' }).click();
  const picker = page.locator('app-appearance-picker').first();
  await picker.getByText('Aussehen übernehmen').click();
  await picker.getByLabel('Figur aus der Bibliothek').selectOption(saved.id);
  const preview = picker.locator('.preview');
  await expect(preview).toContainText('Geflochtener Pferdeschwanz');
  await expect(preview).toContainText('193 cm');
  expect((await readStore(page, CAREER))?.teams.some((team: any) => team.players.some((player: any) => player.appearanceOverride))).toBe(false);
  await picker.getByRole('button', { name: 'Aussehen speichern' }).click();
  await expect.poll(async () => (await readStore(page, CAREER))?.teams.some((team: any) =>
    team.players.some((player: any) => player.appearanceOverride?.hair.style === BRAIDED_PONYTAIL && player.appearanceOverride?.body.heightCm === 193))).toBe(true);
  await expect(page.locator('.profile-look > app-player-look-summary')).toContainText('Geflochtener Pferdeschwanz');
  await page.reload();
  await page.locator('.pcard').first().click();
  await page.getByRole('tab', { name: 'Mensch' }).click();
  await picker.getByText('Aussehen übernehmen').click();
  await picker.getByRole('button', { name: 'Ursprüngliches Aussehen' }).click();
  await expect.poll(async () => (await readStore(page, CAREER))?.teams.some((team: any) =>
    team.players.some((player: any) => player.appearanceOverride))).toBe(false);
  await picker.getByRole('button', { name: 'Aktuelles Aussehen als Vorlage speichern' }).click();
  await expect.poll(async () => (await readStore(page, LIBRARY))?.length).toBe(2);

  await page.getByRole('button', { name: 'Zurück zum Kader' }).first().click();
  await page.locator('.sidebar a[href="/modes"]').click();
  await page.locator('.area-tabs a[href="/legends"]').click();
  await page.getByRole('button', { name: /starten|start/i }).click();
  await page.getByRole('tab', { name: 'Sammlung' }).click();
  const collectionPicker = page.locator('.card-cell app-appearance-picker').first();
  await collectionPicker.getByText('Aussehen übernehmen').click();
  await collectionPicker.getByLabel('Figur aus der Bibliothek').selectOption(saved.id);
  await collectionPicker.getByRole('button', { name: 'Aussehen speichern' }).click();
  await expect.poll(async () => (await readStore(page, LEGENDS))?.cards.some((card: any) =>
    card.player.appearanceOverride?.hair.style === BRAIDED_PONYTAIL)).toBe(true);
  expect(errors).toEqual([]);
});

test('keeps a distinct portrait and usable editor on mobile without WebGL', { tag: '@cross' }, async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type: string, options?: unknown) {
      return type.startsWith('webgl') ? null : Reflect.apply(original, this, [type, options]);
    } as typeof original;
  });
  await page.goto('/players');
  const portrait = page.getByAltText('Portrait der ausgewählten Spielfigur');
  await expect(portrait).toHaveAttribute('src', /^data:image\/(webp|png)/);
  const initial = await portrait.getAttribute('src');
  const hair = page.getByLabel('Frisur', { exact: true });
  await hair.selectOption((await hair.inputValue()) === '3' ? '0' : '3');
  await expect.poll(() => portrait.getAttribute('src')).not.toBe(initial);
  await page.getByLabel('Frisurenfamilie beim Würfeln').selectOption('braids');
  await page.getByLabel('Figuren-Seed', { exact: true }).fill('4294967295');
  const apply = page.getByRole('button', { name: 'Seed anwenden', exact: true });
  await apply.click();
  await expect.poll(() => hair.evaluate(select => (select as HTMLSelectElement).selectedOptions[0]?.parentElement?.getAttribute('label')))
    .toBe('Zöpfe, Twists und Locs');
  const cut = await hair.inputValue();
  await hair.selectOption('0');
  await apply.click();
  await expect(hair).toHaveValue(cut);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
