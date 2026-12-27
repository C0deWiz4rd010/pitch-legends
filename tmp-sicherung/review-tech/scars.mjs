import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
await build({ stdin: { contents: `export * from './src/app/core/player-style'; export { createPlayerVisualIdentity } from './src/app/core/visual-identity'; export { createPlayerLook } from './src/app/core/player-appearance'; export { createSurfacePixels } from './src/app/features/match/footballer/surface-texture';`, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', outfile: 'tmp/review-tech/lib.mjs' });
const lib = await import(pathToFileURL(resolve('tmp/review-tech/lib.mjs')).href);
for (let i = 0; i < 3; i++) { const t = performance.now(); lib.createSurfacePixels(); console.log('surface pixels ms', (performance.now() - t).toFixed(1)); }
const pickSeeds = (key, value, n) => { const out = []; for (let i = 0; out.length < n; i++) { const w = lib.createPlayerVisualIdentity(`rev-${i}`), s = lib.createPlayerStyle(w); if (s[key] === value) out.push({ seed: `rev-${i}`, side: 0, look: lib.createPlayerLook(w).hair.style, skin: w.seed }); } return out; };
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 900, height: 800 } });
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log('console', m.text().slice(0, 400)));
await page.goto(pathToFileURL(resolve('tmp/review-tech/pilot.html')).href);
await page.waitForFunction(() => window.pilot);
for (const scar of ['brow', 'cheek', 'knee']) {
  const seeds = pickSeeds('scar', scar, 12);
  console.log(scar, seeds.map((s) => s.seed + ':' + s.look).join(' '));
  const pics = await page.evaluate((l) => window.pilot.gallery(l, 480), seeds.map(({ seed }) => scar === 'knee' ? { seed, at: 'legs', turn: 0 } : { seed, close: true, turn: 0 }));
  const sheet = await browser.newPage({ viewport: { width: 1920, height: 400 } });
  await sheet.setContent(`<style>body{margin:0;background:#111;color:#0f0;display:grid;grid-template-columns:repeat(4,1fr);gap:3px}div{position:relative}b{position:absolute}img{width:100%;display:block}</style>${pics.map((d, i) => `<div><b>${i}</b><img src="${d}"></div>`).join('')}`);
  await sheet.screenshot({ path: `tmp/review-tech/${scar}.jpg`, type: 'jpeg', quality: 90, fullPage: true });
}
await browser.close();
