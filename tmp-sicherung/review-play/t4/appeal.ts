// When does the trap make the back line stand? node appeal.mjs <matches>
import { createNewGame } from '../../../src/app/data/generators';
import { ArcadeMatch, MATCH_TICK } from '../../../src/app/core/services/arcade-match';
import { EMPTY_MATCH_COMMAND } from '../../../src/app/models/match.model';
const game = createNewGame({ managerName: 'Balance', clubName: 'Balance FC', seed: 20260809 }), n = Number(process.argv[2]) || 60;
let spells = 0, front = 0, behind = 0, couldCut = 0; const kinds: Record<string, number> = {}; const lens: number[] = [];
for (let i = 0; i < n; i++) {
  const h = structuredClone(game.teams[i % 12]), a = structuredClone(game.teams[(i + 5) % 12]); h.tactics.offsideTrap = process.argv[3] !== 'off';
  const m = new ArcadeMatch(h, a, { mode: 'play', controllerMode: 'auto', seed: 100 + i, fixtureId: 'a' + i, controlledTeamId: a.id, halfMinutes: 3, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'ai', camera: { zoom: 1, lookAhead: .18, shake: false, reducedMotion: true } } as any) as any;
  let on = false, phase = '', phaseTick = -999, len = 0;
  while (!m.finished) {
    if (m.phase === 'halftime') { m.resumeSecondHalf(); continue; } if (m.phase === 'goalReplay') { m.endReplay(); continue; }
    if (m.rule.phase !== 'playing' && m.rule.phase !== 'advantage') { phase = m.rule.phase; phaseTick = m.tick; }
    m.step(MATCH_TICK, EMPTY_MATCH_COMMAND);
    const f = m.attackDirection('home'), t = m.actors.find((x: any) => x.player.id === m.intendedReceiverId);
    const backs = m.actors.filter((x: any) => x.active && x.side === 'home' && x.player.positionGroup === 'DEF');
    const still = m.rule.phase === 'playing' && !m.ball.ownerId && m.lastPasser?.side === 'away' && m.elapsed - m.lastPasser.at < 0.6 && m.ball.vx * f < -6 && t && backs.length && backs.every((b: any) => Math.hypot(b.intentX - b.x, b.intentY - b.y) < 1e-9);
    if (still && !on) { spells++; len = 0; const k = m.tick - phaseTick < 45 ? phase : 'open'; kinds[k] = (kinds[k] ?? 0) + 1;
      const depth = (x: any) => f > 0 ? x.x : 105 - x.x, line = m.actors.filter((x: any) => x.active && x.side === 'home').map(depth).sort((p: number, q: number) => p - q)[1];
      if (depth(t) > line + 0.5) front++; else behind++;
      const dx = t.x - m.ball.x, dy = t.y - m.ball.y, l = Math.hypot(dx, dy) || 1;
      if (backs.some((b: any) => { const u = ((b.x - m.ball.x) * dx + (b.y - m.ball.y) * dy) / l; return u > 2 && u < l - 1 && Math.abs((b.x - m.ball.x) * dy - (b.y - m.ball.y) * dx) / l < 2; })) couldCut++; }
    if (still) len++; if (!still && on) lens.push(len);
    on = !!still;
  }
}
console.log(JSON.stringify({ n, perMatch: spells / n, kinds, receiverInFrontOfLine: front, receiverLevelOrBehind: behind, defenderBesideThePass: couldCut, meanTicks: lens.reduce((p, q) => p + q, 0) / lens.length }));
