// node tools/menu-kit/clear-lockers.mjs
// Match ball, suitcase and cup keep their own colours: takes them out of the masks that dye the open lockers.
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { browserArgs } from '../browser-args.mjs';

const SHEETS = {
  'src/styles/shell/lockers-open-club.webp': { edge: 222, ball: [190.5, 158.8, 33.5], case: [151, 329, 73, 51, 177, 317, 29], cup: 'M166 393H215L211 420 199 441 198 456 212 462V474H170V462L184 456 183 441 171 420ZM167 399C148 395 149 428 172 427M214 399C233 395 232 428 209 427', line: 4.5 },
  'public/assets/menu/rooms/doors-open-club.webp': { edge: 1e4, ball: [287.5, 88, 67], case: [592, 59, 137, 95, 634, 36, 57], cup: 'M799 10H894L882 58 857 97 858 133 886 136V155H809V136L837 133 838 97 812 58ZM808 16C770 8 774 72 814 66M886 16C924 8 920 72 880 66', line: 8 },
};
const browser = await chromium.launch({ channel: 'chrome', args: browserArgs }), page = await browser.newPage();
for (const [file, things] of Object.entries(SHEETS)) {
  const data = await page.evaluate(async ([source, { edge, ball, case: [x, y, w, h, grip, top, wide], cup, line }]) => {
    const image = new Image(); image.src = source; await image.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }), ink = canvas.getContext('2d');
    ink.drawImage(image, 0, 0);
    ink.beginPath(); ink.rect(0, 0, edge, image.height); ink.clip();
    ink.beginPath(); ink.arc(...ball, 0, 7); ink.fill();
    ink.beginPath(); ink.roundRect(x, y, w, h, 6); ink.fill();
    ink.lineWidth = line; ink.strokeRect(grip, top + line / 2, wide, y - top);
    const shape = new Path2D(cup); ink.stroke(shape); ink.fill(new Path2D(cup.slice(0, cup.indexOf('Z') + 1)));
    return canvas.toDataURL('image/webp', .74).split(',')[1];
  }, [`data:image/webp;base64,${readFileSync(file).toString('base64')}`, things]);
  writeFileSync(file, Buffer.from(data, 'base64'));
  console.log(file, Buffer.from(data, 'base64').length);
}
await browser.close();
