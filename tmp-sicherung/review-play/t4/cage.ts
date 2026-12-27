import { createNewGame } from '../../../src/app/data/generators';
import { smallSidedTeam } from '../../../src/app/core/football/small-sided';
import { ArcadeMatch, MATCH_TICK } from '../../../src/app/core/services/arcade-match';
import { EMPTY_MATCH_COMMAND } from '../../../src/app/models/match.model';
const game = createNewGame({ managerName: 'Balance', clubName: 'Balance FC', seed: 20260809 }); const n = 60;
const s: any = { half: 0, end: 0, low: 0, cnt: 0, fast: 0, samples: 0, goals: 0, reds: 0 }; const by: any = {};
for (let i = 0; i < n; i++) {
  const m = new ArcadeMatch(smallSidedTeam(game.teams[i % 12]), smallSidedTeam(game.teams[(i + 5) % 12]), { mode: 'instant', controllerMode: 'auto', smallSided: true, seed: 100 + i, fixtureId: 'c' + i, controlledTeamId: game.teams[(i + 5) % 12].id, halfMinutes: 3, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', effects: true, inputDevice: 'ai', camera: { zoom: 1, lookAhead: .18, shake: false, reducedMotion: true } } as any) as any;
  let g = 0;
  const f = () => m.actors.filter((a: any) => a.active && a.player.positionGroup !== 'GK');
  while (!m.finished && g++ < 60000) { if (m.phase === 'halftime') { for (const a of f()) s.half += a.stamina / f().length / n; m.resumeSecondHalf(); continue; } if (m.phase === 'goalReplay') { m.endReplay(); continue; }
    const before = m.activeShot; m.step(MATCH_TICK, EMPTY_MATCH_COMMAND); if (m.activeShot && m.activeShot !== before) { const k = m.activeShot.kind ?? m.activeShot.type ?? '?'; by[k] = (by[k] ?? 0) + 1; }
    if (m.tick % 10 === 0) for (const a of f()) { s.samples++; if (Math.hypot(a.vx, a.vy) > 6) s.fast++; if (a.stamina < 25) s.low++; } }
  for (const a of f()) s.end += a.stamina / f().length / n; s.goals += (m.homeScore + m.awayScore) / n;
}
console.log(JSON.stringify({ halfStamina: s.half.toFixed(1), endStamina: s.end.toFixed(1), under25: (s.low / s.samples * 100).toFixed(1) + ' %', over6ms: (s.fast / s.samples * 100).toFixed(1) + ' %', goals: s.goals.toFixed(2), by }));
