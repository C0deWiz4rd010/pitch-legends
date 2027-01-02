// node tools/menu-kit/pack-corridor.mjs <folder with the renders>
// The doors of build_menu_corridor.py for the page of the game modes: wall with door, share of the club, the lower part with the light on, and the pillar.
import { chromium } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { browserArgs } from '../browser-args.mjs';

const [from] = process.argv.slice(2), to = 'public/assets/menu/rooms/corridor', doors = ['legends', 'story', 'quick', 'match', 'tutorial', 'free', 'challenges', 'controls'];
/** Part of the picture as left, top, width and height, each from 0 to 1. The page knows the same numbers. */
const WHOLE = [0, 0, 1, 1], FOOT = [0, .7, 1, .3], MIDDLE = [.47, 0, .06, 1];
const jobs = [...doors.flatMap((door) => [[`${door}-back`, door, .84, WHOLE], [`${door}-club`, `${door}-club`, .7, WHOLE], [`${door}-lit`, `${door}-lit`, .84, FOOT]]), ['pillar-back', 'pillar', .84, MIDDLE], ['pillar-club', 'pillar-club', .7, MIDDLE]];
const missing = jobs.filter(([name]) => !existsSync(`${from}/${name}.png`)).map(([name]) => name);
if (missing.length) { console.error('not rendered:', missing.join(', ')); process.exit(1); }
mkdirSync(to, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: browserArgs }), page = await browser.newPage();
let sum = 0;
for (const [name, as, quality, part] of jobs) {
  const { data, edge } = await page.evaluate(async ([src, quality, [x, y, w, h]]) => {
    const image = new Image(); image.src = src; await image.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(image.width * w), height: Math.round(image.height * h) }), pen = canvas.getContext('2d');
    pen.drawImage(image, -Math.round(image.width * x), -Math.round(image.height * y));
    return { data: canvas.toDataURL('image/webp', quality).split(',')[1], edge: [...pen.getImageData(4, canvas.height - 2, 1, 1).data].slice(0, 3) };
  }, [`data:image/png;base64,${readFileSync(`${from}/${name}.png`).toString('base64')}`, quality, part]);
  const bytes = Buffer.from(data, 'base64');
  writeFileSync(`${to}/${as}.webp`, bytes);
  sum += bytes.length;
  console.log(as, bytes.length, 'floor', edge.join(' '));
}
console.log('together', sum);
await browser.close();
