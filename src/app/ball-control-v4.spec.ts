import { ArcadeMatch, MATCH_TICK } from './core/services/arcade-match';
import { createPracticeTeams } from './core/football/practice';
import { BALL_RADIUS } from './core/football/ball-physics';
import { ArcadeActor, distance } from './core/football/match-types';
import { MATCH_TUNING as T } from './core/football/tuning';
import { type Stance, type Trick, performSkill, stanceOf, trickFor, trickScore } from './core/football/actions/skill';
import { EMPTY_MATCH_COMMAND, MatchCommand } from './models/match.model';

function scene(dribbling = 75, defending = 75) {
  const { home, away } = createPracticeTeams();
  const match = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', controlledTeamId: home.id, seed: 77, assist: 'balanced', halfMinutes: 3, difficulty: 'normal', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', effects: false, camera: { zoom: 1, lookAhead: .18, shake: false, reducedMotion: true } });
  match.tick = 100;
  match.rule = { ...match.rule, phase: 'playing', restartSide: null, elapsed: 0 };
  match.phase = 'firstHalf';
  const actor = match.actors.find((item) => item.player.id === match.selectedPlayerId)!;
  const defender = match.actors.find((item) => item.side === 'away' && item.player.positionGroup === 'DEF')!;
  match.config.playerLockId = actor.player.id;
  for (const other of match.actors) other.active = other === actor || other === defender;
  const set = (who: ArcadeActor, change: Record<string, number>) => { Object.assign(who.player.attributes, change); who.stats = undefined; match.statsOf(who); who.attrs = { ...who.attrs!, ...change }; };
  set(actor, { dribbling, pace: 75, physical: 70 }); set(defender, { defending, pace: 75, physical: 70 });
  Object.assign(actor, { x: 50, y: 34, vx: 0, vy: 0, facingX: 1, facingY: 0, stamina: 100, skillCooldown: 0 });
  Object.assign(defender, { x: 90, y: 60, vx: 0, vy: 0, facingX: -1, facingY: 0, tackleCooldown: 9, decisionCooldown: 99, intentX: 90, intentY: 60 });
  return { match, actor, defender };
}
function give(match: ArcadeMatch, actor: ArcadeActor) {
  Object.assign(match.ball, { x: actor.x + actor.facingX * .5, y: actor.y + actor.facingY * .5, z: BALL_RADIUS, vx: 0, vy: 0, vz: 0, ownerId: actor.player.id, lastTouch: actor.side, lastTouchPlayerId: actor.player.id, controlledTouch: 1 });
}
function step(match: ArcadeMatch, command: Partial<MatchCommand> = {}, count = 1) {
  for (let i = 0; i < count; i++) match.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...command });
}
const speedOf = (actor: ArcadeActor) => Math.hypot(actor.vx, actor.vy);

describe('First touch', () => {
  /** How far a pass at this pace gets away from a player of this technique, and whether he keeps it. */
  function receive(dribbling: number, pace: number) {
    const { match, actor } = scene(dribbling);
    (match as unknown as { rng: { normal: () => number; float: (a: number, b: number) => number } }).rng.normal = () => 0;
    (match as unknown as { rng: { float: (a: number, b: number) => number } }).rng.float = (_a, b) => b;
    Object.assign(match.ball, { x: actor.x + 0.8, y: actor.y, z: BALL_RADIUS, vx: -pace, vy: 0, vz: 0, ownerId: null, lastTouch: 'home', lastTouchPlayerId: 'mate', controlledTouch: 1 });
    step(match);
    const kept = match.ball.ownerId === actor.player.id;
    let furthest = 0;
    for (let i = 0; i < 16; i++) { step(match); if (i > 3) furthest = Math.max(furthest, distance(actor, match.ball)); }
    return { kept, furthest };
  }

  it('gets away further step by step the harder the ball comes, before it is lost', () => {
    const soft = receive(62, 7), firm = receive(62, 20), hard = receive(45, 27);
    expect(soft.kept).toBe(true);
    expect(firm.kept).toBe(true);
    expect(firm.furthest).toBeGreaterThan(soft.furthest);
    expect(hard.kept).toBe(false);
    expect(hard.furthest).toBeGreaterThan(firm.furthest);
  });

  it('is a matter of technique', () => {
    expect(receive(95, 21).furthest).toBeLessThan(receive(60, 21).furthest);
  });
});

describe('Three ways to run with the ball', () => {
  function run(command: Partial<MatchCommand>, ball = true) {
    const { match, actor } = scene(80);
    actor.x = 25;
    if (ball) give(match, actor); else Object.assign(match.ball, { x: 100, y: 5 });
    let gap = 0;
    for (let i = 0; i < 100; i++) { step(match, { moveX: 1, ...command }); if (i > 40 && ball) gap = Math.max(gap, distance(actor, match.ball)); }
    return { speed: speedOf(actor), gap, kept: match.ball.ownerId === actor.player.id };
  }

  it('trades control for speed: close, normal and pushed ahead', () => {
    const close = run({ jockey: true }), normal = run({}), sprint = run({ sprint: true });
    expect(close.speed).toBeLessThan(normal.speed * 0.8);
    expect(normal.speed).toBeLessThan(sprint.speed * 0.8);
    expect(close.gap).toBeLessThan(normal.gap - 0.08);
    expect(normal.gap).toBeLessThan(sprint.gap - 0.25);
    expect([close.kept, normal.kept, sprint.kept]).toEqual([true, true, true]);
  });

  it('costs pace to jog with the ball, so that the burst out of it counts', () => {
    expect(run({}).speed / run({}, false).speed).toBeCloseTo(0.87, 1);
  });
});

describe('Tricks and what beats them', () => {
  /** Score of a move against a man 1.5 m in front who is doing this. */
  function score(move: Trick, stance: Stance) {
    const { match, actor, defender } = scene();
    give(match, actor);
    Object.assign(defender, { x: 51.5, y: 34 });
    if (stance === 'rushing') defender.vx = -5;
    if (stance === 'waiting') match.setAction(defender, 'jockey', true);
    if (stance === 'committed') match.setAction(defender, 'slide', true);
    if (stance === 'turned') defender.facingX = 1;
    expect(stanceOf(match, defender, actor)).toBe(stance);
    return trickScore(match, move, actor, defender);
  }

  it('picks the move from the stick, and a second set with the modifier', () => {
    const { actor } = scene();
    const sticks = [[0, 0], [0, 1], [-1, 0], [1, 0]] as const;
    expect(sticks.map(([x, y]) => trickFor(actor, x, y, false))).toEqual(['body-feint', 'ball-roll', 'drag-back', 'knock-on']);
    expect(sticks.map(([x, y]) => trickFor(actor, x, y, true))).toEqual(['step-over', 'roulette', 'flick-up', 'nutmeg']);
  });

  it('gives every trick a stance it beats and one that beats it', () => {
    const pairs: [Trick, Stance, Stance][] = [
      ['body-feint', 'set', 'waiting'], ['step-over', 'rushing', 'waiting'], ['ball-roll', 'committed', 'waiting'], ['drag-back', 'rushing', 'set'],
      ['knock-on', 'rushing', 'waiting'], ['roulette', 'committed', 'waiting'], ['nutmeg', 'waiting', 'rushing'], ['flick-up', 'committed', 'waiting'],
    ];
    for (const [move, good, bad] of pairs) {
      expect(score(move, good), `${move} against ${good}`).toBeGreaterThanOrEqual(T.trick.beats);
      expect(score(move, bad), `${move} against ${bad}`).toBeLessThan(T.trick.beats);
    }
  });

  it('teaches the defender: the same trick again and again stops working', () => {
    const { match, actor, defender } = scene();
    const fresh = () => { give(match, actor); Object.assign(actor, { x: 50, y: 34, vx: 0, vy: 0, facingX: 1, facingY: 0, skillCooldown: 0 }); Object.assign(defender, { x: 51.5, y: 34, vx: -5, vy: 0 }); match.ball.x = 50.5; };
    fresh();
    const first = trickScore(match, 'step-over', actor, defender);
    for (let i = 0; i < 3; i++) { fresh(); performSkill(match, actor, 0, 0, true); }
    fresh();
    expect(trickScore(match, 'step-over', actor, defender)).toBeCloseTo(first - 3 * T.trick.learned, 5);
    expect(trickScore(match, 'ball-roll', actor, defender)).toBeGreaterThan(trickScore(match, 'step-over', actor, defender) - 0.05);
  });

  it('plays the ball through a waiting man and gets it back behind him', () => {
    const { match, actor, defender } = scene(90, 65);
    give(match, actor);
    Object.assign(defender, { x: 51.6, y: 34, intentX: 51.6, intentY: 34 });
    match.setAction(defender, 'jockey', true);
    performSkill(match, actor, 1, 0, true);
    expect(actor.action).toBe('nutmeg');
    for (let i = 0; i < 90 && !(match.ball.ownerId && actor.x > defender.x); i++) step(match, { moveX: match.attackDirection('home'), moveY: i < 18 ? 0.6 : 0, sprint: true });
    expect(match.ball.ownerId).toBe(actor.player.id);
    expect(actor.x).toBeGreaterThan(defender.x);
  });

  it('lifts the ball over a man who is sliding in', () => {
    const { match, actor, defender } = scene(85, 70);
    give(match, actor);
    Object.assign(defender, { x: 52, y: 34 });
    match.setAction(defender, 'slide', true);
    performSkill(match, actor, -1, 0, true);
    let over = 0;
    for (let i = 0; i < 90; i++) { step(match); if (Math.abs(match.ball.x - 52) < 0.3) over = Math.max(over, match.ball.z); }
    expect(over).toBeGreaterThan(1);
    expect(match.ball.x).toBeGreaterThan(53);
  });

  it('turns a shot feint with the stick to the side into a cut', () => {
    const { match, actor } = scene();
    give(match, actor);
    match.previousInput = { ...match.previousInput, moveX: 0, moveY: 1 };
    match.feint(actor);
    expect(actor.action).toBe('fake-shot');
    expect(actor.vy).toBeGreaterThan(2);
    expect(match.ball.vy).toBeGreaterThan(2);
    expect(match.ball.ownerId).toBe(actor.player.id);
  });
});
