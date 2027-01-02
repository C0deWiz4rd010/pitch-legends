// node src/malen.mjs <out.jpg> [Maßstab]   malt die Karte im unsichtbaren Browser
import { chromium } from 'playwright'; import { writeFile, readFile } from 'node:fs/promises'; import { browserArgs } from '../../../../../tools/browser-args.mjs';
const [out = 'work/karte.jpg', scale = '1', fuer = ''] = process.argv.slice(2), here = new URL('.', import.meta.url).pathname.slice(1);
const font = (await readFile(new URL('../../../../b1/kit/kit/choreo.woff2', import.meta.url))).toString('base64');
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: browserArgs }), page = await browser.newPage();
page.on('pageerror', (e) => console.error('Fehler', e.stack)); page.on('console', (m) => console.log(m.text()));
await page.setContent(`<style>@font-face{font-family:"Choreo PL";src:url(data:font/woff2;base64,${font})}</style>`);
await page.evaluate(() => document.fonts.load('40px "Choreo PL"'));
await page.evaluate((f) => { globalThis.HANDY = f === 'handy'; globalThis.OHNE = f === 'nah' ? ['Vorsicht, Enten', 'Wer wohnt hier?'] : []; }, fuer); // aus der Nähe läge der Zettel auf diesen Worten
for (const f of ['hand.js', 'karte.js', 'orte.js']) await page.addScriptTag({ path: decodeURI(here) + f });
const t = Date.now(), r = await page.evaluate(async (S) => { const m = await paintMap(S); return { data: m.canvas.toDataURL('image/jpeg', .94), count: m.count, things: m.things }; }, +scale);
await writeFile(out, Buffer.from(r.data.split(',')[1], 'base64')); console.log(out, JSON.stringify(r.count), r.things, 'Dinge', ((Date.now() - t) / 1000).toFixed(1), 's'); await browser.close();
