import { createPracticeTeams } from '../../../src/app/core/football/practice';
import { smallSidedTeam } from '../../../src/app/core/football/small-sided';
import { ArcadeMatch } from '../../../src/app/core/services/arcade-match';
const out: number[] = []; let under = 0;
for (let i = 0; i < 40; i++) { let p = 0, c = 0; for (let k = 0; k < 3; k++) { const seed = 11 + i * 3 + k, { home, away } = createPracticeTeams(seed * 31);
  const r = new ArcadeMatch(smallSidedTeam(home), smallSidedTeam(away), { mode: 'instant', controllerMode: 'auto', controlledTeamId: home.id, halfMinutes: 3, seed, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'ai', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true }, smallSided: true } as any).result();
  p += r.homeStats.passesAttempted + r.awayStats.passesAttempted; c += r.homeStats.passesCompleted + r.awayStats.passesCompleted; } out.push(c / p); if (c / p <= 0.65) under++; }
console.log('first (the spec)', out[0].toFixed(4), 'mean', (out.reduce((a, b) => a + b) / 40).toFixed(4), 'triples at or under .65:', under, 'of 40', 'min', Math.min(...out).toFixed(3));
