import { MATCH_TUNING as TT } from '../../src/app/core/football/tuning'; { const v = JSON.parse(process.env.FL ?? '{}'); const { normal, hard, ...r } = v; Object.assign(TT.flank as any, r); if (normal) TT.flank.notices.normal = normal; if (hard) TT.flank.notices.hard = hard; }
// At which wide attack, and at which stage of it, do normal and hard notice? For different pauses between the attacks.
import { createNewGame } from '../../src/app/data/generators';
import { ArcadeMatch } from '../../src/app/core/services/arcade-match';
import { flankLean, noteFlank } from '../../src/app/core/football/ai/flank';
import { FIELD_LENGTH, FIELD_WIDTH } from '../../src/app/core/football/match-types';
const game = createNewGame({ managerName: 'B', clubName: 'B FC', seed: 20260809 });
const seen = (difficulty: string, gap: number, end: number) => {
  const m = new ArcadeMatch(game.teams[1], game.teams[2], { mode: 'play', controllerMode: 'human', seed: 1, fixtureId: 'p', controlledTeamId: game.teams[1].id, halfMinutes: 3, difficulty, assist: 'balanced', playerLockId: null, weather: 'clear', effects: true, inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } } as any);
  const owner = m.actors.find((a) => a.side === 'home' && a.player.positionGroup === 'MID')!;
  for (let attack = 1; attack <= 12; attack++) {
    for (const [depth, across] of [[0.45, 0.8], [0.7, 0.8], [0.9, end]]) {
      const f = m.attackDirection('home') > 0;
      Object.assign(m.ball, { x: FIELD_LENGTH * (f ? depth : 1 - depth), y: FIELD_WIDTH * (f ? across : 1 - across), ownerId: owner.player.id, lastTouch: 'home' });
      noteFlank(m);
      if (flankLean(m, 'away')) return `attack ${attack} ${depth === 0.9 ? 'box' : 'third'}`;
    }
    m.ball.ownerId = null; for (let t = 0; t < gap * m.totalSeconds * 60 / 90; t++) noteFlank(m);
  }
  return 'never';
};
for (const [name, end] of [['wide to the box', 0.8], ['cuts inside', 0.5]] as const) for (const gap of [1, 2, 3, 5, 7, 10, 15]) console.log(name, `every ${gap} min: normal ${seen('normal', gap, end)} | hard ${seen('hard', gap, end)}`);
