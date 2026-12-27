import { ArcadeMatch as New, MATCH_TICK } from '../../../src/app/core/services/arcade-match';
import { ArcadeMatch as Old } from './old/src/app/core/services/arcade-match';
import { createPracticeTeams } from '../../../src/app/core/football/practice';
import { EMPTY_MATCH_COMMAND } from '../../../src/app/models/match.model';
const cam = { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true };
const make = (M: any, seed: number, d: string, human = false) => { const { home, away } = createPracticeTeams(); return new M(home, away, { mode: 'play', controllerMode: human ? 'human' : 'auto', seed, fixtureId: 'rev', halfMinutes: 3, difficulty: d, assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: cam, controlledTeamId: home.id }); };
const adv = (m: any, c = EMPTY_MATCH_COMMAND) => { if (m.phase === 'halftime') m.resumeSecondHalf(); if (m.phase === 'goalReplay') m.endReplay(); m.step(MATCH_TICK, c); };
const mode = process.argv[2];
if (mode === 'cp') for (const [name, M] of [['old', Old], ['new', New]] as const) { let bad = 0, n = 0;
  for (let s = 0; s < 5; s++) for (const at of [1500, 5200, 9000, 13000]) { const m: any = make(M, 43000 + s, 'normal'); while (!m.finished && m.tick < at) adv(m); const saved = JSON.parse(JSON.stringify(m.checkpoint())), end = m.tick + 3000; while (!m.finished && m.tick < end) adv(m);
    const a: any = make(M, 43000 + s, 'normal'); a.restore(saved); while (!a.finished && a.tick < m.tick) adv(a); n++; if (a.stateHash() !== m.stateHash()) bad++; }
  console.log(name, 'checkpoints', n, 'play on differently', bad); }
if (mode === 'run') {
  // A player really dribbles straight towards the goal without sprinting (opponents far away, moved back every tick): are two men sent?
  for (const [name, M] of [['old', Old], ['new', New]] as const) for (const d of ['normal', 'hard']) for (const sprint of [false, true]) { let ticks = 0, total = 0, sum = 0, spells = 0;
    for (let seed = 1; seed <= 6; seed++) { const m: any = make(M, seed, d, true); m.rule = { ...m.rule, phase: 'playing', restartSide: null }; m.phase = 'firstHalf'; m.tick = 200; m.football.settled = null;
      const me = m.actors.filter((a: any) => a.side === 'home')[9]; m.selectedPlayerId = me.player.id; Object.assign(me, { x: 20, y: 34, vx: 0, vy: 0, stamina: 100 }); Object.assign(m.ball, { x: 20.5, y: 34, z: .11, vx: 0, vy: 0, vz: 0, ownerId: me.player.id, lastTouch: 'home', lastTouchPlayerId: me.player.id }); let any = false;
      for (let i = 0; i < 700 && me.x < 80; i++) { for (const o of m.actors) if (o !== me) { o.tackleCooldown = 1; if (o.side === 'away') Object.assign(o, { x: 98, y: 5 + (m.actors.indexOf(o) % 11) * 5.5, vx: 0, vy: 0 }); } m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', moveX: 1, sprint }); if (m.ball.ownerId !== me.player.id) continue; total++; sum += Math.hypot(me.vx, me.vy); if (m.football.settled?.sent) { ticks++; any = true; } }
      if (any) spells++; }
    console.log(name, d, sprint ? 'sprint' : 'no sprint', 'pace', (sum / total).toFixed(1), 'm/s; two men sent', (ticks / total * 100).toFixed(0), '% of the time, in', spells, 'of 6 runs'); }
}
if (mode === 'jog') {
  // What are the men doing while a jogged wide circle goes on for more than 12 s?
  const d = process.argv[3]; let late = 0, spells = 0; const at = { sentShare: 0, near: 0, front: 0, tries: 0, n: 0, pace: 0, still: 0 };
  for (let seed = 0; seed < 16; seed++) { const m: any = make(New, 31000 + seed, d, true); let spell: any[] = [], had = false;
    const end = () => { if (spell.length) { spells++; if (spell.length >= 720) { late++; for (const r of spell.slice(480)) { at.n++; at.sentShare += r.sent; at.near += r.near; at.front += r.front; at.pace += r.pace; at.tries += r.tried; at.still += r.pace < 2 ? 1 : 0; } } } spell = []; };
    while (!m.finished) { const me = m.actors.find((a: any) => a.player.id === m.selectedPlayerId), mine = m.ball.ownerId === me.player.id, dir = m.attackDirection('home'); let c: any = {};
      if (m.rule.phase !== 'playing' && m.rule.phase !== 'advantage') c = { pass: m.tick % 40 < 12, aimX: 1 };
      else if (mine) c = { moveX: Math.cos(m.tick / 90), moveY: Math.sin(m.tick / 90) }; else { const dx = (m.ball.x + m.ball.vx * .3 - me.x) * dir, dy = m.ball.y + m.ball.vy * .3 - me.y, g = Math.hypot(dx, dy) || 1; c = { moveX: dx / g, moveY: dy / g, sprint: g > 3, pass: g < 1.5 && m.tick % 24 < 3 && !!m.owner() }; }
      if (mine && !had) end(); if (!mine && had) end(); had = mine; adv(m, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...c } as any);
      if (mine) { const s = m.football.settled?.sent, f = s && m.actors.find((a: any) => a.player.id === s[0]); const p = Math.hypot(me.vx, me.vy); spell.push({ sent: s ? 1 : 0, pace: p, near: f && Math.hypot(f.x - me.x, f.y - me.y) < 1.6 ? 1 : 0, front: f && Math.hypot(f.x - me.x, f.y - me.y) < 1.6 && (f.x - me.x) * me.vx + (f.y - me.y) * me.vy > 0 ? 1 : 0, tried: (m.football.pendingTackles ?? []).some((t: any) => t.contactTick === m.tick + 1) ? 1 : 0 }); } } end(); }
  const p = (v: number) => (v / Math.max(1, at.n) * 100).toFixed(0) + ' %'; console.log(d, 'spells', spells, 'over 12 s', late, '| in those after 8 s: men sent', p(at.sentShare), 'first one within 1.6 m', p(at.near), 'and in front', p(at.front), 'mean pace', (at.pace / Math.max(1, at.n)).toFixed(1), 'slower than 2 m/s', p(at.still));
}
if (mode === 'duels') {
  const d = process.argv[3], turn = Number(process.argv[4]), sprint = process.argv[5] === 'sprint'; const late: Record<string, number> = {}, early: Record<string, number> = {}; let lateS = 0, earlyS = 0, kept = 0;
  for (let seed = 0; seed < 16; seed++) { const m: any = make(New, 31000 + seed, d, true); let len = 0, last = m.football.lastTackle, duel = false;
    while (!m.finished) { const me = m.actors.find((a: any) => a.player.id === m.selectedPlayerId), mine = m.ball.ownerId === me.player.id, dir = m.attackDirection('home'); let c: any = {};
      if (m.rule.phase !== 'playing' && m.rule.phase !== 'advantage') c = { pass: m.tick % 40 < 12, aimX: 1 };
      else if (mine) c = { moveX: Math.cos(m.tick / turn), moveY: Math.sin(m.tick / turn), sprint }; else { const dx = (m.ball.x + m.ball.vx * .3 - me.x) * dir, dy = m.ball.y + m.ball.vy * .3 - me.y, g = Math.hypot(dx, dy) || 1; c = { moveX: dx / g, moveY: dy / g, sprint: g > 3, pass: g < 1.5 && m.tick % 24 < 3 && !!m.owner() }; }
      adv(m, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...c } as any); len = mine ? len + 1 : 0;
      const into = len > 480 ? late : early; if (len > 480) lateS++; else if (len > 0) earlyS++;
      const t = m.football.lastTackle; if (len && t && t !== last) into[t.outcome] = (into[t.outcome] ?? 0) + 1; last = t;
      const sd = !!m.football.shoulderDuel; if (len && sd && !duel) into['shoulder-duel'] = (into['shoulder-duel'] ?? 0) + 1; duel = sd; } }
  const rate = (r: Record<string, number>, s: number) => Object.entries(r).map(([k, v]) => `${k} ${(v / (s / 3600)).toFixed(1)}`).join(', ');
  console.log(d, 'turn', turn, sprint ? 'sprint' : 'jog', '| per minute on the ball, first 8 s:', rate(early, earlyS), '| after 8 s:', rate(late, lateS), `(${(lateS / 60).toFixed(0)} s)`);
}
