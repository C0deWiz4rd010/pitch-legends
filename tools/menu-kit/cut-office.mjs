// Cuts the rendered office (tools/blender/build_menu_places.py, place `office`) into the parts the menus are put together from: a clean
// wall as wide as needed, the strip under the ceiling, the lockers, window, cork board and desk. A page can then be any size and shape
// without losing the window or repeating a wall.
//
//   node tools/menu-kit/cut-office.mjs <folder with the renders> <public folder> <sheet folder>
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { browserArgs } from '../browser-args.mjs';

const [from, rooms, sheets] = process.argv.slice(2);
if (!sheets) throw new Error('usage: cut-office.mjs <renders> <rooms folder> <sheet folder>');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, args: browserArgs });
const page = await browser.newPage();
const source = (name) => `data:image/png;base64,${readFileSync(`${from}/${name}.png`).toString('base64')}`;

const parts = await page.evaluate(async ([back, club, open, clubOpen]) => {
  const load = async (src) => { const image = new Image(); image.src = src; await image.decode(); return image; };
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const cut = (image, x, y, w, h) => { const c = canvas(w, h); c.getContext('2d', { willReadFrequently: true }).drawImage(image, x, y, w, h, 0, 0, w, h); return c; };
  const out = {}, save = (name, c, quality) => { out[name] = c.toDataURL('image/webp', quality).split(',')[1]; };
  const office = await load(back), tint = await load(club);

  // ---- the wall without what hangs on it: bricks are borrowed from the same rows, the light is carried on ----
  const X = 262, Y = 96, W = 1658, H = 984, wall = cut(office, X, Y, W, H), pen = wall.getContext('2d'), pixels = pen.getImageData(0, 0, W, H), d = pixels.data;
  const clean = new Float32Array(d.length);
  for (let i = 0; i < d.length; i++) clean[i] = d[i];
  // The clean part ends at RIGHT and LOW; four bricks to the left and two rows up the pattern is the same again.
  const RIGHT = 980, LOW = 790, ACROSS = 960, UP = 236;
  // How bright a column of the wall is at a height, without bricks: the mean of a block around it.
  const light = (x, y, c) => { let sum = 0, n = 0; for (let v = Math.max(0, y - 60); v <= Math.min(LOW, y + 60); v += 12) for (let u = Math.max(0, x - 120); u <= Math.min(RIGHT, x + 120); u += 12) { sum += d[(v * W + u) * 4 + c]; n++; } return sum / n; };
  const grid = new Map(), at = (a, b, c) => { const key = `${a},${b},${c}`; if (!grid.has(key)) grid.set(key, light(Math.min(RIGHT, a * 40), Math.min(LOW, b * 40), c)); return grid.get(key); };
  const lightAt = (x, y, c) => { const a = Math.floor(x / 40), b = Math.floor(y / 40), fx = x / 40 - a, fy = y / 40 - b; return (at(a, b, c) * (1 - fx) + at(a + 1, b, c) * fx) * (1 - fy) + (at(a, b + 1, c) * (1 - fx) + at(a + 1, b + 1, c) * fx) * fy; };
  const wanted = (x, y, c) => lightAt(Math.min(x, RIGHT - 20), Math.min(y, LOW - 20), c) * (1 - 0.16 * Math.max(0, x - RIGHT + 20) / 700) * (1 - 0.18 * Math.max(0, y - LOW + 20) / 200);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const share = Math.max(Math.min(1, (x - RIGHT) / 60), Math.min(1, (y - LOW) / 24)); // mixed over a strip, so no edge is left
    if (share <= 0) continue;
    const sx = x > RIGHT ? x - ACROSS : x, sy = y > LOW ? y - UP : y;
    for (let c = 0; c < 3; c++) { const i = (y * W + x) * 4 + c, value = d[(sy * W + sx) * 4 + c] * wanted(x, y, c) / Math.max(1, lightAt(sx, sy, c)); clean[i] = d[i] * (1 - share) + value * share; }
  }
  const painted = pen.createImageData(W, H);
  for (let i = 0; i < d.length; i++) painted.data[i] = i % 4 === 3 ? 255 : clean[i];
  const done = canvas(W, H); done.getContext('2d').putImageData(painted, 0, 0);
  save('rooms/office', done, 0.86);

  // ---- frame of every page ----
  save('sheets/strip', cut(office, 262, 0, 1658, 96), 0.88);
  save('sheets/lockers', cut(office, 0, 0, 262, 1080), 0.88);
  save('sheets/lockers-club', cut(tint, 0, 0, 262, 1080), 0.74);
  save('sheets/lockers-open', cut(await load(open), 0, 0, 236, 680), 0.88);
  save('sheets/lockers-open-club', cut(await load(clubOpen), 0, 0, 236, 680), 0.74);

  // ---- furniture of the office ----
  save('rooms/office-window', cut(office, 1318, 118, 597, 394), 0.86);
  save('rooms/office-window-club', cut(tint, 1318, 118, 597, 394), 0.74);
  save('sheets/cork', cut(office, 1346, 560, 525, 370), 0.84);
  // The mug stands in front of the wall: what has the colour of the wall becomes see-through.
  const desk = cut(office, 262, 925, 1658, 155), dp = desk.getContext('2d'), dd = dp.getImageData(0, 0, 1658, 155);
  for (let y = 0; y < 155; y++) for (let x = 0; x < 1658; x++) {
    const i = (y * 1658 + x) * 4, [r, g, b] = [dd.data[i], dd.data[i + 1], dd.data[i + 2]], teal = Math.max(0, Math.min(1, (Math.min(g, b) / Math.max(1, r) - 1.04) / 0.14)), mug = x > 930 && x < 1045;
    if (y < 60) dd.data[i + 3] = mug ? 255 * (1 - teal) : 0;
  }
  dp.putImageData(dd, 0, 0);
  save('rooms/office-desk', desk, 0.88);
  save('rooms/office-desk-club', cut(tint, 262, 925, 1658, 155), 0.74);
  return out;
}, ['office-back', 'office-club', 'office-back-open', 'office-club-open'].map(source));
await browser.close();
for (const [name, data] of Object.entries(parts)) {
  const [kind, file] = name.split('/'), bytes = Buffer.from(data, 'base64');
  writeFileSync(`${kind === 'rooms' ? rooms : sheets}/${file}.webp`, bytes);
  console.log(`${file}.webp ${bytes.length}`);
}
