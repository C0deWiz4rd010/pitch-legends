import { ArcadeMatch, MATCH_TICK } from '../../src/app/core/services/arcade-match';
import { createNewGame } from '../../src/app/data/generators';
import { EMPTY_MATCH_COMMAND } from '../../src/app/models/match.model';
import { smallSidedTeam } from '../../src/app/core/football/small-sided';
const cmd = (tick: number) => ({ ...EMPTY_MATCH_COMMAND, moveX: tick % 240 < 150 ? 1 : -0.4, moveY: tick % 180 < 90 ? 0.35 : -0.45, aimX: 1, aimY: tick % 300 < 150 ? -0.3 : 0.3, sprint: tick % 120 < 50, pass: tick % 210 >= 32 && tick % 210 < 38,
  through: tick % 530 >= 300 && tick % 530 < 306, lob: tick % 710 >= 400 && tick % 710 < 412, shoot: tick % 480 >= 250 && tick % 480 < 262, skill: tick % 390 >= 120 && tick % 390 < 124, modifier: tick % 900 >= 600 && tick % 900 < 700, device: 'keyboard' as const });
const cases: [string, object, boolean?, boolean?][] = [...[101, 202, 303, 404, 505, 606].map((seed): [string, object] => [`auto-${seed}`, { seed }]), ['auto-easy', { seed: 707, difficulty: 'easy' }], ['auto-hard', { seed: 808, difficulty: 'hard' }], ['auto-rain', { seed: 909, weather: 'rain' }], ['auto-snow', { seed: 1010, weather: 'snow' }],
  ['auto-small', { seed: 1111, smallSided: true }, true], ['auto-no-effects', { seed: 1212, effects: false }], ...(['assisted', 'balanced', 'manual'] as const).map((assist, i): [string, object, boolean, boolean] => [`play-${assist}`, { seed: 1300 + i, mode: 'play', controllerMode: 'human', inputDevice: 'keyboard', assist }, false, true])];
for (const [name, config, small, scripted] of cases) {
  const game = createNewGame({ managerName: 'Golden', clubName: 'Golden FC', seed: 4711 });
  let [home, away] = game.teams;
  if (small) { home = smallSidedTeam(home); away = smallSidedTeam(away); }
  const m = new ArcadeMatch(home, away, { mode: 'instant', controllerMode: 'auto', seed: 1, fixtureId: `golden-${name}`, controlledTeamId: home.id, halfMinutes: 3, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'ai', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true }, ...config } as never);
  const marks: string[] = [];
  for (let t = 0; t < (scripted ? 9000 : 150_000) && !m.finished; t++) {
    if (m.phase === 'halftime') m.resumeSecondHalf();
    if (m.phase === 'goalReplay') m.endReplay();
    m.step(MATCH_TICK, scripted ? cmd(t) : EMPTY_MATCH_COMMAND);
    if (t % 60 === 0) marks.push(m.ball.x.toFixed(6) + m.ball.y.toFixed(6));
  }
  console.log(JSON.stringify([name, m.stateHash(), marks]));
}
