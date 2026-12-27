import { ArcadeMatch, MATCH_TICK } from '@engine/app/core/services/arcade-match';
import { createPracticeTeams } from '@engine/app/core/football/practice';
import { EMPTY_MATCH_COMMAND } from '@engine/app/models/match.model';
// The staging of settled-carrier.spec.ts: the man is led along a path. Which honest ways of taking the ball on get two men sent?
const V = 7 / 60, J = 4.5 / 60;
const seg = (points: [number, number, number][]) => (t: number): [number, number] => { for (let i = 1; i < points.length; i++) { const [ax, ay] = points[i - 1], [bx, by, v] = points[i], n = Math.hypot(bx - ax, by - ay) / v; if (t < n) return [ax + (bx - ax) * t / n, ay + (by - ay) * t / n]; t -= n; } const [x, y] = points.at(-1)!; return [x, y]; };
const PATHS: Record<string, [number, number, number][]> = {
  'forward sprint': [[30, 34, V], [80, 34, V]], 'forward jog': [[30, 34, J], [60, 34, J]],
  'forward 20, back 20, forward 45': [[50, 34, V], [70, 34, V], [50, 34, V], [95, 34, V]],
  'forward 10, back 15, forward 45': [[50, 34, V], [60, 34, V], [45, 34, V], [90, 34, V]],
  'back 15, forward 60': [[50, 34, V], [35, 34, V], [95, 34, V]],
  'across 25, forward 40': [[45, 10, V], [45, 35, V], [85, 35, V]],
  'jog across 18, forward': [[45, 20, J], [45, 38, J], [85, 38, V]],
  'wing to byline, back, inside': [[70, 3, V], [102, 3, V], [90, 6, V], [88, 25, V]],
};
for (const difficulty of ['easy', 'normal', 'hard'] as const) for (const [name, points] of Object.entries(PATHS)) {
  const { home, away } = createPracticeTeams(); away.tactics.pressing = 'low';
  const m = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', controlledTeamId: home.id, seed: 3, fixtureId: 'settled', assist: 'balanced', halfMinutes: 3, difficulty, playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
  m.rule = { ...m.rule, phase: 'playing', restartSide: null }; m.phase = 'firstHalf'; m.tick = 100;
  const me = m.actors.find((a) => a.side === 'home' && a.player.positionGroup === 'MID')!; m.selectedPlayerId = me.player.id;
  const path = seg(points); let total = 0; for (let i = 1; i < points.length; i++) total += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]) / points[i][2];
  const hits: string[] = []; let was = false;
  for (let i = 0; i < total - 2; i++) {
    const [x, y] = path(i), [nx, ny] = path(i + 1), vx = (nx - x) * 60, vy = (ny - y) * 60, p = Math.hypot(vx, vy) || 1;
    m.football.pendingTackles = []; for (const o of m.actors) if (o.side === 'away') { o.tackleCooldown = 1; if (o.player.positionGroup !== 'GK' && Math.hypot(o.x - x, o.y - y) < 2) { o.y += 3; } }
    Object.assign(me, { x, y, vx, vy, facingX: vx / p, facingY: vy / p }); Object.assign(m.ball, { x: x + vx / p * 0.5, y: y + vy / p * 0.5, z: 0.11, vx, vy, vz: 0, ownerId: me.player.id, lastTouch: 'home', lastTouchPlayerId: me.player.id });
    m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard' });
    const sent = !!(m.football as any).settled?.sent; if (sent !== was) { hits.push(`${sent ? 'sent' : 'off'} at ${(i / 60).toFixed(1)} s (x ${x.toFixed(0)}, going ${vx > 1 ? 'forward' : vx < -1 ? 'back' : 'across'})`); was = sent; }
  }
  console.log(difficulty.padEnd(7), name.padEnd(34), `${(total / 60).toFixed(1)} s`, hits.join('; ') || 'nobody sent');
}
