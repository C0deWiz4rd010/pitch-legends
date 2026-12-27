// Shared helpers of the newcomer review of step U1. Real keys and touches through the browser, a faked controller in slot 1.
import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { browserArgs } from '../../tools/browser-args.mjs';
export const base = 'http://127.0.0.1:4251';
export const out = 'tmp/review-newcomer/shots';
await mkdir(out, { recursive: true });
export const VIEWS = { d: { width: 1280, height: 800 }, l: { width: 844, height: 390 }, p: { width: 390, height: 844 } };
export const launch = () => chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: browserArgs });

export async function open(browser, { view = 'd', locale = 'de', pad = false, prefs = null, url = '/' } = {}) {
  const touch = view !== 'd';
  const ctx = await browser.newContext({ viewport: VIEWS[view], hasTouch: touch, isMobile: touch });
  const page = await ctx.newPage();
  const tag = `${view}-${locale}`;
  page.on('pageerror', (e) => console.log(tag, 'PAGEERROR', e.message));
  page.on('console', (m) => m.type() === 'error' && console.log(tag, 'CONSOLE', m.text().slice(0, 300)));
  if (pad) await page.addInitScript(() => {
    const axes = [0, 0, 0, 0], buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    Object.defineProperty(navigator, 'getGamepads', { value: () => [null, { id: 'QA pad', index: 1, mapping: 'standard', connected: true, axes, buttons }, null, null] });
    window.pad = { axes: (x, y) => { axes[0] = x; axes[1] = y; }, set: (i, down) => Object.assign(buttons[i], { pressed: down, touched: down, value: down ? 1 : 0 }) };
  });
  await page.goto(base + '/');
  await page.waitForTimeout(700);
  if (prefs) { await page.evaluate((v) => localStorage.setItem('pitch-legends:controls:v1', JSON.stringify(v)), prefs); await page.reload(); await page.waitForTimeout(700); }
  if (locale === 'en') { await page.getByRole('button', { name: 'EN', exact: true }).click(); await page.waitForTimeout(300); }
  if (url !== '/') await inApp(page, url);
  return { ctx, page, tag, shot: (n) => page.screenshot({ path: `${out}/${n}-${tag}.png` }) };
}
export const inApp = async (page, path) => { await page.evaluate((to) => { history.pushState(null, '', to); dispatchEvent(new PopStateEvent('popstate')); }, path); await page.waitForTimeout(900); };

export async function waitPlay(page, panel = 'app-lesson-panel .panel') {
  await page.waitForSelector('.graphics-loading', { state: 'detached', timeout: 90_000 });
  await page.waitForSelector(panel, { timeout: 60_000 });
}
/** What a player sees, read from the running match (dev build). */
export const see = (page) => page.evaluate(() => {
  const host = window.ng?.getComponent(document.querySelector('app-match')), m = host?.arcade;
  if (!m) return null;
  const me = m.actors.find((a) => a.player.id === m.selectedPlayerId);
  const act = (a) => a && { x: a.x, y: a.y, vx: a.vx, vy: a.vy, side: a.side, gk: a.player.positionGroup === 'GK', id: a.player.id, action: a.action };
  const panel = document.querySelector('app-lesson-panel');
  return { tick: m.tick, rule: m.rule.phase, me: act(me), ball: { ...m.ball }, owner: act(m.actors.find((a) => a.player.id === m.ball.ownerId)), actors: m.actors.filter((a) => a.active).map(act),
    markers: host.drill?.markers?.().map((x) => ({ ...x })) ?? [], step: panel?.querySelector('.step')?.textContent?.trim() ?? '', done: panel?.querySelectorAll('.count .done').length ?? 0,
    text: panel?.querySelector('p')?.textContent?.trim() ?? '', flash: document.querySelector('app-lesson-panel .flash, app-training-panel .flash')?.textContent?.trim() ?? '',
    result: !!document.querySelector('app-lesson-result'), score: [m.homeScore, m.awayScore], epoch: m.teleportEpoch };
});
export const focusOf = (page) => page.evaluate(() => { const a = document.activeElement; return a ? `${a.tagName.toLowerCase()}.${a.className} "${(a.getAttribute('aria-label') ?? a.textContent ?? '').trim().slice(0, 60)}"` : 'none'; });
