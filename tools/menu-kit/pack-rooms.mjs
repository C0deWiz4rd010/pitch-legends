// node tools/menu-kit/pack-rooms.mjs <folder with the renders> [room ...]
// The rooms of build_menu_places.py for app-room: wall, wall for phones sideways and upright, and the foot, each with the share of the club.
import { chromium } from '@playwright/test';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { browserArgs } from '../browser-args.mjs';

const [from, ...wanted] = process.argv.slice(2), to = 'public/assets/menu/rooms', rooms = wanted.length ? wanted : ['pegs', 'tactics', 'cafe', 'shed'];
const browser = await chromium.launch({ channel: 'chrome', args: browserArgs }), page = await browser.newPage();
const missing = [];
for (const room of rooms) {
  let sum = 0;
  for (const shape of ['', '-flat', '-upright', '-foot']) {
    for (const [part, name, quality] of [['back', '', .86], ['club', '-club', .74]]) {
      const file = `${from}/${room}${shape}-${part}.png`;
      if (!existsSync(file)) { missing.push(file); continue; }
      const data = await page.evaluate(async ([src, quality]) => {
        const image = new Image(); image.src = src; await image.decode();
        const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
        canvas.getContext('2d').drawImage(image, 0, 0);
        return canvas.toDataURL('image/webp', quality).split(',')[1];
      }, [`data:image/png;base64,${readFileSync(file).toString('base64')}`, quality]);
      const bytes = Buffer.from(data, 'base64');
      writeFileSync(`${to}/${room}${shape}${name}.webp`, bytes);
      sum += bytes.length;
      console.log(`${room}${shape}${name}`, bytes.length);
    }
  }
  console.log(room, 'together', sum);
}
await browser.close();
if (missing.length) { console.error('not rendered:', missing.join(', ')); process.exit(1); }
