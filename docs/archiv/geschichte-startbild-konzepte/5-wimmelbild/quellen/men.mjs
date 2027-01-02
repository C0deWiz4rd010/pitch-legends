// node tmp/d/konzepte/wimmelbild/men.mjs [name...]   cut-out men for the city, into men/
import { readFile, writeFile } from 'node:fs/promises'; import { existsSync } from 'node:fs'; import { build } from 'esbuild'; import { chromium } from '@playwright/test'; import { browserArgs } from '../../../../tools/browser-args.mjs';
const here = 'tmp/d/konzepte/wimmelbild', only = process.argv.slice(2);
const KIT = { hafen: ['#2f78c9', '#173a72', '#f3f6ec'], leucht: ['#d23c33', '#f0e8d8', '#f6efe0', '#d23c33'], nord: ['#f0872a', '#23292e', '#23292e', '#23292e'], keepnord: ['#2c343a', '#1b2125', '#f0872a', '#f0872a'] };
const S = {}, add = (name, o) => { S[name] = { height: 260, yaw: 0, mood: 'calm', ...o }; };
// The heroes, large.
add('h-captain', { man: 'captain', pose: 'walk', kit: KIT.hafen, yaw: -.15, height: 800, band: true });
add('h-joker', { man: 'joker', pose: 'walk2', kit: KIT.hafen, yaw: .9, height: 800, mood: 'joy', ball: true });
add('h-veteran', { man: 'veteran', pose: 'stroll', kit: KIT.hafen, yaw: .55, height: 800 });
add('h-newcomer', { man: 'newcomer', pose: 'walk', kit: KIT.hafen, yaw: .95, height: 800 });
add('h-striker', { man: 'striker', pose: 'point', kit: KIT.hafen, yaw: .30, height: 800, mood: 'joy' });
add('h-wave', { man: 'newcomer', pose: 'wave', kit: KIT.hafen, yaw: .15, height: 700, mood: 'joy' });
add('h-falk', { white: 1, man: 'keeper', pose: 'folded', kit: KIT.keepnord, yaw: -.35, height: 1000, band: true, patch: { hair: '#c9b48a', beard: '#b79a66', brow: '#8d7446' } });
add('h-falk-ball', { white: 1, man: 'keeper', pose: 'rest-keeper', kit: KIT.keepnord, yaw: -.2, height: 1000, band: true, ball: true, patch: { hair: '#c9b48a', beard: '#b79a66', brow: '#8d7446' } });
const COPPER = { hair: '#b8531f', beard: '#a2461a', brow: '#6a2f14' };
add('h-rival', { white: 1, man: 'keeper', pose: 'guard', kit: ['#f0872a', '#23292e', '#23292e', '#23292e'], yaw: -.22, height: 1100, band: true, patch: COPPER });
add('h-rival2', { white: 1, man: 'keeper', pose: 'folded', kit: ['#f0872a', '#23292e', '#23292e', '#23292e'], yaw: -.35, height: 1100, band: true, patch: COPPER });
// Players on the pitches, one set for each school.
for (const [team, kit] of Object.entries({ hafen: KIT.hafen, leucht: KIT.leucht, nord: KIT.nord })) { const men = ['striker', 'joker', 'veteran', 'captain', 'newcomer', 'keeper'];
  [['run', .9], ['run2', -1.1], ['shoot', 1.4], ['ready', -.5], ['walk', -2.3], ['cheer', .2], ['stroll', 2.6], ['run', -1.6], ['folded', .3], ['wave', -.3]].forEach(([pose, yaw], i) => add(`${team}-${i}`, { man: men[(i + (team === 'nord' ? 2 : team === 'leucht' ? 4 : 0)) % 6], pose, kit, yaw, plain: true, ball: pose === 'shoot' })); }
// The town, in everyday colours.
const TOWN = [['#d9a441', '#2c3a44'], ['#efe6d2', '#5a3f2c'], ['#7c8f54', '#2b2f33'], ['#8f3b3b', '#31414f'], ['#3f7f86', '#2a2622'], ['#f0c9a0', '#3d5470'], ['#46566b', '#8a7a5c'], ['#c7643a', '#2c3a44'], ['#dfe5e2', '#36506a'], ['#6f5a86', '#2b2f33']];
const way = [.8, -.9, 2.4, -2.3, 1.5, -1.5, .1, 3.1, .5, -.4, 1.9, -1.9], poses = ['walk', 'stroll', 'walk2', 'stroll2', 'rest-veteran', 'walk', 'rest-joker', 'stroll', 'point', 'wave', 'walk2', 'folded', 'rest-striker', 'walk', 'stroll', 'rest-newcomer'];
for (let i = 0; i < 36; i++) { const [shirt, shorts] = TOWN[i % 10]; add(`t-${i}`, { man: ['joker', 'veteran', 'captain', 'keeper', 'newcomer', 'striker'][(i * 5 + (i / 6 | 0)) % 6], pose: poses[i % 16], kit: [shirt, shorts, '#e9e2d0', ['#e9e2d0', '#2b2f33', '#8a7a5c'][i % 3]], yaw: way[i % 12] + (i % 5) * .13, plain: true }); }
for (let i = 0; i < 6; i++) add(`exam-${i}`, { man: ['joker', 'captain', 'newcomer', 'keeper', 'striker', 'veteran'][i], pose: i % 3 === 2 ? 'sit' : 'exam', kit: i % 2 ? [...KIT.hafen] : ['#efe6d2', '#173a72', '#2f78c9'], yaw: .5, plain: true, height: 360, mood: i % 2 ? 'effort' : 'calm' });
const bundle = (await build({ entryPoints: [`${here}/men.ts`], bundle: true, write: false, format: 'iife', platform: 'browser', logLevel: 'warning', loader: { '.json': 'json' } })).outputFiles[0].text, files = {};
for (const kind of ['footballer', 'heads', 'gear']) files[kind] = (await readFile(`tmp/b1/title/men-2251/comic/${kind}-near.glb`)).toString('base64');
const names = Object.keys(S).filter((n) => !only.length || only.some((o) => n.startsWith(o))), lanes = 6, info = existsSync(`${here}/men/info.json`) ? JSON.parse(await readFile(`${here}/men/info.json`, 'utf8')) : {};
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: browserArgs });
await Promise.all(Array.from({ length: lanes }, async () => { const p = await b.newPage({ viewport: { width: 200, height: 200 } }); p.setDefaultTimeout(600000); p.on('pageerror', (e) => console.error(e.message)); p.on('console', (m) => m.type() === 'error' && console.error(m.text().slice(0, 300)));
  await p.setContent('<!doctype html><body></body>'); await p.addScriptTag({ content: bundle }); await p.evaluate((f) => window.Men.setup(f), files);
  for (let n; (n = names.shift());) try { const r = await p.evaluate((s) => window.Men.shoot(s), S[n]); await writeFile(`${here}/men/${n}.png`, Buffer.from(r.url.split(',')[1], 'base64')); delete r.url; info[n] = r; } catch (e) { console.error(n, e.message.slice(0, 200)); } }));
await writeFile(`${here}/men/info.json`, JSON.stringify(info)); await b.close(); console.log(Object.keys(info).length);
