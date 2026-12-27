// Socks and shirt of one player at several sizes, each beside a picture drawn three times as large and averaged; rms of the difference.
//   node tmp/o-fix-alias.mjs <page.html> <out.png>
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
const [file, out] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 900, height: 800 } }), tiles = [];
page.on('console', (m) => { if (m.type() === 'error') console.log(m.text()); });
await page.goto(pathToFileURL(resolve(file)).href); await page.waitForFunction(() => window.pilot);
for (const [at, view] of [['legs', { at: 'legs', turn: 0.4 }], ['body', { body: true, turn: 0.2 }]]) for (const size of at === 'legs' ? [600, 800, 1000, 1300] : [1000, 1400]) {
  const r = await page.evaluate(async ({ view, size, at }) => {
    const cell = [{ seed: 'rev-5', ...view }], load = async (d) => { const i = new Image(); i.src = d; await i.decode(); return i; };
    const one = await load(window.pilot.gallery(cell, size)[0]), big = await load(window.pilot.gallery(cell, size * 3)[0]), scale = big.width / size;
    const pixels = (image, w) => { const c = document.createElement('canvas'); c.width = c.height = w; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(image, 0, 0); return [c, x]; };
    const [c, x] = pixels(one, size), a = x.getImageData(0, 0, size, size).data, B = pixels(big, size * 3)[1].getImageData(0, 0, size * 3, size * 3).data;
    const crop = () => { const k = document.createElement('canvas'); k.width = k.height = 230; k.getContext('2d').drawImage(c, size * (at === 'legs' ? .52 : .42), size * (at === 'legs' ? .7 : .3), 230, 230, 0, 0, 230, 230); return k.toDataURL(); };
    const own = crop(), mean = x.createImageData(size, size); let sum = 0, n = 0;
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const q = (j * size + i) * 4;
      for (let k = 0; k < 3; k++) { let s = 0; for (let v = 0; v < 3; v++) for (let u = 0; u < 3; u++) s += B[((j * 3 + v) * size * 3 + i * 3 + u) * 4 + k]; mean.data[q + k] = s / 9; }
      mean.data[q + 3] = 255;
      if (a[q + 2] > 130 && a[q + 1] > 150 && a[q] < 120 && a[q + 2] - a[q] > 60 && (at !== 'legs' || j > size * .6)) { sum += (a[q + 1] - mean.data[q + 1]) ** 2; n++; }
    }
    let low = 0, blocks = 0; const inside = (q) => a[q + 2] > 130 && a[q + 1] > 150 && a[q] < 120 && a[q + 2] - a[q] > 60;
    for (let j = 0; j + 6 <= size; j += 6) for (let i = 0; i + 6 <= size; i += 6) { let d = 0, all = true; for (let v = 0; v < 6; v++) for (let u = 0; u < 6; u++) { const q = ((j + v) * size + i + u) * 4; all = all && inside(q); d += a[q + 1] - mean.data[q + 1]; } if (all) { low += (d / 36) ** 2; blocks++; } }
    x.putImageData(mean, 0, 0); return { low: Math.sqrt(low / blocks).toFixed(2), rms: Math.sqrt(sum / n).toFixed(2), n, scale, own, mean: crop() };
  }, { view, size, at });
  console.log(at, size, 'rms', r.rms, 'rings (6 px blocks)', r.low, 'pixels', r.n, 'scale', r.scale); tiles.push([`${at} ${size} rms ${r.rms}`, r.own], ['averaged', r.mean]);
}
const sheet = await browser.newPage({ viewport: { width: 1410, height: 400 } });
await sheet.setContent(`<style>body{margin:0;background:#111;color:#ff0;font:13px sans-serif;display:grid;grid-template-columns:repeat(4,345px);gap:5px}img{image-rendering:pixelated;width:345px;display:block}</style>` + tiles.map(([t, d]) => `<div>${t}<img src="${d}"></div>`).join(''));
await sheet.screenshot({ path: out, fullPage: true });
await browser.close();
