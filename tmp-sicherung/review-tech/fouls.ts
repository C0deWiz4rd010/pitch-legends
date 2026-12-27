import { ArcadeMatch, MATCH_TICK } from '@core/services/arcade-match';
import { createPracticeTeams } from '@core/football/practice';
import { MATCH_TUNING as T } from '@core/football/tuning';
import { EMPTY_MATCH_COMMAND } from '../../src/app/models/match.model';
// The set-ups of settled-carrier.spec.ts with parts of the rule taken out: would the tests notice?
const start = (difficulty: string, pressing: string, seed: number) => { const { home, away } = createPracticeTeams(); away.tactics.pressing = pressing as never;
  const m: any = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', controlledTeamId: home.id, seed, fixtureId: 'settled', assist: 'balanced', halfMinutes: 3, difficulty, playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } } as never);
  m.rule = { ...m.rule, phase: 'playing', restartSide: null }; m.phase = 'firstHalf'; m.tick = 100; const me = m.actors.find((a: any) => a.side === 'home' && a.player.positionGroup === 'DEF');
  Object.assign(me, { x: 25, y: 34, vx: 0, vy: 0, facingX: 1, facingY: 0 }); m.selectedPlayerId = me.player.id; Object.assign(m.ball, { x: 25.4, y: 34, z: 0.11, vx: 0, vy: 0, vz: 0, ownerId: me.player.id, lastTouch: 'home', lastTouchPlayerId: me.player.id, controlledTouch: 0 }); return { m, me }; };
const S = (T as any).settled, keep = { back: S.backCaution, patience: { ...S.patience }, circle: S.ballSide };
for (const [name, change] of [['as it is', () => {}], ['no backCaution', () => { S.backCaution = T.tackle.behindCaution; }], ['nobody ever sent', () => { S.patience.easy = S.patience.normal = S.patience.hard = 1e9; }], ['first man does not go round', () => { S.ballSide = -2; }]] as const) {
  S.backCaution = keep.back; Object.assign(S.patience, keep.patience); S.ballSide = keep.circle; change();
  let fouls = 0, worst = 0, late = 0, wide = 0;
  for (let seed = 1; seed <= 40; seed++) { const { m, me } = start('normal', 'high', seed); for (let i = 0; i < 480 && m.ball.ownerId === me.player.id; i++) m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', jockey: true }); if (seed <= 8) fouls += m.stats('away').fouls; wide += m.stats('away').fouls; }
  for (const pressing of ['low', 'medium', 'high']) for (const jockey of [false, true]) for (const level of ['normal', 'hard']) for (const seed of [1, 2, 3]) { const { m, me } = start(level, pressing, seed); let i = 0; for (; i < 1200 && m.ball.ownerId === me.player.id; i++) m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', jockey }); worst = Math.max(worst, i); if (i >= 900) late++; }
  console.log(name.padEnd(28), `fouls in the test ${fouls} (limit 4), over 40 seeds ${wide}; challenged after at most ${(worst / 60).toFixed(1)} s, over 15 s ${late}/36`);
}
// A pass let go in the grace: does the ball get to the man?
for (const metres of [48, 52.5, 54, 54.9]) for (const hold of [6, 60]) for (const kind of ['pass', 'lob']) { let best = Infinity, meant = 0;
  for (let seed = 1; seed <= 10; seed++) { const { m, me } = start('normal', 'low', seed); const mate = m.actors.find((a: any) => a.side === 'home' && a.player.positionGroup === 'ATT'); for (const a of m.actors) if (a !== me && a !== mate) a.active = false;
    Object.assign(mate, { x: 70, y: 34, vx: 0, vy: 0 }); const press: any = { [kind]: true, aimX: 1 }; const step = (c: any) => m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...c }); for (let i = 0; i < hold; i++) step(press);
    Object.assign(mate, { x: m.ball.x + metres, y: m.ball.y, vx: 0, vy: 0 }); step(press); step({ aimX: 1 }); for (let i = 0; i < 6; i++) step({ aimX: 1 }); if (m.intendedReceiverId === mate.player.id) meant++;
    let near = Infinity; const rest = { x: mate.x, y: mate.y }; for (let i = 0; i < 360 && m.ball.ownerId !== mate.player.id; i++) { step({ aimX: 1 }); near = Math.min(near, Math.hypot(m.ball.x - rest.x, m.ball.y - rest.y)); } if (m.ball.ownerId === mate.player.id) near = 0; best = Math.min(best, near); if (seed === 1) best = near; }
  console.log(kind, metres, 'm, held', hold, 'ticks: meant for him', meant + '/10, closest', best.toFixed(1), 'm'); }
