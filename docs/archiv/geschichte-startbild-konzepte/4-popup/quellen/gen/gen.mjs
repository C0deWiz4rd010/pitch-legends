// node tmp/d/konzepte/popup/gen/gen.mjs   draws the print sheets and lays out the district: gen/out/{page,sheet,glow}.png, world.json
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { browserArgs } from '../../../../../tools/browser-args.mjs';
const here = 'tmp/d/konzepte/popup', phone = process.argv[2] === 'phone', out = `${here}/gen/out${phone ? '-phone' : ''}`, url = (p) => `file:///${process.cwd().replaceAll('\\', '/')}/${p}`; await mkdir(out, { recursive: true });
await writeFile(`${here}/gen/page.html`, `<!DOCTYPE html><meta charset="utf-8"><style>@font-face{font-family:'Choreo PL';src:url("${url('tmp/b1/kit/kit/choreo.woff2')}")}@font-face{font-family:'Kabine PL';src:url("${url('tmp/b1/kit/kit/kabine.woff2')}");font-weight:400}@font-face{font-family:'Kabine PL';src:url("${url('tmp/b1/kit/kit/kabine-bold.woff2')}");font-weight:700}</style><body><script>window.PHONE=${phone}</script>${['press', 'draw', 'parts', 'cards', 'map', 'world', 'city'].map((n) => `<script src="${n}.js"></script>`).join('')}`);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: [...browserArgs, '--allow-file-access-from-files'] });
const page = await browser.newPage(); page.on('pageerror', (e) => console.error(e.message)); page.on('console', (m) => { if (m.type() !== 'warning') console.log(m.text()); }); page.setDefaultTimeout(600000);
await page.goto(url(`${here}/gen/page.html`));
const men = Object.fromEntries([['hero', 1.42], ['rival', 1.66], ['tower', 1.66], ['cage', 1.12], ['exam', 1.16]].map(([n, h]) => [n, { src: url(`${here}/men/${n}.png`), h }]));
const info = await page.evaluate(async (men) => {
  await Promise.all([document.fonts.load('40px "Choreo PL"'), document.fonts.load('40px "Kabine PL"'), document.fonts.load('700 40px "Kabine PL"')]);
  for (const m of Object.values(men)) { m.image = new Image(); m.image.src = m.src; await m.image.decode(); }
  const t0 = performance.now(), stats = build(men), cityParts = window.PHONE ? 0 : buildCity(), t1 = performance.now(); const size = 8192, p = pack(size); const t2 = performance.now(); const S = {}; for (const s of sprites) S[s.name] = { w: s.w, h: s.h, uv: s.uv, loops: s.trace ? trace(s, s.W * s.H > 1e6 ? 1.1 : .7) : null }; const t3 = performance.now();
  window.P = p; window.world = JSON.stringify({ sprites: S, items, city: CITY }); return { ...stats, cityParts, sprites: sprites.length, items: items.length, used: p.used, corners: Object.values(S).reduce((a, s) => a + (s.loops ?? []).reduce((b, l) => b + l.pts.length, 0), 0), ms: [t1 - t0, t2 - t1, t3 - t2].map(Math.round) };
}, men);
console.log(JSON.stringify(info));
await writeFile(`${out}/world.json`, await page.evaluate(() => window.world));
for (const [name, code] of [['table', 'table()'], ['page', 'pageC'], ['sheet', 'P.sheet'], ['glow', 'P.glow'], ['city', 'printCity()'], ...(phone ? [] : [['citypage', 'printCityPage()']])]) { const text = await page.evaluate(async (code) => { const c = eval(code), b = await new Promise((d) => c.toBlob(d, 'image/png')), a = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768)); return btoa(s); }, code); await writeFile(`${out}/${name}.png`, Buffer.from(text, 'base64')); }
for (const [name, code, w] of [['page-s', 'pageC', 1800], ['sheet-s', 'P.sheet', 1900]]) { const text = await page.evaluate(([code, w]) => { const c = eval(code), t = document.createElement('canvas'); t.width = w; t.height = w * c.height / c.width; const g = t.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, t.width, t.height); return t.toDataURL('image/png').split(',')[1]; }, [code, w]); await writeFile(`${out}/${name}.png`, Buffer.from(text, 'base64')); }
await browser.close();
