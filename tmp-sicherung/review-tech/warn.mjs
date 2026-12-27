import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--mute-audio'] });
await Promise.all([['head', 'tmp/review-tech/head/tmp/pilot/index.html'], ['new', 'tmp/review-tech/pilot.html']].map(async ([name, file]) => {
  const page = await browser.newPage({ viewport: { width: 900, height: 800 } }); const seen = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && seen.push(m.text().slice(0, 500)));
  await page.goto(pathToFileURL(resolve(file)).href); await page.waitForFunction(() => window.pilot);
  await page.evaluate(() => window.pilot.gallery([{ close: true }], 200));
  console.log('==', name, seen.length, seen.join('\n---\n'));
}));
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log('GAME', m.type(), m.text().slice(0, 700)));
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto('http://127.0.0.1:4241/play');
await page.waitForFunction(() => document.querySelector('canvas[aria-label="Live football pitch"]')?.dataset['graphics'], undefined, { timeout: 90000 });
console.log(await page.evaluate(async () => {
  const host = window.ng.getComponent(document.querySelector('app-match')); host.loop = () => {}; cancelAnimationFrame(host.raf);
  const { renderer, arcade } = host, gl = renderer.renderer.getContext(); renderer.setQuality('high'); renderer.adaptQuality = () => {};
  const s = arcade.renderState();
  const programs = new Set();
  for (let i = 0; i < 30; i++) renderer.render(arcade, { previous: s, current: s, alpha: 1, deltaSeconds: 1 / 60 });
  const err = gl.getError();
  return JSON.stringify({ err, d: renderer.diagnostics(), footballerPrograms: renderer.renderer.info.programs.filter((p) => /footballer/.test(p.cacheKey)).map((p) => (p.cacheKey.match(/footballer-[a-z]+(-kit)?-v\d/) ?? [])[0]), programs: renderer.renderer.info.programs.length });
}));
await browser.close();
