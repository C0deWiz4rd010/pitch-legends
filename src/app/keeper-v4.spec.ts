import { ArcadeMatch, MATCH_TICK } from './core/services/arcade-match';
import { keeperDive, keeperPositionIntent } from './core/football/keeper-ai';
import { MATCH_TUNING } from './core/football/tuning';
import { FIELD_WIDTH } from './core/football/match-types';
import { createNewGame } from './data/generators';
import { EMPTY_MATCH_COMMAND } from './models/match.model';

function autoMatch(seed: number): ArcadeMatch {
  const game = createNewGame({ managerName: 'Keeper', clubName: 'Keeper FC', seed: 52 });
  const [home, away] = game.teams;
  return new ArcadeMatch(home, away, {
    mode: 'instant', controllerMode: 'auto', seed, fixtureId: `keeper-${seed}`, controlledTeamId: home.id, halfMinutes: 3,
    difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'ai',
    camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true },
  });
}

describe('Goalkeeper 2.0', () => {
  it('reaches a far corner when the shot gives him time, but not from close range', () => {
    const match = autoMatch(1);
    const keeper = match.actors.find((actor) => actor.side === 'home' && actor.player.positionGroup === 'GK')!;
    keeper.x = 2; keeper.y = FIELD_WIDTH / 2; keeper.action = 'keeper-ready';
    // 12 m out at 20 m/s towards a point 2.5 m beside him, who needs 0.3 s to react.
    const far = { ...match.ball, ownerId: null, x: 13.6, y: keeper.y, z: 0.3, vx: -20, vy: 4.4, vz: 2.5 };
    expect(keeperDive(keeper, far, 80, false, 0.3)?.reachable).toBe(true);
    // The same corner from 4 m: no time to get there.
    expect(keeperDive(keeper, { ...far, x: 6, vy: 12 }, 80, false, 0.2)?.reachable).toBe(false);
    // A better keeper covers more of the goal than a poor one at the edge of the reach.
    expect(keeperDive(keeper, far, 95, false, 0.3)?.reachable).toBe(true);
    expect(keeperDive(keeper, far, 40, false, 0.3)?.reachable).toBe(false);
  });

  it('comes off his line when he is alone against the carrier', () => {
    const match = autoMatch(2);
    const keeper = match.actors.find((actor) => actor.side === 'home' && actor.player.positionGroup === 'GK')!;
    const ball = { ...match.ball, x: 18, y: FIELD_WIDTH / 2, z: 0, vx: 0, vy: 0, vz: 0 };
    const home = keeperPositionIntent(keeper, ball, true, 1);
    const out = keeperPositionIntent(keeper, ball, true, 1, true);
    expect(out.x).toBeGreaterThan(home.x + 3);
    expect(out.x).toBeLessThan(ball.x);
  });

  it('reads curl after the release while a shot is still reachable', () => {
    const match = autoMatch(3);
    const keeper = match.actors.find(actor => actor.side === 'home' && actor.player.positionGroup === 'GK')!;
    Object.assign(keeper, { x: 2, y: FIELD_WIDTH / 2, action: 'keeper-ready' });
    const ball = { ...match.ball, ownerId: null, x: 9, y: 35, z: 0.9, vx: -20, vy: 2, vz: 1.2, spin: -6 };
    const curled = keeperDive(keeper, ball, 80, false, 0.2);
    const straight = keeperDive(keeper, { ...ball, spin: 0 }, 80, false, 0.2);
    expect(curled?.y).toBeGreaterThan(straight!.y + 0.2);
  });

  it('counts a hand contact as a save only if the untouched flight would enter the goal', () => {
    for (const vy of [0, 20]) {
      const match = autoMatch(4);
      const keeper = match.actors.find(actor => actor.side === 'home' && actor.player.positionGroup === 'GK')!;
      Object.assign(keeper, { x: 4, y: FIELD_WIDTH / 2, action: 'keeper-ready' });
      match.rule.phase = 'playing';
      match.activeShot = { shooterId: 'x', side: 'away', xG: 0.1, targetY: 34, checkedKeeper: false, awaitingOnTarget: true };
      Object.assign(match.ball, { x: 4.2, y: keeper.y, z: 0.5, vx: -18, vy, vz: 0, controlledTouch: 0.4 });
      match.handlePostsAndKeeper();
      expect(keeper.contact?.kind).toBe('hand');
      expect(match.awayStats.shotsOnTarget).toBe(vy === 0 ? 1 : 0);
      expect(match.homeStats.saves).toBe(vy === 0 ? 1 : 0);
    }
  });

  it('keeps the ball for a moment after a catch and never longer than the limit', () => {
    let holds = 0, longest = 0, shortest = Infinity;
    for (const seed of [11, 12, 13, 14, 15, 16, 17, 18]) {
      const match = autoMatch(seed);
      let since: { id: string; tick: number } | null = null;
      for (let tick = 0; tick < 150_000 && !match.finished; tick++) {
        if (match.phase === 'halftime') match.resumeSecondHalf();
        if (match.phase === 'goalReplay') match.endReplay();
        match.step(MATCH_TICK, EMPTY_MATCH_COMMAND);
        const hold = match.football.keeperHold;
        if (hold && !since) since = { id: hold.id, tick: hold.sinceTick };
        else if (since && (!hold || hold.id !== since.id)) {
          // Only releases by the keeper himself count: a whistle or a lost ball ends a hold too.
          if (match.ball.lastTouchPlayerId === since.id && !match.ball.ownerId && match.rule.phase === 'playing') {
            const seconds = (match.tick - since.tick) / 60;
            holds++; longest = Math.max(longest, seconds); shortest = Math.min(shortest, seconds);
          }
          since = hold ? { id: hold.id, tick: hold.sinceTick } : null;
        }
      }
    }
    expect(holds).toBeGreaterThan(5);
    expect(shortest).toBeGreaterThanOrEqual(0.3);
    expect(longest).toBeLessThanOrEqual(MATCH_TUNING.keeper.holdMax + 1);
  }, 60_000);
});
