import { createPracticeTeams } from '../src/app/core/football/practice';
import { setupScenario } from '../src/app/core/football/scenario';
import { ArcadeMatch, MATCH_TICK } from '../src/app/core/services/arcade-match';
import { Difficulty } from '../src/app/models/game.model';
import { EMPTY_MATCH_COMMAND, MatchCommand } from '../src/app/models/match.model';
import { RoundKeeper } from './round-keeper';

/**
 * One man with the ball 27 m from goal, only the keeper in front of him and a defender 16 m behind. How often is it a goal when he
 *   straight   sprints at the middle of the goal and never does anything else
 *   round      goes round the keeper and walks it in
 *   roundTap   goes round him and taps it in
 *   early      slows down and shoots from 13 m, like the good player of the challenges, into the corner the keeper leaves open
 * Only measured, without limits.
 * esbuild tools/duel-check.ts --bundle --platform=node --format=esm --outfile=tmp/duel-check.mjs && node tmp/duel-check.mjs [tries]
 */
const WAYS = ['straight', 'round', 'roundTap', 'early'] as const, tries = Math.max(1, Number(process.argv[2]) || 200);

function play(way: (typeof WAYS)[number], difficulty: Difficulty, seed: number): string {
  const { home, away } = createPracticeTeams();
  const m = new ArcadeMatch(home, away, {
    mode: 'play', controllerMode: 'human', seed, controlledTeamId: home.id, halfMinutes: 3, difficulty, assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard',
    camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true },
  });
  const middle = m.pitch.width / 2, y = middle + (seed * 8) % 21 - 10, rounding = new RoundKeeper(m);
  setupScenario(m, { home: [{ index: 9, x: 78, y }], away: [{ index: 0, x: 103.8, y: middle }, { index: 2, x: 62, y: middle }], ball: { x: 78.6, y, owner: { side: 'home', index: 9 } } });
  let pressed = 0, aimY = 0;
  for (let tick = 0; tick < 60 * 12; tick++) {
    const me = m.actors.find((actor) => actor.player.id === m.selectedPlayerId)!, owner = m.owner(), c: Partial<MatchCommand> = { moveX: 1, moveY: Math.max(-1, Math.min(1, (middle - me.y) / 12)), sprint: true, aimX: 1 };
    if (m.homeScore) return 'goal';
    if (m.rule.phase !== 'playing') return m.rule.phase;
    if (owner && owner !== me) return owner.player.positionGroup === 'GK' ? 'keeper has it' : 'defender has it';
    const move = owner && way.startsWith('round') ? rounding.move(me) : null;
    if (move) Object.assign(c, { moveX: move.moveX, moveY: move.moveY });
    const gap = Math.hypot(m.pitch.length - me.x, middle - me.y);
    if (way === 'early' && gap < 17) Object.assign(c, { sprint: false, moveX: 0.5, moveY: 0 });
    if (way === 'early' && owner && !pressed && gap < 13) aimY = m.actors.find((actor) => actor.active && actor.player.positionGroup === 'GK')!.y > middle ? -0.85 : 0.85;
    if (aimY || (way === 'roundTap' && (pressed || move?.past))) Object.assign(c, { aimY, shoot: ++pressed <= (aimY ? 28 : 5) });
    m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...c });
  }
  return 'nothing';
}

for (const difficulty of ['easy', 'normal', 'hard'] as const) for (const way of WAYS) {
  const ends = new Map<string, number>();
  for (let seed = 1; seed <= tries; seed++) { const end = play(way, difficulty, seed); ends.set(end, (ends.get(end) ?? 0) + 1); }
  const others = [...ends].filter(([end]) => end !== 'goal').sort((a, b) => b[1] - a[1]);
  console.log(`${difficulty.padEnd(8)}${way.padEnd(10)}goals ${ends.get('goal') ?? 0} of ${tries}${others.map(([end, count]) => `, ${end} ${count}`).join('')}`);
}
