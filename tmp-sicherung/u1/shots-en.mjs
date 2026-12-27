import { chromium } from '@playwright/test';
import { browserArgs } from '../../tools/browser-args.mjs';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: browserArgs });
for (const [w, h, lang] of [[1280, 800, 'EN'], [844, 390, 'EN'], [390, 844, 'EN'], [844, 390, 'DE'], [390, 844, 'DE']]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.goto('http://127.0.0.1:4291/'); await page.getByRole('button', { name: lang, exact: true }).first().click();
  await page.evaluate(() => { history.pushState({}, '', '/challenges'); dispatchEvent(new PopStateEvent('popstate')); });
  await page.waitForSelector('article'); await page.waitForTimeout(400);
  await page.screenshot({ path: `tmp/u1/shots/p-${w}-${lang}.png`, fullPage: true });
  console.log(w, lang, await page.evaluate(() => ({ wide: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll('article *')].filter((e) => parseFloat(getComputedStyle(e).fontSize) < 13).length })), await page.locator('article').nth(2).locator('p').first().innerText(), '|', await page.locator('article').nth(3).locator('p').first().innerText());
  await page.close();
}
await browser.close();
