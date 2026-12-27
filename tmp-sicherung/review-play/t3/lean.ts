// How far does the defence really move when it leans, on frames of real matches (same frame, flank 0 against 1 and 0.5), and how fast the memory fires for a one-sided human
import { createNewGame } from '../../../src/app/data/generators';
import { ArcadeMatch, MATCH_TICK } from '../../../src/app/core/services/arcade-match';
import { EMPTY_MATCH_COMMAND } from '../../../src/app/models/match.model';
import { tacticalIntent } from '../../../src/app/core/football/tactical-intent';
const game = createNewGame({ managerName: 'Balance', clubName: 'Balance FC', seed: 20260809 });
const acc: any = {};
for (const level of ['normal', 'hard'] as const) for (let i = 0; i < 6; i++) {
  const h = game.teams[i], a = game.teams[i + 6];
  const m: any = new ArcadeMatch(h, a, { mode: 'instant', controllerMode: 'auto', seed: 7000 + i, fixtureId: 'l' + i, controlledTeamId: h.id, halfMinutes: 3, difficulty: level, assist: 'balanced', playerLockId: null, weather: 'clear', effects: true, inputDevice: 'ai', camera: { zoom: 1, lookAhead: .18, shake: false, reducedMotion: true } } as any);
  while (!m.finished) {
    if (m.phase === 'halftime') m.resumeSecondHalf(); if (m.phase === 'goalReplay') m.endReplay();
    m.step(MATCH_TICK, EMPTY_MATCH_COMMAND);
    if (m.tick % 30) continue;
    const o = m.owner(); if (!o || o.side !== 'home') continue;
    const dir = m.attackDirection('away'), L = m.pitch.length, W = m.pitch.width;
    const depth = m.attackDirection('home') > 0 ? o.x : L - o.x; if (depth < L * .5) continue;
    // Lean to the side the ball is on.
    const sign = Math.sign(o.y - W / 2) || 1, wide = Math.abs(o.y - W / 2) > W * .17;
    for (const lean of [0.5, 1]) for (const actor of m.actors) {
      if (!actor.active || actor.side !== 'away' || actor.player.positionGroup === 'GK') continue;
      const ctx = { scoreDiff: 0, minute: 30, lostTicks: 100000, shortHanded: false };
      const p = tacticalIntent(actor, o, m.ball, m.actors, m.away, dir, 0, level, { ...ctx, flank: 0 }), q = tacticalIntent(actor, o, m.ball, m.actors, m.away, dir, 0, level, { ...ctx, flank: sign * lean });
      const k = `${level} lean ${lean} ${actor.player.positionGroup} ball ${wide ? 'wide' : 'centre'}`, r = acc[k] ??= { n: 0, dy: 0, still: 0 };
      r.n++; const d = (q.y - p.y) * sign; r.dy += d; if (Math.abs(d) < .05) r.still++;
    }
  }
}
for (const k of Object.keys(acc).sort()) console.log(k.padEnd(40), 'mean shift', (acc[k].dy / acc[k].n).toFixed(2), 'm; unmoved', (acc[k].still / acc[k].n * 100).toFixed(0) + ' %', acc[k].n);
