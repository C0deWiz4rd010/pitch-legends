import { planShot } from './core/football/ai/attack';
import { keeperPlace } from './core/football/ai/keeper';
import { ArcadeActor, FIELD_LENGTH, distance } from './core/football/match-types';
import { createPracticeTeams } from './core/football/practice';
import { tacticalIntent } from './core/football/tactical-intent';
import { MATCH_TUNING as T } from './core/football/tuning';
import { ArcadeMatch, MATCH_TICK } from './core/services/arcade-match';
import { Difficulty } from './models/game.model';

const LEVELS: Difficulty[] = ['easy', 'normal', 'hard'];
type Place = [x: number, y: number];

/** The computer's side on the ball at a level of difficulty; only the men named here are on the pitch, everybody faces the goal he attacks. */
function stage(difficulty: Difficulty, own: Place[], others: Place[] = [], seed = 11) {
  const { home, away } = createPracticeTeams();
  const match = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', controlledTeamId: home.id, seed, fixtureId: 'levels', assist: 'balanced', halfMinutes: 3, difficulty,
    playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
  match.rule = { ...match.rule, phase: 'playing', restartSide: null };
  match.phase = 'firstHalf';
  match.tick = 100;
  const direction = match.attackDirection('away');
  const place = (side: 'home' | 'away', places: Place[]) => {
    const men = match.actors.filter((actor) => actor.side === side && actor.player.positionGroup !== 'GK');
    return places.map(([x, y], index) => Object.assign(men[index], { x, y, homeX: x, homeY: y, vx: 0, vy: 0, stamina: 100, decisionCooldown: 100, facingX: side === 'away' ? direction : -direction, facingY: 0 }));
  };
  const mates = place('away', own), rivals = place('home', others);
  for (const actor of match.actors) actor.active = mates.includes(actor) || rivals.includes(actor);
  const [carrier] = mates;
  Object.assign(match.ball, { x: carrier.x + direction * 0.4, y: carrier.y, z: 0.11, vx: 0, vy: 0, vz: 0, ownerId: carrier.player.id, lastTouch: 'away', lastTouchPlayerId: carrier.player.id });
  const gotIt = (ticksAgo: number) => {
    match.football.settled = { id: carrier.player.id, x: carrier.x, y: carrier.y, sinceTick: match.tick - ticksAgo, gotTick: match.tick - ticksAgo };
  };
  return { match, mates, rivals, carrier, direction, gotIt };
}

describe('The difficulty changes no ability', () => {
  it('strays by the same angle with the same pass and the same seed on every level', () => {
    const kicks = (difficulty: Difficulty) => Array.from({ length: 12 }, (_, seed) => {
      const s = stage(difficulty, [[60, 34], [45, 24]], [[58, 36]], seed + 1);
      s.match.pass(s.carrier, false, seed % 3 === 0, 0.5, s.direction, 0, s.mates[1]);
      return [s.match.ball.vx, s.match.ball.vy, s.match.ball.vz];
    });
    const [easy, normal, hard] = LEVELS.map(kicks);
    expect(easy).toEqual(normal);
    expect(hard).toEqual(normal);
    // It is an error and not the perfect pass each time.
    expect(new Set(normal.map(([vx, vy]) => (vy / vx).toFixed(4))).size).toBeGreaterThan(8);
  });

  it('lets every shooter miss the place he aims at by as much', () => {
    const spread = (difficulty: Difficulty) => {
      const s = stage(difficulty, [[90, 34]]), asked: [number, number][] = [];
      const rng = s.match.rng as unknown as { bool: () => boolean; float: (min: number, max: number) => number };
      rng.bool = () => true;
      rng.float = (min, max) => { asked.push([min, max]); return (min + max) / 2; };
      planShot(s.match, s.carrier, 15);
      return asked;
    };
    const [easy, normal, hard] = LEVELS.map(spread);
    expect(easy).toEqual(normal);
    expect(hard).toEqual(normal);
  });
});

describe('An easy opponent sees less and hopes for more', () => {
  it('does not see the free man behind his back until he has had a look round', () => {
    const chosen = (difficulty: Difficulty, ticksAgo: number) => {
      const s = stage(difficulty, [[60, 34], [60, 34]]);
      const mate = Object.assign(s.mates[1], { x: 60 - s.direction * 12, y: 34 });
      s.gotIt(ticksAgo);
      return s.match.bestPassOption(s.carrier, s.direction)?.target === mate;
    };
    expect(chosen('easy', 5)).toBe(false);
    expect(chosen('easy', T.ai.sight.easy.lookSeconds * 60 + 1)).toBe(true);
    for (const level of ['normal', 'hard'] as const) expect(chosen(level, 5)).toBe(true);
    // Whoever stands right before him he sees at once.
    const s = stage('easy', [[60, 34], [60, 34]]);
    Object.assign(s.mates[1], { x: 60 + s.direction * 12, y: 34 });
    s.gotIt(0);
    expect(s.match.bestPassOption(s.carrier, s.direction)?.target).toBe(s.mates[1]);
  });

  it('plays the ball forward although a man stands in the lane', () => {
    const chosen = (difficulty: Difficulty) => {
      const s = stage(difficulty, [[60, 34], [60, 34]], [[60, 34]]);
      Object.assign(s.mates[1], { x: 60 + s.direction * 20, y: 34 });
      Object.assign(s.rivals[0], { x: 60 + s.direction * 10, y: 35 });
      s.gotIt(200);
      return s.match.bestPassOption(s.carrier, s.direction);
    };
    expect(chosen('easy')?.target).toBeDefined();
    expect(chosen('normal')).toBeNull();
    expect(chosen('hard')).toBeNull();
  });

  it('goes for the wrong corner now and then, the others never do', () => {
    const wrong = (difficulty: Difficulty) => {
      let count = 0;
      for (let seed = 1; seed <= 60; seed++) {
        const s = stage(difficulty, [[60, 34]], [], seed), goalX = s.direction > 0 ? FIELD_LENGTH : 0;
        const keeper = s.match.actors.find((actor) => actor.side === 'home' && actor.player.positionGroup === 'GK')!;
        Object.assign(s.carrier, { x: goalX - s.direction * 16, y: 34 });
        Object.assign(keeper, { active: true, x: goalX - s.direction, y: 32.6 });
        if (planShot(s.match, s.carrier, 16).aimY < 0) count++;
      }
      return count / 60;
    };
    expect(wrong('easy')).toBeGreaterThan(0.2);
    expect(wrong('easy')).toBeLessThan(0.5);
    expect(wrong('normal')).toBe(0);
    expect(wrong('hard')).toBe(0);
  });

  it('keeps the shape of a block, but does not step up when the carrier turns away', () => {
    const depth = (difficulty: Difficulty, turned: boolean) => {
      // The ball is with the player's side, and three others are nearer to it than the defender.
      const s = stage(difficulty, [[60, 10], [53, 30], [53, 38], [54, 34]], [[50, 34]]), [defender] = s.mates, [carrier] = s.rivals;
      const home = s.direction > 0 ? 20 : FIELD_LENGTH - 20;
      Object.assign(defender, { homeX: home, x: home });
      Object.assign(carrier, { facingX: turned ? s.direction : -s.direction });
      Object.assign(s.match.ball, { ownerId: carrier.player.id, x: carrier.x, y: carrier.y, lastTouch: 'home' });
      const intent = tacticalIntent(defender, carrier, s.match.ball, s.match.actors, s.match.teamOf('away'), s.direction, 0, difficulty);
      return s.direction > 0 ? intent.x : FIELD_LENGTH - intent.x;
    };
    expect(depth('easy', false)).toBeCloseTo(depth('normal', false), 5);
    expect(depth('easy', true)).toBeCloseTo(depth('easy', false), 5);
    expect(depth('normal', true)).toBeGreaterThan(depth('normal', false) + 1);
  });

  it('has a keeper who follows the ball, only not all the time', () => {
    const late = (difficulty: Difficulty) => {
      const s = stage(difficulty, [[60, 60]], [[60, 34]]), goalX = s.direction > 0 ? 0 : FIELD_LENGTH;
      const keeper = s.match.actors.find((actor) => actor.side === 'away' && actor.player.positionGroup === 'GK')!, runner = s.rivals[0];
      Object.assign(keeper, { active: true, x: goalX + s.direction * 2, y: 34, vx: 0, vy: 0, decisionCooldown: 100, action: 'keeper-ready', intentX: goalX + s.direction * 2, intentY: 34 });
      let stale = 0;
      for (let i = 0; i < 48; i++) {
        Object.assign(runner, { x: goalX + s.direction * 25, y: 24 + i * 0.4, vx: 0, vy: 0 });
        Object.assign(s.match.ball, { x: runner.x, y: runner.y, z: 0.11, vx: 0, vy: 0, vz: 0, ownerId: runner.player.id, lastTouch: 'home', lastTouchPlayerId: runner.player.id });
        const before = keeper.intentY;
        s.match.moveAi(keeper, 0);
        if (keeper.intentY === before) stale++;
        s.match.tick++;
      }
      expect(distance({ x: keeper.intentX, y: keeper.intentY }, keeperPlace(s.match, keeper))).toBeLessThan(1);
      return stale;
    };
    expect(late('normal')).toBeLessThanOrEqual(1);
    expect(late('easy')).toBeGreaterThan(36);
    expect(late('easy')).toBeLessThan(48);
  });

  it('runs after a man who gets away as fast as the others do', () => {
    const pace = (difficulty: Difficulty) => {
      const s = stage(difficulty, [[60, 34]], [[60, 34]]), chaser: ArcadeActor = s.mates[0], runner = s.rivals[0];
      Object.assign(chaser, { action: 'press', actionStartedTick: s.match.tick });
      for (let i = 0; i < 90; i++) {
        Object.assign(runner, { x: 60 - s.direction * (6 + i * 0.12), y: 34, vx: -s.direction * 7.2, vy: 0 });
        Object.assign(s.match.ball, { x: runner.x, y: 34, z: 0.11, vx: runner.vx, vy: 0, vz: 0, ownerId: runner.player.id, lastTouch: 'home', lastTouchPlayerId: runner.player.id });
        s.match.moveAi(chaser, MATCH_TICK);
        s.match.tick++;
      }
      return Math.hypot(chaser.vx, chaser.vy);
    };
    expect(pace('easy')).toBeCloseTo(pace('hard'), 1);
  });
});
