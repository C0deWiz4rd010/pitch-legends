// node men.mjs look|pose|cards   the men at the table for Blender (shape and plain colours), and the card figures
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { chromium } from '@playwright/test';
import { browserArgs } from '../../../../tools/browser-args.mjs';
import { ALL, CARDS } from './stances.mjs';
const here = 'tmp/d/konzepte/modell', what = process.argv[2] ?? 'pose', { cams, floor } = JSON.parse(await readFile(`${here}/cams.json`, 'utf8'));
const code = (await build({ entryPoints: [`${here}/men.ts`], bundle: true, write: false, format: 'iife', platform: 'browser', logLevel: 'warning', loader: { '.json': 'json' } })).outputFiles[0].text;
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: browserArgs }), page = await browser.newPage();
page.on('pageerror', (e) => console.error(e.message)); page.on('console', (m) => { if (m.type() === 'error') console.error(m.text().slice(0, 400)); });
await page.route('http://men.test/**', async (route) => { const path = new URL(route.request().url()).pathname.slice(1); if (!path) return route.fulfill({ contentType: 'text/html', body: '<!DOCTYPE html><body></body>' }); return route.fulfill({ body: await readFile(path === 'clips.bin' ? 'public/assets/anim/clips.bin' : `tmp/b1/title/men-2251/${path}`) }); });
await page.goto('http://men.test/'); await page.addScriptTag({ content: code }); await page.evaluate(() => window.ready());
const png = (url, file) => writeFile(`${here}/men/${file}`, Buffer.from(url.split(',')[1], 'base64')); await mkdir(`${here}/men`, { recursive: true });
// Blender (x, y, z over the table) to the figures' world (x, height over the floor, -y).
const turn = ([x, y, z]) => [x, z - floor, -y];
if (what === 'cards' || what === 'all') for (const [name, c] of Object.entries(CARDS)) await png(await page.evaluate((c) => window.cutout(c, c.size, c.eye, c.to, c.fov), c), `${name}.png`);
if (what === 'pose' || what === 'all') for (const n of (process.argv[3] ?? Object.keys(cams).join(',')).split(',')) {
  const back = ([x, y, z]) => [x, -z, y + floor].map((v) => +v.toFixed(3)), crew = ALL.filter((m) => !m.skip?.includes(n)), men = crew.map((m) => ({ ...m, stance: { ...m.stance, ...m.poses?.[n] }, at: turn([...(m.cams?.[n] ?? m.spot), floor + (m.lift ?? 0)]) }));
  const got = await page.evaluate(([men, cams]) => window.pose(men, cams, 2), [men, [{ ...cams[n], at: turn(cams[n].at), to: turn(cams[n].to) }]]); await png(got.pictures[0], `plain-${n}.png`);
  for (const [i, s] of got.shapes.entries()) { await writeFile(`${here}/men/${n}-${crew[i].man}.pos`, Buffer.from(s.at, 'base64')); await writeFile(`${here}/men/${n}-${crew[i].man}.idx`, Buffer.from(s.index, 'base64')); console.log(n, crew[i].man, 'head', back(s.joints.head), 'left', back(s.joints.leftHand), 'right', back(s.joints.rightHand)); }
  await writeFile(`${here}/men/joints-${n}.json`, JSON.stringify(Object.fromEntries(got.shapes.map((s, i) => [crew[i].man, Object.fromEntries(Object.entries(s.joints).map(([k, v]) => [k, back(v)]))]))));
}
await browser.close();
