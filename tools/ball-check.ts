import { BALL_RADIUS, ballAtX } from '../src/app/core/football/ball-physics';
import { STEEPEST_SHOT, shotLaunch, shotPlan } from '../src/app/core/football/actions/shot';
import { FIELD_LENGTH, GOAL_HEIGHT } from '../src/app/core/football/match-types';
import { passPlan } from '../src/app/core/football/actions/pass';
import { createPracticeTeams } from '../src/app/core/football/practice';
import { ArcadeMatch, MATCH_TICK } from '../src/app/core/services/arcade-match';
import { EMPTY_MATCH_COMMAND, MatchCommand, MatchConfig } from '../src/app/models/match.model';

const TEAM_SEED = 20261129;
const MATCH_SEED = 7413;

function scene(ball: Parameters<ArcadeMatch['setupScenario']>[0]['ball'], teammates = false, weather: MatchConfig['weather'] = 'clear') {
  const { home, away } = createPracticeTeams(TEAM_SEED);
  const match = new ArcadeMatch(home, away, {
    mode: 'play', controllerMode: 'human', controlledTeamId: home.id, seed: MATCH_SEED,
    fixtureId: 'ball-check', halfMinutes: 3, difficulty: 'normal', assist: 'balanced', playerLockId: null,
    weather, inputDevice: 'keyboard', effects: false,
    camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true },
  });
  match.setupScenario({ home: [{ index: 9, x: 36, y: 34 }, ...(teammates ? [{ index: 10, x: 50, y: 31 }] : [])], away: [], ball });
  match.tick = 60;
  const actor = match.actors.find(player => player.player.id === match.selectedPlayerId)!;
  actor.player.attributes.dribbling = 95;
  const step = (input: Partial<MatchCommand> = {}) => match.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...input });
  return { match, actor, step };
}

function dribble(profile: 'jog' | 'sprint' | 'close') {
  const { match, actor, step } = scene({ x: 36.5, y: 34, owner: { side: 'home', index: 9 } });
  let lastX = match.ball.x, lastY = match.ball.y;
  const trace = Array.from({ length: 125 }, (_, i) => {
    const cut = i >= 60;
    step({ moveX: cut ? 0 : 1, moveY: cut ? 1 : 0, sprint: profile === 'sprint', jockey: profile === 'close' });
    const displacement = Math.hypot(match.ball.x - lastX, match.ball.y - lastY);
    lastX = match.ball.x; lastY = match.ball.y;
    return { tick: i + 1, gap: Math.hypot(actor.x - lastX, actor.y - lastY), displacement,
      contact: actor.contact?.tick === match.tick, owns: match.ball.ownerId === actor.player.id };
  });
  const cut = trace.slice(60, 84);
  return { name: profile, trace, summary: {
    contacts: trace.filter(point => point.contact).length, cutPeakGap: rounded(Math.max(...cut.map(point => point.gap))),
    steadyGap: rounded(trace.slice(27, 60).reduce((sum, point) => sum + point.gap, 0) / 33),
    maxStep: rounded(Math.max(...trace.map(point => point.displacement))), lostAt: trace.find(point => !point.owns)?.tick ?? null,
  }, hash: match.stateHash() };
}

function receive(name: string, passAt: number, weather: MatchConfig['weather'] = 'clear', height = BALL_RADIUS) {
  const { match, actor, step } = scene({ x: passAt ? 39.4 : 37.44, y: 34.15 }, true, weather);
  Object.assign(match.ball, { vx: -8.5, z: height, vy: -0.15, controlledTouch: 1 });
  const trace = Array.from({ length: 55 }, (_, i) => {
    step({ pass: !!passAt && i === passAt - 1, aimX: i <= passAt ? 1 : 0, aimY: i <= passAt ? -0.25 : 1,
      moveY: !passAt && i >= 3 ? -1 : 0 });
    return { tick: i + 1, receive: match.ball.lastTouchPlayerId === actor.player.id && (match.ball.ownerId === actor.player.id || match.homeStats.passesAttempted > 0),
      pass: match.homeStats.passesAttempted, gap: Math.hypot(match.ball.x - actor.x, match.ball.y - actor.y),
      vx: match.ball.vx, vy: match.ball.vy, z: match.ball.z, contact: actor.contact?.tick === match.tick ? actor.contact.kind : null,
      direct: actor.contact?.tick === match.tick && actor.contact.directPass === true };
  });
  const first = trace.findIndex(point => point.receive);
  const onward = trace.findIndex(point => point.pass > 0);
  return { name, trace, summary: {
    receiveTick: first < 0 ? null : trace[first].tick, onwardTick: onward < 0 ? null : trace[onward].tick,
    receiveToPassMs: first < 0 || onward < 0 ? null : Math.round((onward - first) * MATCH_TICK * 1000),
    touchVy: first < 0 ? null : rounded(trace[first].vy),
    peakGapAfterTouch: first < 0 || onward >= 0 ? null : rounded(Math.max(...trace.slice(first, first + 12).map(point => point.gap))),
  }, hash: match.stateHash() };
}

function runnerPass() {
  const { match, actor, step } = scene({ x: 36.15, y: 34.65, owner: { side: 'home', index: 9 } }, true);
  const target = match.actors.find(player => player.active && player !== actor)!;
  target.vy = -5;
  const plan = passPlan(match, actor, false, false, 0.36, 1, -0.25);
  match.pass(actor, false, false, 0.36, 1, -0.25);
  // Keep the receiver on the run line after control changes hands.
  const trace = Array.from({ length: 105 }, (_, i) => {
    step({ moveY: -1 });
    return { tick: i + 1, x: match.ball.x, y: match.ball.y, receiverX: target.x, receiverY: target.y,
      gap: Math.hypot(match.ball.x - target.x, match.ball.y - target.y), received: match.ball.ownerId === target.player.id };
  });
  return { name: 'moving target', trace, summary: {
    intended: plan.target === target, receivedAt: trace.find(point => point.received)?.tick ?? null,
    closest: rounded(Math.min(...trace.map(point => point.gap))),
    missAtReceiverX: rounded(trace.reduce((nearest, point) => Math.abs(point.x - point.receiverX) < Math.abs(nearest.x - nearest.receiverX) ? point : nearest).gap),
  }, hash: match.stateHash() };
}

/** Shots from everywhere before the goal, well placed and badly: none leaves the foot like a rocket, and a skied one still goes over the bar. */
function launches() {
  const { match, actor } = scene({ x: 90, y: 34, owner: { side: 'home', index: 9 } });
  let fastest = 0, steepest = 0, under = 0, tried = 0;
  for (let gap = 2; gap <= 30; gap += 2) for (const y of [26, 34, 40]) for (const power of [0.2, 0.6, 1]) for (let error = -6; error <= 8; error += 0.5) {
    Object.assign(actor, { x: FIELD_LENGTH - gap, y, vx: 0, vy: 0 });
    Object.assign(match.ball, { x: FIELD_LENGTH - gap + 0.3, y, z: BALL_RADIUS });
    const ask = { power, aimX: 1, aimY: 0 }, plan = shotPlan(match, actor, ask), { vx, vy, vz, spin } = shotLaunch(match, plan, ask, plan.targetY, error);
    const pace = Math.hypot(vx, vy), full = plan.speed / pace;
    const height = (share: number) => ballAtX({ ...match.ball, vx: vx * share, vy: vy * share, vz: vz * share, spin, topspin: plan.topspin }, FIELD_LENGTH, false, 3)?.z ?? 99;
    fastest = Math.max(fastest, pace / plan.speed); steepest = Math.max(steepest, Math.abs(vz)); tried++;
    // With all its pace it would have gone over, and without it is clearly on target.
    if (vz > 0 && height(full) > GOAL_HEIGHT && height(1) < GOAL_HEIGHT - 0.25) under++;
  }
  if (steepest > STEEPEST_SHOT + 1e-9 || fastest > 1 + 1e-9 || under) throw new Error(`Shots leave the foot wrongly: ${steepest.toFixed(1)} m/s up or down, ${fastest.toFixed(2)} times the pace, ${under} skied ones under the bar.`);
  return { tried, steepest: rounded(steepest), fastest: rounded(fastest), under };
}

function rounded(value: number): number { return Number(value.toFixed(3)); }

function run() {
  return [dribble('jog'), dribble('sprint'), dribble('close'), receive('steered touch', 0), receive('rain touch', 0, 'rain'),
    receive('direct pass, late', 11), receive('direct pass, early', 4), receive('high reception', 0, 'clear', 1.08), runnerPass()];
}

const scenarios = run();
if (JSON.stringify(scenarios) !== JSON.stringify(run())) throw new Error('Ball scenarios diverged on repetition.');
const shots = launches();
if (process.argv.includes('--json')) console.log(JSON.stringify({ teamSeed: TEAM_SEED, matchSeed: MATCH_SEED, tickHz: 1 / MATCH_TICK, scenarios }));
else { for (const { name, summary } of scenarios) console.log(name, summary); console.log('shots leaving the foot', shots); }
