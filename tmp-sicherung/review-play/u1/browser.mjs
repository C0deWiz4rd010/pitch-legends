import { chromium } from '@playwright/test';
import { browserArgs } from '../../../tools/browser-args.mjs';
const base = 'http://127.0.0.1:4231', what = process.argv[2], out = 'tmp/review-play/u1/';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: browserArgs });
const context = await browser.newContext({ baseURL: base, viewport: { width: 1280, height: 800 }, locale: 'de-DE' });
const page = await context.newPage(); const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
const CANVAS = 'canvas[aria-label="Live football pitch"]';
const go = async () => { await page.locator('.graphics-loading').waitFor({ state: 'detached', timeout: 60000 }); await page.waitForFunction((s) => /"rule"/.test(document.querySelector(s)?.dataset.matchState ?? ''), CANVAS, { timeout: 60000 }); };
const store = (s) => page.addInitScript((v) => { if (!localStorage.getItem('pitch-legends:free-training:v1')) localStorage.setItem('pitch-legends:free-training:v1', JSON.stringify(v)); }, s);
const comp = () => `ng.getComponent(document.querySelector('app-match'))`;
const ev = (body) => page.evaluate(`(() => { const p = ${comp()}, m = p?.arcade; ${body} })()`);
const EMPTY = `{moveX:0,moveY:0,aimX:0,aimY:0,sprint:false,pass:false,through:false,lob:false,shoot:false,skill:false,switchPlayer:false,keeperRush:false,jockey:false,ultimate:false,modifier:false,request:false,pickX:0,pickY:0,tacticX:0,tacticY:0,pause:false,device:'keyboard',curl:0}`;
try {
  if (what === 'crash') {
    await page.goto('/free-training'); await page.locator('[data-situation="open"]').click();
    for (const key of ['own', 'opponents']) { const b = page.locator(`[data-count="${key}"] button`).first(); for (let i = 0; i < 4; i++) await b.click(); }
    await page.getByRole('button', { name: 'Ohne', exact: true }).click(); console.log('settings', await page.locator('.go strong').innerText());
    await page.getByRole('button', { name: 'Auf den Platz' }).click(); await go();
    // Hands inside the page: chase the ball and slide.
    await ev(`let k = 0; const step = m.step.bind(m); m.step = (dt) => { k++; const me = m.actors.find(a => a.player.id === m.selectedPlayerId), E = ${EMPTY}; if (m.ball.ownerId === me.player.id) return step(dt, { ...E, moveX: 1, aimX: 1, shoot: k % 60 < 26 }); const dx = m.ball.x - me.x, dy = m.ball.y - me.y, d = Math.hypot(dx, dy) || 1; return step(dt, { ...E, moveX: dx / d, moveY: dy / d, sprint: true, shoot: d < 3 && k % 30 < 8 }); }; return 1;`);
    let last = -1, still = 0; for (let i = 0; i < 240; i++) { await page.waitForTimeout(1000); const s = await ev(`return { tick: m.tick, reds: m.homeStats.reds, own: m.actors.filter(a => a.active && a.side === 'home').length, playing: p.playing(), phase: m.phase }`); if (i % 20 === 0) console.log(i, JSON.stringify(s)); still = s.tick === last ? still + 1 : 0; last = s.tick; if (still > 6) { console.log('FROZEN', i, 's', JSON.stringify(s)); break; } }
    await page.screenshot({ path: out + 'crash.png' });
    const before = await ev('return m.tick'); await page.keyboard.press('Backspace'); await page.waitForTimeout(3000); console.log('after Backspace ticks moved', await ev('return m.tick') - before, 'own men', await ev(`return m.actors.filter(a => a.active && a.side === 'home').length`));
    await page.keyboard.press('Escape'); await page.waitForTimeout(800); const resume = page.getByRole('button', { name: 'Weiterspielen' }); console.log('pause menu opens', await resume.count()); if (await resume.count()) { await resume.click(); await page.waitForTimeout(3000); console.log('after resume ticks moved', await ev('return m.tick') - before); }
  }
  if (what === 'held') {
    await page.goto('/free-training'); await page.locator('[data-situation="finishing"]').click(); await page.getByRole('button', { name: 'Ohne', exact: true }).click(); await page.getByRole('button', { name: 'Auf den Platz' }).click(); await go(); await page.locator(CANVAS).click({ position: { x: 640, y: 400 } }).catch(() => {});
    const me = () => ev(`const a = m.actors.find(a => a.player.id === m.selectedPlayerId); return { x: +a.x.toFixed(1), vx: +a.vx.toFixed(1), tick: m.tick }`);
    await page.keyboard.down('KeyA'); await page.waitForTimeout(2500); console.log('A held', JSON.stringify(await me())); await page.keyboard.press('Backspace'); await page.waitForTimeout(100); console.log('Backspace, A still held', JSON.stringify(await me())); await page.waitForTimeout(3000); console.log('3 s later, A still held', JSON.stringify(await me())); await page.keyboard.up('KeyA');
  }
  if (what === 'corner') {
    await page.goto('/tutorial'); await page.locator('li[data-lesson="setpiece"] button').click(); await go(); await page.waitForTimeout(2500); console.log(await page.locator('app-lesson-panel').innerText());
    const key = 'KeyL'; await page.keyboard.down(key); await page.waitForTimeout(400); await page.keyboard.up(key);
    for (const t of [2, 5, 10, 20, 30]) { await page.waitForTimeout(t === 2 ? 2000 : t === 5 ? 3000 : t === 10 ? 5000 : 10000); console.log(t, 's', JSON.stringify(await ev(`const o = m.actors.find(a => a.player.id === m.ball.ownerId); return { tick: m.tick, rule: m.rule.phase, owner: o?.side, ball: [m.ball.x | 0, m.ball.y | 0], kick: p.drill.watch.kick, flash: p.drillHud().flash }`)), '|', (await page.locator('app-lesson-panel').innerText()).replace(/\s+/g, ' ')); if (t === 10) await page.screenshot({ path: out + 'corner.png' }); }
  }
  if (what === 'gold') {
    await page.goto('/challenges'); await page.locator('article').filter({ hasText: 'Abschluss' }).getByRole('button', { name: /starten/i }).click(); await go();
    // Real key events, chosen from inside the page: right, and up or down until he is in front of the goal. Never the shoot key.
    await ev(`const held = new Set(); const key = (c, d) => { if (held.has(c) === d) return; d ? held.add(c) : held.delete(c); document.body.dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { code: c, key: c, bubbles: true })); }; window.setInterval(() => { const a = m.actors.find(a => a.player.id === m.selectedPlayerId), dy = 34 - a.y; key('KeyD', true); key('ShiftLeft', true); key('KeyS', dy > 1.2); key('KeyW', dy < -1.2); }, 16); return 1;`);
    await page.locator('.challenge-result').waitFor({ timeout: 200000 }); console.log((await page.locator('.challenge-result').innerText()).replace(/\s+/g, ' ')); await page.screenshot({ path: out + 'gold.png' });
  }
  console.log(what, 'page errors', JSON.stringify([...new Set(errors)].slice(0, 4)));
} catch (e) { console.log(what, 'FAILED', e.message.slice(0, 600), JSON.stringify(errors.slice(0, 3))); await page.screenshot({ path: out + what + '-fail.png' }).catch(() => {}); }
await browser.close();
