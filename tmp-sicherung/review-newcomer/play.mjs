// Plays the lessons with real input and ONLY with the keys, buttons or touch names the sentence on the screen gives.
//   node play.mjs <keyboard|gamepad|touch> <de|en> <lesson,...> [noaim] [rebind] [lefty] [buttons]
import { launch, open, see, waitPlay, focusOf } from './lib.mjs';
const [device = 'keyboard', locale = 'de', list = 'move,pass,shoot,dribble,defend,setpiece', ...flags] = process.argv.slice(2);
const view = device === 'touch' ? 'l' : 'd', tag = `${device}-${locale}${flags.length ? '-' + flags.join('-') : ''}`;
const prefs = flags.includes('rebind') ? { version: 1, keyboard: { pass: 'KeyP', shoot: 'Digit7', sprint: 'Space', switch: 'ShiftLeft', skill: 'Comma', 'move-up': 'KeyI', 'move-left': 'KeyJ', 'move-down': 'KeyK', 'move-right': 'KeyL', through: 'KeyW', lob: 'KeyA', jockey: 'KeyS' }, gamepad: { pass: 3, through: 0, skill: 12 }, touch: { scale: 1, opacity: .86, lift: 0, leftHanded: false, gestures: true } }
  : flags.includes('lefty') || flags.includes('buttons') ? { version: 1, keyboard: {}, gamepad: {}, touch: { scale: 1, opacity: .86, lift: 0, leftHanded: flags.includes('lefty'), gestures: !flags.includes('buttons') } } : null;
const browser = await launch(), { page, ctx } = await open(browser, { view, locale, pad: device === 'gamepad', prefs });
let sprintCap, lastCap; const say = (...a) => console.log(tag, ...a);
const CODES = { SHIFT: 'ShiftLeft', SPACE: 'Space', ',': 'Comma', '.': 'Period' }, PAD = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'VIEW', 'MENU', 'L3', 'R3', 'â†‘', 'â†“', 'â†', 'â†’'];
const code = (label) => CODES[label] ?? (/^\d$/.test(label) ? `Digit${label}` : `Key${label}`);
const moveKeys = prefs?.keyboard['move-up'] ? ['KeyI', 'KeyJ', 'KeyK', 'KeyL'] : ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
const held = new Set(); let stick = [0, 0], cdp, points = new Map(), stickAt, stickR = 40;
const key = async (c, down) => { if (held.has(c) === down) return; down ? held.add(c) : held.delete(c); await page.keyboard[down ? 'down' : 'up'](c); };
const touchSend = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...points].map(([id, p]) => ({ x: p.x, y: p.y, id })) });
async function move(x, y) {
  const len = Math.hypot(x, y); if (len > 1) { x /= len; y /= len; }
  if (device === 'keyboard') { const t = 0.38; await key(moveKeys[3], x > t); await key(moveKeys[1], x < -t); await key(moveKeys[2], y > t); await key(moveKeys[0], y < -t); return; }
  if (Math.hypot(x - stick[0], y - stick[1]) < 0.06 && (len || !(stick[0] || stick[1]))) return;
  stick = [x, y];
  if (device === 'gamepad') return page.evaluate(([x, y]) => window.pad.axes(x, y), [x, y]);
  if (!x && !y) { if (points.delete(1)) await touchSend(points.size ? 'touchMove' : 'touchEnd'); if (points.size === 0) return; await touchSend('touchMove'); return; }
  if (!points.has(1)) { points.set(1, { ...stickAt }); await touchSend('touchStart'); }
  points.set(1, { x: stickAt.x + x * stickR, y: stickAt.y + y * stickR }); await touchSend('touchMove');
}
/** The action named in the sentence: `label` is what stands in the key cap, `text` the whole sentence. */
async function act(label, text, down) {
  if (device === 'keyboard') return key(code(label), down);
  if (device === 'gamepad') { const i = PAD.indexOf(label); if (i < 0) throw new Error('no such pad button ' + label); return page.evaluate(([i, d]) => window.pad.set(i, d), [i, down]); }
  if (!down) { if (points.delete(2)) await touchSend(points.size ? 'touchMove' : 'touchEnd'); return; }
  const b = page.locator('app-touch-controls button', { hasText: new RegExp(`^\\s*${label}\\s*$`) }).first(), r = await b.boundingBox();
  if (!r) throw new Error('no touch button ' + label);
  const at = { x: r.x + r.width / 2, y: r.y + r.height / 2 }; points.set(2, at); await touchSend('touchStart');
  const swipe = /(?:wische|swipe)/i.test(text) ? (/nach oben|up on/i.test(text) ? [0, -1] : /nach links|left on/i.test(text) ? [-1, 0] : [1, 0]) : null;
  if (swipe) for (const d of [12, 26, 40]) { points.set(2, { x: at.x + swipe[0] * d, y: at.y + swipe[1] * d }); await touchSend('touchMove'); }
}
const release = async () => { await move(0, 0); for (const k of [...held]) await key(k, false); if (points.size) { points.clear(); await touchSend('touchEnd'); } if (device === 'gamepad') await page.evaluate(() => { for (let i = 0; i < 17; i++) window.pad.set(i, false); }); };
if (device === 'touch') cdp = await ctx.newCDPSession(page);

for (const id of list.split(',')) {
  await page.evaluate(() => { history.pushState(null, '', '/tutorial'); dispatchEvent(new PopStateEvent('popstate')); }); await page.waitForTimeout(700);
  await page.locator(`li[data-lesson="${id}"] button`).click(); await waitPlay(page); lastCap = undefined;
  if (device === 'gamepad') { say(id, 'before the first push:', await page.locator('app-lesson-panel p').textContent()); await page.evaluate(() => window.pad.axes(0.3, 0)); await page.waitForTimeout(250); await page.evaluate(() => window.pad.axes(0, 0)); await page.waitForTimeout(250); }
  if (device === 'touch') { const r = await page.locator('app-touch-controls .stick, app-touch-controls [class*="stick"]').first().boundingBox(); stickAt = { x: r.x + r.width / 2, y: r.y + r.height / 2 }; stickR = r.width * 0.4; }
  let step = '', flash = '', epoch = -1, start = 0, tries = 0, hold = 0, holdFrom = 0, stage = 0, wait = 0, down = null, texts = new Set();
  const t0 = Date.now(); let first = null, last;
  const down_ = async (label, text) => { if (!down) { down = label; await act(label, text, true); } }, up_ = async () => { if (down) { const l = down; down = null; await act(l, '', false); } };
  while (Date.now() - t0 < 150_000) {
    const s = await see(page); if (!s || s.result) break; last = s; first ??= s.tick;
    if (s.step && s.step !== step) { step = s.step; tries = 0; await page.screenshot({ path: `tmp/review-newcomer/shots/play-${tag}-${id}-${step.at(-3)}.png` }); }
    if (s.text && !texts.has(s.text)) { texts.add(s.text); say(id, step, 'Â«' + s.text + 'Â»'); }
    if (s.flash !== flash) { flash = s.flash; if (flash) say(id, step, 'flash', flash); }
    if (s.epoch !== epoch) { epoch = s.epoch; tries++; stage = 0; start = s.tick; await up_(); await release(); }
    if (!s.me || !s.step) { await page.waitForTimeout(30); continue; }
    const caps = await page.locator('app-lesson-panel p kbd').allTextContents(), cap = caps.filter((c) => !c.includes(' ') || device === 'touch').at(-1) ?? lastCap; lastCap = cap;
    const n = Number(/\d/.exec(step)[0]), me = s.me, t = s.tick - start, mark = s.markers.find((m) => !m.done), to = (p, k = 1) => move((p.x - me.x) * k, (p.y - me.y) * k), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const rival = s.actors.find((a) => a.side === 'away' && !a.gk), mine = s.owner?.id === me.id;
    if (t < 20) { await page.waitForTimeout(25); continue; }
    // hold the named key for so many ticks, then let go
    const charge = async (ticks) => { if (stage === 0) { stage = 1; hold = s.tick; await down_(cap, s.text); } else if (stage === 1 && s.tick - hold >= ticks) { stage = 2; await up_(); await move(0, 0); } };
    if (id === 'move') {
      if (n === 1) mark && await to(mark);
      else if (n === 2) { await down_(cap, s.text); await to({ x: 70, y: mark?.y ?? 34 }); }
      else if (stage === 0 && me.x < 55.2) { sprintCap && await down_(sprintCap, 'halte'); await to({ x: 70, y: 34 }); } else { stage = 1; await up_(); await move(0, 0); }
      if (n === 2) sprintCap = cap;
    } else if (id === 'pass') { if (stage < 2 && mine) { await to(n === 1 ? mark ?? me : s.markers[0]); await charge(n === 1 ? 14 : 10); } else if (stage === 2 && !s.owner && s.tick - hold > 40) await to(s.ball); else if (stage === 2 && s.owner) await move(0, 0); }
    else if (id === 'shoot') {
      if (!mine && stage === 0) await move(0, 0);
      else if (n === 1) { await move(1, 0); await charge(26); }
      else if (n === 2) { if (stage < 2) await move(1, Math.sign((mark?.y ?? 34) - 34) * 0.85); await charge(24); }
      else if (stage === 0 && me.x < 91) await to({ x: 105, y: 34 }); else { if (stage < 2) await move(1, me.y > 34 ? -0.8 : 0.8); await charge(24); }
    } else if (id === 'dribble') {
      if (n === 1) { await down_(cap, s.text); mark && await to(mark); }
      else if (n === 2) { if (stage === 0 && rival && dist(rival, me) < 3 && s.tick - wait > 40) { stage = 1; wait = s.tick; hold = s.tick; await down_(cap, s.text); } else if (stage === 1 && s.tick - hold > 5) { stage = 0; await up_(); } }
      else if (rival && rival.x < me.x - 0.5) await to({ x: 76, y: 34 }); else if (rival && dist(rival, me) < 4) await move(0.55, rival.y > me.y ? -1 : 1); else await move(1, 0);
    } else if (id === 'defend') {
      if (n === 1) { if (stage === 0) { stage = 1; hold = s.tick; await down_(cap, s.text); } else if (stage === 1 && s.tick - hold > 5) { stage = 2; await up_(); } else if (stage === 2 && s.tick - hold > 60) stage = 0; }
      else if (s.owner?.side === 'away') {
        const o = s.owner, gap = dist(o, me);
        if (n === 2) { await down_(cap, s.text); gap > 3.4 ? await to({ x: o.x - 2.2, y: o.y * .8 + 34 * .2 }) : await move(-0.6, Math.max(-1, Math.min(1, o.y - me.y))); }
        else { await to({ x: s.ball.x - (gap > 4 ? 1.5 : 0), y: s.ball.y }); if (stage === 0 && gap < 1.7) { stage = 1; hold = s.tick; await down_(cap, s.text); } else if (stage === 1 && s.tick - hold > 5) { stage = 2; await up_(); } else if (stage === 2 && s.tick - hold > 20) stage = 0; }
      } else await move(0, 0);
    } else if (id === 'setpiece') {
      if (n === 1) { if (stage < 2 && !flags.includes('noaim')) await move(-0.3, me.y < 34 ? 1 : -1); await charge(22); }
      else { const b = s.ball, sec = Math.max(0, (b.vz + Math.sqrt(Math.max(0, b.vz * b.vz + 19.6 * (b.z - 2)))) / 9.8), p = { x: b.x + b.vx * sec, y: b.y + b.vy * sec * .93 };
        dist(p, me) > 0.5 ? await to(p) : await move(0, 0);
        if (stage === 0 && b.z > 1.5 && b.vz < 0 && sec < 0.2) { stage = 1; hold = s.tick; await down_(cap, s.text); } else if (stage === 1 && s.tick - hold > 6) { stage = 2; await up_(); } }
    }
    await page.waitForTimeout(12);
  }
  await up_(); await release();
  const done = await page.locator('app-lesson-result').count();
  say(id, done ? 'DONE' : 'NOT DONE', `real ${Math.round((Date.now() - t0) / 1000)} s, game ${last && first !== null ? Math.round((last.tick - first) / 60) : '?'} s, tries in last step ${tries}`);
  if (done) { await page.waitForTimeout(400); await page.screenshot({ path: `tmp/review-newcomer/shots/result-${tag}-${id}.png` }); say(id, 'focus on result:', await focusOf(page)); }
  else await page.screenshot({ path: `tmp/review-newcomer/shots/stuck-${tag}-${id}.png` });
}
await browser.close();

