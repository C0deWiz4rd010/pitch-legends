import { ArcadeMatch as New, MATCH_TICK } from '../../../src/app/core/services/arcade-match';
import { ArcadeMatch as Old } from './old/src/app/core/services/arcade-match';
import { createPracticeTeams } from '../../../src/app/core/football/practice';
import { EMPTY_MATCH_COMMAND } from '../../../src/app/models/match.model';
const play = (M: any, seed: number) => { const { home, away } = createPracticeTeams(); const m = new M(home, away, { mode: 'instant', controllerMode: 'auto', seed, fixtureId: 'perf', controlledTeamId: home.id, halfMinutes: 3, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'ai', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
  const at = process.cpuUsage().user; while (!m.finished) { if (m.phase === 'halftime') m.resumeSecondHalf(); if (m.phase === 'goalReplay') m.endReplay(); m.step(MATCH_TICK, EMPTY_MATCH_COMMAND); } return (process.cpuUsage().user - at) / m.tick; };
for (let s = 0; s < 6; s++) play(s % 2 ? New : Old, s);
const o: number[] = [], n: number[] = []; for (let s = 10; s < 50; s++) { if (s % 2) { o.push(play(Old, s)); n.push(play(New, s)); } else { n.push(play(New, s)); o.push(play(Old, s)); } }
const med = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1]; console.log('us/tick median old', med(o).toFixed(1), 'new', med(n).toFixed(1), 'ratio', med(n.map((x, i) => x / o[i])).toFixed(3));
