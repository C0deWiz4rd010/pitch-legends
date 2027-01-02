// node tools/menu-kit/pack-jersey.mjs <folder with jersey-back.png and jersey-club.png>
// The shirt of build_menu_places.py as the game dyes it: the cloth in neutral light, and below each other the masks of shirt and trim.
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { browserArgs } from '../browser-args.mjs';

const from = process.argv[2], to = 'public/assets/menu';
const url = (name) => `data:image/png;base64,${readFileSync(`${from}/${name}.png`).toString('base64')}`;
const browser = await chromium.launch({ channel: 'chrome', args: browserArgs }), page = await browser.newPage();
const [cloth, dye] = await page.evaluate(async ([back, club]) => {
  const width = 480, height = 525, seen = 700 / 760;
  const read = async (src) => {
    const image = new Image(); image.src = src; await image.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width, height }), at = canvas.getContext('2d');
    at.drawImage(image, 0, 0, image.width, image.height * seen, 0, 0, width, height);
    return { canvas, at, data: at.getImageData(0, 0, width, height) };
  };
  const one = await read(back), two = await read(club), strip = Object.assign(document.createElement('canvas'), { width, height: height * 2 }), mask = strip.getContext('2d').createImageData(width, height * 2);
  for (let i = 0; i < width * height * 4; i += 4) {
    const p = one.data.data, light = p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11, y = Math.floor(i / 4 / width), x = i / 4 % width;
    for (let c = 0; c < 3; c++) p[i + c] = Math.min(255, (light + (p[i + c] - light) * .35) * 1.2);
    // The wire of the hanger is neither shirt nor trim.
    const wire = y < height * 58 / 700 && x > width * .45 && x < width * .6, shirt = wire ? 0 : Math.min(255, two.data.data[i] * 1.04), trim = wire ? 0 : Math.max(0, p[i + 3] - shirt);
    for (const [row, value] of [[0, shirt], [height, trim]]) { const at = i + row * width * 4; mask.data[at] = mask.data[at + 1] = mask.data[at + 2] = value; mask.data[at + 3] = 255; }
  }
  one.at.putImageData(one.data, 0, 0); strip.getContext('2d').putImageData(mask, 0, 0);
  return [one.canvas.toDataURL('image/webp', .86), strip.toDataURL('image/webp', .7)].map((data) => data.split(',')[1]);
}, [url('jersey-back'), url('jersey-club')]);
await browser.close();
for (const [name, data] of [['jersey', cloth], ['jersey-dye', dye]]) { const bytes = Buffer.from(data, 'base64'); writeFileSync(`${to}/${name}.webp`, bytes); console.log(name, bytes.length); }
