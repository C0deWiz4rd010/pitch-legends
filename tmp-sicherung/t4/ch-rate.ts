import { ArcadeMatch } from '../../src/app/core/services/arcade-match';
import { createPracticeTeams } from '../../src/app/core/football/practice';
import { CHALLENGES, ChallengeController } from '../../src/app/core/football/challenges';
for (const d of CHALLENGES) { const { home, away } = createPracticeTeams(d.seed);
  const m = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', seed: d.seed, fixtureId: 'c', controlledTeamId: home.id, halfMinutes: 8, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: {} } as any);
  new ChallengeController(d, m).start();
  console.log(d.id, m.actors.filter((a) => a.active).map((a) => `${a.side} ${a.player.position} sho ${m.stat(a, 'shooting') | 0} gk ${m.stat(a, 'goalkeeping') | 0} dri ${m.stat(a, 'dribbling') | 0} foot ${a.player.foot}`).join(' | ')); }
