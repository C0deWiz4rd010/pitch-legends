import { launch, open, see, waitPlay } from './lib.mjs';
const b = await launch(), { page } = await open(b, { url: '/tutorial' });
await page.locator('li[data-lesson="pass"] button').click(); await waitPlay(page);
const wait = Number(process.argv[2] ?? 230);
for (let k = 0; k < 7; k++) {
  await page.keyboard.press('Backspace'); await page.waitForTimeout(500);
  let s = await see(page); const mark = s.markers[0];
  const up = mark.y < s.me.y ? 'KeyW' : 'KeyS', side = mark.x > s.me.x - 1 ? 'KeyD' : 'KeyA';
  await page.keyboard.down(side); await page.keyboard.down(up); await page.waitForTimeout(150); await page.keyboard.down('KeyJ');
  await page.waitForTimeout(wait); await page.keyboard.up('KeyJ'); await page.waitForTimeout(60); await page.keyboard.up(side); await page.keyboard.up(up);
  const tr = []; let v; for (let i = 0; i < 70; i++) { await page.waitForTimeout(60); s = await see(page); const m = s.markers[0]; if (i === 4) v = [s.ball.vx, s.ball.vy].map((n) => n.toFixed(1)); if (i % 8 === 0) tr.push(`b${s.ball.x.toFixed(0)},${s.ball.y.toFixed(0)} m${m.x.toFixed(0)},${m.y.toFixed(0)} ${s.owner ? (s.owner.id === s.me.id ? 'mine' : 'other') : '-'}`); if (s.flash) break; }
  console.log(k, s.step, 'aim', (Math.atan2(mark.y - 34, mark.x - 48) * 57.3).toFixed(0), 'v', v, tr.join(' | '), '=>', s.flash || 'nothing', 'done', s.done);
  await page.waitForTimeout(1200);
}
await b.close();
