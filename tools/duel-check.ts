import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { createPracticeTeams } from '../src/app/core/football/practice';
import { setupScenario } from '../src/app/core/football/scenario';
import { ArcadeMatch, MATCH_TICK } from '../src/app/core/services/arcade-match';
import { Difficulty } from '../src/app/models/game.model';
import { EMPTY_MATCH_COMMAND, MatchCommand } from '../src/app/models/match.model';
import { ANSWERS, Answer, BLIND, BlindPlayer, DuelPlayer } from './duel-player';
import { RoundKeeper } from './round-keeper';

/**
 * One man with the ball 27 m from goal, only the keeper in front of him and a defender 16 m behind. How often is it a goal when he
 *   straight   sprints at the middle of the goal and never does anything else
 *   round      goes round the keeper and walks it in
 *   roundTap   goes round him and taps it in
 *   early      slows down and shoots from 13 m, like the good player of the challenges, into the corner the keeper leaves open
 * then the answers of duel-player.ts, and its blind recipes (with the distance in the name). `computer` is the same way for a carrier of the computer, a dribbler and a finisher in turn, against a keeper who acts alone.
 * Limits (exit code 1): whoever does nothing or only goes round scores at most `NOTHING`, every other way at most `MOST` with the penalties it wins, and every answer at least `LEAST`.
 * esbuild tools/duel-check.ts --bundle --platform=node --format=esm --outfile=tmp/duel-check.mjs && node tmp/duel-check.mjs [tries]
 */
const WAYS: readonly string[] = ['straight', 'round', 'roundTap', 'early', ...ANSWERS, ...BLIND.map((recipe) => recipe.name), 'computer'], tries = Math.max(1, Number(process.argv[2]) || 200);
const NOTHING = 0.15, MOST = 0.65, LEAST = 0.25;

/** What the keeper had done before the goals of one way, and how all his duels of it ended. */
const scored = new Map<string, number>(), duels = new Map<string, number>();
const count = (into: Map<string, number>, what: string) => into.set(what, (into.get(what) ?? 0) + 1);

function play(way: string, difficulty: Difficulty, seed: number): string {
  if (way === 'computer') return playComputer(difficulty, seed);
  const { home, away } = createPracticeTeams();
  const m = new ArcadeMatch(home, away, {
    mode: 'play', controllerMode: 'human', seed, controlledTeamId: home.id, halfMinutes: 3, difficulty, assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard',
    camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true },
  });
  const middle = m.pitch.width / 2, y = middle + (seed * 8) % 21 - 10, rounding = new RoundKeeper(m), recipe = BLIND.find(({ name }) => name === way);
  const player = recipe ? new BlindPlayer(m, recipe, seed) : (ANSWERS as readonly string[]).includes(way) ? new DuelPlayer(m, way as Answer, seed) : null;
  setupScenario(m, { home: [{ index: 9, x: 78, y }], away: [{ index: 0, x: 103.8, y: middle }, { index: 2, x: 62, y: middle }], ball: { x: 78.6, y, owner: { side: 'home', index: 9 } } });
  let pressed = 0, aimY = 0;
  for (let tick = 0; tick < 60 * 12; tick++) {
    const me = m.actors.find((actor) => actor.player.id === m.selectedPlayerId)!, owner = m.owner(), c: Partial<MatchCommand> = { moveX: 1, moveY: Math.max(-1, Math.min(1, (middle - me.y) / 12)), sprint: true, aimX: 1 };
    if (m.homeScore) { count(scored, m.football.lastKeeperDuel?.outcome ?? 'never went'); return 'goal'; }
    if (m.rule.phase !== 'playing') return m.rule.phase;
    if (owner && owner !== me) return owner.player.positionGroup === 'GK' ? 'keeper has it' : 'defender has it';
    if (player && owner) Object.assign(c, player.move(me));
    const move = owner && way.startsWith('round') ? rounding.move(me) : null;
    if (move) Object.assign(c, { moveX: move.moveX, moveY: move.moveY });
    const gap = Math.hypot(m.pitch.length - me.x, middle - me.y);
    if (way === 'early' && gap < 17) Object.assign(c, { sprint: false, moveX: 0.5, moveY: 0 });
    if (way === 'early' && owner && !pressed && gap < 13) aimY = m.actors.find((actor) => actor.active && actor.player.positionGroup === 'GK')!.y > middle ? -0.85 : 0.85;
    if (aimY || (way === 'roundTap' && (pressed || move?.past))) Object.assign(c, { aimY, shoot: ++pressed <= (aimY ? 28 : 5) });
    m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...c });
    if (m.football.lastKeeperDuel?.tick === m.tick) count(duels, `${m.football.lastKeeperDuel.kind} ${m.football.lastKeeperDuel.outcome}`);
  }
  return 'nothing';
}

/** The mirrored picture from 25 m: the computer attacks at this level, and the keeper of the other side stands at it too. */
function playComputer(difficulty: Difficulty, seed: number): string {
  const { home, away } = createPracticeTeams();
  const m = new ArcadeMatch(home, away, {
    mode: 'play', controllerMode: 'human', seed, controlledTeamId: home.id, halfMinutes: 3, difficulty, teammateAi: difficulty, assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard',
    camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true },
  });
  const middle = m.pitch.width / 2, y = middle + (seed * 8) % 21 - 10;
  Object.assign(m.actors.filter((actor) => actor.side === 'away')[9].player, { personality: seed % 2 ? 'flair' : 'driven' });
  setupScenario(m, { home: [{ index: 0, x: 1.2, y: middle }, { index: 2, x: 43, y: middle }], away: [{ index: 9, x: 25, y }], ball: { x: 24.4, y, owner: { side: 'away', index: 9 } } });
  // He is on the run already, as he is when he breaks through.
  Object.assign(m.owner()!, { vx: -5, intentX: 0, intentY: middle });
  for (let tick = 0; tick < 60 * 12; tick++) {
    const owner = m.owner();
    if (m.awayScore) { count(scored, m.football.lastKeeperDuel?.outcome ?? 'never went'); return 'goal'; }
    if (m.rule.phase !== 'playing') return m.rule.phase;
    if (owner?.side === 'home') return owner.player.positionGroup === 'GK' ? 'keeper has it' : 'defender has it';
    m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard' });
    if (m.football.lastKeeperDuel?.tick === m.tick) count(duels, `${m.football.lastKeeperDuel.kind} ${m.football.lastKeeperDuel.outcome}`);
  }
  return 'nothing';
}

const list = (of: Map<string, number>) => [...of].map(([what, times]) => `${what} ${times}`).join(', ');
/** All tries of one way on one level: the line to print, and what is wrong with it. */
function measure(difficulty: Difficulty, way: string): { line: string; wrong: string } {
  const ends = new Map<string, number>();
  scored.clear();
  duels.clear();
  for (let seed = 1; seed <= tries; seed++) { count(ends, play(way, difficulty, seed)); }
  const goals = ends.get('goal') ?? 0, share = (goals + 0.75 * (ends.get('penalty') ?? 0)) / tries, others = [...ends].filter(([end]) => end !== 'goal').sort((a, b) => b[1] - a[1]);
  const idle = way === 'straight' || way.startsWith('round'), most = idle ? NOTHING : MOST;
  const wrong = way === 'computer' ? '' : share > most ? `at most ${most}` : (ANSWERS as readonly string[]).includes(way) && share < LEAST ? `at least ${LEAST}` : '';
  return { wrong, line: `${difficulty.padEnd(8)}${way.padEnd(10)}goals ${goals} of ${tries}${wrong && `  LIMIT: ${share.toFixed(2)}, must be ${wrong}`}${others.map(([end, times]) => `, ${end} ${times}`).join('')}  | before the goals: ${list(scored)}  | duels: ${list(duels)}` };
}

if (!isMainThread) parentPort!.on('message', ([difficulty, way]: [Difficulty, string]) => parentPort!.postMessage(measure(difficulty, way)));
else {
  const jobs = (['easy', 'normal', 'hard'] as const).flatMap((difficulty) => WAYS.map((way) => [difficulty, way] as const)), results: ReturnType<typeof measure>[] = [];
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(jobs.length, Math.max(1, availableParallelism() - 3)) }, () => new Promise<void>((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2) });
    let job = next++;
    worker.on('error', reject);
    worker.on('message', (result: ReturnType<typeof measure>) => {
      results[job] = result;
      if (next < jobs.length) worker.postMessage(jobs[job = next++]);
      else { void worker.terminate(); resolve(); }
    });
    worker.postMessage(jobs[job]);
  })));
  for (const { line } of results) console.log(line);
  const wrong = results.filter((result) => result.wrong).length;
  console.log(wrong ? `${wrong} limits missed` : 'all limits hold');
  process.exitCode = wrong ? 1 : 0;
}
