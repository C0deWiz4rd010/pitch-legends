// Packs the rendered tunnel and the men for the title: node tools/menu-kit/pack-title.mjs <tunnel folder> [<men folder>]
//
// The tunnel folder holds the PNG layers and the JSON of tools/blender/build_tunnel.py. The men folder holds for every man and answer the man all in
// white (`joker-rest.webp`), below each other the masks of shirt, shorts, socks and trim (`-kit`), one mask for every pattern of a shirt (`-sash`)
// and the numbers that go with them (`.json`), and the ball as sixteen pictures of one turn (`ball.webp`). Writes public/assets/menu/title, the pictures of the style sheet in src/app/features/start/title, and title-data.ts there.
import { chromium } from '@playwright/test';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { browserArgs } from '../browser-args.mjs';

const [tunnel, men] = process.argv.slice(2), out = 'public/assets/menu/title', sheet = 'src/app/features/start/title';
mkdirSync(out, { recursive: true });
mkdirSync(sheet, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, args: browserArgs }), page = await browser.newPage();
const data = Object.fromEntries(['wide', 'upright'].map((name) => [name, JSON.parse(readFileSync(join(tunnel, `${name}.json`), 'utf8'))]));
let sum = 0;

/** PNG to WebP through the browser's own encoder; `box` cuts a piece out, `wide` is the width of the result. */
async function pack(from, to, quality, { box, wide, folder = out } = {}) {
  const url = await page.evaluate(async ([source, quality, box, wide]) => {
    const image = new Image();
    image.src = source;
    await image.decode();
    const [x, y, w, h] = box ?? [0, 0, image.width, image.height], sheet = document.createElement('canvas'), ink = sheet.getContext('2d');
    sheet.width = Math.round(wide ?? w);
    sheet.height = Math.round(h * sheet.width / w);
    ink.imageSmoothingQuality = 'high';
    ink.drawImage(image, x, y, w, h, 0, 0, sheet.width, sheet.height);
    return sheet.toDataURL('image/webp', quality);
  }, [`data:image/png;base64,${readFileSync(join(tunnel, `${from}.png`)).toString('base64')}`, quality, box, wide]);
  const bytes = Buffer.from(url.split(',')[1], 'base64');
  sum += bytes.length;
  writeFileSync(join(folder, `${to}.webp`), bytes);
  console.log(to, bytes.length);
}

for (const name of ['wide', 'upright']) {
  await pack(`${name}-back`, `${name}-back`, .86);
  await pack(`${name}-club`, `${name}-club`, .7);
  if (existsSync(join(tunnel, `${name}-out.png`))) {
    await pack(`${name}-out`, `${name}-out`, .78);
    await pack(`${name}-out-club`, `${name}-out-club`, .5, { wide: data[name].out.size[0] * .7 });
  }
  if (existsSync(join(tunnel, `${name}-floor.png`))) {
    await pack(`${name}-floor`, `${name}-floor`, .6);
    copyFileSync(join(tunnel, `${name}-probe.hdr`), join(out, `${name}-probe.hdr`));
  }
  await pack(`${name}-prize`, `${name}-prize`, .86);
  await pack(`${name}-prize-club`, `${name}-prize-club`, .7);
}
/** White wash under the list: broad strokes of a brush that had to be dipped again, one above the other and each of another length. */
const coat = await page.evaluate(() => {
  const sheet = document.createElement('canvas'), ink = sheet.getContext('2d'), width = 620;
  sheet.width = 434;
  sheet.height = 280;
  ink.scale(.7, .7);
  let seed = 11;
  const any = (low, high) => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return low + (high - low) * (((t ^ (t >>> 14)) >>> 0) / 4294967296); };
  for (let row = 0; row < 9; row++) for (const again of [0, 1]) {
    const y = 30 + row * 42 + any(-7, 7), from = any(4, 60) + again * any(0, 260), to = width - any(6, 110) - (again ? any(0, 260) : 0), lean = any(-7, 7), bend = any(-5, 5);
    for (let hair = 0; hair < 46; hair++) {
      const across = (hair / 45 - .5) * 62, ragged = any(0, 34) + Math.abs(across) * .5, dry = any(0, 1);
      ink.beginPath();
      ink.strokeStyle = `rgb(246 239 220 / ${(again ? .16 : .3) * (dry > .86 ? .35 : 1)})`;
      ink.lineWidth = any(1.4, 3.4);
      ink.lineCap = 'round';
      ink.moveTo(from + ragged, y + across);
      ink.quadraticCurveTo(width / 2, y + across + bend, to - any(0, 46) - Math.abs(across) * .6, y + across + lean);
      ink.stroke();
    }
  }
  return sheet.toDataURL('image/webp', .5).split(',')[1];
});
writeFileSync(join(sheet, 'coat.webp'), Buffer.from(coat, 'base64'));
console.log('coat', Buffer.from(coat, 'base64').length);
// The parapet: its cap with the mug, and the wall below it as one tile between cap and stripe.
const [, top, width, height] = data.upright.places.front, cap = Math.round(height * .175);
await pack('upright-front', 'ledge', .86, { box: [0, 0, width, cap], folder: sheet });
await pack('upright-front-club', 'ledge-club', .6, { box: [0, 0, width, cap], folder: sheet });
await pack('upright-front', 'parapet', .8, { box: [0, cap, width, Math.round(height * .72) - cap], wide: width * .6, folder: sheet });

// Notes the scripts wrote for themselves stay with the scripts.
const short = (value) => JSON.stringify(value, (key, one) => (['note', 'angleDegrees', 'floorChannel', 'standing'].includes(key) ? undefined : typeof one === 'number' ? +one.toFixed(4) : one));
const code = (one) => short(one).replace(/"([A-Za-z]+)":/g, '$1: ').replaceAll(',', ', ').replaceAll('"', "'");
const line = (one) => code(Object.fromEntries(['size', 'camera', 'exposure', 'floods', 'lamps', 'masts', 'mouth', 'out', 'mat', 'spots', 'places'].map((key) => [key, one[key]])));
let figures = '{}';
if (men) {
  const list = {};
  for (const file of readdirSync(men)) {
    const [, id, pose] = /^(\w+)-(\w+)\.json$/.exec(file) ?? [];
    if (id) (list[id] ??= {})[pose] = JSON.parse(readFileSync(join(men, file), 'utf8'));
    if (!file.endsWith('.webp')) continue;
    sum += readFileSync(join(men, file)).length;
    copyFileSync(join(men, file), join(out, file));
  }
  figures = `{\n${Object.entries(list).map(([id, poses]) => `  ${id}: {\n${Object.entries(poses).sort(([a], [b]) => +(b === 'rest') - +(a === 'rest')).map(([pose, one]) => `    ${pose}: ${code(one)},`).join('\n')}\n  },`).join('\n')}\n}`;
}
writeFileSync('src/app/features/start/title-data.ts', `// Written by tools/menu-kit/pack-title.mjs. What the scripts know about their pictures; do not edit by hand.
import type { TitleData } from './stage/title-picture';

/** The painted ledge starts ${top} pixels below the upper edge of the upright picture. */
export const TUNNEL: Record<'wide' | 'upright', TitleData> = {
  wide: ${line(data.wide)},
  upright: ${line(data.upright)},
};

/** The men as they were taken in the wide picture: left, top, width and height there, the place they stand at in metres, and the middle of the head from 0 to 1.
 *  Where a ball lies on the boot, the floor below it, and how many pixels a metre has there. */
export interface Shot { at: [number, number, number, number]; spot: [number, number, number]; head: [number, number]; ball?: { at: [number, number]; floor: [number, number]; metre: number } }
export const SHOTS: Record<string, Record<string, Shot>> = ${figures};
`);
console.log('title pictures', sum);
await browser.close();
