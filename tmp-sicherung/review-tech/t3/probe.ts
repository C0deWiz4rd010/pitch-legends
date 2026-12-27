// 1) Do raw tactics still change the cage? 2) How many attacks until the flank is noticed, without decay tricks? 3) Lean outside of the tests.
import { createNewGame } from '../../../src/app/data/generators';
import { smallSidedTeam } from '../../../src/app/core/football/small-sided';
import { ArcadeMatch, MATCH_TICK } from '../../../src/app/core/services/arcade-match';
import { EMPTY_MATCH_COMMAND } from '../../../src/app/models/match.model';
import { MATCH_TUNING as T } from '../../../src/app/core/football/tuning';
import { PHILOSOPHY_TACTICS } from '../../../src/app/data/philosophies';
import { flankLean, noteFlank } from '../../../src/app/core/football/ai/flank';
import { lowerThirdFor } from '../../../src/app/features/match/lower-third';
import { FIELD_LENGTH, FIELD_WIDTH } from '../../../src/app/core/football/match-types';

const game = createNewGame({ managerName: 'B', clubName: 'B FC', seed: 20260809 });
const config = (h: any, seed: number, extra: object = {}) => ({ mode: 'instant', controllerMode: 'auto', seed, fixtureId: 'p' + seed, controlledTeamId: h.id, halfMinutes: 3, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', effects: true, inputDevice: 'ai', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true }, ...extra }) as any;
const cage = (style: 'gegenpress' | 'low-block', seed: number) => {
  const h = smallSidedTeam(game.teams[1]), a = smallSidedTeam(game.teams[2]);
  for (const t of [h, a]) Object.assign(t.tactics, PHILOSOPHY_TACTICS[style]);
  const m = new ArcadeMatch(h, a, config(h, seed, { smallSided: true }));
  for (let i = 0; i < 4000; i++) { if (m.phase === 'goalReplay') m.endReplay(); m.step(MATCH_TICK, EMPTY_MATCH_COMMAND); }
  return `${m.homeScore}:${m.awayScore} ${m.ball.x.toFixed(4)}`;
};
const style = T.style as any;
for (const [name, key, value] of [['gegenpress', 'pressBack', 3], ['gegenpress', 'holdFrom', 51], ['low-block', 'lineFloor', 5]] as const) {
  const now = cage(name, 7), was = style[key]; style[key] = value; const other = cage(name, 7); style[key] = was;
  console.log('cage', name, key, was, '->', value, ':', now, 'vs', other, now === other ? 'same' : 'DIFFERENT');
}
for (const difficulty of ['easy', 'normal', 'hard'] as const) {
  const m = new ArcadeMatch(game.teams[1], game.teams[2], config(game.teams[1], 1, { mode: 'play', controllerMode: 'human', difficulty }));
  const owner = m.actors.find((a) => a.side === 'home' && a.player.positionGroup === 'MID')!;
  const at = (depth: number) => { const f = m.attackDirection('home') > 0; Object.assign(m.ball, { x: FIELD_LENGTH * (f ? depth : 1 - depth), y: FIELD_WIDTH * (f ? 0.72 : 0.28), ownerId: owner.player.id, lastTouch: 'home' }); noteFlank(m); };
  const out: string[] = [];
  for (let attack = 1; attack <= 4; attack++) {
    for (const depth of [0.45, 0.7, 0.9]) { at(depth); out.push(`${attack}@${depth}:${flankLean(m, 'away').toFixed(2)}`); }
    // Three football minutes until the next one.
    m.ball.ownerId = null; for (let t = 0; t < 3 * m.totalSeconds * 60 / 90; t++) noteFlank(m);
  }
  console.log(difficulty, out.join(' '), 'told', m.events.filter((e) => e.messageKey?.startsWith('match.flankSeen')).length);
  const event = m.events.find((e) => e.messageKey?.startsWith('match.flankSeen'));
  if (event) console.log('  caption during play:', lowerThirdFor(event, { pick: (de: string) => de, teamName: () => 'X', score: '0:0', shots: [] }));
}
