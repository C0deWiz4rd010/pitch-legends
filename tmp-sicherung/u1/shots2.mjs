import { chromium } from '@playwright/test';
import { browserArgs } from '../../tools/browser-args.mjs';
const base = 'http://127.0.0.1:4292', out = 'tmp/u1/shots';
const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: browserArgs });
for (const [name, viewport, en, touch] of [['d-de', { width: 1280, height: 800 }, false, false], ['l-en', { width: 844, height: 390 }, true, true], ['p-de', { width: 390, height: 844 }, false, true]]) {
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch }), page = await ctx.newPage(); page.on('pageerror', (e) => console.log(name, 'ERR', e.message));
  await page.goto(base + '/'); if (en) await page.getByRole('button', { name: 'EN', exact: true }).click();
  await page.evaluate(() => { history.pushState(null, '', '/tutorial'); dispatchEvent(new PopStateEvent('popstate')); });
  await page.locator('li[data-lesson="defend"] button').click(); await page.waitForSelector('app-lesson-panel', { state: 'attached' }); await page.waitForSelector('.graphics-loading', { state: 'detached' });
  const comp = (fn) => page.evaluate(`(${fn})(ng.getComponent(document.querySelector('app-lesson-panel').parentElement.closest('app-match, app-match-page') ?? document.querySelector('app-match, app-match-page')))`);
  await comp((c) => { c.drill.step = 1; c.drill.next(); c.drill.say({ de: 'Er ist vorbei, gleich noch mal', en: 'He got past, go again' }); c.drill.watch.held = 40; }); await page.waitForTimeout(500); await page.screenshot({ path: `${out}/fail-${name}.png` });
  await comp((c) => { c.drill.watch.held = 99; c.drill.succeed(); }); await page.waitForTimeout(400); await page.screenshot({ path: `${out}/good-${name}.png` });
  if (!touch) { await page.keyboard.press('Escape'); await page.waitForTimeout(500); await page.screenshot({ path: `${out}/pause-${name}.png` }); await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
  await comp((c) => { c.drill.done = true; }); await page.waitForSelector('app-lesson-result', { timeout: 20000 }); await page.waitForTimeout(500); await page.screenshot({ path: `${out}/result-${name}.png` });
  await ctx.close(); console.log(name);
}
await browser.close();
