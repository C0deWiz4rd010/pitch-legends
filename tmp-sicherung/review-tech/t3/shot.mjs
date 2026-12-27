// Opponent report for every style in German and English, on three sizes, plus the preset buttons and the start page. node tmp/review-tech/t3/shot.mjs
import { chromium } from '@playwright/test';
import { browserArgs } from '../../../tools/browser-args.mjs';
const base = 'http://127.0.0.1:4241', out = 'tmp/review-tech/t3';
const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: browserArgs });
const page = await (await browser.newContext({ locale: 'de-DE', viewport: { width: 1280, height: 900 } })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.addInitScript(() => localStorage.setItem('pitch-legends:audio-volumes:v1', '{"musicVolume":0,"sfxVolume":0,"crowdVolume":0}'));
await page.goto(base + '/');
await page.getByRole('button', { name: 'Verein gründen' }).click();
await page.getByPlaceholder('Alex Stone').fill('Test Trainer'); await page.getByPlaceholder('Harbour City').fill('Safe Area FC'); await page.getByLabel(/Kürzel/).fill('SAF');
await page.getByRole('button', { name: /karriere starten/i }).click();
await page.locator('.match-stage').waitFor();
await page.goto(base + '/match');
const grid = page.locator('.report-grid').first(); await grid.waitFor({ timeout: 60000 });
const look = async (tag) => {
  for (const [w, h] of [[1280, 900], [390, 844], [844, 390]]) {
    await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(400);
    const info = await grid.evaluate((el) => { const p = el.querySelector('p'), box = p.closest('div'), c = getComputedStyle(p), r = box.getBoundingClientRect();
      return { text: box.innerText.replaceAll('\n', ' | '), font: c.fontSize, color: c.color, bg: getComputedStyle(box).backgroundColor, box: [Math.round(r.width), Math.round(r.height)], cut: box.scrollWidth > box.clientWidth || p.scrollHeight > p.clientHeight + 1, page: document.documentElement.scrollWidth > innerWidth }; });
    console.log(tag, w, JSON.stringify(info));
    await grid.screenshot({ path: `${out}/report-${tag}-${w}.png` });
  }
  await page.setViewportSize({ width: 1280, height: 900 });
};
await look('de');
await page.goto(base + '/tactics'); await page.waitForTimeout(1500); await page.screenshot({ path: `${out}/tactics-de.png` });
await page.goto(base + '/settings'); await page.getByRole('button', { name: 'EN', exact: true }).click(); await page.waitForTimeout(300);
await page.goto(base + '/match'); await grid.waitFor({ timeout: 60000 }); await look('en');
console.log('errors', JSON.stringify(errors.slice(0, 5)));
await browser.close();
