import { BALL_RADIUS } from './core/football/ball-physics';
import { aiContains, isGoalSide } from './core/football/actions/jockey';
import { ArcadeActor, distance } from './core/football/match-types';
import { createPracticeTeams } from './core/football/practice';
import { reachTime } from './core/football/switching';
import { ArcadeMatch, MATCH_TICK } from './core/services/arcade-match';
import { EMPTY_MATCH_COMMAND, MatchCommand } from './models/match.model';

type Spot = [index: number, x: number, y: number];
interface Scene { home: Spot[]; away: Spot[]; /** Index of the away player on the ball, or a loose ball. */ carrier?: number; ball?: { x: number; y: number }; autoSwitch?: 'manual' | 'receivers' | 'assisted'; seed?: number }

/** The player defends with the home side: his goal is at x = 0, the opponents come from the right. */
function scene({ home, away, carrier, ball, autoSwitch = 'manual', seed = 5 }: Scene) {
  const teams = createPracticeTeams();
  const match = new ArcadeMatch(teams.home, teams.away, { mode: 'play', controllerMode: 'human', controlledTeamId: teams.home.id, seed, assist: 'balanced', autoSwitch, halfMinutes: 3, difficulty: 'normal', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', effects: false, camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } } as never);
  match.tick = 100;
  const spots = (list: Spot[]) => list.map(([index, x, y]) => ({ index, x, y }));
  const at = carrier === undefined ? ball! : away.find(([index]) => index === carrier)!.slice(1).reduce((point, value, i) => ({ ...point, [i ? 'y' : 'x']: value }), { x: 0, y: 0 });
  match.setupScenario({ home: spots(home), away: spots(away), ball: { x: at.x - (carrier === undefined ? 0 : 0.5), y: at.y, ...(carrier === undefined ? {} : { owner: { side: 'away', index: carrier } }) } } as never);
  match.ball.z = BALL_RADIUS;
  const side = (name: 'home' | 'away') => match.actors.filter((actor) => actor.side === name);
  const man = (index: number) => side('home')[index], opponent = (index: number) => side('away')[index];
  const select = (index: number) => { match.selectedPlayerId = man(index).player.id; };
  const step = (ticks: number, command: Partial<MatchCommand> = {}, each?: () => void) => {
    for (let i = 0; i < ticks; i++) { match.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, ...command }); each?.(); }
  };
  const press = (command: Partial<MatchCommand> = {}) => { step(1, { ...command, switchPlayer: true }); step(1, command); };
  const selected = () => side('home').findIndex((actor) => actor.player.id === match.selectedPlayerId);
  /** The carrier runs where he is told, whatever he would decide himself. */
  const path = new Map<ArcadeActor, { x: number; y: number }>();
  const drive = (actor: ArcadeActor, vx: number, vy: number) => {
    const at = path.get(actor) ?? { x: actor.x, y: actor.y };
    at.x += vx * MATCH_TICK; at.y += vy * MATCH_TICK;
    path.set(actor, at);
    Object.assign(actor, { vx, vy, ...at, facingX: vx / (Math.hypot(vx, vy) || 1), facingY: vy / (Math.hypot(vx, vy) || 1), decisionCooldown: 9 });
    Object.assign(match.ball, { x: actor.x + actor.facingX * 0.5, y: actor.y + actor.facingY * 0.5, vx, vy, vz: 0, z: BALL_RADIUS, ownerId: actor.player.id });
  };
  return { match, man, opponent, select, step, press, selected, drive };
}

describe('Whom the switch takes', () => {
  it('prefers the man in the way of a runner to the nearer one behind him', () => {
    const s = scene({ home: [[0, 2, 34], [2, 62, 34], [3, 47, 36], [4, 20, 60]], away: [[9, 60, 34]], carrier: 9 });
    s.select(4);
    Object.assign(s.opponent(9), { vx: -7.5, vy: 0, facingX: -1 });
    expect(distance(s.man(2), s.opponent(9))).toBeLessThan(distance(s.man(3), s.opponent(9)));
    expect(reachTime(s.match, s.man(3))).toBeLessThan(reachTime(s.match, s.man(2)));
    s.press();
    expect(s.selected()).toBe(3);
  });

  it('reads the flight of the ball: the man at the landing place, not the one it passes over', () => {
    const s = scene({ home: [[0, 2, 34], [2, 45, 34], [3, 66, 34], [4, 20, 60]], away: [[9, 100, 5]], ball: { x: 42, y: 34 } });
    s.select(4);
    Object.assign(s.match.ball, { z: 2.4, vx: 17, vy: 0, vz: 9 });
    s.press();
    expect(s.selected()).toBe(3);
  });

  it('counts the turn and the balance a man has at the moment', () => {
    const s = scene({ home: [[0, 2, 34], [2, 40, 28], [3, 40, 40]], away: [[9, 46, 34]], carrier: 9 });
    const [a, b] = [s.man(2), s.man(3)];
    a.facingX = b.facingX = 1;
    expect(reachTime(s.match, a)).toBeCloseTo(reachTime(s.match, b), 1);
    a.facingX = -1; a.vx = -5;
    expect(reachTime(s.match, a)).toBeGreaterThan(reachTime(s.match, b) + 0.2);
    a.facingX = 1; a.vx = 0;
    s.match.football.sway = { [b.player.id]: 1 };
    expect(reachTime(s.match, b)).toBeGreaterThan(reachTime(s.match, a) + 0.2);
  });

  it('never offers a man on the ground, and the keeper only for a ball that is clearly his', () => {
    const s = scene({ home: [[0, 2, 34], [2, 44, 34], [3, 36, 40], [4, 20, 60]], away: [[9, 48, 34]], carrier: 9 });
    s.select(4);
    s.man(2).action = 'slide'; s.man(2).actionStartedTick = s.match.tick;
    s.press();
    expect(s.selected()).toBe(3);
    const box = scene({ home: [[0, 3, 34], [2, 40, 34], [3, 42, 40]], away: [[9, 60, 34]], ball: { x: 7, y: 34 } });
    box.select(3);
    box.press();
    expect(box.selected()).toBe(0);
    const midfield = scene({ home: [[0, 3, 34], [2, 90, 34], [3, 92, 40]], away: [[9, 60, 34]], ball: { x: 45, y: 34 } });
    midfield.select(3);
    midfield.press();
    expect(midfield.selected()).toBe(2);
  });

  it('marks exactly the men the next two presses take', () => {
    for (let seed = 0; seed < 12; seed++) {
      const s = scene({ seed, home: [[0, 2, 34], [2, 38, 20 + seed], [3, 34, 44 - seed], [4, 30, 30], [6, 52, 50 - seed * 2]], away: [[9, 50, 30 + seed], [10, 46, 12]], carrier: 9 });
      s.select(6);
      s.step(20 + seed);
      const { first, second } = s.match.switchTargets();
      expect(first).not.toBeNull();
      s.press();
      expect(s.match.selectedPlayerId).toBe(first);
      s.press();
      expect(s.match.selectedPlayerId).toBe(second);
    }
  });

  it('keeps the marks still while two men are equally early', () => {
    const s = scene({ home: [[0, 2, 34], [2, 38, 28], [3, 38, 40], [4, 20, 34]], away: [[9, 48, 34]], carrier: 9 });
    s.select(4);
    let changes = 0, before = '';
    for (let i = 0; i < 120; i++) {
      s.drive(s.opponent(9), 0, Math.sin(i / 3) * 2);
      s.step(1);
      const { first } = s.match.switchTargets();
      if (before && first !== before) changes++;
      before = first!;
    }
    expect(changes).toBeLessThanOrEqual(1);
  });

  it('takes the man in the direction of a flick, by the right stick, the keys or a swipe', () => {
    const s = scene({ home: [[0, 2, 34], [2, 30, 34], [3, 30, 14], [4, 30, 54], [6, 60, 34]], away: [[9, 75, 34]], carrier: 9 });
    for (const [pickX, pickY, index] of [[0, -1, 3], [0, 1, 4], [1, 0, 6]] as const) {
      s.select(2); s.step(1);
      s.step(1, { pickX, pickY });
      expect(s.selected()).toBe(index);
    }
    // Nobody stands there: nothing happens.
    s.select(6); s.step(1); s.step(1, { pickX: 1, pickY: 0 });
    expect(s.selected()).toBe(6);
  });
});

describe('Automatic switching', () => {
  const beaten = (autoSwitch: Scene['autoSwitch']) => {
    const s = scene({ autoSwitch, home: [[0, 2, 34], [2, 60, 34], [3, 38, 34]], away: [[9, 52, 34]], carrier: 9 });
    s.select(2);
    return s;
  };

  it('hands over to the man in the way once the selected one is clearly beaten, but not with the switch set to manual', () => {
    for (const [policy, index] of [['receivers', 3], ['assisted', 3], ['manual', 2]] as const) {
      const s = beaten(policy);
      s.step(40, {}, () => s.drive(s.opponent(9), -6.5, 0));
      expect(s.selected()).toBe(index);
    }
  });

  it('leaves a man picked by hand alone for three seconds, and one who is jockeying', () => {
    const s = beaten('assisted');
    s.select(3);
    s.step(1, { pickX: 1 });
    expect(s.selected()).toBe(2);
    s.step(150, {}, () => s.drive(s.opponent(9), s.opponent(9).x > 30 ? -6.5 : 0, 0));
    expect(s.selected()).toBe(2);
    const jockey = beaten('assisted');
    jockey.step(60, { jockey: true }, () => jockey.drive(jockey.opponent(9), -3, 0));
    expect(jockey.selected()).toBe(2);
  });

  it('does not take the press away when it has just switched to the marked man itself', () => {
    const s = beaten('receivers');
    let ticks = 0;
    while (s.selected() === 2 && ticks++ < 60) { s.drive(s.opponent(9), -6.5, 0); s.step(1); }
    expect(s.selected()).toBe(3);
    // While a press would only confirm him, nobody else is marked.
    expect(s.match.switchTargets()).toMatchObject({ first: null, second: null });
    s.press();
    expect(s.selected()).toBe(3);
    // Once confirmed, the next press goes on.
    const { first } = s.match.switchTargets();
    expect(first).not.toBeNull();
    s.press();
    expect(s.match.selectedPlayerId).toBe(first);
  });

  /** Lets the match run until the automatic has switched, a few ticks more, and presses then. */
  const pressAfterAutomatic = (s: ReturnType<typeof scene>, wait: number, each: () => void) => {
    const from = s.selected();
    let marked: string | null = null, ticks = 0;
    while (s.selected() === from && ticks++ < 90) { marked = s.match.switchTargets().first; each(); s.step(1); }
    expect(s.selected()).not.toBe(from);
    const taken = s.match.selectedPlayerId;
    for (let i = 0; i < wait; i++) { each(); s.step(1); }
    const shown = s.match.switchTargets().first;
    each();
    s.step(1, { switchPlayer: true });
    return { marked, taken, shown, now: s.match.selectedPlayerId };
  };

  it('leaves the player with the man who has just won the ball', () => {
    for (const autoSwitch of ['receivers', 'assisted'] as const) for (const wait of [1, 5, 11]) {
      const s = scene({ autoSwitch, home: [[0, 2, 34], [2, 60, 20], [3, 40, 34], [4, 30, 50]], away: [[9, 90, 34]], ball: { x: 40.5, y: 34 } });
      s.select(2);
      const winner = s.man(3), ball = () => Object.assign(s.match.ball, { x: winner.x + 0.4, y: winner.y, z: BALL_RADIUS, vx: 0, vy: 0, vz: 0, ownerId: winner.player.id, lastTouch: 'home', lastTouchPlayerId: winner.player.id });
      const { now, shown } = pressAfterAutomatic(s, wait, ball);
      expect(now).toBe(winner.player.id);
      expect(shown).toBeNull();
    }
  });

  it('confirms its choice at a loose ball as well', () => {
    const s = scene({ autoSwitch: 'assisted', home: [[0, 2, 34], [2, 75, 34], [3, 36, 34], [4, 20, 60]], away: [[9, 100, 34]], ball: { x: 42, y: 34 } });
    s.select(2);
    const { marked, taken, now } = pressAfterAutomatic(s, 4, () => {});
    expect(taken).toBe(marked);
    expect(now).toBe(taken);
  });

  it('gives the marked man to the press when the automatic took another one', () => {
    const s = beaten('receivers');
    s.step(1);
    const other = s.man(5);
    Object.assign(other, { x: 34, y: 38, active: true });
    s.match.football.autoSwitch = { tick: s.match.tick, marked: other.player.id };
    s.select(3);
    s.drive(s.opponent(9), 0, 0);
    s.step(5, {}, () => s.drive(s.opponent(9), 0, 0));
    expect(s.match.switchTargets().first).toBe(other.player.id);
    s.press();
    expect(s.match.selectedPlayerId).toBe(other.player.id);
  });
});

describe('A keeper taken over with the button', () => {
  const caught = (seed = 5) => {
    const s = scene({ seed, home: [[0, 5, 34], [2, 40, 20], [3, 42, 48], [6, 60, 34]], away: [[9, 60, 30]], ball: { x: 5.4, y: 34 } });
    s.select(0);
    const keeper = s.man(0);
    Object.assign(s.match.ball, { ownerId: keeper.player.id, lastTouch: 'home', lastTouchPlayerId: keeper.player.id, z: 1.1, vx: 0, vy: 0 });
    s.match.football.keeperHold = { id: keeper.player.id, sinceTick: s.match.tick };
    return { ...s, keeper };
  };

  it('never leaves his area with the ball in his hands, whichever way he is sent', () => {
    for (const [moveX, moveY] of [[1, 0], [1, 1], [0, 1], [-1, -1]]) {
      const s = caught();
      let held = 0;
      s.step(330, { moveX, moveY, sprint: true }, () => {
        if (s.match.football.keeperHold?.id !== s.keeper.player.id || s.match.ball.ownerId !== s.keeper.player.id) return;
        held++;
        expect(s.match.inOwnPenaltyArea(s.keeper)).toBe(true);
        expect(s.match.ballInPenaltyAreaOf('home')).toBe(true);
      });
      expect(held).toBeGreaterThan(300);
    }
  });

  it('gives the ball away in time when nobody tells him to', () => {
    for (let seed = 1; seed <= 4; seed++) {
      const s = caught(seed);
      let ticks = 0;
      while (s.match.ball.ownerId === s.keeper.player.id && ticks < 600) { s.step(1); ticks++; }
      expect(ticks).toBeGreaterThan(300);
      expect(ticks).toBeLessThan(400);
      expect(s.match.football.keeperHold ?? null).toBeNull();
    }
  });

  it('lets the player throw or kick it out before that', () => {
    const s = caught();
    s.step(20); s.step(20, { pass: true, aimX: 1, aimY: -0.4 }); s.step(40, { aimX: 1, aimY: -0.4 });
    expect(s.match.ball.ownerId).not.toBe(s.keeper.player.id);
    expect(s.match.football.keeperHold ?? null).toBeNull();
  });

  it('goes on as the computer would until the player steers him', () => {
    const run = (human: boolean) => {
      const s = scene({ home: [[0, 5, 34], [2, 26, 20], [3, 28, 46]], away: [[9, 24, 36]], ball: { x: 16, y: 35 } });
      Object.assign(s.match.ball, { vx: -6, vy: -0.5, lastTouch: 'away', lastTouchPlayerId: s.opponent(9).player.id });
      s.select(human ? 0 : 3);
      s.step(25);
      return { x: s.man(0).x, y: s.man(0).y, s };
    };
    const own = run(true), computer = run(false);
    expect(own.x).toBeCloseTo(computer.x, 1);
    expect(own.y).toBeCloseTo(computer.y, 1);
    const { s } = own, before = s.man(0).y;
    s.step(20, { moveY: -1 });
    expect(s.man(0).y).toBeLessThan(before - 0.5);
  });
});

describe('Jockeying', () => {
  const contain = (vy = 0) => {
    const s = scene({ home: [[0, 2, 34], [2, 38, 34]], away: [[9, 43, 34]], carrier: 9 });
    s.select(2);
    s.step(150, { jockey: true }, () => s.drive(s.opponent(9), -2.4, vy));
    return s;
  };

  it('stays on the goal side, side-on and facing the carrier while he comes', () => {
    const s = contain();
    const me = s.man(2), him = s.opponent(9), gap = distance(me, him);
    expect(isGoalSide(s.match, me, him)).toBe(true);
    expect(gap).toBeGreaterThan(1.1);
    expect(gap).toBeLessThan(2.6);
    expect(((him.x - me.x) * me.facingX + (him.y - me.y) * me.facingY) / gap).toBeGreaterThan(0.94);
    expect(me.action).toBe('jockey');
    expect(Math.abs(me.vx)).toBeGreaterThan(1.5);
  });

  it('does not let go because the carrier pushes the ball a few steps ahead', () => {
    const s = scene({ home: [[0, 2, 34], [2, 38, 34]], away: [[9, 42, 34]], carrier: 9 });
    s.select(2);
    s.step(3, { jockey: true });
    s.match.ball.ownerId = null;
    s.match.ball.x = s.opponent(9).x - 1.2; s.match.ball.lastTouch = 'away'; s.match.ball.lastTouchPlayerId = s.opponent(9).player.id;
    s.step(1, { jockey: true });
    expect(s.man(2).action).toBe('jockey');
    // With the stick he goes for the ball instead.
    s.match.ball.ownerId = null;
    s.step(1, { jockey: true, moveX: 1 });
    expect(s.man(2).action).toBe('jog');
  });

  it('follows a sudden change of direction sooner than a man who runs', () => {
    const lost = (jockey: boolean) => {
      const s = scene({ home: [[0, 2, 34], [2, 38, 34]], away: [[9, 40.2, 34]], carrier: 9 });
      s.select(2);
      const me = s.man(2);
      s.step(40, { jockey, moveY: jockey ? 0 : -1 }, () => s.drive(s.opponent(9), 0, -2.6));
      const at = me.vy;
      let ticks = 0;
      while (me.vy < 1.5 && ticks < 90) { s.step(1, { jockey, moveY: jockey ? 0 : 1 }); s.drive(s.opponent(9), 0, 2.6); ticks++; }
      expect(at).toBeLessThan(-1);
      return ticks;
    };
    expect(lost(true)).toBeLessThan(lost(false));
  });

  it('is slower than a sprinter: he gets past on the outside', () => {
    const s = scene({ home: [[0, 2, 34], [2, 55, 34]], away: [[9, 58, 37]], carrier: 9 });
    s.select(2);
    s.step(150, { jockey: true }, () => s.drive(s.opponent(9), -8, 0));
    expect(s.opponent(9).x).toBeLessThan(s.man(2).x - 1.5);
  });

  it('is no answer of the computer to a man who only runs round with the ball', () => {
    const s = scene({ home: [[0, 2, 34], [2, 48, 34]], away: [[9, 50, 34]], carrier: 9 });
    const contains = (vx: number, vy: number) => { Object.assign(s.opponent(9), { vx, vy }); return aiContains(s.match, s.man(2), s.opponent(9)); };
    expect(contains(-7.5, 0)).toBe(true);
    expect(contains(-6, 4.5)).toBe(true);
    expect(contains(0, 7.5)).toBe(false);
    expect(contains(7.5, 0)).toBe(false);
    expect(contains(-2, 0)).toBe(false);
  });

  it('lets the stick offer one side', () => {
    const across = (moveY: number) => {
      const s = scene({ home: [[0, 2, 34], [2, 38, 34]], away: [[9, 41, 34]], carrier: 9 });
      s.select(2);
      s.step(60, { jockey: true, moveY }, () => s.drive(s.opponent(9), 0, 0));
      return s.man(2).y;
    };
    expect(across(1)).toBeGreaterThan(across(0) + 0.5);
    expect(across(-1)).toBeLessThan(across(0) - 0.5);
  });

  it('makes a tackle quicker and cleaner, and a miss cheaper', () => {
    const tackle = (jockeyed: boolean, across = 0) => {
      const s = scene({ home: [[0, 2, 34], [2, 38, 34 + across]], away: [[9, 39.5, 34]], carrier: 9 });
      s.select(2);
      const me = s.man(2), him = s.opponent(9);
      him.facingX = -1; me.facingX = 1; me.facingY = 0;
      Object.assign(s.match.ball, { x: 39.05, y: 34.35 });
      if (jockeyed) s.match.setAction(me, 'jockey');
      s.match.attemptTackle(me, false);
      const pending = s.match.football.pendingTackles![0];
      return { ticks: pending.contactTick - s.match.tick, s, me };
    };
    expect(tackle(true).ticks).toBeLessThan(tackle(false).ticks);
    const recovery = (jockeyed: boolean) => { const { s, me } = tackle(jockeyed); return s.match.football.recoveryUntil![me.player.id]; };
    expect(recovery(true)).toBeLessThan(recovery(false));
  });
});

describe('The second defender', () => {
  const spots: Scene = { home: [[0, 2, 34], [2, 38, 34], [3, 34, 44], [4, 30, 26], [6, 60, 60]], away: [[9, 44, 34], [10, 50, 50]], carrier: 9 };
  const held = (command: Partial<MatchCommand>, ticks: number, vx = 0) => {
    const s = scene(spots);
    s.select(2);
    s.step(ticks, { skill: true, ...command }, () => s.drive(s.opponent(9), vx, 0));
    return s;
  };

  it('sends one man at the carrier while the button is held and lets him go afterwards', () => {
    const s = held({}, 100);
    const helper = s.match.football.secondDefender!;
    const actor = s.match.actors.find((candidate) => candidate.player.id === helper.id)!;
    expect(helper.cover).toBe(false);
    expect(helper.id).not.toBe(s.match.selectedPlayerId);
    expect(distance(actor, s.opponent(9))).toBeLessThan(5);
    s.step(1);
    expect(s.match.football.secondDefender).toBeNull();
    s.step(4);
    expect(actor.action).not.toBe('support-press');
  });

  it('closes the space behind instead: goal side of the carrier, off the first man', () => {
    const s = held({ modifier: true }, 150);
    const helper = s.match.actors.find((candidate) => candidate.player.id === s.match.football.secondDefender!.id)!;
    const gap = distance(helper, s.opponent(9));
    expect(isGoalSide(s.match, helper, s.opponent(9))).toBe(true);
    expect(gap).toBeGreaterThan(4);
    expect(gap).toBeLessThan(8);
  });

  it('costs the helper strength', () => {
    const tired = (skill: boolean) => {
      const s = scene(spots);
      s.select(2);
      s.step(240, { skill }, () => s.drive(s.opponent(9), 0, 0));
      return Math.min(s.man(3).stamina, s.man(4).stamina);
    };
    expect(tired(true)).toBeLessThan(tired(false) - 0.5);
  });

  it('is somebody else once the ball has gone to the other side', () => {
    const s = scene({ home: [[0, 2, 34], [2, 38, 20], [3, 36, 10], [4, 34, 56], [6, 60, 34]], away: [[9, 44, 12], [10, 44, 60]], carrier: 9 });
    s.select(2);
    s.step(20, { skill: true }, () => s.drive(s.opponent(9), 0, 0));
    expect(s.match.football.secondDefender!.id).toBe(s.man(3).player.id);
    // The pass is on its way: he goes on after it, the new man is there with the new carrier.
    s.step(2, { skill: true }, () => s.drive(s.opponent(10), 0, 0));
    expect(s.match.football.secondDefender!.id).toBe(s.man(4).player.id);
  });

  it('is kept while two men are about equally early', () => {
    const s = scene({ home: [[0, 2, 34], [2, 38, 34], [3, 36, 28], [4, 36, 40]], away: [[9, 46, 34]], carrier: 9 });
    s.select(2);
    const seen = new Set<string>();
    let time = 0;
    s.step(180, { skill: true }, () => { s.drive(s.opponent(9), 0, Math.sin(time++ / 20) * 4); seen.add(s.match.football.secondDefender!.id); });
    expect(seen.size).toBe(1);
  });

  it('runs out of breath when the button is never let go, and gets it back', () => {
    const s = scene({ home: [[0, 2, 34], [2, 38, 34], [3, 34, 44]], away: [[9, 44, 34]], carrier: 9 });
    s.select(2);
    const pace = (ticks: number, command: Partial<MatchCommand>) => {
      let top = 0;
      s.step(ticks, command, () => { s.drive(s.opponent(9), 0, 0); const helper = s.match.actors.find((actor) => actor.player.id === s.match.football.secondDefender?.id); if (helper) { helper.x = 12; helper.y = 60; top = Math.max(top, Math.hypot(helper.vx, helper.vy)); } });
      return top;
    };
    const fresh = pace(120, { skill: true });
    pace(150, { skill: true });
    const spent = pace(60, { skill: true });
    expect(spent).toBeLessThan(fresh - 1);
    pace(420, {});
    expect(pace(100, { skill: true })).toBeGreaterThan(spent + 1);
  });

  it('does nothing while the own side has the ball', () => {
    const s = scene({ ...spots, carrier: undefined, ball: { x: 38.5, y: 34 } });
    s.select(2);
    s.match.ball.ownerId = s.man(2).player.id; s.match.ball.lastTouch = 'home';
    s.step(5, { skill: true });
    expect(s.match.football.secondDefender ?? null).toBeNull();
  });
});

describe('From the tackle into the slide', () => {
  const close = () => {
    const s = scene({ home: [[0, 2, 34], [2, 38, 34]], away: [[9, 39.4, 34]], carrier: 9 });
    s.select(2);
    s.man(2).facingX = 1; s.opponent(9).facingX = -1;
    return s;
  };

  it('turns a tackle that has just begun into a slide', () => {
    const s = close(), me = s.man(2);
    s.match.attemptTackle(me, false);
    expect(me.action).toBe('standing-tackle');
    s.match.tick += 9;
    s.match.attemptTackle(me, true);
    expect(me.action).toBe('slide');
    expect(s.match.football.pendingTackles!.filter((tackle) => tackle.actorId === me.player.id)).toHaveLength(1);
    expect(s.match.football.pendingTackles![0].sliding).toBe(true);
  });

  it('still allows neither a second standing tackle nor a late slide', () => {
    const s = close(), me = s.man(2);
    s.match.attemptTackle(me, false);
    const started = me.actionStartedTick;
    s.match.tick += 9;
    s.match.attemptTackle(me, false);
    expect(me.actionStartedTick).toBe(started);
    s.match.tick += 9;
    s.match.attemptTackle(me, true);
    expect(me.action).toBe('standing-tackle');
  });
});

describe('A saved match', () => {
  it('goes on the same with the second man, the marks and a manual choice', () => {
    const s = scene({ home: [[0, 2, 34], [2, 38, 34], [3, 34, 44], [4, 30, 26]], away: [[9, 48, 34], [10, 50, 50]], carrier: 9 });
    s.select(2);
    s.step(20, { skill: true });
    const saved = JSON.parse(JSON.stringify(s.match.checkpoint()));
    const again = scene({ home: [[0, 2, 34], [2, 38, 34]], away: [[9, 48, 34]], carrier: 9 }).match;
    expect(again.restore(saved)).toBe(true);
    for (let i = 0; i < 90; i++) {
      const command = { ...EMPTY_MATCH_COMMAND, skill: i < 40, switchPlayer: i === 50 || i === 60, jockey: i > 65 };
      s.match.step(MATCH_TICK, command); again.step(MATCH_TICK, command);
    }
    expect(again.stateHash()).toBe(s.match.stateHash());
  });
});
