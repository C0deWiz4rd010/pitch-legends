import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { browserArgs } from '../../tools/browser-args.mjs';
const base = 'http://127.0.0.1:4292', out = 'tmp/u1/shots'; await mkdir(out, { recursive: true });
const only = process.argv[2]?.split(','), lessons = process.argv[3]?.split(',') ?? ['move'];
const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: browserArgs });
const VIEWS = { d: { width: 1280, height: 800 }, l: { width: 844, height: 390 }, p: { width: 390, height: 844 } };
for (const [v, viewport] of Object.entries(VIEWS)) for (const locale of ['de', 'en']) {
  const name = `${v}-${locale}`; if (only && !only.includes(name)) continue;
  const ctx = await browser.newContext({ viewport, hasTouch: v !== 'd', isMobile: v !== 'd' });
  const page = await ctx.newPage(); page.on('pageerror', (e) => console.log(name, 'ERR', e.message)); page.on('console', (m) => m.type() === 'error' && console.log(name, 'CON', m.text()));
  const inApp = (path) => page.evaluate((to) => { history.pushState(null, '', to); dispatchEvent(new PopStateEvent('popstate')); }, path);
  await page.goto(base + '/'); if (locale === 'en') await page.getByRole('button', { name: 'EN', exact: true }).click();
  for (const lesson of lessons) {
    await inApp('/tutorial'); await page.waitForSelector('ol li'); await page.waitForTimeout(600);
    if (lesson === lessons[0]) { await page.screenshot({ path: `${out}/page-${name}.png`, fullPage: true }); console.log(name, 'overflow', await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)); }
    await page.locator(`li[data-lesson="${lesson}"] button`).click();
    await page.waitForSelector('app-lesson-panel', { timeout: 60000, state: 'attached' }); await page.waitForSelector('.graphics-loading', { state: 'detached' }); await page.waitForTimeout(1200);
    await page.screenshot({ path: `${out}/play-${lesson}-${name}.png` });
  }
  await ctx.close(); console.log(name);
}
await browser.close();
