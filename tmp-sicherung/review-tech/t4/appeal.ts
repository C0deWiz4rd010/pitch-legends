// Where the receiver stands and how fast he runs while the trap side stands still.
import { createNewGame } from '../../../src/app/data/generators';
import { ArcadeMatch, MATCH_TICK, FIELD_LENGTH } from '../../../src/app/core/services/arcade-match';
import { EMPTY_MATCH_COMMAND } from '../../../src/app/models/match.model';
import { MATCH_TUNING as T } from '../../../src/app/core/football/tuning';
const source = createNewGame({ managerName: 'B', clubName: 'B', seed: 20_260_809 });
const from = Number(process.argv[2]); let n = 0, passes = 0, run2 = 0, run4 = 0, before2 = 0, beyond = 0, front2 = 0, mid = 0, behindEnd = 0;
for (let i = from; i < from + 30; i++) {
  const h = structuredClone(source.teams[0]), a = structuredClone(source.teams[1]); h.tactics.offsideTrap = true;
  const m: any = new ArcadeMatch(h, a, { mode: 'instant', controllerMode: 'auto', controlledTeamId: h.id, halfMinutes: 3, seed: 5000 + i, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'ai', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } } as any);
  let key = 0, cur: any = null;
  while (!m.finished) {
    if (m.phase === 'halftime') m.resumeSecondHalf(); if (m.phase === 'goalReplay') m.endReplay();
    m.step(MATCH_TICK, EMPTY_MATCH_COMMAND);
    const f = m.attackDirection('home'), b = m.ball, lp = m.lastPasser, depth = (x: any) => f > 0 ? x.x : FIELD_LENGTH - x.x;
    if (lp?.side === 'away' && lp.at !== key) { key = lp.at; passes++; }
    const target = m.actors.find((x: any) => x.player.id === m.intendedReceiverId);
    // The same condition as in carrier.ts.
    const line = [...m.actors].filter((x: any) => x.active && x.side === 'home').map(depth).sort((p: number, q: number) => p - q)[1];
    const on = !b.ownerId && lp?.side === 'away' && m.elapsed - lp.at < T.trap.appeal && b.vx * f < -6 && target && target.side === 'away' && target.player.positionGroup !== 'DEF' && depth(target) - line < T.trap.near && line > T.trap.space;
    if (on) { const v = -target.vx * f; if (!cur || cur.at !== lp.at) { if (cur) done(); cur = { at: lp.at, gap: depth(target) - line, v0: v, max: v, mid: target.player.positionGroup === 'MID' }; } cur.max = Math.max(cur.max, v); cur.end = depth(target) - line; }
  }
  if (cur) done(); 
  function done() { n++; if (cur.v0 > 2) before2++; if (cur.max > 2) run2++; if (cur.max > 4) run4++; if (cur.gap < 0) beyond++; if (cur.gap > 2) front2++; if (cur.mid) mid++; if (cur.end < 0) behindEnd++; cur = null; }
}
console.log(JSON.stringify({ perMatch: n / 30, n, passesOfAway: passes, runsAtStart2: before2, runsAnyTime2: run2, runsAnyTime4: run4, receiverBeyondLineAtKick: beyond, moreThan2mInFront: front2, midfielders: mid, beyondLineAtEnd: behindEnd }));
