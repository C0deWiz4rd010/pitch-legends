import { ArcadeMatch, MATCH_TICK } from '../../src/app/core/services/arcade-match';
import { DEFAULT_TRAINING, TRAINING_SITUATIONS, TrainingController, trainingTeams, TrainingSettings } from '../../src/app/core/football/training';
import { EMPTY_MATCH_COMMAND, MatchCommand } from '../../src/app/models/match.model';
import { Rng } from '../../src/app/core/util';
import { challengePlayer } from '../../tools/challenge-players';
const mk = (s: TrainingSettings, seed: number) => { const { home, away } = trainingTeams(s.level);
  return new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', seed, controlledTeamId: home.id, halfMinutes: 8, difficulty: s.level, assist: 'balanced', autoSwitch: 'receivers', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: .18, shake: false, reducedMotion: true } } as any); };
// 1. strength: goals out of tries for sensible and good shooters
for (const [situation, id] of [['finishing', 'finishing'], ['freeKick', 'freekick'], ['penalty', 'penalty']] as const) for (const level of ['easy', 'normal', 'hard'] as const) {
  const out: string[] = [];
  for (const skill of ['sensible', 'good'] as const) { let g = 0, n = 0;
    for (let p = 1; p <= 40; p++) { const s = { ...DEFAULT_TRAINING, situation, level }, m = mk(s, p), c = new TrainingController(s, m), act = challengePlayer(id, skill, p); c.start(); let t = 0;
      while (c.hud().attempt <= 10 && t++ < 60 * 200) { m.step(MATCH_TICK, act(m)); c.afterStep(); } g += c.hud().score; n += c.hud().attempt - 1; }
    out.push(`${skill} ${g}/${n} = ${(100 * g / n).toFixed(0)} %`); }
  console.log(situation, level, out.join(', '));
}
// 2. restless hands in every setting: is anything ever stuck?
let runs = 0, worst = 0;
for (const situation of TRAINING_SITUATIONS) for (const autoRepeat of [true, false]) for (const keeper of [true, false]) for (const [own, opponents] of [[1, 0], [2, 0], [1, 1], [2, 5], [10, 10], [5, 0]] ) {
  const s: TrainingSettings = { ...DEFAULT_TRAINING, situation, autoRepeat, keeper, players: { ...DEFAULT_TRAINING.players, [situation]: { own: Math.max(own, situation === 'cross' || situation === 'corner' ? 2 : 1), opponents } } };
  const m = mk(s, 5), c = new TrainingController(s, m), rng = new Rng(runs + 1); c.start(); let cmd: MatchCommand = EMPTY_MATCH_COMMAND, left = 0, dead = 0, max = 0, bad = ''; runs++;
  for (let t = 0; t < 60 * 90; t++) {
    if (left-- <= 0) { left = rng.int(3, 40); const a = rng.float(-1, 1), b = rng.float(-1, 1); cmd = { ...EMPTY_MATCH_COMMAND, device: 'keyboard', moveX: a, moveY: b, aimX: a, aimY: b, sprint: rng.bool(), pass: rng.bool(.25), lob: rng.bool(.15), shoot: rng.bool(.3), through: rng.bool(.1), switchPlayer: rng.bool(.1) }; }
    m.step(MATCH_TICK, cmd); c.afterStep(); const live = m.rule.phase === 'playing' || m.rule.phase === 'advantage'; dead = live ? 0 : dead + 1; if (dead > max) { max = dead; bad = m.rule.phase + ' ' + m.rule.restartSide; }
    if (!m.isFiniteState()) console.log('NOT FINITE');
  }
  worst = Math.max(worst, max); const h = c.hud();
  if (max > 300 || h.attempt < 3) console.log(situation, { autoRepeat, keeper, own, opponents }, 'dead', (max / 60).toFixed(1), bad, 'tries', h.attempt, 'goals', h.score);
}
console.log('runs', runs, 'longest stop', (worst / 60).toFixed(1));
