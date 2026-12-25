import { sentTo } from './core/football/ai/settled';
import { ArcadeActor, distance } from './core/football/match-types';
import { createPracticeTeams } from './core/football/practice';
import { MATCH_TUNING as T } from './core/football/tuning';
import { ArcadeMatch, MATCH_TICK } from './core/services/arcade-match';
import { Difficulty } from './models/game.model';
import { EMPTY_MATCH_COMMAND, MatchCommand } from './models/match.model';
import { Tactics } from './models/tactics.model';

interface Options { difficulty?: Difficulty; pressing?: Tactics['pressing']; seed?: number; x?: number; y?: number; facingX?: number; facingY?: number }

/** The player's man on the ball deep in his own half, both teams at their places; the player attacks to the right. */
function start({ difficulty = 'normal', pressing = 'medium', seed = 5, x = 25, y = 34, facingX = 1, facingY = 0 }: Options = {}) {
  const { home, away } = createPracticeTeams();
  away.tactics.pressing = pressing;
  const match = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', controlledTeamId: home.id, seed, fixtureId: 'settled', assist: 'balanced', halfMinutes: 3, difficulty,
    playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
  match.rule = { ...match.rule, phase: 'playing', restartSide: null };
  match.phase = 'firstHalf';
  match.tick = 100;
  const me = match.actors.find((actor) => actor.side === 'home' && actor.player.positionGroup === 'DEF')!;
  Object.assign(me, { x, y, vx: 0, vy: 0, facingX, facingY });
  match.selectedPlayerId = me.player.id;
  Object.assign(match.ball, { x: x + facingX * 0.4, y: y + facingY * 0.4, z: 0.11, vx: 0, vy: 0, vz: 0, ownerId: me.player.id, lastTouch: 'home', lastTouchPlayerId: me.player.id, controlledTouch: 0 });
  const step = (ticks: number, command: Partial<MatchCommand> = {}, until: () => boolean = () => false) => {
    for (let i = 0; i < ticks; i++) {
      match.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...command });
      if (until()) return i + 1;
    }
    return ticks;
  };
  /** Holds the man and his ball where they are, whatever happens to them. */
  const hold = (ticks: number, each?: () => void) => {
    for (let i = 0; i < ticks; i++) {
      match.football.pendingTackles = [];
      Object.assign(me, { x: 25, y: 34, vx: 0, vy: 0, facingX: 1, facingY: 0 });
      Object.assign(match.ball, { x: 25.4, y: 34, z: 0.11, vx: 0, vy: 0, vz: 0, ownerId: me.player.id, lastTouch: 'home', lastTouchPlayerId: me.player.id });
      step(1);
      each?.();
    }
  };
  const man = (id: string): ArcadeActor => match.actors.find((actor) => actor.player.id === id)!;
  return { match, me, step, hold, man };
}

describe('A man who stands there with the ball', () => {
  it.each(['low', 'medium', 'high'] as const)('is challenged in good time by opponents who press %s', (pressing) => {
    for (const command of [{}, { jockey: true }]) for (const difficulty of ['normal', 'hard'] as const) for (const seed of [1, 2, 3]) {
      const s = start({ pressing, difficulty, seed });
      const ticks = s.step(20 * 60, command, () => s.match.ball.ownerId !== s.me.player.id);
      expect(ticks).toBeLessThan(15 * 60);
    }
  });

  it('is left alone for a while first, longer by a weaker opponent', () => {
    const waited = (difficulty: Difficulty) => {
      const s = start({ difficulty, pressing: 'low' });
      let ticks = 0;
      while (!s.match.football.settled?.sent && ticks < 900) { s.hold(1); ticks++; }
      return ticks;
    };
    const [easy, normal, hard] = [waited('easy'), waited('normal'), waited('hard')];
    expect(easy).toBeGreaterThan(normal);
    expect(normal).toBeGreaterThan(hard);
    expect(hard).toBeGreaterThanOrEqual(T.settled.patience.hard);
    expect(easy).toBeLessThan(8 * 60);
  });

  it('has two men sent at him, and the one for the ball comes round to its side', () => {
    const s = start({ pressing: 'low' });
    let front = 0, watched = 0;
    s.hold(900, () => {
      const sent = sentTo(s.match, 'away');
      if (!sent || s.match.tick < 700) return;
      const first = s.man(sent[0]);
      watched++;
      if (distance(first, s.me) < 1.4 && first.x > s.me.x + 0.5) front++;
    });
    const sent = s.match.football.settled!.sent!;
    expect(sent).toHaveLength(2);
    expect(sent.map((id) => s.man(id).side)).toEqual(['away', 'away']);
    expect(front / watched).toBeGreaterThan(0.6);
    expect(distance(s.man(sent[1]), s.me)).toBeLessThan(2);
    // The others keep the shape.
    const near = s.match.actors.filter((actor) => actor.side === 'away' && !sent.includes(actor.player.id) && distance(actor, s.me) < 6);
    expect(near).toHaveLength(0);
  });

  it('meets a good tackler rather than the forward beside him', () => {
    const s = start();
    const forward = s.match.actors.find((actor) => actor.side === 'away' && actor.player.positionGroup === 'ATT')!;
    Object.assign(forward, { x: 27, y: 34 });
    s.hold(T.settled.patience.normal + T.settled.rethinkTicks * 2 + 5);
    const [first] = s.match.football.settled!.sent!;
    expect(s.match.stat(s.man(first), 'defending')).toBeGreaterThan(s.match.stat(forward, 'defending'));
  });

  it('is not kicked from behind while he shields it', () => {
    const fouls = () => {
      let sum = 0;
      for (let seed = 1; seed <= 40; seed++) {
        const s = start({ seed, pressing: 'high' });
        s.step(8 * 60, { jockey: true }, () => s.match.ball.ownerId !== s.me.player.id);
        sum += s.match.stats('away').fouls;
      }
      return sum;
    };
    const rule = T.settled as { backCaution: number }, caution = rule.backCaution, patient = fouls();
    rule.backCaution = T.tackle.behindCaution;
    const asEver = fouls();
    rule.backCaution = caution;
    expect(patient).toBeLessThanOrEqual(6);
    expect(asEver).toBeGreaterThan(patient + 3);
  }, 60_000);

  it('does not have the second man standing before the ball, where the first one wants to go', () => {
    for (let seed = 1; seed <= 24; seed++) {
      const s = start({ seed, facingX: 0, facingY: -1 });
      expect(s.step(20 * 60, {}, () => s.match.ball.ownerId !== s.me.player.id)).toBeLessThan(15 * 60);
    }
  }, 60_000);

  it.each([['the touchline', 25, 0.8], ['the goal line', 104.2, 22], ['the corner', 0.8, 0.8], ['the corner, a step away from it', 103.5, 66.5]] as const)(
    'is got at with his back to %s, by men who do not run on the spot', (_, x, y) => {
      let near = 0, stuck = 0;
      for (const command of [{}, { jockey: true }]) for (const [facingX, facingY] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const seed of [1, 2, 3]) {
        const s = start({ seed, x, y, facingX, facingY });
        let before: { man: ArcadeActor; x: number; y: number }[] = [];
        const ticks = s.step(20 * 60, command, () => {
          for (const { man, x: fromX, y: fromY } of before) {
            const pace = Math.hypot(man.vx, man.vy);
            if (distance(man, s.me) > 3) continue;
            near++;
            if (pace > 0.8 && Math.hypot(man.x - fromX, man.y - fromY) * 60 < pace * 0.4) stuck++;
          }
          before = (sentTo(s.match, 'away') ?? []).map((id) => s.man(id)).map((man) => ({ man, x: man.x, y: man.y }));
          return s.match.ball.ownerId !== s.me.player.id || s.match.rule.phase !== 'playing';
        });
        expect(ticks).toBeLessThan(15 * 60);
      }
      expect(near).toBeGreaterThan(300);
      expect(stuck / near).toBeLessThan(0.1);
    }, 60_000);
});

/** Moves the man and his ball along a path, whatever happens to them, and returns after how many ticks somebody is sent, or null. */
function lead(s: ReturnType<typeof start>, ticks: number, path: (tick: number) => [x: number, y: number]): number | null {
  for (let i = 0; i < ticks; i++) {
    const [x, y] = path(i), [nextX, nextY] = path(i + 1), vx = (nextX - x) * 60, vy = (nextY - y) * 60, pace = Math.hypot(vx, vy) || 1;
    s.match.football.pendingTackles = [];
    for (const other of s.match.actors) if (other.side === 'away') other.tackleCooldown = 1;
    Object.assign(s.me, { x, y, vx, vy, facingX: vx / pace, facingY: vy / pace });
    Object.assign(s.match.ball, { x: x + vx / pace * 0.5, y: y + vy / pace * 0.5, z: 0.11, vx, vy, vz: 0, ownerId: s.me.player.id, lastTouch: 'home', lastTouchPlayerId: s.me.player.id });
    s.step(1);
    if (s.match.football.settled?.sent) return i;
  }
  return null;
}

describe('A man who runs round in circles', () => {
  it.each([4, 8, 14, 20])('is noticed on a circle of %s m', (radius) => {
    for (const difficulty of ['easy', 'normal', 'hard'] as const) {
      const s = start({ difficulty, pressing: 'low' }), circle = (tick: number): [number, number] => [45 - Math.cos(tick * 0.12 / radius) * radius, 34 + Math.sin(tick * 0.12 / radius) * radius];
      const once = 2 * Math.PI * radius / 0.12, sent = lead(s, 1500, circle);
      expect(sent).not.toBeNull();
      // The way to the far side of the circle still counts as getting nearer to the goal.
      expect(sent!).toBeLessThan(once / 2 + T.settled.roaming[difficulty] + T.settled.rethinkTicks);
    }
  });

  it('does not keep the ball much longer than one who stands', () => {
    for (const [pace, sprint] of [[45, true], [70, true], [90, true], [60, false], [90, false]] as const) {
      let sum = 0;
      for (let seed = 1; seed <= 12; seed++) {
        const s = start({ seed, x: 45 });
        sum += s.step(40 * 60, {}, () => {
          const angle = s.match.tick / pace;
          s.match.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', moveX: Math.cos(angle), moveY: Math.sin(angle), sprint });
          return s.match.ball.ownerId !== null && s.match.ball.ownerId !== s.me.player.id;
        });
      }
      expect(sum / 12 / 60).toBeLessThan(8);
    }
  }, 60_000);

  it('has one of the two overtake him and get before the ball', () => {
    const s = start({ x: 45 }), circle = (tick: number): [number, number] => [45 - Math.cos(tick * 0.1 / 9) * 9, 34 + Math.sin(tick * 0.1 / 9) * 9];
    let front = 0, watched = 0;
    for (let i = 0; i < 1200; i++) {
      lead(s, 1, (tick) => circle(i + tick));
      const sent = sentTo(s.match, 'away');
      if (!sent || i < 700) continue;
      const first = s.man(sent[0]);
      watched++;
      if (distance(first, s.me) < 3 && (first.x - s.me.x) * s.me.vx + (first.y - s.me.y) * s.me.vy > 0) front++;
    }
    expect(front / watched).toBeGreaterThan(0.5);
  });
});

describe('Nobody is sent', () => {
  it('to a man who gets away with the ball: the clock starts again', () => {
    const s = start({ pressing: 'low' });
    s.hold(5);
    const since = s.match.football.settled!.sinceTick;
    s.step(240, { moveX: -0.6, moveY: 1, sprint: true }, () => distance(s.me, { x: 25, y: 34 }) > T.settled.room + 1);
    expect(s.match.football.settled!.id).toBe(s.me.player.id);
    expect(s.match.football.settled!.sinceTick).toBeGreaterThan(since);
    expect(sentTo(s.match, 'away')).toBeUndefined();
  });

  it('to a man who only jogs, as long as he goes straight for the goal', () => {
    for (const difficulty of ['normal', 'hard'] as const) {
      expect(lead(start({ difficulty, pressing: 'low' }), 800, (tick) => [15 + tick * 4.5 / 60, 34])).toBeNull();
      // Weaving across the pitch he comes no nearer than by a slow walk.
      expect(lead(start({ difficulty, pressing: 'low' }), 800, (tick) => [15 + tick * 2 / 60, 34 + Math.sin(tick / 40) * 4])).not.toBeNull();
    }
  });

  it('to a man who dribbles forward, even with turns, nor to one who keeps the ball by passing', () => {
    const dribble = start({ difficulty: 'hard', pressing: 'low' });
    expect(lead(dribble, 700, (tick) => [10 + tick * 0.12, 34 + Math.sin(tick / 25) * 4])).toBeNull();
    const s = start({ difficulty: 'hard', pressing: 'low' }), mate = s.match.actors.find((actor) => actor.side === 'home' && actor !== s.me && actor.player.positionGroup === 'DEF')!;
    for (let i = 0; i < 1200; i++) {
      const [man, other] = i % 200 < 100 ? [s.me, mate] : [mate, s.me];
      s.match.football.pendingTackles = [];
      Object.assign(s.me, { x: 25, y: 30, vx: 0, vy: 0 });
      Object.assign(mate, { x: 25, y: 40, vx: 0, vy: 0 });
      Object.assign(s.match.ball, { x: man.x + 0.4, y: man.y, z: 0.11, vx: 0, vy: 0, vz: 0, ownerId: man.player.id, lastTouch: 'home', lastTouchPlayerId: man.player.id });
      s.match.selectedPlayerId = other.player.id;
      s.step(1);
      expect(sentTo(s.match, 'away')).toBeUndefined();
    }
  });

  it('by an old checkpoint that does not know how near he came to the goal, before the time is up again', () => {
    const s = start();
    s.hold(20);
    const saved = structuredClone(s.match.checkpoint()), old = saved.runtime.football!.settled!;
    delete old.goal; delete old.goalTick; delete old.gotTick;
    s.match.restore(saved);
    expect(lead(s, 1, () => [25, 34])).toBeNull();
    expect(s.match.football.settled!.goalTick).toBe(s.match.tick);
    expect(s.match.football.settled!.sinceTick).toBe(old.sinceTick);
  });

  it('to a keeper with the ball in his hands', () => {
    const s = start();
    const keeper = s.match.actors.find((actor) => actor.side === 'home' && actor.player.positionGroup === 'GK')!;
    s.hold(200);
    expect(sentTo(s.match, 'away')).toBeDefined();
    s.match.selectedPlayerId = keeper.player.id;
    for (let i = 0; i < 240; i++) {
      Object.assign(keeper, { x: 5, y: 34, vx: 0, vy: 0 });
      Object.assign(s.match.ball, { x: 5.3, y: 34, z: 1, vx: 0, vy: 0, vz: 0, ownerId: keeper.player.id, lastTouch: 'home', lastTouchPlayerId: keeper.player.id });
      s.match.football.keeperHold = { id: keeper.player.id, sinceTick: s.match.tick };
      s.step(1);
      expect(sentTo(s.match, 'away')).toBeUndefined();
    }
    expect(s.match.football.settled ?? null).toBeNull();
  });

  it('once the game is stopped, and the player is never one of the two', () => {
    const s = start();
    s.hold(200);
    expect(s.match.football.settled).toBeTruthy();
    s.match.setRestart('throwIn', 'home', 25, 0.5);
    expect(s.match.football.settled).toBeNull();
    // Now the computer stands on the ball and the player defends.
    const other = start({ seed: 9 }), carrier = other.match.actors.find((actor) => actor.side === 'away' && actor.player.positionGroup === 'MID')!;
    for (let i = 0; i < 500; i++) {
      other.match.football.pendingTackles = [];
      Object.assign(carrier, { x: 60, y: 34, vx: 0, vy: 0, decisionCooldown: 9 });
      Object.assign(other.match.ball, { x: 59.6, y: 34, z: 0.11, vx: 0, vy: 0, vz: 0, ownerId: carrier.player.id, lastTouch: 'away', lastTouchPlayerId: carrier.player.id });
      other.step(1);
      const sent = sentTo(other.match, 'home');
      if (sent) expect(sent).not.toContain(other.match.selectedPlayerId);
    }
    expect(sentTo(other.match, 'home')).toHaveLength(2);
  });
});

describe('Saved in the middle of it', () => {
  it('goes on as it would have, and a match saved before the rule existed loads', () => {
    const s = start({ pressing: 'low' }), copy = start({ pressing: 'low' }), old = start({ pressing: 'low' });
    s.step(260);
    const saved = s.match.checkpoint();
    expect(copy.match.restore(structuredClone(saved))).toBe(true);
    s.step(300); copy.step(300);
    expect(copy.match.stateHash()).toBe(s.match.stateHash());
    delete saved.runtime.football!.settled;
    expect(old.match.restore(saved)).toBe(true);
    old.step(1);
    expect(old.match.football.settled?.sinceTick).toBe(old.match.tick);
  });
});
