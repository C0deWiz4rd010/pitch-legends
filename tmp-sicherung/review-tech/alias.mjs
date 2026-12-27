import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--mute-audio'] });
const tiles = [];
for (const [name, file] of [['HEAD', 'tmp/review-tech/head/tmp/pilot/index.html'], ['NEW', 'tmp/review-tech/pilot.html']]) {
  const page = await browser.newPage({ viewport: { width: 900, height: 800 } });
  await page.goto(pathToFileURL(resolve(file)).href); await page.waitForFunction(() => window.pilot);
  for (const size of [600, 800, 1000, 1300]) {
    const r = await page.evaluate(async (size) => {
      const cell = [{ seed: 'rev-5', at: 'legs', turn: 0.4 }];
      const load = async (d) => { const i = new Image(); i.src = d; await i.decode(); return i; };
      const one = await load(window.pilot.gallery(cell, size)[0]), big = await load(window.pilot.gallery(cell, size * 3)[0]);
      const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(one, 0, 0); const a = x.getImageData(0, 0, size, size).data; const crop = (w) => { const k = document.createElement('canvas'); k.width = k.height = 180; k.getContext('2d').drawImage(w, size * .52, size * .7, 180, 180, 0, 0, 180, 180); return k.toDataURL(); };
      const pa = crop(c); x.imageSmoothingQuality = 'high';
      const b3 = document.createElement('canvas'); b3.width = b3.height = size * 3; const y = b3.getContext('2d', { willReadFrequently: true }); y.drawImage(big, 0, 0); const B = y.getImageData(0, 0, size * 3, size * 3).data;
      const out = x.createImageData(size, size); let sum = 0, n = 0;
      for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { for (let k = 0; k < 3; k++) { let s = 0; for (let v = 0; v < 3; v++) for (let u = 0; u < 3; u++) s += B[((j * 3 + v) * size * 3 + i * 3 + u) * 4 + k]; out.data[(j * size + i) * 4 + k] = s / 9; } out.data[(j * size + i) * 4 + 3] = 255;
        const q = (j * size + i) * 4; if (a[q + 2] > 130 && a[q + 1] > 150 && a[q] < 120 && a[q + 2] - a[q] > 60 && j > size * .6) { sum += (a[q + 1] - out.data[q + 1]) ** 2; n++; } }
      x.putImageData(out, 0, 0); return { rms: Math.sqrt(sum / n).toFixed(2), n, pa, pb: crop(c) };
    }, size);
    console.log(name, size, (1220 / size).toFixed(2), 'mm/px rms', r.rms, r.n); tiles.push([`${name} ${(1220 / size).toFixed(2)}mm/px rms ${r.rms}`, r.pa], ['3x supersampled', r.pb]);
  }
}
const sheet = await browser.newPage({ viewport: { width: 1480, height: 740 } });
await sheet.setContent(`<style>body{margin:0;background:#111;color:#ff0;font:13px sans-serif;display:grid;grid-template-columns:repeat(8,180px);gap:5px}img{image-rendering:pixelated;width:180px}</style>` + tiles.map(([t, d]) => `<div>${t}<img src="${d}"></div>`).join(''));
await sheet.setViewportSize({ width: 1480, height: 420 });
await sheet.evaluate(() => { document.body.style.zoom = 1; });
await sheet.screenshot({ path: 'tmp/review-tech/alias.png' });
await browser.close();
