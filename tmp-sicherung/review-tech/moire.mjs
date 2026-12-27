import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--mute-audio'] });
const rows = [];
for (const file of ['tmp/review-tech/head/tmp/pilot/index.html', 'tmp/review-tech/pilot.html']) {
  const page = await browser.newPage({ viewport: { width: 900, height: 800 } });
  await page.goto(pathToFileURL(resolve(file)).href); await page.waitForFunction(() => window.pilot);
  const look = { gear: {} };
  rows.push(await page.evaluate(() => [window.pilot.gallery([{ seed: 'rev-5', at: 'legs', turn: 0.4 }], 500)[0], window.pilot.gallery([{ seed: 'rev-5', at: 'legs', turn: 0.4 }], 700)[0], window.pilot.gallery([{ seed: 'rev-5', at: 'legs', turn: 0.4 }], 1000)[0]]));
}
const sheet = await browser.newPage({ viewport: { width: 1530, height: 1030 } });
// socks and shorts at 2x, unsmoothed
const sizes = [500, 700, 1000];
await sheet.setContent(`<style>body{margin:0;background:#111;color:#0f0;display:grid;grid-template-columns:repeat(3,500px);gap:10px}div{width:500px;height:500px;overflow:hidden;position:relative}img{position:absolute;image-rendering:pixelated}b{position:absolute;z-index:2}</style>` + rows.flatMap((r, k) => r.map((d, i) => `<div><b>${k ? 'NEW' : 'HEAD'} ${(1220 / sizes[i]).toFixed(1)} mm/px</b><img src="${d}" style="width:${sizes[i] * 2}px;left:${-(sizes[i] * 2 * 0.5 - 250)}px;top:${-(sizes[i] * 2 * 0.72 - 250)}px"></div>`)).join(''));
await sheet.screenshot({ path: 'tmp/review-tech/moire.png' });
await browser.close();
