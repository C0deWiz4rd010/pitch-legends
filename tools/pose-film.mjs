// Contact sheets of footballer animations: the real figure, the real poses, chosen ticks side by side.
//
//   node tools/pose-film.mjs <label> <film> [<film> ...] [option=value ...]
//
// A film is an action (pass, slide, keeper-dive, celebrate ...) or a sequence of them: jog:30+pass+jog:30. After an action may
// follow :ticks and @speed, as in jog:40@6. Options after a slash belong to one film: pass/foot=left/speed=4
// A single action is led in by `lead` ticks of standing or running, so its cross-fade is real; its captions count from its start.
// Pictures land in tmp/films/<label>/<film>.jpg. Orange ball, half-metre grid fixed to the turf, contact ticks in orange, parts
// below the turf in red. Own bundle, own free port, always muted: any number of runs at once, also while files are being edited.
//
//   speed=4          metres per second (default by action; standing for most)
//   dir=90           direction of movement seen from the body: 0 ahead, 90 to his left, -90 to his right, 180 backwards
//   turn=120         degrees per second he turns to his left
//   foot=left        foot of the contact, and the side the camera stands on (default right)
//   footed=left      a left-footed player (default: like foot)
//   contact=chest    foot, thigh, chest, head, hand or none
//   height=0.8       height of the ball at the contact in metres
//   ball=0.5,-0.2    place of the contact: metres ahead, metres to his left
//   target=1,-2,0    actionTarget: metres ahead, to his left, up (way of a fall, side of a trick, reach of a keeper)
//   seed=anna        another player; keeper=1 a goalkeeper (set by itself for keeper-... actions other than keeper-throw)
//   cheer=3          celebration 0 to 11; mood=kneel and moodat=ahead,left the render-only mood
//   lean=0.8         shoulder duel; limp=1; charge=0.7 charged shot; still=1 reduced motion; clips=0 without baked clips
//   frames=16  columns=8  size=196  from=0  to=30 (ticks)  lead=24  views=side,front (also other, ahead, back, top or an angle)  zoom=1.5
//   figure=built     the figure made in code instead of the modelled one
//   name=other       file name
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { build } from 'esbuild';
import { browserArgs } from './browser-args.mjs';

const began = performance.now(), clock = (what) => { if (process.env['FILM_TIMES']) console.error(`${((performance.now() - began) / 1000).toFixed(1)} s ${what}`); };
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [label, ...rest] = process.argv.slice(2);
const isOption = (text) => /^[a-z]+=/.test(text);
const films = rest.filter((text) => !isOption(text));
const KNOWN = ['speed', 'dir', 'turn', 'foot', 'footed', 'contact', 'height', 'ball', 'target', 'seed', 'keeper', 'cheer', 'mood', 'moodat', 'lean', 'limp', 'charge', 'still', 'clips', 'frames', 'columns', 'size', 'from', 'to', 'lead', 'views', 'zoom', 'figure', 'name'];
const ACTIONS = new Set([...(await readFile(join(root, 'src/app/models/match.model.ts'), 'utf8')).match(/type PlayerActionState =([\s\S]*?);/)[1].matchAll(/'([^']+)'/g)].map((match) => match[1]));
if (!label || !films.length || isOption(label)) {
  console.error(`node tools/pose-film.mjs <label> <film> [...] [option=value ...]\nActions: ${[...ACTIONS].join(' ')}\nOptions: ${KNOWN.join(' ')} (explained at the top of the file)`);
  process.exit(1);
}
const read = (options) => {
  const given = Object.fromEntries(options.map((text) => { const at = text.indexOf('='); return [text.slice(0, at), text.slice(at + 1)]; }));
  for (const key of Object.keys(given)) if (!KNOWN.includes(key)) throw new Error(`Unknown option ${key}; there are ${KNOWN.join(' ')}`);
  return given;
};
const number = (value, otherwise) => {
  if (value === undefined) return otherwise;
  if (!Number.isFinite(Number(value))) throw new Error(`${value} is not a number`);
  return Number(value);
};
const list = (value) => value?.split(',').map((part) => number(part));
// A misspelt word must not quietly draw something else.
const VIEWS = ['side', 'other', 'front', 'ahead', 'back', 'top'];
const oneOf = (value, allowed) => {
  if (value !== undefined && !allowed.includes(value)) throw new Error(`${value} is not one of ${allowed.join(' ')}`);
  return value;
};
const flag = (value, otherwise = false) => value === undefined ? otherwise : !['0', 'false', 'off', 'no'].includes(value);
const common = read(rest.filter(isOption));
const specs = films.map((text) => {
  const [sequence, ...own] = text.split('/'), given = { ...common, ...read(own) };
  const steps = sequence.split('+').map((part) => {
    const [, action, ticks, speed] = /^([a-z-]+)(?::(\d+))?(?:@([\d.]+))?$/.exec(part) ?? [];
    if (!ACTIONS.has(action)) throw new Error(`Unknown action in ${part}`);
    return { action, ticks: number(ticks), speed: number(speed) };
  });
  const foot = oneOf(given.foot, ['left', 'right']) ?? 'right', { name, ...shown } = given;
  return {
    file: name ?? text.replaceAll('/', '_').replaceAll(':', '-').replace(/[^\w.+=@,-]/g, ''), title: `${sequence}  ${Object.entries(shown).map(([key, value]) => `${key}=${value}`).join(' ')}`, steps, foot, footed: oneOf(given.footed, ['left', 'right']) ?? foot,
    speed: number(given.speed), dir: number(given.dir, 0), turn: number(given.turn, 0), contact: oneOf(given.contact, ['foot', 'thigh', 'chest', 'head', 'hand', 'none']), height: number(given.height), ball: list(given.ball), target: list(given.target),
    seed: given.seed ?? 'film', keeper: flag(given.keeper, steps.some(({ action }) => action.startsWith('keeper-') && action !== 'keeper-throw')), cheer: number(given.cheer), mood: given.mood, moodat: list(given.moodat),
    lean: number(given.lean, 0), limp: number(given.limp, 0), charge: number(given.charge, 0), still: flag(given.still), clips: flag(given.clips, true), figure: oneOf(given.figure, ['modelled', 'built']) ?? 'modelled',
    frames: number(given.frames, 16), columns: number(given.columns, 8), size: number(given.size, 196), from: number(given.from), to: number(given.to), lead: number(given.lead, 24), zoom: number(given.zoom, 1), views: (given.views ?? 'side,front').split(',').map((view) => Number.isFinite(Number(view)) && view ? view : oneOf(view, VIEWS)),
  };
});

const bundle = (await build({ entryPoints: [join(root, 'tools/pose-film-page.ts')], bundle: true, write: false, format: 'iife', platform: 'browser', logLevel: 'warning', tsconfig: join(root, 'tsconfig.json') })).outputFiles[0].contents;
clock('bundle');
const TYPES = { '.json': 'application/json', '.js': 'text/javascript', '.html': 'text/html' };
const server = createServer(async (request, response) => {
  const path = new URL(request.url, 'http://films').pathname;
  try {
    const body = path === '/' ? '<!DOCTYPE html><meta charset="utf-8"><title>Films</title><script src="/film.js"></script>' : path === '/film.js' ? bundle : await readFile(join(root, 'public', normalize(path)));
    response.writeHead(200, { 'content-type': TYPES[path === '/' ? '.html' : extname(path)] ?? 'application/octet-stream' }).end(body);
  } catch { response.writeHead(404).end(); }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ executablePath: process.env['PLAYWRIGHT_CHROMIUM_EXECUTABLE'] ?? (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined), args: [...browserArgs, ...(process.env['FILM_ARGS']?.split(' ') ?? [])] });
clock('browser');
try {
  const page = await browser.newPage();
  page.on('pageerror', (error) => console.error('page error:', error.message));
  page.on('console', (message) => { if (message.type() === 'error' && !message.text().includes('404')) console.error(message.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  clock(`page, ${await page.evaluate(() => window.film.gpu)}`);
  const folder = join(root, 'tmp/films', label);
  await mkdir(folder, { recursive: true });
  for (const { file, ...spec } of specs) {
    const { image, notes } = await page.evaluate((options) => window.film(options), spec);
    clock(file);
    await writeFile(join(folder, `${file}.jpg`), Buffer.from(image.slice(image.indexOf(',') + 1), 'base64'));
    console.log([`tmp/films/${label}/${file}.jpg`, ...notes].join('\n  '));
  }
} finally {
  await browser.close();
  server.close();
}
