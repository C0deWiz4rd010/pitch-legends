import { createPracticeTeams } from '../src/app/core/football/practice';
import { ArcadeMatch, MATCH_TICK } from '../src/app/core/services/arcade-match';
import { EMPTY_MATCH_COMMAND, MatchConfig } from '../src/app/models/match.model';

const TEAM_SEED = 20261129;
const MATCH_SEED = 7413;
const RUN_UP_TICKS = 60;
const RESPONSE_TICKS = 75;
const ANGLES = [0, 45, 90, 180] as const; // Zero is the stop scenario.
const PROFILES = [
  { name: 'jog', sprint: false, ball: false, stamina: 100 },
  { name: 'sprint', sprint: true, ball: false, stamina: 100 },
  { name: 'carry', sprint: true, ball: true, stamina: 100 },
  { name: 'tired-carry', sprint: true, ball: true, stamina: 28 },
] as const;

type Profile = typeof PROFILES[number];
type Cut = typeof ANGLES[number];

function measure(profile: Profile, cut: Cut) {
  const { home, away } = createPracticeTeams(TEAM_SEED);
  const config: MatchConfig = {
    mode: 'play', controllerMode: 'human', controlledTeamId: home.id, seed: MATCH_SEED,
    fixtureId: 'movement-check', halfMinutes: 3, difficulty: 'normal', assist: 'balanced',
    playerLockId: null, weather: 'clear', inputDevice: 'keyboard', effects: false,
    camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true },
  };
  const match = new ArcadeMatch(home, away, config);
  const index = 9;
  match.setupScenario({
    home: [{ index, x: 36, y: 34 }], away: [],
    ball: profile.ball ? { x: 36.5, y: 34, owner: { side: 'home', index } } : { x: 84, y: 20 },
  });
  match.tick = 60;
  const actor = match.actors.find(player => player.player.id === match.selectedPlayerId)!;
  actor.stamina = profile.stamina;
  const referenceSpeed = match.maxSpeed(actor, profile.sprint);
  const command = { ...EMPTY_MATCH_COMMAND, device: 'keyboard' as const, moveX: 1, sprint: profile.sprint };
  const radians = cut * Math.PI / 180;
  const direction = cut ? { x: Math.cos(radians), y: Math.sin(radians) } : { x: 0, y: 0 };
  const trace = Array.from({ length: RUN_UP_TICKS + RESPONSE_TICKS }, (_, tick) => {
    const move = tick < RUN_UP_TICKS ? { x: 1, y: 0 } : direction;
    match.step(MATCH_TICK, { ...command, moveX: move.x, moveY: move.y });
    return {
      tick: tick + 1, inputX: move.x, inputY: move.y, x: actor.x, y: actor.y, vx: actor.vx, vy: actor.vy,
      facingX: actor.facingX, facingY: actor.facingY, speed: Math.hypot(actor.vx, actor.vy), action: actor.action,
      ownsBall: match.ball.ownerId === actor.player.id,
    };
  });
  const runUp = trace.slice(0, RUN_UP_TICKS);
  const response = trace.slice(RUN_UP_TICKS);
  const before = runUp.at(-1)!;
  const stop = response.find(sample => sample.speed < 0.10);
  const aligned = response.find(sample =>
    sample.speed >= referenceSpeed * 0.5 && (sample.vx * direction.x + sample.vy * direction.y) >= sample.speed * Math.cos(Math.PI / 12),
  );
  const ms = (ticks: number) => Math.round(ticks * MATCH_TICK * 1000);
  const relativeMs = (tick: number | undefined) => tick === undefined ? null : ms(tick - RUN_UP_TICKS);
  const fifty = runUp.find(sample => sample.speed >= referenceSpeed * 0.5);
  const ninety = runUp.find(sample => sample.speed >= referenceSpeed * 0.9);
  const summary = {
    profile: profile.name, cut, firstStep: Number(runUp[0].speed.toFixed(2)),
    start50Ms: fifty ? ms(fifty.tick) : null, start90Ms: ninety ? ms(ninety.tick) : null,
    stopMs: cut ? null : relativeMs(stop?.tick),
    stopMetres: cut || !stop ? null : Number(Math.hypot(stop.x - before.x, stop.y - before.y).toFixed(2)),
    turnMs: cut ? relativeMs(aligned?.tick) : null,
    forwardOvershoot: cut >= 90 ? Number((Math.max(...response.map(sample => sample.x), before.x) - before.x).toFixed(2)) : null,
    lostBallAtTick: profile.ball ? trace.find(sample => !sample.ownsBall)?.tick ?? null : null,
    hash: match.stateHash(),
  };
  return { summary, referenceSpeed, trace };
}

const scenarios = PROFILES.flatMap(profile => ANGLES.map(angle => {
  const first = measure(profile, angle), repeated = measure(profile, angle);
  if (JSON.stringify(first) !== JSON.stringify(repeated)) throw new Error(`Movement run diverged: ${profile.name}/${angle}`);
  return first;
}));
if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ teamSeed: TEAM_SEED, matchSeed: MATCH_SEED, tickHz: 1 / MATCH_TICK, runUpTicks: RUN_UP_TICKS, scenarios }));
} else {
  console.table(scenarios.map(scenario => scenario.summary));
}
