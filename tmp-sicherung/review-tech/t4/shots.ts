import { createPracticeTeams } from '../../../src/app/core/football/practice';
import { smallSidedTeam } from '../../../src/app/core/football/small-sided';
import { ArcadeMatch } from '../../../src/app/core/services/arcade-match';
let s = 0; for (const seed of [11, 12, 13]) { const { home, away } = createPracticeTeams(seed * 31); const r = new ArcadeMatch(smallSidedTeam(home), smallSidedTeam(away), { mode: 'instant', controllerMode: 'auto', controlledTeamId: home.id, halfMinutes: 3, seed, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'ai', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true }, smallSided: true } as any).result(); s += r.homeStats.shots + r.awayStats.shots; }
console.log(process.argv[1], 'shots per match', (s / 3).toFixed(1));
