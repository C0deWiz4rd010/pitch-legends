import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { ArcadeMatch } from '../src/app/core/services/arcade-match';
import { createNewGame } from '../src/app/data/generators';
import { EMPTY_MATCH_COMMAND, MatchConfig } from '../src/app/models/match.model';
import { MATCH_TICK } from '../src/app/core/football/match-types';
import { Team } from '../src/app/models/team.model';
import { applyManagerPhilosophy } from '../src/app/data/generators';
import { smallSidedTeam } from '../src/app/core/football/small-sided';
import type { StyleName } from '../src/app/core/football/ai/style';
import { Difficulty } from '../src/app/models/game.model';
import { StyleSums, measureStyle, styleReport } from './balance-styles';
import { GOAL_KINDS, GoalWatch, countKinds } from './goal-kinds';

/**
 * node tmp/balance-check.mjs [matches] [--effects off]   the balance check: mirrored teams on the full pitch, with its limits.
 * It also counts shots and goals by kind (see goal-kinds.ts) and goals per corner and free kick; those have no limits.
 *
 * With one of these it only measures, for both sides apart, and has no limits but those of a full --styles run. The side in question plays home and away in turn:
 *   --difficulty easy|normal|hard   that level against a side that plays at the normal one, as in a match of the player's club
 *   --small                         five a side in the cage
 *   --gap [points]                  every attribute of one squad raised and of the other lowered by half of it (20)
 *   --styles [possession,counter]   each way of playing (all six) against its balanced double; with all of them the differences have limits
 * They can be combined. Matches: 300, with styles 240 for each of them.
 */
const option = (name: string): string | undefined => {
  const at = process.argv.findIndex((arg) => arg === `--${name}` || arg.startsWith(`--${name}=`));
  if (at < 0) return undefined;
  const inline = process.argv[at].split('=')[1], next = process.argv[at + 1];
  return inline ?? (next && !next.startsWith('--') && (name === 'gap' || !/^\d+$/.test(next)) ? next : '');
};
const LEVELS: Difficulty[] = ['easy', 'normal', 'hard'], STYLES: StyleName[] = ['balanced', 'possession', 'gegenpress', 'counter', 'low-block', 'wing-play'];
/** A typo must not print plausible figures under the wrong name. */
const wrong = [
  option('difficulty') !== undefined && !LEVELS.includes(option('difficulty') as Difficulty) && `--difficulty needs one of ${LEVELS.join(', ')}`,
  option('gap') && !/^\d+$/.test(option('gap')!) && '--gap needs a whole number of points',
  option('styles') && option('styles')!.split(',').some((style) => !STYLES.includes(style as StyleName)) && `--styles knows ${STYLES.join(', ')}`,
].filter(Boolean);
if (wrong.length) { console.error(wrong.join('\n')); process.exit(2); }
const numbers = process.argv.slice(2).filter((arg, index, all) => /^\d+$/.test(arg) && all[index - 1] !== '--gap').map(Number);
const measuring = ['difficulty', 'small', 'gap', 'styles'].some((name) => option(name) !== undefined);
// The npm script always passes 500 first; a number after that is meant.
const asked = numbers.length > 1 || numbers[0] !== 500 ? numbers.at(-1) : undefined;
const count = Math.max(1, measuring ? asked ?? (option('styles') === undefined ? 300 : 240) : numbers[0] || 500);
// Plain attributes, to compare with the effect pipeline.
const effects = option('effects') !== 'off';
const source = createNewGame({ managerName: 'Balance', clubName: 'Balance FC', seed: 20_260_809 });
const home = structuredClone(source.teams[0]);
const away = cloneAsOpponent(home);
const started = performance.now();

interface ShotGroup { attempts: number; goals: number; xG: number }
/** Sums over a block of matches; blocks add up to the same figures whichever thread played them. */
interface Totals { sums: Record<string, number>; kinds: Record<string, number>; shotBreakdown: Record<string, ShotGroup> }
type Job = { kind: 'matches'; from: number; to: number } | { kind: 'telemetry'; variant: Variant } | { kind: 'sides'; style: StyleName; from: number; to: number };
type Variant = 'low' | 'high' | 'narrow' | 'wide';

/** Plays a match just as `result()` does and watches how its goals come about. */
function watched(match: ArcadeMatch): GoalWatch {
  const watch = new GoalWatch(match);
  for (let guard = 0; !match.finished && guard < 150_000; guard++) {
    if (match.phase === 'halftime') match.resumeSecondHalf();
    if (match.phase === 'goalReplay') match.endReplay();
    watch.step(MATCH_TICK, EMPTY_MATCH_COMMAND);
  }
  return watch;
}

function playMatches(from: number, to: number, watching = true): Totals {
  let goals = 0, shots = 0, passAccuracy = 0, passAttempts = 0, passCompletions = 0, draws = 0, homeWins = 0;
  let onTarget = 0, saves = 0, xG = 0, offsides = 0, shotDistance = 0, recordedShots = 0, fouls = 0, tackles = 0;
  const shotBreakdown: Record<string, ShotGroup> = {}, watches: GoalWatch[] = [];
  const begin = performance.now();
  for (let index = from; index < to; index++) {
    const config: MatchConfig = {
      mode: 'instant', controllerMode: 'auto', seed: 90_000 + index, fixtureId: `balance-${index}`,
      controlledTeamId: home.id, halfMinutes: 3, difficulty: 'normal', assist: 'balanced',
      playerLockId: null, weather: 'clear', effects, inputDevice: 'ai',
      camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true },
    };
    const match = new ArcadeMatch(home, away, config);
    if (watching) watches.push(watched(match));
    const result = match.result();
    for (const shot of result.shots ?? []) {
      if (shot.distance === undefined || !shot.kind) continue;
      const range = shot.distance < 12 ? 'close' : shot.distance < 24 ? 'mid' : 'long';
      const group = shotBreakdown[`${shot.kind}/${range}`] ??= { attempts: 0, goals: 0, xG: 0 };
      group.attempts++;
      if (shot.goal) group.goals++;
      group.xG += shot.xG;
    }
    for (const event of result.events) if (event.type === 'shot' && typeof event.params?.['distance'] === 'number') { shotDistance += event.params['distance']; recordedShots++; }
    onTarget += result.homeStats.shotsOnTarget + result.awayStats.shotsOnTarget;
    saves += result.homeStats.saves + result.awayStats.saves;
    xG += result.homeStats.xG + result.awayStats.xG;
    offsides += result.homeStats.offsides + result.awayStats.offsides;
    goals += result.homeScore + result.awayScore;
    shots += result.homeStats.shots + result.awayStats.shots;
    passAccuracy += result.homeStats.passAccuracy + result.awayStats.passAccuracy;
    passAttempts += result.homeStats.passesAttempted + result.awayStats.passesAttempted;
    passCompletions += result.homeStats.passesCompleted + result.awayStats.passesCompleted;
    fouls += result.homeStats.fouls + result.awayStats.fouls;
    tackles += result.homeStats.tacklesWon + result.awayStats.tacklesWon;
    if (result.homeScore === result.awayScore) draws++;
    if (result.homeScore > result.awayScore) homeWins++;
  }
  const kinds = countKinds(watches), all = watches.flatMap((watch) => watch.goals), taken = (from: 'corner' | 'freeKick' | 'penalty') => watches.reduce((sum, watch) => sum + watch.taken[from], 0);
  return {
    kinds: {
      ...Object.fromEntries(GOAL_KINDS.flatMap((kind) => [[`${kind} shots`, kinds[kind].shots], [`${kind} goals`, kinds[kind].goals]])),
      ...watches.reduce<Record<string, number>>((sum, watch) => { for (const [what, times] of Object.entries(watch.duels)) sum[`duel ${what}`] = (sum[`duel ${what}`] ?? 0) + times; return sum; }, {}),
      corners: taken('corner'), freeKicks: taken('freeKick'), penalties: taken('penalty'), aloneShots: watches.reduce((sum, watch) => sum + watch.shots.filter((shot) => shot.alone).length, 0), aloneGoals: all.filter((goal) => goal.alone).length, carried: all.filter((goal) => goal.carried).length, ownGoals: all.filter((goal) => goal.ownGoal).length,
    },
    sums: { goals, shots, passAccuracy, passAttempts, passCompletions, draws, homeWins, onTarget, saves, xG, offsides, shotDistance, recordedShots, fouls, tackles, matchMs: performance.now() - begin },
    shotBreakdown,
  };
}

// Tactic telemetry: the sliders must visibly move the team. Same squad, the home side changes one slider; the figures are
// sampled every half second over a few short matches. High pressing must close the ball carrier down sooner and push the
// team up the pitch, a wide set-up must spread the team across the pitch.
const telemetryMatches = Math.min(count, 12);
interface Telemetry { depth: number; pressGap: number; spread: number; samples: number }
function measure(change: (team: Team) => void): Telemetry {
  const side = structuredClone(home);
  change(side);
  const total: Telemetry = { depth: 0, pressGap: 0, spread: 0, samples: 0 };
  let pressSamples = 0;
  for (let index = 0; index < telemetryMatches; index++) {
    const config: MatchConfig = {
      mode: 'instant', controllerMode: 'auto', seed: 70_000 + index, fixtureId: `telemetry-${index}`,
      controlledTeamId: side.id, halfMinutes: 3, difficulty: 'normal', assist: 'balanced',
      playerLockId: null, weather: 'clear', effects, inputDevice: 'ai',
      camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true },
    };
    const match = new ArcadeMatch(side, away, config);
    let tick = 0;
    while (!match.finished && tick < 20_000) {
      if (match.phase === 'halftime') match.resumeSecondHalf();
      if (match.phase === 'goalReplay') match.endReplay();
      match.step(MATCH_TICK, EMPTY_MATCH_COMMAND);
      if (++tick % 30 !== 0) continue;
      const direction = match.attackDirection('home');
      const outfield = match.actors.filter((actor) => actor.active && actor.side === 'home' && actor.player.positionGroup !== 'GK');
      if (!outfield.length) continue;
      total.depth += outfield.reduce((sum, actor) => sum + (direction > 0 ? actor.x : 105 - actor.x), 0) / outfield.length;
      const ys = outfield.map((actor) => actor.y);
      const meanY = ys.reduce((sum, y) => sum + y, 0) / ys.length;
      total.spread += Math.sqrt(ys.reduce((sum, y) => sum + (y - meanY) ** 2, 0) / ys.length);
      total.samples++;
      const owner = match.actors.find((actor) => actor.player.id === match.ball.ownerId);
      if (owner && owner.side === 'away') {
        total.pressGap += Math.min(...outfield.map((actor) => Math.hypot(actor.x - owner.x, actor.y - owner.y)));
        pressSamples++;
      }
    }
  }
  return { depth: total.depth / Math.max(1, total.samples), spread: total.spread / Math.max(1, total.samples), pressGap: total.pressGap / Math.max(1, pressSamples), samples: total.samples };
}
const VARIANTS: Record<Variant, (team: Team) => void> = {
  low: (team) => { team.tactics.pressing = 'low'; team.tactics.defensiveLine = 'deep'; },
  high: (team) => { team.tactics.pressing = 'gegenpress'; team.tactics.defensiveLine = 'high'; },
  narrow: (team) => { team.tactics.width = 'narrow'; },
  wide: (team) => { team.tactics.width = 'wide'; },
};

/** The two sides of a measuring run: the one with the level, the better squad or the style, and the other. */
type Sides = [StyleSums, StyleSums];
function playSides(style: StyleName, from: number, to: number): Sides {
  const difficulty = (option('difficulty') ?? 'normal') as Difficulty, gap = option('gap') === undefined ? 0 : Number(option('gap') || 20), smallSided = option('small') !== undefined;
  const squad = (team: Team, points: number, way: StyleName): Team => {
    const side = smallSided ? smallSidedTeam(team) : structuredClone(team);
    if (way === 'wing-play') {
      side.tactics.width = 'wide';
      for (const slot of side.formation.slots) if (['LW', 'RW'].includes(slot.position)) slot.roleId = 'w';
    } else applyManagerPhilosophy(side, way);
    if (points) for (const { attributes } of side.players) for (const key of Object.keys(attributes) as (keyof typeof attributes)[]) attributes[key] = Math.min(99, Math.max(1, attributes[key] + points));
    return side;
  };
  const parts: Sides[] = [];
  for (let index = from; index < to; index++) {
    const first = index % 2 === 0;
    const one = squad(first ? home : away, gap / 2, style), other = squad(first ? away : home, -gap / 2, 'balanced');
    const result = measureStyle(first ? one : other, first ? other : one, {
      mode: 'instant', controllerMode: 'auto', seed: 90_000 + index, fixtureId: `sides-${index}`, controlledTeamId: other.id, halfMinutes: 3, difficulty, assist: 'balanced',
      playerLockId: null, weather: 'clear', effects, smallSided, inputDevice: 'ai', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true },
    });
    parts.push(first ? [result.home, result.away] : [result.away, result.home]);
  }
  return addSides(parts);
}
function addSides(parts: Sides[]): Sides {
  const add = (all: StyleSums[]) => all.reduce((sum, part) => Object.fromEntries(Object.entries(sum).map(([key, value]) => [key, value + part[key as keyof StyleSums]])) as StyleSums);
  return [add(parts.map(([one]) => one)), add(parts.map(([, other]) => other))];
}

type Outcome = Totals | Telemetry | Sides;
const runJob = (job: Job): Outcome => job.kind === 'matches' ? playMatches(job.from, job.to) : job.kind === 'sides' ? playSides(job.style, job.from, job.to) : measure(VARIANTS[job.variant]);

if (!isMainThread) {
  parentPort!.on('message', (job: Job) => parentPort!.postMessage(runJob(job)));
} else await (measuring ? sidesMain() : main());

/** Every match is seeded on its own, so the blocks can run on several cores without changing a single result. */
async function runJobs(jobs: Job[]): Promise<Outcome[]> {
  const results: Outcome[] = new Array(jobs.length);
  let next = 0;
  const threads = Math.min(jobs.length, 8, Math.max(1, availableParallelism() - 3));
  await Promise.all(Array.from({ length: threads }, () => new Promise<void>((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2) });
    let current = -1;
    const advance = () => {
      if (next >= jobs.length) { void worker.terminate(); resolve(); return; }
      current = next++;
      worker.postMessage(jobs[current]);
    };
    worker.on('message', (result: Outcome) => { results[current] = result; advance(); });
    worker.on('error', reject);
    advance();
  })));
  return results;
}

async function sidesMain(): Promise<void> {
  const chosen = option('styles');
  const styles = chosen === undefined ? STYLES.slice(0, 1) : chosen ? chosen.split(',') as StyleName[] : STYLES, block = 5, jobs: (Job & { kind: 'sides' })[] = [];
  for (const style of styles) for (let from = 0; from < count; from += block) jobs.push({ kind: 'sides', style, from, to: Math.min(count, from + block) });
  const results = await runJobs(jobs) as Sides[];
  const report: Record<string, unknown> = {};
  for (const style of styles) {
    const [one, other] = addSides(results.filter((_, index) => jobs[index].style === style));
    report[style] = { averageGoals: round((one.goals + other.goals) / count), side: styleReport(one), other: styleReport(other) };
  }
  console.log(`${count} matches each, ${process.argv.slice(2).filter((arg) => !/^\d+$/.test(arg) || arg === option('gap')).join(' ')}, ${Math.round((performance.now() - started) / 1000)} s`);
  // One row for each figure, one pair of columns (the side in question / the other) for each style.
  const rows = Object.keys(styleReport(results[0][0])) as (keyof ReturnType<typeof styleReport>)[];
  const cell = (style: string, row: typeof rows[number]) => { const { side, other } = report[style] as { side: Record<string, unknown>; other: Record<string, unknown> }; return `${[side[row]].flat().join(' ')} | ${[other[row]].flat().join(' ')}`; };
  console.log(['average goals'.padEnd(20), ...styles.map((style) => `${style} ${(report[style] as { averageGoals: number }).averageGoals}`.padEnd(38))].join(''));
  for (const row of rows) console.log([row.padEnd(20), ...styles.map((style) => cell(style, row).padEnd(38))].join(''));
  // With another level, unequal squads or in the cage the styles do not have to look like this.
  if (chosen === '' && ['difficulty', 'gap', 'small'].every((name) => option(name) === undefined)) complain(styleFailures((style) => (report[style] as { side: ReturnType<typeof styleReport>; averageGoals: number })));
}

/** How the ways of playing have to differ from each other; no way of playing may be hopeless or unbeatable with equal squads. */
function styleFailures(of: (style: StyleName) => { side: ReturnType<typeof styleReport>; averageGoals: number }): string[] {
  const [balanced, possession, gegenpress, counter, block, wing] = STYLES.map((style) => of(style).side);
  return [
    possession.possession >= counter.possession + 5 ? '' : 'possession must have at least 5 points more of the ball than counter',
    possession.passMetres <= counter.passMetres - 2 ? '' : 'possession must play passes at least 2 m shorter than counter',
    wing.wideAttacks >= balanced.wideAttacks + 10 ? '' : 'wing-play must attack down the wings at least 10 points more often than balanced',
    wing.crosses >= balanced.crosses * 1.3 ? '' : 'wing-play must cross at least 1.3 times as often as balanced',
    gegenpress.ballWinDepth >= block.ballWinDepth + 3 ? '' : 'gegenpress must win the ball at least 3 m further up the pitch than low-block',
    // Around the aims of 0.9 to 1.9 points and 2.2 to 3.4 goals: with 240 matches both are only good to about 0.1.
    ...STYLES.map((style) => inRange(of(style).side.points, 0.8, 2) ? '' : `${style} must get 0.8-2.0 points against its balanced double`),
    ...STYLES.map((style) => inRange(of(style).averageGoals, 2.1, 3.5) ? '' : `averageGoals with ${style} must be 2.1-3.5`),
  ].filter(Boolean);
}

function complain(failures: string[]): void {
  if (!failures.length) return;
  console.error(`Balance check failed:\n- ${failures.join('\n- ')}`);
  process.exitCode = 1;
}

async function main(): Promise<void> {
  const jobs: Job[] = (['low', 'high', 'narrow', 'wide'] as const).map((variant) => ({ kind: 'telemetry', variant }));
  const block = 10;
  for (let from = 0; from < count; from += block) jobs.push({ kind: 'matches', from, to: Math.min(count, from + block) });
  // The time per match is taken alone on one thread, before the other cores get busy; the first match only warms up the engine.
  playMatches(0, 1, false);
  const timed = Math.min(count, 8);
  const matchMs = playMatches(0, timed, false).sums['matchMs'];
  const results = await runJobs(jobs);
  const [low, high, narrow, wide] = results.slice(0, 4) as Telemetry[];
  const shotBreakdown: Record<string, ShotGroup> = {};
  const sums: Record<string, number> = {}, kinds: Record<string, number> = {};
  for (const part of results.slice(4) as Totals[]) {
    for (const [key, value] of Object.entries(part.sums)) sums[key] = (sums[key] ?? 0) + value;
    for (const [key, value] of Object.entries(part.kinds)) kinds[key] = (kinds[key] ?? 0) + value;
    for (const [key, value] of Object.entries(part.shotBreakdown)) {
      const group = shotBreakdown[key] ??= { attempts: 0, goals: 0, xG: 0 };
      group.attempts += value.attempts; group.goals += value.goals; group.xG += value.xG;
    }
  }
  const { goals, shots, passAccuracy, passAttempts, passCompletions, draws, homeWins, onTarget, saves, xG, offsides, shotDistance, recordedShots, fouls, tackles } = sums;

  const report = {
    seeds: count,
    effects,
    averageGoals: round(goals / count),
    averageShotDistance: round(shotDistance / Math.max(1, recordedShots)),
    averageOnTarget: round(onTarget / count),
    averageSaves: round(saves / count),
    averageXG: round(xG / count),
    averageOffsides: round(offsides / count),
    averageFouls: round(fouls / count),
    averageTacklesWon: round(tackles / count),
    averageShotsPerTeam: round(shots / count / 2),
    averagePassAccuracy: round(passAccuracy / count / 2),
    averagePassAttemptsPerTeam: round(passAttempts / count / 2),
    averagePassCompletionsPerTeam: round(passCompletions / count / 2),
    drawPercent: round(draws / count * 100),
    homeWinPercent: round(homeWins / count * 100),
    elapsedMs: Math.round(performance.now() - started),
    averageMatchMs: round(matchMs / timed),
  };

  console.log(JSON.stringify(report, null, 2));
  for (const group of Object.values(shotBreakdown)) group.xG = round(group.xG);
  console.log(JSON.stringify({ shotBreakdown }, null, 2));
  console.log(JSON.stringify({
    goalKinds: Object.fromEntries(GOAL_KINDS.map((kind) => [kind, { shots: kinds[`${kind} shots`], goals: kinds[`${kind} goals`], percentOfGoals: round(kinds[`${kind} goals`] / Math.max(1, goals) * 100), goalsPerMatch: round(kinds[`${kind} goals`] / count) }])),
    setPieces: {
      cornersPerMatch: round(kinds['corners'] / count), goalsPerCorner: share(kinds['corner goals'], kinds['corners']),
      freeKicksPerMatch: round(kinds['freeKicks'] / count), goalsPerFreeKick: share(kinds['freeKick goals'], kinds['freeKicks']),
      penaltiesPerMatch: round(kinds['penalties'] / count), goalsPerPenalty: share(kinds['penalty goals'], kinds['penalties']),
    },
    // One on ones with a keeper in all matches, by what he did and how it ended.
    keeperDuels: Object.fromEntries(Object.entries(kinds).filter(([what]) => what.startsWith('duel ')).map(([what, times]) => [what.slice(5), times])),
    // From every distance, whatever kind of shot it was.
    onlyKeeperLeft: { shots: kinds['aloneShots'], goals: kinds['aloneGoals'] }, carriedIn: kinds['carried'], ownGoals: kinds['ownGoals'],
  }, null, 2));
  console.log(JSON.stringify({ tacticTelemetry: { matches: telemetryMatches, lowPress: low, highPress: high, narrow, wide } }, null, 2));

  const failures = [
    high.pressGap < low.pressGap - 0.25 ? '' : 'high pressing must close the carrier down at least 0.25 m closer than low pressing',
    high.depth > low.depth + 1.5 ? '' : 'a high line with gegenpress must sit at least 1.5 m higher up the pitch than a deep line',
    wide.spread > narrow.spread + 1 ? '' : 'a wide set-up must spread the team at least 1 m more across the pitch than a narrow one',
    inRange(report.averageGoals, 2.2, 3.4) ? '' : 'averageGoals must be 2.2-3.4',
    inRange(report.averageShotsPerTeam, 8, 18) ? '' : 'averageShotsPerTeam must be 8-18',
    inRange(report.averageFouls, 0.55, 0.9) ? '' : 'averageFouls must be 0.55-0.9',
    inRange(report.averageTacklesWon, 1.2, 2.2) ? '' : 'averageTacklesWon must be 1.2-2.2',
    inRange(report.averagePassAccuracy, 65, 88) ? '' : 'averagePassAccuracy must be 65-88',
    inRange(report.drawPercent, 20, 32) ? '' : 'drawPercent must be 20-32',
    inRange(report.homeWinPercent, 42, 52) ? '' : 'homeWinPercent must be 42-52',
    report.averageMatchMs <= 600 ? '' : 'averageMatchMs must be at most 600',
  ].filter(Boolean);
  complain(failures);
}

function cloneAsOpponent(team: Team): Team {
  const opponent = structuredClone(team);
  opponent.id = `${team.id}-opponent`;
  opponent.name = 'Mirror Athletic';
  opponent.shortName = 'MIR';
  opponent.isPlayerControlled = false;
  const ids = new Map<string, string>();
  for (const player of opponent.players) {
    const oldId = player.id;
    player.id = `${oldId}-opponent`;
    ids.set(oldId, player.id);
  }
  for (const slot of opponent.formation.slots) if (slot.playerId) slot.playerId = ids.get(slot.playerId) ?? null;
  if (opponent.tactics.captainId) opponent.tactics.captainId = ids.get(opponent.tactics.captainId) ?? null;
  if (opponent.tactics.penaltyTakerId) opponent.tactics.penaltyTakerId = ids.get(opponent.tactics.penaltyTakerId) ?? null;
  if (opponent.tactics.freeKickTakerId) opponent.tactics.freeKickTakerId = ids.get(opponent.tactics.freeKickTakerId) ?? null;
  if (opponent.tactics.cornerTakerId) opponent.tactics.cornerTakerId = ids.get(opponent.tactics.cornerTakerId) ?? null;
  return opponent;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

/** With four places: only a few corners in a hundred lead to a goal. */
function share(part: number, whole: number): number {
  return Math.round(part / Math.max(1, whole) * 10_000) / 10_000;
}

function inRange(value: number, min: number, max: number): boolean {
  return value >= min && value <= max;
}
