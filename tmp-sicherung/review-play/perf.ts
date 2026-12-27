import { ArcadeMatch, MATCH_TICK } from '@engine/app/core/services/arcade-match';
import { createPracticeTeams } from '@engine/app/core/football/practice';
import { EMPTY_MATCH_COMMAND } from '@engine/app/models/match.model';
let best = Infinity;
for (let r = 0; r < 14; r++) {
  const { home, away } = createPracticeTeams();
  const m = new ArcadeMatch(home, away, { mode: 'instant', controllerMode: 'auto', seed: 5 + (r % 2), fixtureId: 'p', controlledTeamId: home.id, halfMinutes: 3, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'ai', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
  const t = performance.now(); let n = 0;
  while (!m.finished) { if (m.phase === 'halftime') m.resumeSecondHalf(); if (m.phase === 'goalReplay') m.endReplay(); m.step(MATCH_TICK, EMPTY_MATCH_COMMAND); n++; }
  best = Math.min(best, (performance.now() - t) / n * 1000);
}
console.log(process.argv[2], best.toFixed(1), 'us per tick, best of 14');
