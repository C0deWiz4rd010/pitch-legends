// node cut.mjs   trims the card figures and gives them a white rim; widens the men's plain colours past their outline
import { chromium } from '@playwright/test'; import { readdir, readFile, writeFile } from 'node:fs/promises'; import { browserArgs } from '../../../../tools/browser-args.mjs';
const dir = 'tmp/d/konzepte/modell/men', b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: browserArgs }), p = await b.newPage();
for (const f of await readdir(dir)) { if (!f.endsWith('.png') || /-(cut|wide)\.png$/.test(f)) continue; const plain = f.startsWith('plain-');
  const url = await p.evaluate(async ({ src, plain }) => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement('canvas'), x = c.getContext('2d'); 
    if (plain) { c.width = i.width; c.height = i.height; for (const r of [14, 10, 7, 5, 3, 1.5]) for (let k = 0; k < 16; k++) x.drawImage(i, r * Math.cos(k * Math.PI / 8), r * Math.sin(k * Math.PI / 8)); x.drawImage(i, 0, 0); return c.toDataURL(); }
    c.width = i.width; c.height = i.height; x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let a = 1e9, e = 0, t = 1e9, u = 0; for (let y = 0; y < c.height; y++) for (let q = 0; q < c.width; q++) if (d[(y * c.width + q) * 4 + 3] > 40) { a = Math.min(a, q); e = Math.max(e, q); t = Math.min(t, y); u = Math.max(u, y); }
    const m = 26, w = e - a + 2 * m, h = u - t + 2 * m, mask = document.createElement('canvas'), y = mask.getContext('2d'); mask.width = c.width = w; mask.height = c.height = h; for (let k = 0; k < 48; k++) for (const r of [17, 9]) y.drawImage(i, m - a + r * Math.cos(k * Math.PI / 24), m - t + r * Math.sin(k * Math.PI / 24)); y.globalCompositeOperation = 'source-in'; y.fillStyle = '#f6f2e6'; y.fillRect(0, 0, w, h);
    x.drawImage(mask, 0, 0); x.drawImage(i, m - a, m - t); return c.toDataURL(); }, { src: 'data:image/png;base64,' + (await readFile(`${dir}/${f}`)).toString('base64'), plain });
  await writeFile(`${dir}/${f.replace('.png', plain ? '-wide.png' : '-cut.png')}`, Buffer.from(url.split(',')[1], 'base64')); }
await b.close();
