import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { browserArgs } from '../../tools/browser-args.mjs';
const base = 'http://127.0.0.1:4293', out = 'tmp/u1/shots'; await mkdir(out, { recursive: true });
const only = process.argv[2]?.split(',').filter(Boolean), what = process.argv[3]?.split(',') ?? ['pages', 'play', 'career'], sits = process.argv[4]?.split(',') ?? ['finishing', 'corner'];
const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: browserArgs });
const VIEWS = { d: { width: 1280, height: 800 }, l: { width: 844, height: 390 }, p: { width: 390, height: 844 } };
for (const [v, viewport] of Object.entries(VIEWS)) for (const locale of ['de', 'en']) {
  const name = `${v}-${locale}`; if (only?.length && !only.includes(name)) continue;
  const ctx = await browser.newContext({ viewport, hasTouch: v !== 'd', isMobile: v !== 'd' });
  const page = await ctx.newPage(); page.on('pageerror', (e) => console.log(name, 'ERR', e.message)); page.on('console', (m) => m.type() === 'error' && console.log(name, 'CON', m.text()));
  const inApp = async (path) => { await page.evaluate((to) => { history.pushState(null, '', to); dispatchEvent(new PopStateEvent('popstate')); }, path); await page.waitForTimeout(900); };
  const shot = async (n, full) => { await page.screenshot({ path: `${out}/${n}-${name}.png`, fullPage: !!full }); const o = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) console.log(name, n, 'overflow', o); };
  await page.goto(base + '/'); if (locale === 'en') await page.getByRole('button', { name: 'EN', exact: true }).click(); await page.waitForTimeout(800);
  if (what.includes('pages')) {
    await shot('start');
    for (const p of ['tutorial', 'free-training', 'modes']) { await inApp('/' + p); await shot(p);
      const h = await page.evaluate(() => { const s = document.querySelector('.standalone-play'); return s ? s.scrollHeight - s.clientHeight : 0; });
      if (h > 0) { await page.evaluate(() => document.querySelector('.standalone-play').scrollTo(0, 99999)); await page.waitForTimeout(300); await shot(p + '-end'); } }
  }
  if (what.includes('play')) for (const s of sits) {
    await inApp('/free-training'); await page.locator(`[data-situation="${s}"]`).click(); await shot('setup-' + s);
    await page.locator('.go button').click(); await page.waitForSelector('app-training-panel .panel', { timeout: 60000 }); await page.waitForSelector('.graphics-loading', { state: 'detached' }); await page.waitForTimeout(1500);
    await shot('training-' + s); await page.keyboard.press('Escape'); await page.waitForTimeout(500); await shot('training-pause-' + s);
  }
  if (what.includes('career')) {
    await inApp('/'); await page.getByRole('button', { name: locale === 'de' ? 'Verein gründen' : 'Create a club' }).first().click();
    await page.getByPlaceholder('Alex Stone').fill('Tina Test'); await page.getByPlaceholder('Harbour City').fill('Lernstadt');
    await page.getByRole('button', { name: locale === 'de' ? 'Karriere starten' : 'Start career' }).click(); await page.waitForSelector('.match-stage'); 
    await inApp('/match'); await shot('offer'); await inApp('/free-training'); await shot('free-training-career'); await inApp('/modes'); await shot('modes-career');
    await page.locator('.control-help, .help-link').first().evaluate((b) => b.click()); await page.waitForTimeout(500); await shot('handbook');
  }
  await ctx.close(); console.log(name);
}
await browser.close();
