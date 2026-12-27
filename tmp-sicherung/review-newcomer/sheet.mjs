// node sheet.mjs <out> <width of a cell> <file ...>: puts pictures side by side.
import { readFile } from 'node:fs/promises';
import { launch, out } from './lib.mjs';
const [name, width, ...files] = process.argv.slice(2), browser = await launch(), page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const cells = await Promise.all(files.map(async (f) => `<figure style="width:${width}px"><img src="data:image/png;base64,${(await readFile(`${out}/${f}.png`)).toString('base64')}"><figcaption>${f}</figcaption></figure>`));
await page.setContent(`<style>body{margin:0;background:#333;color:#fff;font:13px sans-serif;display:flex;flex-wrap:wrap;gap:6px}figure{margin:0}img{width:100%;display:block}</style>${cells.join('')}`);
await page.screenshot({ path: `${out}/sheet-${name}.png`, fullPage: true }); await browser.close();
