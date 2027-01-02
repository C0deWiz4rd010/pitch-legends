// node src/mann.mjs <name...>   nimmt die Männer aus maenner.json auf: work/<name>.png und work/<name>.mesh.json
import { build } from 'esbuild'; import { chromium } from 'playwright'; import { readFile, writeFile } from 'node:fs/promises'; import { browserArgs } from '../../../../../tools/browser-args.mjs';
const root = 'tmp/d/konzepte/tisch', men = 'tmp/b1/title/men-2251/comic', want = process.argv.slice(2), { MAENNER } = await import('./maenner.mjs');
await build({ entryPoints: [`${root}/src/mann.ts`], bundle: true, outfile: `${root}/work/mann.js`, format: 'iife', target: 'es2022', logLevel: 'error', loader: { '.glb': 'dataurl' } });
const b64 = async (f) => (await readFile(f)).toString('base64'), files = {}; for (const [l, n] of [['near', 'near'], ['medium', 'game'], ['far', 'far']]) files[l] = { body: await b64(`${men}/footballer-${n}.glb`), heads: await b64(`${men}/heads-${n}.glb`), gear: await b64(`${men}/gear-${n}.glb`) };
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: browserArgs });
for (const [name, shot] of Object.entries(MAENNER)) { if (want.length && !want.includes(name)) continue; if (shot.table) shot.size = shot.size.map((v) => v * 2); const page = await browser.newPage(); page.on('pageerror', (e) => console.error(name, e.stack)); page.on('console', (m) => { if (m.type() === 'error') console.error(name, m.text().slice(0, 400)); });
  await page.setContent('<canvas></canvas>'); await page.addScriptTag({ path: `${root}/work/mann.js` }); const r = await page.evaluate(async ({ files, shot }) => { const r = await shoot(files, shot); const gl = document.querySelector('canvas'), c = document.createElement('canvas'), W = c.width = gl.width, H = c.height = gl.height, x = c.getContext('2d'); x.drawImage(gl, 0, 0);
    // Ein offenes Dreieck im Handrücken der Figur mit der Haut daneben füllen.
    const d = x.getImageData(0, 0, W, H), p = d.data, skin = (i) => p[i] > p[i + 1] + 22 && p[i + 1] > p[i + 2] + 12 && p[i + 3] > 250 && p[i] > 120, all = [];
    for (let v = 36; v < H - 36; v++) for (let u = 36; u < Math.min(W - 36, 3040); u++) { const i = 4 * (v * W + u); if (p[i + 3] < 250 || skin(i) || p[i + 2] < 60 || p[i] > 170 || p[i] < p[i + 1]) continue; const k = [-26, 26, -26 * W, 26 * W].map((o) => i + 4 * o); if (k.every(skin)) all.push([i, [0, 1, 2].map((q) => k.reduce((a, j) => a + p[j + q], 0) / 4)]); }
    for (const [i, q] of all) for (const e of [0, 1, -1, W, -W]) for (let n = 0; n < 3; n++) p[i + 4 * e + n] = q[n]; 
    if (shot.farbe) { // Die Farbe ein Stück über den Umriss hinausziehen, damit am Rand nichts durchscheint.
      let rand = []; const voll = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) { if (p[4 * i + 3] > 250) voll[i] = 1; }
      for (let i = W + 1; i < W * H - W - 1; i++) if (voll[i] && !(voll[i - 1] && voll[i + 1] && voll[i - W] && voll[i + W])) rand.push(i);
      for (let n = 0; n < 24; n++) { const neu = []; for (const i of rand) for (const e of [1, -1, W, -W]) { const j = i + e; if (j < 0 || j >= W * H || voll[j]) continue; voll[j] = 1; for (let q = 0; q < 3; q++) p[4 * j + q] = p[4 * i + q]; p[4 * j + 3] = 255; neu.push(j); } rand = neu; } }
    x.putImageData(d, 0, 0);
    return { ...r, flicken: all.length, png: c.toDataURL() }; }, { files, shot });
  await writeFile(`${root}/work/${name}.png`, Buffer.from(r.png.split(',')[1], 'base64')); await writeFile(`${root}/work/${name}.mesh.json`, JSON.stringify({ place: r.place, index: r.index })); console.log(name, 'Kopf', r.head.map(Math.round), r.place.length / 3, 'Flicken', r.flicken); await page.close(); }
await browser.close();
