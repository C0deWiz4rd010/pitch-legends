import { ArcadeMatch, MATCH_TICK } from '../../../src/app/core/services/arcade-match';
import { createPracticeTeams } from '../../../src/app/core/football/practice';
import { EMPTY_MATCH_COMMAND } from '../../../src/app/models/match.model';
const cfg = (seed: number, difficulty: string, extra = {}) => ({ mode: 'play', controllerMode: 'auto', seed, fixtureId: 'rev', halfMinutes: 3, difficulty, assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true }, ...extra }) as any;
const make = (seed: number, d: string) => { const { home, away } = createPracticeTeams(); return new ArcadeMatch(home, away, { ...cfg(seed, d), controlledTeamId: home.id }); };
const adv = (m: any) => { if (m.phase === 'halftime') m.resumeSecondHalf(); if (m.phase === 'goalReplay') m.endReplay(); m.step(MATCH_TICK, EMPTY_MATCH_COMMAND); };
const mode = process.argv[2];
if (mode === 'sent') {
  // How often do two men go to an AI carrier, and was he then getting nearer to the goal?
  let spells = 0, sent = 0, forward = 0, blink = 0, ticksSent = 0, ownTicks = 0, matches = 24; const start: Record<string, any> = {};
  for (let s = 0; s < matches; s++) { const m: any = make(41000 + s, 'normal'); let was = '', on = false, x0 = 0, t0 = 0, onAt = 0;
    while (!m.finished) { adv(m); const o = m.owner(), f = m.football.settled; if (!o) continue; ownTicks++;
      if (f && f.id !== was) { was = f.id; spells++; on = false; x0 = o.x; t0 = m.tick; }
      const now = !!f?.sent && f.id === o.player.id; if (now) ticksSent++;
      if (now && !on) { sent++; onAt = m.tick; const gain = (o.x - x0) * m.attackDirection(o.side); if (gain > 6) forward++; }
      if (!now && on && f?.id === was && m.tick - onAt < 60) blink++;
      on = now; } }
  console.log(JSON.stringify({ matches, spells, sent, sentAfterGainingMoreThan6m: forward, goneAgainWithin1s: blink, shareOfOwnedTicks: +(ticksSent / ownTicks * 100).toFixed(2) }));
}
if (mode === 'cp') {
  let bad = 0, n = 0;
  for (const d of ['easy', 'normal', 'hard']) for (let s = 0; s < 4; s++) { const m: any = make(43000 + s, d); const at = 700 + s * 2300; let saved: any, extra = 0;
    while (!m.finished) { adv(m); if (!saved && m.tick > at && m.football.settled?.sent) { saved = JSON.parse(JSON.stringify(m.checkpoint())); } if (saved && extra++ > 4000) break; }
    if (!saved) continue; n++; const end = m.tick, a: any = make(43000 + s, d); a.restore(structuredClone(saved)); while (!a.finished && a.tick < end) adv(a);
    if (a.stateHash() !== m.stateHash()) { bad++; console.log('differs', d, s, a.homeScore, a.awayScore, m.homeScore, m.awayScore); } }
  console.log(JSON.stringify({ checkpointsWhileSent: n, bad }));
}
if (mode === 'line') {
  // The man is led on a straight line towards the goal at a given pace: when do they come?
  for (const d of ['easy', 'normal', 'hard']) for (const pace of [2, 3, 4, 5, 6]) { const m: any = make(9, d); while (m.rule.phase !== 'playing') adv(m); const me = m.actors.filter((a: any) => a.side === 'home')[6]; m.football.settled = null; const seen: number[] = []; let ticks = 0, total = 0;
    for (let i = 0; i < 70 / pace * 60; i++) { const x = 25 + i * pace / 60; m.football.pendingTackles = []; for (const o of m.actors) if (o.side === 'away') o.tackleCooldown = 1; Object.assign(me, { x, y: 34, vx: pace, vy: 0, facingX: 1, facingY: 0 }); Object.assign(m.ball, { x: x + .5, y: 34, z: .11, vx: pace, vy: 0, vz: 0, ownerId: me.player.id, lastTouch: 'home', lastTouchPlayerId: me.player.id }); m.halftimeReached = false; m.step(MATCH_TICK, EMPTY_MATCH_COMMAND); total++; if (m.football.settled?.sent) ticks++; if (m.rule.phase !== 'playing') break; }
    console.log(d, pace + ' m/s', 'attack dir', m.attackDirection('home'), 'share of time two men sent', (ticks / total * 100).toFixed(0) + ' %'); }
}
