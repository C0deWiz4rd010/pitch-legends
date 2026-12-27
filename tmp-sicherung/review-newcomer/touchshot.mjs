// Touch, lesson 3 step 2: both thumbs up together, or the stick a moment later.
import { launch, open, see, waitPlay } from './lib.mjs';
const b = await launch();
await Promise.all(['together', 'later'].map(async (mode) => {
  const { page, ctx } = await open(b, { view: 'l', url: '/tutorial' }), cdp = await ctx.newCDPSession(page);
  await page.locator('li[data-lesson="shoot"] button').click(); await waitPlay(page);
  const host = 'window.ng.getComponent(document.querySelector("app-match"))';
  await page.evaluate(`${host}.drill.step = 2; ${host}.drill.count = 0; ${host}.drill.place()`);
  const st = await page.locator('app-touch-controls [class*="stick"]').first().boundingBox(), sh = await page.locator('app-touch-controls button', { hasText: /^\s*Schuss\s*$/ }).boundingBox();
  const S = { x: st.x + st.width / 2, y: st.y + st.height / 2 }, B = { x: sh.x + sh.width / 2, y: sh.y + sh.height / 2, id: 2 }, R = st.width * .42;
  const send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  const res = {};
  for (let k = 0; k < 14; k++) {
    let s = await see(page); const side = s.me.y > 34 ? -1 : 1, g = Math.SQRT1_2, hold = { x: S.x + R * g, y: S.y + R * g * side, id: 1 };
    await send('touchStart', [{ ...S, id: 1 }]); await send('touchMove', [{ x: S.x + R, y: S.y, id: 1 }]);
    for (let i = 0; i < 80; i++) { s = await see(page); if (s.me.x > 90) break; await page.waitForTimeout(20); }
    await send('touchMove', [hold]); await send('touchStart', [hold, B]); await page.waitForTimeout(400);
    if (mode === 'together') await send('touchEnd', []); else { await send('touchEnd', [hold]); await page.waitForTimeout(150); await send('touchEnd', []); }
    let f = ''; const v = []; for (let i = 0; i < 100; i++) { await page.waitForTimeout(30); s = await see(page); if (i === 5) v.push(s.ball.vx.toFixed(0), s.ball.vy.toFixed(0)); if (s.flash) { f = s.flash; break; } }
    res[f || 'nothing'] = (res[f || 'nothing'] ?? 0) + 1; if (k < 4) console.log(mode, 'side', side, 'ball', v.join('/'), f);
    await page.waitForTimeout(1900); if (s.result) break; await page.evaluate(`${host}.drill && (${host}.drill.count = 0)`);
  }
  console.log(mode, JSON.stringify(res));
}));
await b.close();
