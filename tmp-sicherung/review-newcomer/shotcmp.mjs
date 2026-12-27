// Lesson 3 step 3 in the browser: the same play by keyboard and touch, with the commands the match really got.
import { launch, open, see, waitPlay } from './lib.mjs';
const b = await launch(), host = 'window.ng.getComponent(document.querySelector("app-match"))';
await Promise.all(['touch'].map(async (mode) => {
  const { page, ctx } = await open(b, { view: mode === 'touch' ? 'l' : 'd', url: '/tutorial' });
  await page.locator('li[data-lesson="shoot"] button').click(); await waitPlay(page);
  await page.evaluate(`{ const h = ${host}; h.drill.step = 2; h.drill.count = 0; h.drill.place(); window.log = []; const old = h.arcade.step.bind(h.arcade); h.arcade.step = (dt, c) => { const r = old(dt, c); const me = h.arcade.actors.find((a) => a.player.id === h.arcade.selectedPlayerId); if (c.shoot || h.arcade.previousInput?.shoot) window.log.push([h.arcade.tick, +c.aimX.toFixed(2), +c.aimY.toFixed(2), c.shoot, +me.x.toFixed(1), +me.y.toFixed(1), c.device]); return r; }; }`);
  let send, S, B, R;
  if (mode === 'touch') { const cdp = await ctx.newCDPSession(page), st = await page.locator('app-touch-controls [class*="stick"]').first().boundingBox(), sh = await page.locator('app-touch-controls button', { hasText: /^\s*Schuss\s*$/ }).boundingBox(); S = { x: st.x + st.width / 2, y: st.y + st.height / 2, id: 1 }; B = { x: sh.x + sh.width / 2, y: sh.y + sh.height / 2, id: 2 }; R = st.width * .42; send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts }); }
  const res = {};
  for (let k = 0; k < 12; k++) {
    let s = await see(page); await page.evaluate('window.log.length = 0');
    const side = s.me.y > 34 ? -1 : 1, hold = S && { x: S.x + R * Math.SQRT1_2, y: S.y + R * Math.SQRT1_2 * side, id: 1 };
    if (mode === 'touch') { await send('touchStart', [S]); await send('touchMove', [{ ...S, x: S.x + R }]); } else await page.keyboard.down('KeyD');
    for (let i = 0; i < 80; i++) { s = await see(page); if (s.me.x > 90) break; await page.waitForTimeout(15); }
    if (mode === 'touch') { await send('touchMove', [hold]); await send('touchStart', [hold, B]); } else { await page.keyboard.down(side > 0 ? 'KeyS' : 'KeyW'); await page.keyboard.down('KeyL'); }
    await page.waitForTimeout(400);
    if (mode === 'touch') { if (process.argv[2] !== 'together') { await send('touchMove', [hold]); await page.waitForTimeout(120); } await send('touchEnd', []); } else { await page.keyboard.up('KeyL'); await page.waitForTimeout(120); await page.keyboard.up('KeyD'); await page.keyboard.up(side > 0 ? 'KeyS' : 'KeyW'); }
    let f = '', v; for (let i = 0; i < 100; i++) { await page.waitForTimeout(25); s = await see(page); if (i === 4) v = [s.ball.vx.toFixed(0), s.ball.vy.toFixed(0), s.ball.x.toFixed(0), s.ball.y.toFixed(0)]; if (s.flash) { f = s.flash; break; } }
    const log = await page.evaluate('window.log'); res[f || 'nothing'] = (res[f || 'nothing'] ?? 0) + 1;
    if (k < 4) console.log(mode, 'ticks', log.length, 'first', log[0]?.join(','), 'last', log.at(-1)?.join(','), 'ball', v?.join('/'), f);
    await page.waitForTimeout(1900); if ((await see(page))?.result ?? true) break; await page.evaluate(`${host}.drill.count = ${k % 2 ? 0 : 0}`);
  }
  console.log(mode, JSON.stringify(res));
}));
await b.close();
