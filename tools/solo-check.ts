import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { ArcadeMatch, MATCH_TICK } from '../src/app/core/services/arcade-match';
import { createPracticeTeams } from '../src/app/core/football/practice';
import { smallSidedTeam } from '../src/app/core/football/small-sided';
import { EMPTY_MATCH_COMMAND, MatchCommand } from '../src/app/models/match.model';

/**
 * Plays whole matches with three very simple human players and reports what each way of playing earns. No single trick may win every match:
 * running alone at a full sprint and shooting with full power has to stay a gamble, and patient play has to be worth something.
 * Nor may anybody keep the ball by simply running round: the last two styles never go for goal, and what counts is how long they hold it.
 * node tmp/solo-check.mjs [matches per cell] [normal,hard,small,easy] [run,far,patient,circle,zigzag]
 */
interface Style { shootAt: number; hold: number; sprint: boolean; passEvery?: number; keep?: (tick: number) => [x: number, y: number] }
const STYLES: Record<string, Style> = {
  run: { shootAt: 17, hold: 50, sprint: true },
  far: { shootAt: 26, hold: 54, sprint: true },
  patient: { shootAt: 15, hold: 20, sprint: false, passEvery: 45 },
  circle: { shootAt: 0, hold: 0, sprint: true, keep: (tick) => [Math.cos(tick / 45), Math.sin(tick / 45)] },
  zigzag: { shootAt: 0, hold: 0, sprint: true, keep: (tick) => [0.5, tick % 80 < 40 ? 1 : -1] },
};
/** Most goals a match the running styles may average before the check fails. */
const LIMIT = 5;
/** Longest average spell on the ball (s) of a man who only wants to keep it, on the full pitch. */
const KEEP_LIMIT = 8;

interface Result { scored: number; conceded: number; shots: number; onTarget: number; xG: number; runs: number; fouls: number; tackles: number; held: number }

function play(style: string, cell: string, index: number): Result {
  const s = STYLES[style], small = cell === 'small';
  let { home, away } = createPracticeTeams();
  if (small) { home = smallSidedTeam(home); away = smallSidedTeam(away); }
  const m = new ArcadeMatch(home, away, {
    mode: 'play', controllerMode: 'human', seed: 7000 + index, fixtureId: 'solo', controlledTeamId: index % 2 ? away.id : home.id, halfMinutes: 3,
    difficulty: cell === 'hard' || cell === 'easy' ? cell : 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard',
    camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true },
  });
  const length = m.pitch.length, middle = m.pitch.width / 2, scale = length / 105, clamp = (v: number) => Math.max(-1, Math.min(1, v));
  let mode = '', held = 0, wait = 0, corner = 0, runs = 0, onBall = 0, had = false;
  for (let guard = 0; !m.finished && guard < 60_000; guard++) {
    if (m.phase === 'halftime') { m.resumeSecondHalf(); continue; }
    if (m.phase === 'goalReplay') { m.endReplay(); continue; }
    const c: Partial<MatchCommand> = {};
    const me = m.actors.find((actor) => actor.player.id === m.selectedPlayerId)!, direction = m.attackDirection(m.controlledSide);
    const owner = m.owner(), mine = owner === me;
    wait--;
    if (m.rule.phase !== 'playing' && m.rule.phase !== 'advantage') {
      Object.assign(c, { pass: m.tick % 40 < 12, shoot: m.rule.phase === 'penalty' && m.tick % 60 < 30, aimX: 1, aimY: m.rule.phase === 'penalty' ? 0.8 : 0 });
      mode = '';
    } else if (mine) {
      if (!had) runs++;
      onBall++;
      const left = direction > 0 ? length - me.x : me.x, home = clamp((middle - me.y) / 12);
      Object.assign(c, { moveX: 1, moveY: left < 40 * scale ? home * 0.8 : home * 0.2, sprint: s.sprint });
      if (s.keep) { const [x, y] = s.keep(m.tick); Object.assign(c, { moveX: x, moveY: y }); }
      const inFront = s.keep ? undefined : m.actors.find((actor) => actor.active && actor.side !== me.side && Math.hypot(actor.x - me.x, actor.y - me.y) < 5 && (actor.x - me.x) * direction > 0);
      if (inFront && !mode) c.moveY = me.y > inFront.y ? 0.9 : -0.9;
      if (!mode && Math.hypot(left, me.y - middle) < s.shootAt * scale) {
        const keeper = m.actors.find((actor) => actor.active && actor.side !== me.side && actor.player.positionGroup === 'GK');
        mode = 'shoot'; held = 0; corner = keeper && keeper.y > middle ? -0.8 : 0.8;
      } else if (!mode && s.passEvery && wait <= 0) { mode = 'pass'; held = 0; corner = home * 0.4; }
      if (mode) {
        Object.assign(c, { aimX: 1, aimY: corner });
        if (mode === 'shoot' && !s.sprint) c.moveX = 0.4;
        if (++held <= (mode === 'shoot' ? s.hold : 10)) c[mode as 'shoot' | 'pass'] = true;
        else { mode = ''; wait = s.passEvery ?? 40; }
      }
    } else {
      // Without the ball: straight to it, and a foot in when he is there.
      const dx = (m.ball.x + m.ball.vx * 0.3 - me.x) * direction, dy = m.ball.y + m.ball.vy * 0.3 - me.y, gap = Math.hypot(dx, dy) || 1;
      Object.assign(c, { moveX: dx / gap, moveY: dy / gap, sprint: gap > 3, pass: !!owner && owner.side !== me.side && gap < 1.5 && m.tick % 24 < 3 });
      mode = '';
    }
    had = mine;
    m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...c });
  }
  const home1 = m.controlledSide === 'home', own = m.stats(m.controlledSide), other = m.stats(home1 ? 'away' : 'home');
  return { scored: home1 ? m.homeScore : m.awayScore, conceded: home1 ? m.awayScore : m.homeScore, shots: own.shots, onTarget: own.shotsOnTarget, xG: own.xG, runs, fouls: other.fouls, tackles: other.tacklesWon, held: onBall / 60 };
}

if (!isMainThread) parentPort!.on('message', (job: [string, string, number]) => parentPort!.postMessage(play(...job)));
else {
  const count = Math.max(2, Number(process.argv[2]) || 12), cells = (process.argv[3] ?? 'normal,hard,small').split(','), styles = (process.argv[4] ?? 'run,far,patient,circle,zigzag').split(',');
  const jobs = cells.flatMap((cell) => styles.flatMap((style) => Array.from({ length: count }, (_, index): [string, string, number] => [style, cell, index])));
  const results = new Map<string, Result[]>();
  let next = 0, failed = false;
  await Promise.all(Array.from({ length: Math.min(jobs.length, availableParallelism()) }, () => new Promise<void>((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url));
    let job = jobs[next++];
    worker.on('error', reject);
    worker.on('message', (result: Result) => {
      const key = `${job[1]} ${job[0]}`;
      results.set(key, [...(results.get(key) ?? []), result]);
      if (next >= jobs.length) { void worker.terminate(); resolve(); return; }
      worker.postMessage(job = jobs[next++]);
    });
    worker.postMessage(job);
  })));
  for (const cell of cells) for (const style of styles) {
    const rows = results.get(`${cell} ${style}`)!, mean = (key: keyof Result) => rows.reduce((sum, row) => sum + row[key], 0) / rows.length;
    const spread = Math.sqrt(rows.reduce((sum, row) => sum + (row.scored - mean('scored')) ** 2, 0) / (rows.length - 1) / rows.length);
    const tooGood = STYLES[style].sprint && mean('scored') - spread > LIMIT;
    const spell = mean('held') / Math.max(1, mean('runs')), tooLong = !!STYLES[style].keep && cell !== 'small' && cell !== 'easy' && spell > KEEP_LIMIT;
    failed ||= tooGood || tooLong;
    console.log(`${cell.padEnd(7)}${style.padEnd(8)} goals ${mean('scored').toFixed(2)}±${spread.toFixed(2)} : ${mean('conceded').toFixed(2)}  shots ${mean('shots').toFixed(1)}  on target ${mean('onTarget').toFixed(1)}`
      + `  xG ${mean('xG').toFixed(2)}  on the ball ${mean('runs').toFixed(1)}  tackled ${mean('tackles').toFixed(2)}  fouled ${mean('fouls').toFixed(2)}  spell ${spell.toFixed(2)} s${tooGood ? '  TOO GOOD' : tooLong ? '  TOO LONG' : ''}`);
  }
  process.exit(failed ? 1 : 0);
}
