import { ArcadeMatch, MATCH_TICK } from '@engine/app/core/services/arcade-match';
import { createPracticeTeams } from '@engine/app/core/football/practice';
import { EMPTY_MATCH_COMMAND, MatchCommand } from '@engine/app/models/match.model';
// Whether a man who is only marked by the grace really gets the ball when the button is let go: as far as before the limit, and just beyond it.
function trial(assist: 'assisted' | 'balanced', kind: 'pass' | 'through' | 'lob', metres: number, degrees: number, hold: number, seed: number) {
  const { home, away } = createPracticeTeams();
  const m = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', seed, fixtureId: 'g', controlledTeamId: home.id, halfMinutes: 3, difficulty: 'normal', assist, playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
  m.rule = { ...m.rule, phase: 'playing', restartSide: null }; m.phase = 'firstHalf'; m.tick = 100;
  const [me, mate] = m.actors.filter((a) => a.side === 'home' && a.player.positionGroup !== 'GK');
  for (const a of m.actors) a.active = a === me || a === mate;
  Object.assign(me, { x: 20, y: 34, vx: 0, vy: 0, facingX: 1, facingY: 0, stamina: 100 });
  Object.assign(mate, { x: 60, y: 34, vx: 0, vy: 0, facingX: 1, facingY: 0, decisionCooldown: 1000, stamina: 100 });
  m.selectedPlayerId = me.player.id;
  Object.assign(m.ball, { x: 20.5, y: 34, z: 0.11, vx: 0, vy: 0, vz: 0, ownerId: me.player.id, lastTouch: 'home', lastTouchPlayerId: me.player.id, controlledTouch: 0 });
  const step = (c: Partial<MatchCommand>) => m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', aimX: 1, ...c });
  for (let i = 0; i < hold; i++) step({ [kind]: true });
  if (m.passPreview()?.actor !== mate) return 'notShown';
  const rad = degrees * Math.PI / 180;
  Object.assign(mate, { x: m.ball.x + Math.cos(rad) * metres, y: m.ball.y + Math.sin(rad) * metres, vx: 0, vy: 0, homeX: 60, decisionCooldown: 0 });
  step({ [kind]: true });
  const shown = m.passPreview()?.actor === mate, grace = m.football.passTarget?.lostTick !== undefined;
  if (!shown) return 'gone';
  for (let i = 0; i < 420; i++) {
    step({});
    if (m.ball.ownerId === mate.player.id) return `${grace ? 'grace' : 'plain'} got`;
    if (m.rule.phase !== 'playing') break;
  }
  return `${grace ? 'grace' : 'plain'} missed`;
}
for (const assist of ['assisted', 'balanced'] as const) {
  const edge = (assist === 'assisted' ? 0.38 : 0.22) * 180 + 0.09 * 57.3;
  for (const kind of ['pass', 'through', 'lob'] as const) for (const [name, metres, degrees] of [['near limit in', 51, 0], ['range +1', 54, 0], ['range +1.9', 54.9, 0], ['angle in', 25, edge - 1.5], ['angle +2', 25, edge + 2], ['both', 54, edge + 2]] as const) {
    const out: Record<string, number> = {};
    for (const hold of [4, 15, 40]) for (let seed = 1; seed <= 8; seed++) { const r = trial(assist, kind, metres, degrees, hold, seed); out[r] = (out[r] ?? 0) + 1; }
    console.log(assist, kind, name, JSON.stringify(out));
  }
}
