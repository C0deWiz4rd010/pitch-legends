import { chromium } from '@playwright/test';
import { browserArgs } from '../../tools/browser-args.mjs';
const base = 'http://127.0.0.1:4292';
const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: browserArgs });
for (const [name, touch, scale] of [['right', false, 1], ['left', true, 1], ['left-big', true, 1.3]]) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }), page = await ctx.newPage();
  await page.goto(base + '/'); await page.evaluate((t) => localStorage.setItem('pitch-legends:controls:v1', JSON.stringify({ touch: t })), { leftHanded: touch, scale }); await page.goto(base + '/tutorial');
  await page.locator('li[data-lesson="defend"] button').click(); await page.waitForSelector('app-lesson-panel .panel'); await page.waitForSelector('.graphics-loading', { state: 'detached' }); await page.waitForTimeout(1200);
  await page.screenshot({ path: `tmp/u1/shots/hand-${name}.png` });
  console.log(name, await page.evaluate(() => { const p = document.querySelector('app-lesson-panel .panel').getBoundingClientRect(); const hit = [], all = [...document.querySelectorAll('button')].filter((b) => !b.closest('app-lesson-panel')); for (const b of all) { const r = b.getBoundingClientRect(); if (r.width && r.left < p.right && r.right > p.left && r.top < p.bottom && r.bottom > p.top) hit.push(b.textContent.trim() || b.ariaLabel); } return { panel: [p.left, p.top, p.right, p.bottom].map(Math.round), buttons: all.length, tag: all.at(-1)?.closest('[class]')?.parentElement?.tagName, hit, graphics: JSON.parse(document.querySelector('canvas').dataset.graphics ?? '{}') }; }));
  await ctx.close();
}
await browser.close();
