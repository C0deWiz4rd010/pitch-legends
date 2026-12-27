import { DEFAULT_TRAINING, SITUATIONS, TRAINING_SITUATIONS, TrainingController, trainingRequest, trainingSetup } from '../../../src/app/core/football/training';
import { ArcadeMatch, MATCH_TICK } from '../../../src/app/core/services/arcade-match';
import { EMPTY_MATCH_COMMAND, MatchCommand } from '../../../src/app/models/match.model';
const c = (p: Partial<MatchCommand> = {}): MatchCommand => ({ ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...p });
export function begin(situation: any, own: number, opponents: number, keeper: boolean, autoRepeat: boolean, level: any = 'normal', seed = 7) {
  const settings = { ...DEFAULT_TRAINING, situation, keeper, autoRepeat, level, players: { ...DEFAULT_TRAINING.players, [situation]: { own, opponents } } } as any;
  const r = trainingRequest(settings, seed); const m = new ArcadeMatch(r.home, r.away, { mode: 'play', controllerMode: 'human', controlledTeamId: r.home.id, halfMinutes: 8, seed, difficulty: level, assist: 'balanced', autoSwitch: 'receivers', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } } as any);
  const t = new TrainingController(settings, m); t.start(); return { m, t, settings };
}
// player: shoots at once, afterwards chases the ball (tackles) or stands
const act = (chase: boolean) => (m: ArcadeMatch, k: number) => {
  const me = m.actors.find(a => a.player.id === m.selectedPlayerId)!; const mine = m.ball.ownerId === me.player.id;
  if (m.rule.phase !== 'playing' && m.rule.phase !== 'advantage') return c({ aimX: 1, shoot: k % 60 < 24 });
  if (mine) return c({ moveX: 1, aimX: 1, shoot: k % 60 < 26 });
  if (!chase) return c(); const d = Math.hypot(m.ball.x - me.x, m.ball.y - me.y) || 1; return c({ moveX: (m.ball.x - me.x) / d, moveY: (m.ball.y - me.y) / d, sprint: d > 6, pass: d < 1.6 && k % 20 < 8 });
};
console.log('longest spell (s) of the opposing keeper / one opponent holding the ball, dead ball, loose resting ball');
for (const s of TRAINING_SITUATIONS) for (const [o, a] of [[1, 0], [5, 0], [1, 1], [5, 5]]) for (const keeper of [true, false]) for (const auto of [true, false]) for (const chase of [true, false]) {
  const own = Math.max(o, SITUATIONS[s].fewest); let gk = 0, opp = 0, dead = 0, rest = 0; const L = { gk: 0, opp: 0, dead: 0, rest: 0 }; let att = 0, goals = 0, where = '';
  for (const seed of [1, 2]) { const { m, t } = begin(s, own, a, keeper, auto, 'normal', seed), p = act(chase); gk = opp = dead = rest = 0;
    for (let k = 0; k < 60 * 60; k++) { m.step(MATCH_TICK, p(m, k)); t.afterStep(); const ow = m.actors.find(x => x.player.id === m.ball.ownerId);
      gk = ow?.side === 'away' && ow.player.positionGroup === 'GK' ? gk + 1 : 0; opp = ow?.side === 'away' && ow.player.positionGroup !== 'GK' ? opp + 1 : 0; dead = m.rule.phase !== 'playing' && m.rule.phase !== 'advantage' ? dead + 1 : 0; rest = !ow && !dead && Math.hypot(m.ball.vx, m.ball.vy) < .3 ? rest + 1 : 0;
      if (gk > L.gk) { L.gk = gk; where = `${m.ball.x.toFixed(0)},${m.ball.y.toFixed(0)}`; } L.opp = Math.max(L.opp, opp); L.dead = Math.max(L.dead, dead); L.rest = Math.max(L.rest, rest); }
    att += t.hud().attempt; goals += t.hud().score; }
  if (L.gk > 420 || L.opp > 900 || L.dead > 600 || L.rest > 900) console.log(`${s} ${own}v${a} keeper ${keeper} auto ${auto} chase ${chase}: GK ${(L.gk / 60).toFixed(0)} at ${where} opp ${(L.opp / 60).toFixed(0)} dead ${(L.dead / 60).toFixed(0)} rest ${(L.rest / 60).toFixed(0)} attempts ${att} goals ${goals}`);
}
console.log('board against the place after the first tick (moved more than 2 m)');
for (const s of ['corner', 'freeKick', 'penalty'] as const) for (const [o, a] of [[SITUATIONS[s].usual.own, SITUATIONS[s].usual.opponents], [10, 10]]) {
  const { m, settings } = begin(s, o, a, true, true); const setup = trainingSetup(settings, 0); const idx = (side: string) => m.actors.filter(x => x.side === side); m.step(MATCH_TICK, c());
  const moved: string[] = []; for (const side of ['home', 'away'] as const) for (const p of setup[side]) { const x = idx(side)[p.index]; const d = Math.hypot(x.x - p.x, x.y - p.y); if (d > 2) moved.push(`${side}${p.index}:${d.toFixed(0)}m`); }
  console.log(s, `${o}v${a}`, `moved ${moved.length} of ${setup.home.length + setup.away.length}`, moved.join(' '), 'taker', idx('home').indexOf(m.actors.find(x => x.player.id === m.selectedPlayerId)!), 'expected', setup.home[0].index);
}
