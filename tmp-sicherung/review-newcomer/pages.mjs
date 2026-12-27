// Walks all new pages and one lesson and the training in play: pictures, small print, cut off text, small touch targets.
import { launch, open, inApp, waitPlay, focusOf } from './lib.mjs';
const only = process.argv[2]?.split(',');
const browser = await launch();
const audit = (page, scope) => page.evaluate((scope) => {
  const root = document.querySelector(scope) ?? document.body, res = { small: {}, cut: [], targets: [], off: [], overflow: document.documentElement.scrollWidth - innerWidth };
  const coarse = matchMedia('(pointer: coarse)').matches;
  for (const el of root.querySelectorAll('*')) {
    if (!(el instanceof HTMLElement) || !el.offsetParent) continue;
    const cs = getComputedStyle(el), own = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(' '), r = el.getBoundingClientRect();
    if (own && parseFloat(cs.fontSize) < 13) res.small[`${parseFloat(cs.fontSize)} ${own.slice(0, 40)}`] = 1;
    if (own && (el.scrollWidth > el.clientWidth + 1) && cs.overflowX !== 'visible' && cs.display !== 'inline') res.cut.push(own.slice(0, 50));
    if (own && r.width && (r.right > innerWidth + 1 || r.left < -1)) res.off.push(own.slice(0, 50));
    if (coarse && el.matches('button, a') && (r.height < 36 || r.width < 36)) res.targets.push(`${(el.getAttribute('aria-label') ?? el.textContent).trim().slice(0, 30)} ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  res.small = Object.keys(res.small); return res;
}, scope);
const report = async (page, tag, name, scope) => { const a = await audit(page, scope); console.log(tag, name, JSON.stringify(a)); };
for (const view of ['d', 'l', 'p']) for (const locale of ['de', 'en']) {
  const tag = `${view}-${locale}`; if (only && !only.includes(tag)) continue;
  const { ctx, page, shot } = await open(browser, { view, locale });
  try {
    await shot('start'); await report(page, tag, 'start', 'app-start');
    if (view === 'd') { const order = []; for (let i = 0; i < 6; i++) { await page.keyboard.press('Tab'); order.push(await focusOf(page)); } console.log(tag, 'taborder', order.join(' | ')); }
    await page.locator('a[href="/tutorial"]').first().click(); await page.waitForTimeout(700); console.log(tag, 'focus after opening tutorial:', await focusOf(page));
    await shot('tutorial'); await report(page, tag, 'tutorial', 'app-tutorial');
    await inApp(page, '/free-training'); await shot('free'); await report(page, tag, 'free', 'app-free-training');
    await page.evaluate(() => document.querySelector('.standalone-play')?.scrollTo(0, 99999)); await page.waitForTimeout(200); await shot('free-end');
    await inApp(page, '/modes'); await shot('modes');
    for (const id of ['pass', 'defend']) {
      await inApp(page, '/tutorial'); await page.locator(`li[data-lesson="${id}"] button`).click();
      await waitPlay(page); await page.waitForTimeout(1200); await shot('lesson-' + id); await report(page, tag, 'lesson-' + id, 'app-lesson-panel');
    }
    if (view !== 'p') await page.evaluate(() => {}); // the pause button is on screen in every view
    await page.locator(view === 'd' ? '.menu-button' : '.mobile-match-nav button').first().click({ timeout: 5000 }).catch((e) => console.log(tag, 'pause button', e.message.split('\n')[0]));
    await page.waitForTimeout(500); await shot('lesson-pause'); await report(page, tag, 'pause', 'app-match-pause-menu'); console.log(tag, 'focus in pause:', await focusOf(page));
    await inApp(page, '/free-training'); await page.locator('[data-situation="corner"]').click(); await page.locator('.go button').click();
    await waitPlay(page, 'app-training-panel .panel'); await page.waitForTimeout(1200); await shot('training-corner'); await report(page, tag, 'training', 'app-training-panel');
  } catch (e) { console.log(tag, 'FAILED', e.message.split('\n').slice(0, 3).join(' ')); await shot('failed'); }
  await ctx.close();
}
await browser.close();
