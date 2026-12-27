import { launch, open, see, waitPlay } from './lib.mjs';
const b = await launch(), { page } = await open(b, { url: '/tutorial' });
await page.locator('li[data-lesson="pass"] button').click(); await waitPlay(page);
for (const mode of ['together','dirlonger','dirfirst','together']) {
  let s = await see(page); const ep = s.epoch;
  console.log(mode, 'me', s.me.x.toFixed(1), s.me.y.toFixed(1), 'mark', s.markers.map(m=>`${m.x.toFixed(0)},${m.y.toFixed(0)}`).join(' '), 'mates', s.actors.filter(a=>a.side==='home').map(a=>`${a.x.toFixed(0)},${a.y.toFixed(0)}`).join(' '));
  const up = s.markers[0].y < s.me.y ? 'KeyW' : 'KeyS';
  if (mode === 'dirfirst') { await page.keyboard.down('KeyD'); await page.keyboard.down(up); await page.waitForTimeout(300); await page.keyboard.down('KeyJ'); }
  else { await page.keyboard.down('KeyD'); await page.keyboard.down(up); await page.keyboard.down('KeyJ'); }
  await page.waitForTimeout(230); await page.keyboard.up('KeyJ');
  if (mode !== 'together') await page.waitForTimeout(250);
  await page.keyboard.up('KeyD'); await page.keyboard.up(up);
  for (let i = 0; i < 60; i++) { await page.waitForTimeout(50); s = await see(page); if (i === 6) console.log('  ball v', s.ball.vx.toFixed(1), s.ball.vy.toFixed(1)); if (s.flash) { console.log('  flash', s.flash); break; } }
  await page.waitForTimeout(2500);
}
await b.close();
