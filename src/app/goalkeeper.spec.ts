import { ArcadeMatch, MATCH_TICK } from './core/services/arcade-match';
import { launchDive, stepKeeper } from './core/football/ai/keeper-body';
import { ArcadeActor, FIELD_WIDTH } from './core/football/match-types';
import { kickOutcome } from './core/football/shootout';
import { MATCH_TUNING } from './core/football/tuning';
import { Rng } from './core/util';
import { createNewGame } from './data/generators';
import { EMPTY_MATCH_COMMAND, KeeperPhase, MatchCheckpoint, MatchCommand, MatchConfig, PendingKick } from './models/match.model';

const T = MATCH_TUNING.keeper;
const [home, away] = createNewGame({ managerName: 'Keeper', clubName: 'Keeper FC', seed: 52 }).teams;
const command = (patch: Partial<MatchCommand> = {}): MatchCommand => ({ ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...patch });

function newMatch(seed: number, patch: Partial<MatchConfig> = {}): ArcadeMatch {
  return new ArcadeMatch(home, away, {
    mode: 'instant', controllerMode: 'auto', seed, fixtureId: `gk-${seed}`, controlledTeamId: home.id, halfMinutes: 3, difficulty: 'normal', assist: 'balanced',
    playerLockId: null, weather: 'clear', inputDevice: 'ai', effects: false, camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true }, ...patch,
  });
}
function rate(match: ArcadeMatch, keeper: ArcadeActor, goalkeeping: number): void {
  const stat = match.stat.bind(match);
  match.stat = (actor, name) => (actor === keeper && name === 'goalkeeping' ? goalkeeping : stat(actor, name));
}

interface Shot { dist: number; off: number; z?: number; speed?: number }
/** A striker `dist` metres out hits the ball exactly at a spot `off` metres beside the middle of the goal; the keeper has had time to take his place. */
function duel(seed: number, shot: Shot, patch: Partial<MatchConfig> = {}, goalkeeping = 75) {
  const match = newMatch(seed, patch), x = 105 - shot.dist, y = FIELD_WIDTH / 2, speed = shot.speed ?? 24;
  match.setupScenario({ home: [{ index: 10, x: x - 0.5, y }], away: [{ index: 0, x: 103.5, y }], ball: { x, y, owner: { side: 'home', index: 10 } } });
  const striker = match.actors.filter((actor) => actor.side === 'home')[10], keeper = match.actors.filter((actor) => actor.side === 'away')[0];
  rate(match, keeper, goalkeeping);
  Object.assign(striker, { facingX: 1, facingY: 0 });
  keeper.facingX = -1;
  const step = (input = EMPTY_MATCH_COMMAND) => { striker.decisionCooldown = 99; match.step(MATCH_TICK, input); };
  for (let i = 0; i < 24; i++) {
    Object.assign(striker, { x: x - 0.5, y, vx: 0, vy: 0 });
    Object.assign(match.ball, { ownerId: striker.player.id, x, y, z: 0.11, vx: 0, vy: 0, vz: 0, controlledTouch: 0 });
    step();
  }
  const real = match.shoot.bind(match);
  match.shoot = (...args: Parameters<ArcadeMatch['shoot']>) => {
    real(...args);
    const dy = y + shot.off - match.ball.y, way = Math.hypot(shot.dist, dy), time = way / speed;
    Object.assign(match.ball, { vx: shot.dist / way * speed, vy: dy / way * speed, vz: Math.min(9, ((shot.z ?? 0.3) - 0.11) / time + 4.905 * time), spin: 0, topspin: 0 });
  };
  const strike = () => match.scheduleKick(striker, { type: 'shoot', power: 0.7, aimX: 1, aimY: 0 } as unknown as PendingKick, 'shot');
  return { match, striker, keeper, step, strike };
}
function outcome(seed: number, shot: Shot, patch: Partial<MatchConfig> = {}, goalkeeping = 75): 'goal' | 'catch' | 'parry' | 'other' {
  const { match, keeper, step, strike } = duel(seed, shot, patch, goalkeeping);
  strike();
  for (let i = 0; i < 100; i++) {
    step();
    if (match.homeScore) return 'goal';
    if (keeper.contact?.kind === 'hand') return match.ball.ownerId === keeper.player.id ? 'catch' : goesOn(match, step);
    if (match.rule.phase !== 'playing') break;
  }
  return 'other';
}
/** After a touch that does not hold it the ball may still go in. */
function goesOn(match: ArcadeMatch, step: () => void): 'goal' | 'parry' {
  for (let i = 0; i < 30 && match.rule.phase === 'playing'; i++) step();
  return match.homeScore ? 'goal' : 'parry';
}
const share = (result: string, shot: Shot, patch: Partial<MatchConfig> = {}, goalkeeping = 75, seeds = 16) =>
  Array.from({ length: seeds }, (_, seed) => outcome(seed + 1, { ...shot, off: seed % 2 ? shot.off : -shot.off }, patch, goalkeeping)).filter((got) => got === result).length / seeds;

describe('The body of the goalkeeper', () => {
  it('goes through its phases one after the other and cannot be hurried', () => {
    const { match, keeper, step, strike } = duel(3, { dist: 13, off: 3.2 });
    expect(keeper.keeper?.phase ?? 'position').toBe('position');
    strike();
    const seen: KeeperPhase[] = ['position'], ways = new Set<string>();
    let before = { x: keeper.x, y: keeper.y }, set = 0, off = 0, up = 0;
    for (let i = 0; i < 200 && !up; i++) {
      const phase = keeper.keeper!.phase, flying = keeper.keeper!.dive;
      step();
      const now = keeper.keeper!.phase;
      if (now !== seen.at(-1)) seen.push(now);
      if (now === 'set' && !set) set = match.tick;
      if (now === 'takeoff' && phase !== 'takeoff') off = match.tick;
      if (off && now === 'position') up = match.tick;
      const moved = Math.hypot(keeper.x - before.x, keeper.y - before.y);
      expect(moved, `tick ${match.tick}`).toBeLessThan(7 / 60);
      if (flying && match.tick - flying.tick >= T.pushTicks && match.tick < flying.land) ways.add(`${keeper.vx.toFixed(4)}|${keeper.vy.toFixed(4)}`);
      before = { x: keeper.x, y: keeper.y };
    }
    const order = seen.filter((phase) => phase !== 'contact').filter((phase, index, all) => phase !== all[index - 1]);
    expect(order).toEqual(['position', 'set', 'takeoff', 'recover', 'position']);
    // On his toes before the ball leaves the foot, a moment to react, and once in the air always the same way.
    expect(off - set).toBeGreaterThan(9);
    expect(ways.size).toBe(1);
    // Getting up takes him the better part of a second.
    expect(up - off).toBeGreaterThan(55);
  });

  it('leaves later when the strike catches him moving or on the wrong foot', () => {
    const leaves = (vy: number) => {
      const { match, keeper, step, strike } = duel(5, { dist: 16, off: 3.2 });
      strike();
      while (match.football.pendingKick) {
        step();
        if (!vy) continue;
        // Still on his way instead of set.
        Object.assign(keeper, { vx: 0, vy });
        if (keeper.keeper) keeper.keeper.phase = 'position';
      }
      for (let i = 0; i < 4; i++) step();
      return keeper.keeper!.leaves! - match.activeShot!.releasedTick!;
    };
    const set = leaves(0), along = leaves(3), wrong = leaves(-3);
    expect(along).toBeGreaterThan(set + 3);
    expect(wrong).toBeGreaterThan(along + 3);
  });

  it('is beaten by a rebound while he is on the ground, not by the same ball when he stands', () => {
    const rebound = (down: boolean) => {
      const { match, keeper, striker, step } = duel(7, { dist: 11, off: 0 });
      if (down) {
        launchDive(match, keeper, { x: keeper.x, y: keeper.y - 2.5, z: 0.4 }, 0.4);
        for (let i = 0; i < 26; i++) step();
        expect(keeper.keeper!.phase).toBe('recover');
      }
      Object.assign(match.ball, { ownerId: null, x: 97, y: FIELD_WIDTH / 2, z: 0.11, vx: 17, vy: 1.5, vz: 2.5, spin: 0, topspin: 0, controlledTouch: 1, lastTouch: 'home', lastTouchPlayerId: striker.player.id });
      match.activeShot = { shooterId: striker.player.id, side: 'home', xG: 0.3, targetY: FIELD_WIDTH / 2, checkedKeeper: false, awaitingOnTarget: true };
      for (let i = 0; i < 50 && !match.homeScore; i++) step();
      return match.homeScore;
    };
    expect(rebound(true)).toBe(1);
    expect(rebound(false)).toBe(0);
  });

  it('flies on and gets up when the whistle goes in the middle of a dive', () => {
    const { match, keeper, step } = duel(8, { dist: 14, off: 0 });
    launchDive(match, keeper, { x: keeper.x, y: keeper.y + 3, z: 0.6 }, 0.4);
    for (let i = 0; i < 8; i++) step();
    const { land, up } = keeper.keeper!.dive!, y = keeper.y;
    match.setRestart('corner', 'home', 105, 0);
    expect(keeper.keeper!.dive).toMatchObject({ land, up });
    let before = keeper.y;
    while (match.tick < land) { step(); expect(Math.abs(keeper.y - before)).toBeLessThan(7 / 60); before = keeper.y; }
    expect(keeper.y).toBeGreaterThan(y + 0.5);
    while (match.tick <= up) step();
    expect(keeper.keeper?.dive).toBeUndefined();
  });

  it('presses a caught ball to his body until he stands again', () => {
    const { match, keeper, step } = duel(8, { dist: 14, off: 0 });
    launchDive(match, keeper, { x: keeper.x, y: keeper.y + 2, z: 0.6 }, 0.4);
    Object.assign(match.ball, { ownerId: keeper.player.id, z: 0.6, vx: 0, vy: 0, vz: 0 });
    match.football.keeperHold = { id: keeper.player.id, sinceTick: match.tick };
    const { land, up } = keeper.keeper!.dive!;
    while (match.tick < land + 14) match.step(MATCH_TICK, EMPTY_MATCH_COMMAND);
    expect(match.ball.z).toBeLessThan(0.55);
    while (match.tick < up + 12) match.step(MATCH_TICK, EMPTY_MATCH_COMMAND);
    expect(match.ball.z).toBeGreaterThan(0.95);
  });

  it('comes through a checkpoint in the middle of a dive', () => {
    const { match, keeper, step, strike } = duel(9, { dist: 14, off: 3 });
    strike();
    for (let i = 0; i < 90 && keeper.keeper?.phase !== 'takeoff'; i++) step();
    expect(keeper.keeper!.dive).toBeDefined();
    const saved = JSON.parse(JSON.stringify(match.checkpoint())) as MatchCheckpoint, copy = newMatch(9);
    expect(copy.restore(saved)).toBe(true);
    const twin = copy.actors.find((actor) => actor.player.id === keeper.player.id)!;
    expect(twin.keeper).toEqual(keeper.keeper);
    expect(copy.stateHash()).toBe(match.stateHash());
    // An old save knows no phases: the dive is played to its end all the same.
    for (const actor of saved.actors) delete actor.keeper;
    const old = newMatch(9);
    expect(old.restore(saved)).toBe(true);
    for (let i = 0; i < 120; i++) old.step(MATCH_TICK, EMPTY_MATCH_COMMAND);
    expect(old.actors.find((actor) => actor.player.id === keeper.player.id)!.action).not.toBe('keeper-dive');
  });
});

describe('Saves out of place and time', () => {
  it('holds a central shot, parries a hard one and is beaten by a placed one', () => {
    expect(share('catch', { dist: 16, off: 0.3, speed: 21 })).toBeGreaterThan(0.8);
    expect(share('parry', { dist: 14, off: 0.6, z: 1.1, speed: 32 })).toBeGreaterThan(0.8);
    expect(share('goal', { dist: 11, off: 3.3, z: 1.1, speed: 29 })).toBeGreaterThan(0.75);
    // Placed as well but without pace it is a matter of how he reads it.
    const soft = share('goal', { dist: 11, off: 3.3 });
    expect(soft).toBeGreaterThan(0.3);
    expect(soft).toBeLessThan(0.9);
    // From far out the same corner is his.
    expect(share('goal', { dist: 25, off: 3 })).toBe(0);
  }, 30_000);

  it('needs a better keeper for the harder ones', () => {
    const corner = { dist: 13, off: 2.9 };
    expect(share('goal', corner, {}, 45)).toBeGreaterThan(share('goal', corner, {}, 92) + 0.3);
    const hard = { dist: 18, off: 0.4, z: 1, speed: 25 };
    expect(share('catch', hard, {}, 92)).toBeGreaterThan(share('catch', hard, {}, 45) + 0.3);
  }, 30_000);

  it('gives the keeper of a hard opponent no better hands than that of an easy one', () => {
    const hands = (difficulty: MatchConfig['difficulty']) => [0.3, 2.2].map((off) => Array.from({ length: 6 }, (_, seed) => {
      const { match, keeper, step, strike } = duel(seed + 1, { dist: 16, off }, { difficulty, mode: 'play', controllerMode: 'human' });
      strike();
      while (match.football.pendingKick) step();
      // Both are made to stand the same way: only the body is compared here.
      Object.assign(keeper, { vx: 0, vy: 0 });
      Object.assign(keeper.keeper!, { phase: 'set', since: match.tick - 20, read: undefined });
      step();
      return keeper.keeper!.leaves! - match.activeShot!.releasedTick!;
    }));
    expect(hands('hard')).toEqual(hands('easy'));
  }, 30_000);

  it('pushes the ball away from the goal, further to the side the better he is', () => {
    const parried = (goalkeeping: number) => {
      const { match, keeper, striker } = duel(4, { dist: 14, off: 0 }, {}, goalkeeping);
      Object.assign(keeper, { x: 103.5, y: 34, vx: 0, vy: 0, keeper: undefined });
      Object.assign(match.ball, { ownerId: null, x: 103, y: 34.6, z: 1, vx: 31, vy: 1, vz: 0, spin: 0, topspin: 0, controlledTouch: 1, lastTouch: 'home', lastTouchPlayerId: striker.player.id });
      match.activeShot = { shooterId: striker.player.id, side: 'home', xG: 0.3, targetY: 34, checkedKeeper: false, awaitingOnTarget: true, keeperQuality: 0.5, keeperHands: 0.5 };
      match.handlePostsAndKeeper();
      expect(match.ball.ownerId).toBeNull();
      return { away: -match.ball.vx, aside: match.ball.vy };
    };
    const poor = parried(45), good = parried(92);
    for (const { away, aside } of [poor, good]) { expect(away).toBeGreaterThan(0); expect(aside).toBeGreaterThan(0); }
    expect(good.aside / good.away).toBeGreaterThan(poor.aside / poor.away * 1.4);
  });

  it('spills a ball only in the wet, seldom, and says so', () => {
    const spills = (weather: MatchConfig['weather'], sure: number) => {
      const { match, keeper, striker } = duel(4, { dist: 14, off: 0 }, { weather });
      Object.assign(keeper, { x: 103.5, y: 34, vx: 0, vy: 0, keeper: undefined });
      Object.assign(match.ball, { ownerId: null, x: 103, y: 34.1, z: 0.9, vx: 24, vy: 0, vz: 0, spin: 0, topspin: 0, controlledTouch: 1, lastTouch: 'home', lastTouchPlayerId: striker.player.id });
      match.activeShot = { shooterId: striker.player.id, side: 'home', xG: 0.3, targetY: 34, checkedKeeper: false, awaitingOnTarget: true, keeperQuality: 0.5, keeperHands: sure };
      match.handlePostsAndKeeper();
      return match.events.some((event) => event.messageKey === 'match.spill' || event.messageKey === 'match.slipThrough');
    };
    expect(spills('rain', 0.001)).toBe(true);
    expect(spills('clear', 0.001)).toBe(false);
    const often = Array.from({ length: 200 }, (_, index) => spills('rain', index / 200)).filter(Boolean).length / 200;
    expect(often).toBeGreaterThan(0.01);
    expect(often).toBeLessThan(0.08);
  }, 20_000);
});

describe('The keeper in the hands of the player', () => {
  /** An attacker of the computer alone in front of the player's goal. */
  function alone(keeperControl: MatchConfig['keeperControl']) {
    const match = newMatch(21, { mode: 'play', controllerMode: 'human', keeperControl });
    match.setupScenario({ home: [{ index: 0, x: 1.5, y: 34 }, { index: 5, x: 48, y: 30 }], away: [{ index: 10, x: 16, y: 35 }], ball: { x: 15.5, y: 35, owner: { side: 'away', index: 10 } } });
    match.tick += 40;
    const keeper = match.actors.filter((actor) => actor.side === 'home')[0], striker = match.actors.filter((actor) => actor.side === 'away')[10];
    match.selectedPlayerId = match.actors.filter((actor) => actor.side === 'home')[5].player.id;
    const step = (input = command()) => {
      if (match.ball.ownerId === striker.player.id) { Object.assign(striker, { x: 16, y: 35, vx: 0, vy: 0 }); striker.decisionCooldown = 99; }
      match.step(MATCH_TICK, input);
    };
    return { match, keeper, striker, step };
  }

  it('gives him to the player one on one, only when asked for', () => {
    const byHand = alone('manual'), automatic = alone('auto');
    for (let i = 0; i < 60; i++) { byHand.step(); automatic.step(); }
    expect(byHand.match.selectedPlayerId).toBe(byHand.keeper.player.id);
    expect(automatic.match.selectedPlayerId).not.toBe(automatic.keeper.player.id);
    // The danger is over: he gets a defender back.
    const { match, keeper, striker } = byHand;
    Object.assign(match.ball, { ownerId: null, x: 60, y: 30, z: 0.11, vx: 0, vy: 0, vz: 0 });
    Object.assign(striker, { x: 70, y: 30 });
    for (let i = 0; i < 90; i++) match.step(MATCH_TICK, command());
    expect(match.selectedPlayerId).not.toBe(keeper.player.id);
  });

  it('dives where and when the player says, and not on his own', () => {
    for (const side of [-1, 1]) {
      const { match, keeper, step } = alone('manual');
      for (let i = 0; i < 40; i++) step();
      for (let i = 0; i < 10; i++) step(command({ jockey: true }));
      expect(keeper.keeper!.phase).toBe('set');
      const y = keeper.y;
      step(command({ moveY: side, shoot: true }));
      expect(keeper.action).toBe('keeper-dive');
      for (let i = 0; i < 20; i++) step(command({ moveY: -side }));
      expect((keeper.y - y) * side).toBeGreaterThan(0.8);
      expect(match.football.pendingTackles ?? []).toHaveLength(0);
    }
    const { match, keeper, striker, step } = alone('manual');
    for (let i = 0; i < 40; i++) step();
    const from = keeper.y;
    match.shoot(striker, 0.8, -1, 0.85, false, false);
    for (let i = 0; i < 30; i++) { match.step(MATCH_TICK, command()); expect(keeper.action).not.toBe('keeper-dive'); }
    expect(Math.abs(keeper.y - from)).toBeLessThan(0.3);
  });

  it('is called as soon as nobody can catch the attacker, also when the player does all the switching himself', () => {
    for (const autoSwitch of ['receivers', 'manual'] as const) {
      const match = newMatch(22, { mode: 'play', controllerMode: 'human', keeperControl: 'manual', autoSwitch });
      match.setupScenario({ home: [{ index: 0, x: 2, y: 34 }, { index: 5, x: 62, y: 30 }], away: [{ index: 10, x: 42, y: 36 }], ball: { x: 41.4, y: 36, owner: { side: 'away', index: 10 } } });
      match.tick += 40;
      const keeper = match.actors.filter((actor) => actor.side === 'home')[0], striker = match.actors.filter((actor) => actor.side === 'away')[10];
      const defender = match.actors.filter((actor) => actor.side === 'home')[5];
      match.selectedPlayerId = defender.player.id;
      let marked = false;
      for (let i = 0; i < 60 && match.selectedPlayerId !== keeper.player.id; i++) {
        Object.assign(striker, { vx: -6.5, vy: 0, facingX: -1, facingY: 0 });
        match.step(MATCH_TICK, command());
        marked ||= match.selectedPlayerId === defender.player.id && match.switchTargets().first === keeper.player.id;
      }
      expect(match.selectedPlayerId, autoSwitch).toBe(keeper.player.id);
      expect(marked, autoSwitch).toBe(true);
      expect(striker.x).toBeGreaterThan(28);
      // The attack is over: he gets a defender back.
      Object.assign(match.ball, { ownerId: null, x: 70, y: 30, z: 0.11, vx: 0, vy: 0, vz: 0 });
      Object.assign(striker, { x: 80, y: 30, vx: 0, vy: 0 });
      for (let i = 0; i < 200; i++) match.step(MATCH_TICK, command());
      expect(match.selectedPlayerId, autoSwitch).toBe(defender.player.id);
    }
  });

  it('goes to where the ball comes when the player has chosen the right side, and the wrong way when he has not', () => {
    const goals = (off: number, side: number, delay: number) => {
      const match = newMatch(24, { mode: 'play', controllerMode: 'human', keeperControl: 'manual' });
      match.setupScenario({ home: [{ index: 0, x: 1.5, y: 34 }, { index: 5, x: 60, y: 10 }], away: [{ index: 10, x: 22, y: 34 }], ball: { x: 18, y: 34 } });
      const keeper = match.actors.filter((actor) => actor.side === 'home')[0], striker = match.actors.filter((actor) => actor.side === 'away')[10];
      match.selectedPlayerId = keeper.player.id;
      match.football.selectionUntilTick = match.tick + 10_000;
      Object.assign(keeper, { x: 1.6, y: 34, vx: 0, vy: 0, keeper: { phase: 'set', since: match.tick - 30, until: 0 } });
      Object.assign(match.ball, { ownerId: null, x: 18, y: 34, z: 0.2, vx: -24, vy: 24 * off / 16.4, vz: 3, spin: 0, topspin: 0, controlledTouch: 1, lastTouch: 'away', lastTouchPlayerId: striker.player.id });
      match.activeShot = { shooterId: striker.player.id, side: 'away', xG: 0.3, targetY: 34 + off, checkedKeeper: false, awaitingOnTarget: true, keeperQuality: 0.5, keeperHands: 0.5 };
      for (let i = 0; i < 80 && match.rule.phase === 'playing'; i++) match.step(MATCH_TICK, i === delay ? command({ moveY: side, shoot: true }) : command());
      return match.awayScore;
    };
    for (const off of [0.6, 1.1, 1.6, 2.2, 2.8]) for (const delay of [0, 6, 12]) {
      expect(goals(off, 1, delay), `${off} m, ${delay} ticks`).toBe(0);
      expect(goals(-off, -1, delay), `${-off} m, ${delay} ticks`).toBe(0);
    }
    expect(goals(2.2, -1, 6)).toBe(1);
    expect(goals(2.2, 1, 34)).toBe(1);
  }, 20_000);

  function penalty(keeperControl: MatchConfig['keeperControl'], seed = 31) {
    const match = newMatch(seed, { mode: 'play', controllerMode: 'human', keeperControl });
    for (let i = 0; i < 20; i++) match.step(MATCH_TICK, command());
    match.setRestart('penalty', 'away', 0, 0);
    const keeper = match.actors.find((actor) => actor.side === 'home' && actor.player.positionGroup === 'GK')!;
    let waited = 0;
    const step = (input = command()) => { match.step(MATCH_TICK, input); if (match.rule.phase === 'penalty') waited++; };
    return { match, keeper, step, waited: () => waited };
  }

  it('lets the player see the run-up of a penalty, never the same length, and choose the moment', () => {
    const waits = [31, 32, 33].map((seed) => {
      const { match, keeper, step, waited } = penalty('manual', seed);
      step();
      expect(match.selectedPlayerId).toBe(keeper.player.id);
      while (match.rule.phase === 'penalty') step();
      expect(keeper.keeper?.dive).toBeUndefined();
      return waited();
    });
    expect(Math.min(...waits)).toBeGreaterThanOrEqual(Math.floor(T.penaltyWait * 60) - 1);
    expect(new Set(waits).size).toBeGreaterThan(1);
    const { match, keeper, step } = penalty('manual');
    for (let i = 0; i < 60; i++) step();
    step(command({ moveY: -1, shoot: true }));
    expect(match.rule.phase).toBe('penalty');
    expect(keeper.action).toBe('keeper-dive');
    // Automatic: struck at once as ever, and the stick alone gives the corner.
    const plain = penalty('auto');
    while (plain.match.rule.phase === 'penalty') plain.step(command({ moveY: 1 }));
    expect(plain.waited()).toBeLessThan(40);
    expect(plain.keeper.actionTarget!.y).toBeGreaterThan(34);
  });

  it('keeps him on his line until the penalty is struck, and leaves both corners to the taker', () => {
    let middle = 0;
    for (let seed = 40; seed < 64; seed++) {
      const { match, keeper, step } = penalty('manual', seed);
      let ticks = 0;
      while (match.rule.phase === 'penalty') { step(command({ shoot: ticks++ % 8 < 4 })); if (match.rule.phase === 'penalty') expect(keeper.keeper?.dive).toBeUndefined(); }
      if (Math.abs(match.activeShot!.targetY - FIELD_WIDTH / 2) < 1.2) middle++;
    }
    expect(middle).toBeLessThan(10);
  }, 20_000);

  it('lets the automatic keeper guess like every other when the player names no corner', () => {
    const ways = Array.from({ length: 12 }, (_, seed) => {
      const { match, keeper, step } = penalty('auto', 40 + seed);
      while (match.rule.phase === 'penalty') step();
      return Math.sign(keeper.keeper?.dive?.vy ?? 0);
    });
    expect(ways).toContain(-1);
    expect(ways).toContain(1);
  }, 20_000);

  it('punishes a dive in the shoot-out that comes too early or too late', () => {
    const scored = (timing?: number) => {
      const rng = new Rng(77);
      let goals = 0;
      for (let index = 0; index < 4000; index++) if (kickOutcome(75, 70, 0, { aim: -1, power: false }, -1, rng, timing).scored) goals++;
      return goals / 4000;
    };
    expect(scored(0)).toBeLessThan(scored());
    expect(scored(-0.6)).toBeGreaterThan(scored(0) + 0.2);
    expect(scored(0.4)).toBeGreaterThan(scored(0) + 0.2);
  });

  it('shows the easy opponent no swing of the leg, by decision and not by ability', () => {
    const sets = (difficulty: MatchConfig['difficulty']) => {
      const { match, keeper, step, strike } = duel(3, { dist: 16, off: 2 }, { difficulty, mode: 'play', controllerMode: 'human' });
      strike();
      step(); step();
      expect(match.football.pendingKick).not.toBeNull();
      return keeper.keeper?.phase === 'set';
    };
    expect(sets('hard')).toBe(true);
    expect(sets('easy')).toBe(false);
  });
});

describe('Out of his hands', () => {
  function holding(mates: { index: number; x: number; y: number }[], rivals: { index: number; x: number; y: number }[] = [], patch: Partial<MatchConfig> = {}) {
    const match = newMatch(41, { mode: 'play', controllerMode: 'human', assist: 'assisted', ...patch });
    match.setupScenario({ home: [{ index: 0, x: 6, y: 34 }, ...mates], away: rivals, ball: { x: 6.3, y: 34, owner: { side: 'home', index: 0 } } });
    match.tick += 40;
    const keeper = match.actors.filter((actor) => actor.side === 'home')[0];
    match.selectedPlayerId = keeper.player.id;
    match.football.keeperHold = { id: keeper.player.id, sinceTick: match.tick };
    match.football.selectionUntilTick = match.tick + 10_000;
    const still = () => { for (const actor of match.actors) if (actor !== keeper) { actor.decisionCooldown = 99; actor.vx = actor.vy = 0; actor.intentX = actor.x; actor.intentY = actor.y; } };
    const step = (input = command()) => { still(); match.step(MATCH_TICK, input); };
    step();
    return { match, keeper, step };
  }
  function play({ match, keeper, step }: ReturnType<typeof holding>, button: Partial<MatchCommand>, ticks: number) {
    for (let i = 0; i < ticks; i++) step(command(button));
    const shown = match.aimPreview(), target = match.passPreview()?.actor;
    const line = shown ? Array.from(shown.points.slice(0, shown.count * 3)) : [];
    step(command({ aimX: button.aimX, aimY: button.aimY, moveX: button.moveX, moveY: button.moveY }));
    const kick = match.football.pendingKick;
    let wait = 0;
    while (match.ball.ownerId === keeper.player.id && wait < 60) { step(); wait++; }
    return { line, target, kick, action: keeper.action, wait };
  }

  it('rolls, throws and kicks: each with its own reach and time to get ready', () => {
    const rolled = play(holding([{ index: 3, x: 16, y: 38 }]), { pass: true, aimX: 1, aimY: 0.4 }, 6);
    const thrown = play(holding([{ index: 3, x: 32, y: 40 }]), { pass: true, aimX: 1, aimY: 0.2 }, 40);
    const kicked = play(holding([{ index: 9, x: 56, y: 40 }]), { shoot: true, aimX: 1, aimY: 0.1 }, 40);
    expect([rolled.action, thrown.action, kicked.action]).toEqual(['keeper-roll', 'keeper-throw', 'keeper-kick']);
    expect(rolled.wait).toBeLessThan(thrown.wait);
    expect(thrown.wait).toBeLessThan(kicked.wait);
    // Over a man in between it is thrown even when it is short.
    expect(play(holding([{ index: 3, x: 16, y: 34 }], [{ index: 5, x: 11.5, y: 34 }]), { pass: true, aimX: 1, aimY: 0 }, 6).action).toBe('keeper-throw');
  });

  it('lets nothing out of his hands before he stands again after a dive', () => {
    for (const button of ['pass', 'shoot'] as const) {
      const { match, keeper, step } = holding([{ index: 3, x: 20, y: 38 }]);
      launchDive(match, keeper, { x: keeper.x, y: keeper.y + 2, z: 0.4 }, 0.4);
      const { land, up } = keeper.keeper!.dive!;
      while (match.tick < land + 2) step();
      for (let i = 0; i < 4; i++) step(command({ [button]: true, aimX: 1, aimY: 0.2 }));
      step(command({ aimX: 1, aimY: 0.2 }));
      expect(match.football.pendingKick?.type).toBe('release');
      let out = 0;
      while (!out && match.tick < up + 60) { step(); if (match.ball.ownerId !== keeper.player.id) out = match.tick; }
      expect(out - up, button).toBeGreaterThanOrEqual(T.release[button === 'pass' ? 'roll' : 'punt'].ready);
      expect(out - up, button).toBeLessThan(40);
      expect(keeper.keeper!.phase).toBe('position');
    }
  });

  it('may not pick up again what he has just let go of', () => {
    const picksUp = (touched: boolean) => {
      const { match, keeper, step } = holding([{ index: 3, x: 40, y: 60 }], [], { assist: 'manual' });
      for (let i = 0; i < 3; i++) step(command({ pass: true, aimX: 0.1, aimY: 1 }));
      step(command({ aimX: 0.1, aimY: 1 }));
      while (match.ball.ownerId === keeper.player.id) step();
      for (let i = 0; i < 30; i++) step();
      const other = match.actors.find((actor) => actor.side === 'away')!;
      Object.assign(match.ball, { ownerId: null, x: keeper.x + 0.3, y: keeper.y, z: 0.6, vx: 0, vy: 0, vz: 0, controlledTouch: 1, ...(touched && { lastTouch: 'away', lastTouchPlayerId: other.player.id }) });
      match.lastPasser = null;
      match.handlePostsAndKeeper();
      return match.football.keeperHold?.id === keeper.player.id;
    };
    expect(picksUp(false)).toBe(false);
    expect(picksUp(true)).toBe(true);
  });

  it('plays what the line and the marker have shown', () => {
    for (const [button, x, y] of [['pass', 17, 38], ['pass', 33, 42], ['lob', 55, 28]] as const) {
      const scene = holding([{ index: 7, x, y }]), { match, step } = scene;
      const normal = match.rng.normal.bind(match.rng);
      match.rng.normal = (mean: number) => (normal(mean, 1), mean);
      const { line, target, kick } = play(scene, { [button]: true, aimX: 1, aimY: (y - 34) / (x - 6) }, x > 30 ? 40 : 8);
      expect(line.length).toBeGreaterThan(6);
      expect(kick!.forcedId).toBe(target!.player.id);
      const end = { x: line.at(-3)!, y: line.at(-2)! };
      let nearest = Infinity;
      for (let i = 0; i < 160 && !(match.ball.ownerId); i++) { nearest = Math.min(nearest, Math.hypot(match.ball.x - end.x, match.ball.y - end.y)); step(); }
      // A rolled ball is taken a step before the end of the line.
      expect(nearest, `${button} to ${x}`).toBeLessThan(1.6);
    }
  });

  it('does not take a button for a throw that was still down from the save', () => {
    const { match, keeper, step } = holding([{ index: 3, x: 20, y: 36 }]);
    match.football.keeperHold!.stale = undefined;
    match.previousInput = command({ shoot: true, through: true });
    for (let i = 0; i < 10; i++) step(command({ shoot: true, through: true }));
    step(); step();
    expect(match.ball.ownerId).toBe(keeper.player.id);
    expect(match.football.pendingKick).toBeNull();
    for (let i = 0; i < 8; i++) step(command({ shoot: true }));
    step();
    expect(match.football.pendingKick?.type).toBe('release');
  });

  it('keeps an opponent right in front of him from blocking the throw', () => {
    const scene = holding([{ index: 3, x: 18, y: 34 }], [{ index: 5, x: 7.6, y: 34 }]), { match, keeper, step } = scene;
    const rival = match.actors.filter((actor) => actor.side === 'away')[5];
    play(scene, { pass: true, aimX: 1, aimY: 0 }, 8);
    expect(match.ball.ownerId).toBeNull();
    for (let i = 0; i < 40; i++) { step(); expect(match.ball.ownerId).not.toBe(rival.player.id); }
    expect(match.ball.lastTouchPlayerId).not.toBe(rival.player.id);
    expect(match.ball.x).toBeGreaterThan(keeper.x + 6);
  });

  it('lets the computer look for the free man', () => {
    const auto = (mates: { index: number; x: number; y: number }[], rivals: { index: number; x: number; y: number }[]) => {
      const { match, keeper, step } = holding(mates, rivals, { controllerMode: 'auto' });
      for (let i = 0; i < 480 && match.ball.ownerId === keeper.player.id; i++) step();
      return { action: keeper.action, to: match.lastPasser ? match.intendedReceiverId : null, ids: mates.map(({ index }) => match.actors.filter((actor) => actor.side === 'home')[index].player.id) };
    };
    const short = auto([{ index: 2, x: 17, y: 44 }, { index: 3, x: 17, y: 24 }], [{ index: 9, x: 17, y: 42.5 }]);
    expect(short.action).toBe('keeper-roll');
    expect(short.to).toBe(short.ids[1]);
  });

  it('is told apart from standing by the step of the body', () => {
    const { match, keeper } = holding([{ index: 3, x: 20, y: 36 }]);
    expect(stepKeeper(match, keeper, MATCH_TICK, null)).toBe(false);
  });
});
