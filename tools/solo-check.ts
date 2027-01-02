import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { ArcadeMatch, MATCH_TICK } from '../src/app/core/services/arcade-match';
import { createPracticeTeams } from '../src/app/core/football/practice';
import { smallSidedTeam } from '../src/app/core/football/small-sided';
import { EMPTY_MATCH_COMMAND, MatchCommand } from '../src/app/models/match.model';
import { Tactics } from '../src/app/models/tactics.model';
import { GoalWatch } from './goal-kinds';
import { RoundKeeper } from './round-keeper';

/**
 * Plays whole matches with very simple human players and reports what each way of playing earns. No single trick may win every match:
 * running alone at a full sprint and shooting with full power has to stay a gamble, and patient play has to be worth something.
 * Nor may anybody keep the ball by simply running round, standing still or only shielding it: the styles with `keep` never go for goal, and what
 * counts is how long they hold it, on average and at the longest. Those with `place` first take it to the touchline or into a corner, where he is
 * hardest to get at, and are timed from there on. `circle` and `wide` run round in circles, the second one in one that leads right across a side's half;
 * `jog` and `jogTight` do the same without sprinting.
 * `round` sprints at goal, goes round the keeper as soon as he comes and walks the ball in; `roundTap` does the same and taps it in once he is past,
 * `roundPass` first passes his way to the goal like `patient` and then goes as `round` does. What counts there is how often he gets at the keeper and scores from it.
 * Since a keeper can take the ball off a man's feet they have the same limits as the other runners: see ROUND_LIMITED.
 * node tmp/solo-check.mjs [matches per cell, more for the runners in the cage] [normal,hard,small,easy] [run,far,patient,round,roundTap,roundPass,circle,wide,jog,jogTight,zigzag,stand,shield,line,lineShield,corner,ownCorner]
 * A cell can name the pressing of the opponents: normal:low, hard:gegenpress. Without a list of styles it only plays the two that stand.
 */
interface Style { shootAt: number; hold: number; sprint: boolean; passEvery?: number; keep?: (tick: number) => [x: number, y: number]; shield?: boolean; round?: 'walk' | 'tap'; /** From here on he runs (m from the goal line, full pitch). */ from?: number;
  /** Where he takes the ball first, in the direction of attack. */
  place?: (x: number, y: number, length: number, width: number) => [x: number, y: number] }
const STYLES: Record<string, Style> = {
  run: { shootAt: 17, hold: 50, sprint: true },
  far: { shootAt: 26, hold: 54, sprint: true },
  patient: { shootAt: 15, hold: 20, sprint: false, passEvery: 45 },
  round: { shootAt: 0, hold: 0, sprint: true, round: 'walk' },
  roundTap: { shootAt: 0, hold: 5, sprint: true, round: 'tap' },
  roundPass: { shootAt: 0, hold: 0, sprint: true, passEvery: 45, round: 'walk', from: 32 },
  circle: { shootAt: 0, hold: 0, sprint: true, keep: (tick) => [Math.cos(tick / 45), Math.sin(tick / 45)] },
  wide: { shootAt: 0, hold: 0, sprint: true, keep: (tick) => [Math.cos(tick / 70), Math.sin(tick / 70)] },
  jog: { shootAt: 0, hold: 0, sprint: false, keep: (tick) => [Math.cos(tick / 90), Math.sin(tick / 90)] },
  jogTight: { shootAt: 0, hold: 0, sprint: false, keep: (tick) => [Math.cos(tick / 60), Math.sin(tick / 60)] },
  zigzag: { shootAt: 0, hold: 0, sprint: true, keep: (tick) => [0.5, tick % 80 < 40 ? 1 : -1] },
  stand: { shootAt: 0, hold: 0, sprint: false, keep: () => [0, 0] },
  shield: { shootAt: 0, hold: 0, sprint: false, keep: () => [0, 0], shield: true },
  line: { shootAt: 0, hold: 0, sprint: false, keep: () => [0, 0], place: (x, y, _, width) => [x, y > width / 2 ? width - 1.2 : 1.2] },
  lineShield: { shootAt: 0, hold: 0, sprint: false, keep: () => [0, 0], shield: true, place: (x, y, _, width) => [x, y > width / 2 ? width - 1.2 : 1.2] },
  corner: { shootAt: 0, hold: 0, sprint: false, keep: () => [0, 0], shield: true, place: (_, y, length, width) => [length - 1.5, y > width / 2 ? width - 1.5 : 1.5] },
  ownCorner: { shootAt: 0, hold: 0, sprint: false, keep: () => [0, 0], shield: true, place: (_, y, __, width) => [1.5, y > width / 2 ? width - 1.5 : 1.5] },
};
const CIRCLING = ['circle', 'wide', 'jog', 'jogTight'], STANDING = ['stand', 'shield', 'line', 'lineShield', 'corner', 'ownCorner'], ANYWHERE = STANDING.slice(0, 2);
/** Most goals a match the running styles may average before the check fails: a beginner may win clearly, but not by running alone every time. */
const LIMIT = 5, EASY_LIMIT = 6;
/** In the cage they earn 2.4 to 3.8, and there only the patient style concedes much: so they may not win by more than this on average either. */
const CAGE_LIMIT = 4, CAGE_MARGIN = 3;
/** Whether the same limits hold for those who go round the keeper. */
const ROUND_LIMITED = true;
/** Matches for the running styles in the cage at least: they score most there, and a dozen matches swing by more than a goal either way. */
const CAGE_MATCHES = 100;
/** Longest average spell on the ball (s) of a man who only wants to keep it. */
const KEEP_LIMIT = 8;
/** A man who only stands there with the ball is to lose it within this time (s): all but this share of the spells (%), and on the full pitch none beyond the last limit (s). */
const STAND_LIMIT = 12, LATE_LIMIT = 1, LONGEST_LIMIT = 30;
/** The same share for those who run round in circles. The aim is 1 % as well; a dozen matches are too few to tell 1 from 2. */
const CIRCLE_LATE_LIMIT = 2;

interface Result { scored: number; carried: number; alone: number; duels: number; won: number; aloneShots: number; conceded: number; shots: number; onTarget: number; xG: number; runs: number; fouls: number; tackles: number; held: number; longest: number; late: number }

function play(style: string, cell: string, index: number): Result {
  const s = STYLES[style], [level, pressing] = cell.split(':'), small = level === 'small';
  let { home, away } = createPracticeTeams();
  if (pressing) (index % 2 ? home : away).tactics.pressing = pressing as Tactics['pressing'];
  if (small) { home = smallSidedTeam(home); away = smallSidedTeam(away); }
  const m = new ArcadeMatch(home, away, {
    mode: 'play', controllerMode: 'human', seed: 7000 + index, fixtureId: 'solo', controlledTeamId: index % 2 ? away.id : home.id, halfMinutes: 3,
    smallSided: small, difficulty: level === 'hard' || level === 'easy' ? level : 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard',
    camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true },
  });
  const length = m.pitch.length, middle = m.pitch.width / 2, scale = length / 105, clamp = (v: number) => Math.max(-1, Math.min(1, v));
  const watch = new GoalWatch(m), rounding = new RoundKeeper(m);
  let won = 0, score = 0;
  let mode = '', held = 0, wait = 0, corner = 0, runs = 0, onBall = 0, spell = 0, longest = 0, late = 0, had = false, there = false;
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
      const [toX, toY] = s.place?.(direction > 0 ? me.x : length - me.x, me.y, length, m.pitch.width) ?? [], goX = (toX ?? 0) - (direction > 0 ? me.x : length - me.x), goY = (toY ?? 0) - me.y;
      const going = !!s.place && Math.hypot(goX, goY) > 1.2, arrived = !going || (had && there);
      if (arrived) {
        if (!had || !there) { runs++; spell = 0; }
        onBall++;
        spell++;
      }
      there = arrived;
      // With the ball in his hands a keeper is nobody's to tackle.
      if (arrived && m.football.keeperHold?.id !== me.player.id) longest = Math.max(longest, spell);
      if (arrived && spell === STAND_LIMIT * 60) late++;
      const left = direction > 0 ? length - me.x : me.x, home = clamp((middle - me.y) / 12);
      Object.assign(c, { moveX: 1, moveY: left < 40 * scale ? home * 0.8 : home * 0.2, sprint: s.sprint && left < (s.from ?? 200) * scale });
      if (s.keep) { const [x, y] = s.keep(m.tick); Object.assign(c, { moveX: x, moveY: y, jockey: !!s.shield }); }
      if (going) Object.assign(c, { moveX: clamp(goX), moveY: clamp(goY), sprint: true, jockey: false });
      const inFront = s.keep ? undefined : m.actors.find((actor) => actor.active && actor.side !== me.side && Math.hypot(actor.x - me.x, actor.y - me.y) < 5 && (actor.x - me.x) * direction > 0);
      if (inFront && !mode) c.moveY = me.y > inFront.y ? 0.9 : -0.9;
      const past = s.round && rounding.move(me);
      if (past) {
        Object.assign(c, { moveX: past.moveX, moveY: past.moveY });
        if (past.past && s.round === 'tap' && !mode) { mode = 'shoot'; held = 0; corner = 0; }
      }
      if (!mode && Math.hypot(left, me.y - middle) < s.shootAt * scale) {
        const keeper = m.actors.find((actor) => actor.active && actor.side !== me.side && actor.player.positionGroup === 'GK');
        mode = 'shoot'; held = 0; corner = keeper && keeper.y > middle ? -0.8 : 0.8;
      } else if (!mode && s.passEvery && wait <= 0 && left > (s.from ?? 0) * scale) { mode = 'pass'; held = 0; corner = home * 0.4; }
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
    if (!mine) rounding.lost();
    had = mine;
    watch.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...c });
    const now = m.controlledSide === 'home' ? m.homeScore : m.awayScore;
    // A goal within three seconds of being alone with him is one he has beaten him for.
    if (now > score && m.tick - rounding.metAt < 180) { won++; rounding.metAt = -1000; }
    score = now;
  }
  const home1 = m.controlledSide === 'home', own = m.stats(m.controlledSide), other = m.stats(home1 ? 'away' : 'home');
  const goals = watch.goals.filter((goal) => goal.side === m.controlledSide && !goal.ownGoal);
  return { duels: rounding.duels, won, carried: goals.filter((goal) => goal.carried).length, alone: goals.filter((goal) => goal.alone).length, aloneShots: watch.shots.filter((shot) => shot.side === m.controlledSide && shot.alone).length, scored: home1 ? m.homeScore : m.awayScore, conceded: home1 ? m.awayScore : m.homeScore, shots: own.shots, onTarget: own.shotsOnTarget, xG: own.xG, runs, fouls: other.fouls, tackles: other.tacklesWon, held: onBall / 60, longest: longest / 60, late };
}

if (!isMainThread) parentPort!.on('message', (job: [string, string, number]) => parentPort!.postMessage(play(...job)));
else {
  const count = Math.max(2, Number(process.argv[2]) || 12), cells = (process.argv[3] ?? 'normal,hard,small,easy,normal:low,normal:high').split(',');
  const stylesOf = (cell: string) => process.argv[4]?.split(',') ?? (cell.includes(':') ? ANYWHERE : Object.keys(STYLES));
  const matchesOf = (cell: string, style: string) => /^small/.test(cell) && STYLES[style].sprint && (STYLES[style].shootAt || STYLES[style].round) ? Math.max(count, CAGE_MATCHES) : count;
  const jobs = cells.flatMap((cell) => stylesOf(cell).flatMap((style) => Array.from({ length: matchesOf(cell, style) }, (_, index): [string, string, number] => [style, cell, index])));
  const results = new Map<string, Result[]>();
  let next = 0, failed = false;
  await Promise.all(Array.from({ length: Math.min(jobs.length, availableParallelism(), 8) }, () => new Promise<void>((resolve, reject) => {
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
  for (const cell of cells) for (const style of stylesOf(cell)) {
    const rows = results.get(`${cell} ${style}`)!, mean = (key: keyof Result) => rows.reduce((sum, row) => sum + row[key], 0) / rows.length;
    const error = (of: (row: Result) => number, middle: number) => Math.sqrt(rows.reduce((sum, row) => sum + (of(row) - middle) ** 2, 0) / (rows.length - 1) / rows.length);
    const margin = mean('scored') - mean('conceded'), spread = error((row) => row.scored, mean('scored')), cage = /^small/.test(cell);
    const tooGood = STYLES[style].sprint && (ROUND_LIMITED || !STYLES[style].round) && (mean('scored') - spread > (/^easy/.test(cell) ? EASY_LIMIT : cage ? CAGE_LIMIT : LIMIT)
      || (cage && margin - error((row) => row.scored - row.conceded, margin) > CAGE_MARGIN));
    const spell = mean('held') / Math.max(1, mean('runs')), longest = Math.max(...rows.map((row) => row.longest)), late = mean('late') / Math.max(1, mean('runs')) * 100;
    // An easy opponent may leave a beginner in peace for a while: there only the average counts. In the cage a side can have everybody but the keeper sent off, and then nobody
    // is left to take the ball: there a single long spell says nothing.
    const tooLong = !!STYLES[style].keep && (spell > KEEP_LIMIT || (!/^easy/.test(cell) && ((CIRCLING.includes(style) && late > CIRCLE_LATE_LIMIT)
      || (STANDING.includes(style) && (late > LATE_LIMIT || (!/^small/.test(cell) && longest > LONGEST_LIMIT))))));
    failed ||= tooGood || tooLong;
    console.log(`${cell.padEnd(18)}${style.padEnd(11)}goals ${mean('scored').toFixed(2)}±${spread.toFixed(2)} : ${mean('conceded').toFixed(2)} (${margin < 0 ? '' : '+'}${margin.toFixed(2)})  shots ${mean('shots').toFixed(1)}  on target ${mean('onTarget').toFixed(1)}`
      + `  xG ${mean('xG').toFixed(2)}${STYLES[style].keep ? '' : `  only the keeper left: shots ${mean('aloneShots').toFixed(2)}, goals ${mean('alone').toFixed(2)}  walked in ${mean('carried').toFixed(2)}`}${STYLES[style].round ? `  duels with the keeper ${mean('duels').toFixed(2)}, goals from them ${mean('won').toFixed(2)}` : ''}  on the ball ${mean('runs').toFixed(1)}  tackled ${mean('tackles').toFixed(2)}  fouled ${mean('fouls').toFixed(2)}  spell ${spell.toFixed(2)} s, longest ${longest.toFixed(1)} s, ${late.toFixed(1)} % over ${STAND_LIMIT} s${tooGood ? '  TOO GOOD' : tooLong ? '  TOO LONG' : ''}`);
  }
  process.exit(failed ? 1 : 0);
}
