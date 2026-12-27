import { ArcadeMatch as Old, MATCH_TICK } from '../t1-repair/old/src/app/core/services/arcade-match';
const New = Old;
import { createPracticeTeams } from '../t1-repair/old/src/app/core/football/practice';
import { EMPTY_MATCH_COMMAND } from '../../src/app/models/match.model';
const o0: number[] = []; const play = (Match: any, seed: number) => {
  const { home, away } = createPracticeTeams();
  const m = new Match(home, away, { mode: 'instant', controllerMode: 'auto', seed, fixtureId: 'perf', controlledTeamId: home.id, halfMinutes: 3, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'ai', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
  const at = process.cpuUsage().user;
  for (let i = 0; !m.finished; i++) { if (m.phase === 'halftime') m.resumeSecondHalf(); if (m.phase === 'goalReplay') m.endReplay(); m.step(MATCH_TICK, EMPTY_MATCH_COMMAND); }
  return (process.cpuUsage().user - at) / m.tick;
};
for (let s = 0; s < 4; s++) play(New, s); for (let s = 10; s < 40; s++) o0.push(play(New, s)); console.log(o0.sort((a, b) => a - b)[15].toFixed(1)); process.exit(0);
const ratios: number[] = [], o: number[] = [], n: number[] = [];
for (let s = 10; s < 50; s++) { const first = s % 2 === 0, a = play((first ? Old : New) as never, s), b = play((first ? New : Old) as never, s); const [x, y] = first ? [a, b] : [b, a]; o.push(x); n.push(y); ratios.push(y / x); }
const mid = (v: number[]) => v.sort((p, q) => p - q)[v.length >> 1];
console.log(`old ${mid(o).toFixed(1)} us, new ${mid(n).toFixed(1)} us per tick, median ratio ${mid(ratios).toFixed(3)}, middle half ${ratios[10].toFixed(3)} to ${ratios[30].toFixed(3)}`);
