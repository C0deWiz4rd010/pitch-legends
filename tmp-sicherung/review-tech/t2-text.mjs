import { chromium } from '@playwright/test';
import { browserArgs } from '../../tools/browser-args.mjs';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: browserArgs, headless: true });
const page = await (await browser.newContext({ locale: 'de-DE', viewport: { width: 1440, height: 1000 } })).newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const url = 'http://127.0.0.1:4241';
await page.goto(url + '/', { timeout: 120000 });
await page.getByRole('button', { name: 'Verein gründen' }).click();
for (const box of await page.locator('input[type=text], input:not([type])').all()) if (await box.isVisible()) await box.fill('Test Eins');
await page.screenshot({ path: 'tmp/review-tech/t2/start.png' });
await page.getByRole('button', { name: 'Karriere starten' }).click();
await page.waitForURL(/hub|home|dashboard|career|\/$/, { timeout: 30000 }).catch(() => {});
await page.waitForTimeout(2500);
await page.goto(url + '/match');
const card = page.locator('.odds-card'); await card.waitFor({ timeout: 60000 });
const OLD = { de: 'Die Schwierigkeit verändert nur die gegnerische KI, niemals Attribute oder Ballphysik.' };
for (const [w, h] of [[1440, 1000], [1024, 768], [390, 844], [844, 390]]) {
  await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(400);
  const info = await card.evaluate((el) => { const s = el.querySelector(':scope > small'), r = s.getBoundingClientRect(), c = el.getBoundingClientRect(), cs = getComputedStyle(s); return { text: s.textContent, font: cs.fontSize, color: cs.color, lines: Math.round(r.height / parseFloat(cs.lineHeight)), card: [Math.round(c.width), Math.round(c.height)], overflow: el.scrollWidth > el.clientWidth || s.scrollWidth > c.width, page: document.documentElement.scrollWidth > innerWidth }; });
  console.log(w, h, JSON.stringify(info));
  await page.locator('.scout-layout').screenshot({ path: `tmp/review-tech/t2/text-${w}.png` });
  if (w === 1440 || w === 390) { await card.evaluate((el, t) => { const s = el.querySelector(':scope > small'); s.dataset.t = s.textContent; s.textContent = t; }, OLD.de); await page.locator('.scout-layout').screenshot({ path: `tmp/review-tech/t2/text-${w}-before.png` }); await card.evaluate((el) => { const s = el.querySelector(':scope > small'); s.textContent = s.dataset.t; }); }
}
await page.goto(url + '/settings'); await page.getByRole('button', { name: 'EN', exact: true }).click(); await page.goto(url + '/match'); await card.waitFor(); console.log('EN', await card.locator(':scope > small').textContent());
console.log('errors', JSON.stringify(errors.slice(0, 5))); await browser.close();
