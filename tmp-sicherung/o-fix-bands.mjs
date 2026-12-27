// Strength of bands 3 to 15 pixels wide inside the sock: node tmp/o-fix-bands.mjs <page.html>...
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--mute-audio'] });
for (const file of process.argv.slice(2)) {
  const page = await browser.newPage({ viewport: { width: 900, height: 800 } });
  await page.goto(pathToFileURL(resolve(file)).href); await page.waitForFunction(() => window.pilot);
  for (const size of [600, 800, 1000, 1200, 1300]) console.log(file, size, (1220 / size).toFixed(2), 'mm/px', await page.evaluate(async (size) => {
    const image = new Image(); image.src = window.pilot.gallery([{ seed: 'rev-5', at: 'legs', turn: 0.4 }], size)[0]; await image.decode();
    const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); x.drawImage(image, 0, 0); const a = x.getImageData(0, 0, size, size).data;
    const sock = (q) => a[q + 2] > 130 && a[q + 1] > 150 && a[q] < 120 && a[q + 2] - a[q] > 60;
    const mean = (i, j, r) => { let s = 0; for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) { const q = ((j + v) * size + i + u) * 4; if (!sock(q)) return NaN; s += a[q + 1]; } return s / (2 * r + 1) ** 2; };
    let sum = 0, n = 0;
    for (let j = Math.round(size * .6); j < size - 9; j += 2) for (let i = 9; i < size - 9; i += 2) { const wide = mean(i, j, 7); if (wide !== wide) continue; sum += (mean(i, j, 1) - wide) ** 2; n++; }
    return `bands ${Math.sqrt(sum / n).toFixed(2)} from ${n} points`;
  }, size));
}
await browser.close();
