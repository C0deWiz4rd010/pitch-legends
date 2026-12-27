import { chromium } from '@playwright/test';
import { browserArgs } from '../../../tools/browser-args.mjs';
const base = 'http://127.0.0.1:4241', out = 'tmp/review-tech/t4';
const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: browserArgs });
const page = await (await browser.newContext({ locale: 'de-DE', viewport: { width: 1280, height: 900 } })).newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.addInitScript(() => localStorage.setItem('pitch-legends:audio-volumes:v1', '{"musicVolume":0,"sfxVolume":0,"crowdVolume":0}'));
await page.goto(base + '/');
await page.getByRole('button', { name: 'Verein gründen' }).click();
await page.getByPlaceholder('Alex Stone').fill('Test Trainer'); await page.getByPlaceholder('Harbour City').fill('Safe Area FC'); await page.getByLabel(/Kürzel/).fill('SAF');
await page.getByRole('button', { name: /karriere starten/i }).click();
await page.locator('.match-stage').waitFor();
const sizes = [[1280, 900], [390, 844], [844, 390]];
const measure = (loc) => loc.evaluate((el) => { const r = el.getBoundingClientRect(), c = getComputedStyle(el); return { text: el.innerText.replaceAll('\n', ' | ').slice(0, 260), font: c.fontSize, box: [Math.round(r.width), Math.round(r.height)], cut: el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1, page: document.documentElement.scrollWidth > innerWidth }; });
for (const lang of ['de', 'en']) {
  if (lang === 'en') { await page.goto(base + '/settings'); await page.getByRole('button', { name: 'EN', exact: true }).click(); await page.waitForTimeout(300); }
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(base + '/tactics'); await page.waitForTimeout(1200);
  const box = page.getByLabel(lang === 'de' ? 'Abseitsfalle' : 'Offside trap');
  await page.locator('.inspector-tabs button, [role=tablist] button').filter({ hasText: lang === 'de' ? /Spielidee|Idee|Plan/ : /idea|plan/i }).first().click().catch(() => {});
  await box.waitFor({ state: "attached", timeout: 5000 });
  if (!(await box.isChecked())) await box.click();
  const press = page.locator('.control-grid select').nth(1);
  for (const p of ['high', 'low']) {
    await press.selectOption(p); await page.waitForTimeout(250);
    for (const [w, h] of sizes) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(300); const ins = page.getByRole('tab', { name: lang === 'de' ? 'Inspektor' : 'Inspector' }); if (await ins.isVisible()) await ins.click();
      const stack = page.locator('.warning-stack'); if (await stack.count()) { await stack.scrollIntoViewIfNeeded(); console.log('trap', lang, p, w, JSON.stringify(await measure(stack))); await stack.screenshot({ path: `${out}/trap-${lang}-${p}-${w}.png` }); if (p === 'high') await page.screenshot({ path: `${out}/tactics-${lang}-${w}.png` }); } else console.log('no stack', lang, p, w); }
    await page.setViewportSize({ width: 1280, height: 900 });
  }
  await page.goto(base + '/challenges'); await page.waitForTimeout(800);
  for (const [w, h] of sizes) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(300); const card = page.getByText(lang === 'de' ? /bleibt in der Mitte/ : /stays in the middle/).first(); console.log('penalty', lang, w, JSON.stringify(await measure(card))); await page.screenshot({ path: `${out}/challenges-${lang}-${w}.png`, fullPage: true }); }
  await page.setViewportSize({ width: 1280, height: 900 }); await page.goto(base + '/match'); const grid = page.locator('.report-grid').first(); await grid.waitFor({ timeout: 60000 });
  for (const [w, h] of sizes) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(400); console.log('report', lang, w, JSON.stringify(await measure(grid))); await grid.screenshot({ path: `${out}/report-${lang}-${w}.png` }); }
}
console.log('errors', JSON.stringify(errors.slice(0, 5)));
await browser.close();
