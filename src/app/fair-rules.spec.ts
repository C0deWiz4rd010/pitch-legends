import { ArcadeMatch } from './core/services/arcade-match';
import { createPracticeTeams } from './core/football/practice';
import { AssistPreset, MatchConfig } from './models/match.model';

/** The computer and the player obey the same physics: nobody's first touch or pass is worse only because of who steers him. */
const PRESETS: AssistPreset[] = ['manual', 'balanced', 'assisted'];

/** One man of the home side with the ball coming to him, 8 m away a team-mate, nobody else. */
function stage(steered: 'him' | 'his mate' | 'the other side' | 'nobody', assist: AssistPreset = 'balanced') {
  const { home, away } = createPracticeTeams();
  const match = new ArcadeMatch(home, away, {
    mode: 'play', controllerMode: steered === 'nobody' ? 'auto' : 'human', seed: 4711, controlledTeamId: steered === 'the other side' ? away.id : home.id, halfMinutes: 3, difficulty: 'normal', assist,
    playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true },
  } satisfies MatchConfig);
  match.rule.phase = 'playing';
  match.tick = 100;
  const [him, mate] = match.actors.filter((actor) => actor.side === 'home' && actor.player.positionGroup === 'MID');
  for (const actor of match.actors) actor.active = actor === him || actor === mate;
  // Sideways on to the ball his stance neither helps nor costs.
  Object.assign(him, { x: 50, y: 34, vx: 0, vy: 0, facingX: 0, facingY: 1, stamina: 100 });
  Object.assign(mate, { x: 50, y: 42, vx: 0, vy: 0, stamina: 100 });
  match.selectedPlayerId = steered === 'the other side' ? match.actors.find((actor) => actor.side === 'away')!.player.id : (steered === 'his mate' ? mate : him).player.id;
  return { match, him, mate };
}

/** The worst luck at which he still has the ball: the lower, the surer his touch. */
function touchLimit(steered: Parameters<typeof stage>[0], assist: AssistPreset, meant: 'yes' | 'no' | 'played by hand'): number {
  for (let luck = -60; luck <= 60; luck++) {
    const { match, him, mate } = stage(steered, assist);
    Object.assign(match.ball, { ownerId: null, x: 50.2, y: 34, z: 0.11, vx: -16, vy: 0, vz: 0, controlledTouch: 1, lastTouch: 'home', lastTouchPlayerId: mate.player.id });
    if (meant !== 'no') match.lastPasser = { id: mate.player.id, side: 'home', at: match.elapsed };
    match.intendedReceiverId = meant === 'yes' ? him.player.id : null;
    match.rng.normal = () => luck / 100;
    match.tryBallControl();
    if (match.ball.ownerId === him.player.id) return luck;
  }
  throw new Error('he never gets it');
}

function spread(steered: Parameters<typeof stage>[0], assist: AssistPreset): number {
  const { match, him, mate } = stage(steered, assist);
  Object.assign(match.ball, { ownerId: him.player.id, x: 50, y: 34.4 });
  let sigma = 0;
  match.rng.normal = (_mean: number, deviation: number) => { sigma = deviation; return 0; };
  match.pass(him, false, false, 0.5, 0, 1, mate);
  return sigma;
}

describe('The same rules for the computer and the player', () => {
  for (const meant of ['yes', 'no', 'played by hand'] as const) it(`gives every first touch one base (ball meant for him: ${meant})`, () => {
    const base = touchLimit('nobody', 'balanced', meant);
    for (const assist of PRESETS) {
      expect(touchLimit('his mate', assist, meant), `team-mate, ${assist}`).toBe(base);
      expect(touchLimit('the other side', assist, meant), `opponent, ${assist}`).toBe(base);
    }
    expect(touchLimit('him', 'manual', meant)).toBe(base);
    expect(touchLimit('him', 'balanced', meant)).toBeLessThan(base);
    expect(touchLimit('him', 'assisted', meant)).toBeLessThan(touchLimit('him', 'balanced', meant));
  });

  it('makes the touch surer for the man the ball is meant for, also when it was played by hand', () => {
    for (const steered of ['nobody', 'his mate', 'him'] as const) {
      expect(touchLimit(steered, 'manual', 'yes')).toBeLessThan(touchLimit(steered, 'manual', 'no'));
      expect(touchLimit(steered, 'manual', 'played by hand')).toBe(touchLimit(steered, 'manual', 'yes'));
    }
  });

  it('scatters every pass alike, and the assistance only takes some of it away', () => {
    const base = spread('nobody', 'balanced');
    expect(base).toBeGreaterThan(0);
    for (const assist of PRESETS) for (const steered of ['his mate', 'the other side'] as const) expect(spread(steered, assist)).toBe(base);
    expect(spread('him', 'manual')).toBe(base);
    expect(spread('him', 'balanced')).toBeLessThan(base);
    expect(spread('him', 'assisted')).toBeLessThan(spread('him', 'balanced'));
  });
});
