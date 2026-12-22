import { ArcadeMatch } from './core/services/arcade-match';
import { createPracticeTeams } from './core/football/practice';
import { BALL_RADIUS } from './core/football/ball-physics';
import { ArcadeActor } from './core/football/match-types';
import { MATCH_TUNING as T } from './core/football/tuning';
import { PlayerCollisionGrid, bodyRadius } from './core/football/collisions';
import { directDribbleTouch, shieldOffset } from './core/football/actions/dribble';
import { addSway, bodyBalance, resolveContacts, runningAlongside, settleBalance, startShoulderDuel, stepShoulderDuel } from './core/football/actions/duel';

type Rng = { bool: (chance?: number) => boolean; float: (min: number, max: number) => number };

function scene() {
  const { home, away } = createPracticeTeams();
  const match = new ArcadeMatch(home, away, { mode: 'instant', controllerMode: 'auto', controlledTeamId: home.id, seed: 31, assist: 'balanced', halfMinutes: 3, difficulty: 'normal', playerLockId: null, weather: 'clear', inputDevice: 'ai', camera: { zoom: 1, lookAhead: .18, shake: false, reducedMotion: true } });
  match.rule = { ...match.rule, phase: 'playing', restartSide: null, elapsed: 0 };
  const rng = (match as unknown as { rng: Rng }).rng;
  // Decisions by the odds: anything better than even happens, the rest does not.
  rng.bool = (chance = 0.5) => chance > 0.5;
  rng.float = (min, max) => (min + max) / 2;
  const carrier = match.actors.find((a) => a.side === 'home' && a.player.positionGroup === 'ATT')!;
  const defender = match.actors.find((a) => a.side === 'away' && a.player.positionGroup === 'DEF')!;
  // Running up the pitch side by side.
  Object.assign(carrier, { x: 50, y: 30, vx: 7, vy: 0, facingX: 1, facingY: 0, stamina: 90 });
  Object.assign(defender, { x: 50, y: 31, vx: 7, vy: 0, facingX: 1, facingY: 0, stamina: 90, tackleCooldown: 0 });
  Object.assign(match.ball, { x: 50.5, y: 30, z: BALL_RADIUS, vx: 7, vy: 0, vz: 0, ownerId: carrier.player.id, lastTouch: 'home', lastTouchPlayerId: carrier.player.id });
  const strength = (actor: ArcadeActor, physical: number) => { actor.attrs = { ...actor.attrs!, physical }; };
  return { match, rng, carrier, defender, strength };
}

/** Fights a shoulder duel out with both players kept side by side; returns the ticks it took. */
function fight({ match, carrier, defender }: ReturnType<typeof scene>): number {
  startShoulderDuel(match, defender, carrier);
  let ticks = 0;
  while (match.football.shoulderDuel && ticks < 100) {
    match.tick++; ticks++;
    stepShoulderDuel(match);
    if (match.football.shoulderDuel) Object.assign(defender, { x: 50, y: 31, vx: 7, vy: 0 });
    if (match.football.shoulderDuel) Object.assign(carrier, { x: 50, y: 30, vx: 7, vy: 0 });
  }
  return ticks;
}

/** Hands one of the two to a human who holds the stick across the pitch. */
function steer(match: ArcadeMatch, actor: ArcadeActor, moveY: number): void {
  match.config.mode = 'interactive' as never;
  match.isHumanControlled = (other) => other === actor;
  match.previousInput = { ...match.previousInput, moveX: 0, moveY };
}

describe('Body balance', () => {
  it('rises with strength and falls at full speed and with tired legs', () => {
    const { match, carrier, strength } = scene();
    strength(carrier, 50);
    const weak = bodyBalance(match, carrier);
    strength(carrier, 90);
    const strong = bodyBalance(match, carrier);
    expect(strong).toBeGreaterThan(weak + 0.15);
    const running = bodyBalance(match, carrier);
    Object.assign(carrier, { vx: 0, vy: 0 });
    expect(bodyBalance(match, carrier)).toBeGreaterThan(running);
    carrier.stamina = 10;
    expect(bodyBalance(match, carrier)).toBeLessThan(strong);
  });
});

describe('Running duels', () => {
  it('knows when two players run side by side', () => {
    const { carrier, defender } = scene();
    expect(runningAlongside(defender, carrier)).toBe(true);
    Object.assign(defender, { x: 52, y: 30.2 });
    expect(runningAlongside(defender, carrier)).toBe(false);
    Object.assign(defender, { x: 50, y: 31, vx: -7 });
    expect(runningAlongside(defender, carrier)).toBe(false);
  });

  it('gives the ball to the stronger man in a shoulder charge, and staggers the weaker one', () => {
    const strong = scene();
    strong.strength(strong.defender, 95); strong.strength(strong.carrier, 45);
    // Not at the press of a button: it takes a while to push somebody off the ball.
    expect(fight(strong)).toBeGreaterThan(3);
    expect(strong.match.ball.ownerId).toBe(strong.defender.player.id);
    expect(strong.carrier.action).toBe('stumble');

    const weak = scene();
    weak.strength(weak.defender, 40); weak.strength(weak.carrier, 95);
    fight(weak);
    expect(weak.match.ball.ownerId).toBe(weak.carrier.player.id);
    expect(weak.defender.action).toBe('stumble');
  });

  it('lets steering into the opponent decide between equals', () => {
    const result = (moveY: number) => {
      const duel = scene();
      duel.strength(duel.defender, 75); duel.strength(duel.carrier, 75);
      steer(duel.match, duel.defender, moveY);
      fight(duel);
      return duel.match.ball.ownerId === duel.defender.player.id;
    };
    // The carrier runs on the side of smaller y.
    expect(result(-1)).toBe(true);
    expect(result(1)).toBe(false);
  });

  it('lets a carrier who leans in hold off a man he would lose to otherwise', () => {
    const kept = (moveY: number) => {
      const duel = scene();
      duel.strength(duel.defender, 80); duel.strength(duel.carrier, 72);
      steer(duel.match, duel.carrier, moveY);
      fight(duel);
      return duel.match.ball.ownerId === duel.carrier.player.id;
    };
    expect(kept(1)).toBe(true);
    expect(kept(-1)).toBe(false);
  });

  it('breaks off when the two run apart, and both stand upright again', () => {
    const { match, carrier, defender } = scene();
    startShoulderDuel(match, defender, carrier);
    stepShoulderDuel(match);
    expect(defender.lean).toBeLessThan(0);
    expect(carrier.lean).toBeGreaterThan(0);
    defender.y = 33;
    stepShoulderDuel(match);
    expect(match.football.shoulderDuel).toBeNull();
    expect(defender.lean).toBe(0);
    expect(match.ball.ownerId).toBe(carrier.player.id);
  });

  it('turns a standing tackle beside the carrier into a shoulder duel', () => {
    const { match, carrier, defender, strength } = scene();
    strength(defender, 95); strength(carrier, 45);
    match.attemptTackle(defender, false);
    expect(match.football.shoulderDuel?.actorId).toBe(defender.player.id);
    expect(match.football.pendingTackles ?? []).toHaveLength(0);
  });

  it('whistles a charge from behind', () => {
    const { match, rng, carrier, defender } = scene();
    rng.bool = () => true;
    Object.assign(defender, { x: 49.2, y: 30.3 });
    const fouls = match.awayStats.fouls;
    startShoulderDuel(match, defender, carrier);
    expect(match.awayStats.fouls).toBe(fouls + 1);
  });
});

describe('Hard contacts', () => {
  it('puts the weaker body down and loose goes the ball', () => {
    const { match, carrier, defender, strength } = scene();
    strength(defender, 95); strength(carrier, 40);
    resolveContacts(match, [{ a: carrier, b: defender, speed: 13 }]);
    expect(carrier.action).toBe('fall');
    expect(['stumble', 'fall']).not.toContain(defender.action);
    expect(match.ball.ownerId).toBeNull();
  });

  it('lets an even, gentle contact pass', () => {
    const { match, carrier, defender, strength } = scene();
    strength(defender, 70); strength(carrier, 70);
    resolveContacts(match, [{ a: carrier, b: defender, speed: 5 }]);
    expect(carrier.action).not.toBe('stumble');
    expect(match.ball.ownerId).toBe(carrier.player.id);
  });

  it('adds up knocks in quick succession and forgets them after a second', () => {
    const { match, carrier, defender, strength } = scene();
    strength(defender, 80); strength(carrier, 60);
    const knock = () => resolveContacts(match, [{ a: carrier, b: defender, speed: 5.6 }]);
    knock();
    expect(carrier.action).not.toBe('stumble');
    const shaken = bodyBalance(match, carrier);
    settleBalance(match, 1);
    expect(match.football.sway).toBeUndefined();
    expect(bodyBalance(match, carrier)).toBeGreaterThan(shaken);
    for (let count = 0; count < 4 && carrier.action !== 'stumble'; count++) knock();
    expect(carrier.action).toBe('stumble');
  });

  it('keeps a fallen player out of the game until he is up again', () => {
    const { match, carrier, defender } = scene();
    match.ball.ownerId = null;
    match.setAction(defender, 'fall', true);
    defender.tackleCooldown = 0;
    match.ball.ownerId = carrier.player.id;
    match.attemptTackle(defender, false);
    match.attemptTackle(defender, true);
    expect(defender.action).toBe('fall');
    expect(match.football.shoulderDuel).toBeFalsy();
    expect(match.football.pendingTackles ?? []).toHaveLength(0);
  });
});

describe('Body shape', () => {
  it('is wider across the shoulders than from chest to back', () => {
    const facing = { facingX: 1, facingY: 0 };
    expect(bodyRadius(facing, 0, 1)).toBeGreaterThan(bodyRadius(facing, 1, 0) + 0.1);
    const { match, carrier, defender } = scene();
    const settled = (x: number, y: number) => {
      Object.assign(carrier, { x: 50, y: 30, vx: 0, vy: 0 }); Object.assign(defender, { x: 50 + x, y: 30 + y, vx: 0, vy: 0 });
      for (let step = 0; step < 40; step++) new PlayerCollisionGrid().resolve([carrier, defender]);
      return Math.hypot(defender.x - carrier.x, defender.y - carrier.y);
    };
    expect(match.actors).toContain(carrier);
    expect(settled(0, 0.5)).toBeGreaterThan(settled(0.5, 0) + 0.2);
  });
});

describe('Shielding', () => {
  /** The defender stands to the left (smaller y) of a slow carrier. */
  function shielded(held: boolean) {
    const duel = scene();
    Object.assign(duel.carrier, { vx: 2, vy: 0, action: 'close-control' });
    Object.assign(duel.defender, { x: 50, y: 28.9, vx: 0, vy: 0, facingX: 0, facingY: 1 });
    Object.assign(duel.match.ball, { x: 50.3, y: 30, vx: 2 });
    steer(duel.match, duel.carrier, 0);
    duel.match.previousInput = { ...duel.match.previousInput, jockey: held };
    return duel;
  }

  it('takes the ball to the side away from the opponent', () => {
    const { match, carrier } = shielded(true);
    expect(shieldOffset(match, carrier).y).toBeGreaterThan(0.2);
    match.ball.controlledTouch = 1;
    directDribbleTouch(match, carrier, 2, true, 1.35);
    expect(match.ball.vy).toBeGreaterThan(0.5);
    const open = shielded(false);
    expect(shieldOffset(open.match, open.carrier).y).toBe(0);
  });

  it('holds a tackle from behind off with the body, which a carrier who does not shield cannot', () => {
    const outcome = (held: boolean) => {
      const { match, carrier, defender, strength } = shielded(held);
      strength(carrier, 85);
      Object.assign(carrier, { vx: 0, vy: 0 });
      Object.assign(defender, { x: 49.1, y: 30.42, facingX: 1, facingY: 0, vx: 0, vy: 0 });
      Object.assign(match.ball, { x: 50.35, y: 30.42, vx: 0, vy: 0 });
      match.attemptTackle(defender, false);
      match.tick += 4;
      match.processTackles();
      return match.football.lastTackle?.outcome;
    };
    expect(outcome(true)).toBe('missed');
    expect(outcome(false)).not.toBe('missed');
  });

  it('is steadier in the low stance, and less steady when already knocked', () => {
    const { match, carrier } = shielded(true);
    const low = bodyBalance(match, carrier);
    carrier.action = 'carry';
    const upright = bodyBalance(match, carrier);
    expect(low).toBeGreaterThan(upright);
    addSway(match, carrier, 0.5);
    expect(bodyBalance(match, carrier)).toBeLessThan(upright);
    expect(T.body.stumbleAt).toBeLessThan(T.body.fallAt);
  });
});

describe('Aerial duels', () => {
  /** A cross drops between two men; the first stands `gapA` from it, the second `gapB`. */
  function jump(gapA: number, gapB: number, physicalA = 75, physicalB = 75) {
    const duel = scene();
    const { match, carrier, defender, strength } = duel;
    for (const actor of match.actors) actor.active = actor === carrier || actor === defender;
    strength(carrier, physicalA); strength(defender, physicalB);
    Object.assign(carrier, { x: 60, y: 30 - gapA, vx: 0, vy: 0 });
    Object.assign(defender, { x: 60, y: 30 + gapB, vx: 0, vy: 0 });
    Object.assign(match.ball, { x: 60, y: 30, z: 2.3, vx: 9, vy: 0, vz: -2, ownerId: null, lastTouchPlayerId: null, controlledTouch: 1 });
    match.tryHeader();
    return duel;
  }

  it('goes to the better placed man even when the other is much stronger', () => {
    const { match, carrier, defender } = jump(0.15, 0.7, 60, 95);
    expect(match.ball.lastTouchPlayerId).toBe(carrier.player.id);
    // The beaten man went up as well, and lands unsteady.
    expect(defender.action).toBe('header');
    expect(match.football.sway?.[defender.player.id]).toBeGreaterThan(0.1);
  });

  it('goes to the stronger man from equal positions', () => {
    const { match, defender } = jump(0.4, 0.4, 60, 95);
    expect(match.ball.lastTouchPlayerId).toBe(defender.player.id);
  });

  it('rewards the human who presses in time', () => {
    const winner = (press: boolean) => {
      const duel = scene();
      const { match, carrier, defender, strength } = duel;
      for (const actor of match.actors) actor.active = actor === carrier || actor === defender;
      strength(carrier, 75); strength(defender, 75);
      Object.assign(carrier, { x: 60, y: 29.6, vx: 0, vy: 0 }); Object.assign(defender, { x: 60, y: 30.4, vx: 0, vy: 0 });
      Object.assign(match.ball, { x: 60, y: 30, z: 2.3, vx: 9, vy: 0, vz: -2, ownerId: null, lastTouchPlayerId: null, controlledTouch: 1 });
      match.isHumanControlled = (actor) => actor === carrier;
      if (press) match.football.queuedAction = { kind: 'shoot', expiresTick: match.tick + T.aerial.pressTicks - 4, power: 0.5, aimX: 1, aimY: 0, finesse: false, low: false };
      match.tryHeader();
      return match.ball.lastTouchPlayerId === carrier.player.id;
    };
    expect(winner(true)).toBe(true);
    expect(winner(false)).toBe(false);
  });
});
