import { ArcadeMatch, MATCH_TICK } from './core/services/arcade-match';
import { takesKeeperOn } from './core/football/ai/attack';
import { keeperTouched } from './core/football/ai/keeper-body';
import { foolKeeper, resolveKeeperDuels } from './core/football/ai/keeper-duel';
import type { ArcadeActor } from './core/football/match-types';
import { createPracticeTeams } from './core/football/practice';
import { setupScenario } from './core/football/scenario';
import { MATCH_TUNING } from './core/football/tuning';
import { EMPTY_MATCH_COMMAND, KeeperDuelKind, KeeperDuelOutcome, MatchCheckpoint, MatchCommand, MatchConfig } from './models/match.model';
import { Answer, BLIND, BlindPlayer, DuelPlayer } from '../../tools/duel-player';

const T = MATCH_TUNING.oneOnOne;

/** Alone through: the player's striker against the keeper of the computer, or mirrored. Everybody else is far away. */
function through(seed: number, patch: Partial<MatchConfig> = {}, mirrored = false, from = 27) {
  const { home, away } = createPracticeTeams();
  const match = new ArcadeMatch(home, away, {
    mode: 'play', controllerMode: 'human', seed, fixtureId: `duel-${seed}`, controlledTeamId: home.id, halfMinutes: 3, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard',
    camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true }, ...patch,
  });
  const y = 34 + (seed * 8) % 21 - 10, x = (depth: number) => mirrored ? depth : 105 - depth;
  const attack = [{ index: 9, x: x(from), y }], defence = [{ index: 0, x: x(1.2), y: 34 }, { index: 2, x: x(43), y: 34 }];
  setupScenario(match, { home: mirrored ? defence : attack, away: mirrored ? attack : defence, ball: { x: x(from - 0.6), y, owner: { side: mirrored ? 'away' : 'home', index: 9 } } });
  const defends = mirrored ? 'home' : 'away';
  const keeper = match.actors.find((actor) => actor.active && actor.side === defends && actor.player.positionGroup === 'GK')!;
  const striker = match.actors.find((actor) => actor.active && actor.side !== defends)!;
  return { match, keeper, striker };
}
/** Straight at the goal at a sprint, whatever the keeper does. */
const straight = (actor: ArcadeActor): Partial<MatchCommand> => ({ moveX: 1, moveY: Math.max(-1, Math.min(1, (34 - actor.y) / 12)), sprint: true, aimX: 1 });
const step = (match: ArcadeMatch, command: Partial<MatchCommand> = {}) => match.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...command });

interface Ending { goal: boolean; kind?: KeeperDuelKind; outcome?: KeeperDuelOutcome }
function ending(seed: number, answer: Answer | null, patch: Partial<MatchConfig> = {}, blind = ''): Ending {
  const { match, striker } = through(seed, patch), recipe = BLIND.find(({ name }) => name === blind), player = recipe ? new BlindPlayer(match, recipe, seed) : answer && new DuelPlayer(match, answer, seed);
  for (let i = 0; i < 480 && match.rule.phase === 'playing' && !match.homeScore; i++) {
    const owner = match.owner();
    if (owner && owner.side !== 'home') break;
    step(match, { ...straight(striker), ...(player && owner ? player.move(striker) : {}) });
  }
  const duel = match.football.lastKeeperDuel;
  return { goal: match.homeScore > 0, kind: duel?.kind, outcome: duel?.outcome };
}
const SEEDS = Array.from({ length: 24 }, (_, index) => index + 1);
const goals = (answer: Answer | null, tries = 24) => Array.from({ length: tries }, (_, index) => index + 1).filter((seed) => ending(seed, answer).goal).length;

/** Runs on until the keeper begins to show that he goes down. */
function winding(kind: 'smother' | 'spread' = 'smother', patch: Partial<MatchConfig> = {}) {
  for (let seed = 1; seed < 60; seed++) {
    const scene = through(seed, patch);
    for (let i = 0; i < 480 && scene.match.rule.phase === 'playing' && scene.match.owner() === scene.striker; i++) {
      step(scene.match, straight(scene.striker));
      if (scene.keeper.keeper?.duel?.kind === kind) return { ...scene, seed };
    }
  }
  throw new Error(`no ${kind}`);
}

describe('One on one with the keeper', () => {
  it('shows a leap for 24 ticks and the block for 18 before anything of it can take the ball', () => {
    for (const [kind, ticks] of [['smother', 24], ['spread', 18]] as const) {
      const { match, keeper, striker } = winding(kind), duel = { ...keeper.keeper!.duel! };
      expect(duel.at - duel.since).toBe(ticks);
      while (match.tick < duel.at - 1 && keeper.keeper!.duel) {
        step(match, straight(striker));
        expect(keeper.action).toBe('keeper-ready');
        expect(keeper.keeper!.dive).toBeUndefined();
        expect(match.football.lastKeeperDuel).toBeUndefined();
      }
      expect(match.tick, 'nobody changed his mind').toBe(duel.at - 1);
      step(match, straight(striker));
      if (kind === 'smother') {
        expect(keeper.action).toBe('keeper-dive');
        expect(keeper.keeper!.dive!.feet).toBe(striker.player.id);
      } else expect(keeper.keeper!.duel?.kind ?? match.football.lastKeeperDuel?.kind).toBe('spread');
    }
  });

  it('takes the ball off whoever just runs on, and is beaten by a chip, a cut, a feint, an early shot and a way round him', () => {
    expect(goals(null)).toBeLessThanOrEqual(3);
    for (const answer of ['chip', 'cut', 'feint', 'earlyShot', 'goRound'] as const) {
      const scored = goals(answer, 48);
      expect(scored, answer).toBeGreaterThanOrEqual(14);
      expect(scored, answer).toBeLessThanOrEqual(36);
    }
  }, 60_000);

  it('is not beaten by somebody who always does the same at the same distance and never looks at him', () => {
    for (const difficulty of ['easy', 'normal', 'hard'] as const) for (const recipe of ['chip13', 'chip14', 'low13', 'trick10', 'aside10']) {
      expect(SEEDS.filter((seed) => ending(seed, null, { difficulty }, recipe).goal).length, `${recipe} on ${difficulty}`).toBeLessThanOrEqual(18);
    }
  }, 90_000);

  it('goes for the ball while an advantage is played as well, and the free kick comes back when he has it', () => {
    let goals = 0, back = 0;
    for (const seed of SEEDS.slice(0, 12)) {
      const { match, striker } = through(seed, {}, false, 19);
      step(match, straight(striker));
      match.rule = match.newRule('advantage', 'home', match.ball.x, match.ball.y);
      match.rule.advantageSide = 'home';
      for (let i = 0; i < 300 && !match.homeScore && (match.rule.phase === 'advantage' || match.rule.phase === 'playing') && match.owner()?.side !== 'away'; i++) step(match, straight(striker));
      goals += match.homeScore;
      if (match.rule.phase === 'freeKick') back++;
    }
    expect(goals).toBeLessThanOrEqual(3);
    expect(back).toBeGreaterThanOrEqual(1);
  });

  it('goes by the same rule when the computer runs at the keeper of the player', () => {
    let duels = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const { match, keeper, striker } = through(seed, {}, true, 25);
      striker.player.personality = 'flair';
      striker.vx = -5;
      let shown = 0;
      for (let i = 0; i < 480 && match.rule.phase === 'playing' && !match.awayScore && !shown; i++) {
        step(match);
        const duel = keeper.keeper?.duel;
        if (duel && duel.kind !== 'stay') shown = duel.at - duel.since;
      }
      if (shown) { duels++; expect([T.windUp, T.spreadUp]).toContain(shown); }
    }
    expect(duels).toBeGreaterThanOrEqual(6);
  });

  it('only has dribblers and cheeky ones of the computer run at him, and nobody with a defender at his heels', () => {
    const { match, striker } = through(2, {}, true, 20), stat = match.stat.bind(match);
    let dribbling = 90;
    match.stat = (actor, name) => actor === striker && name === 'dribbling' ? dribbling : actor === striker && name === 'shooting' ? 70 : stat(actor, name);
    striker.player.personality = 'driven';
    striker.vx = -5;
    expect(takesKeeperOn(match, striker, 20)).toBe(true);
    dribbling = 50;
    expect(takesKeeperOn(match, striker, 20)).toBe(false);
    dribbling = 90;
    const defender = match.actors.find((actor) => actor.active && actor.side === 'home' && actor.player.positionGroup !== 'GK')!;
    Object.assign(defender, { x: striker.x + 1.5, y: striker.y });
    expect(takesKeeperOn(match, striker, 20)).toBe(false);
    // Standing still he takes his chance instead.
    Object.assign(defender, { x: 60, y: 10 });
    expect(takesKeeperOn(match, striker, 20)).toBe(true);
    striker.vx = 0;
    expect(takesKeeperOn(match, striker, 20)).toBe(false);
  });

  it('plays a leap once shown the same on every level: the level only decides what he chooses', () => {
    const places = (['easy', 'normal', 'hard'] as const).map((difficulty) => {
      const { match, keeper, striker } = through(4, { difficulty }, false, 9);
      Object.assign(keeper, { x: 100, y: 34, vx: 0, vy: 0, facingX: -1, facingY: 0 });
      step(match);
      keeper.keeper!.duel = { kind: 'smother', carrierId: striker.player.id, since: match.tick, at: match.tick + T.windUp, until: match.tick + T.windUp + 1, x: 97.5, y: 33 };
      const way: number[] = [];
      for (let i = 0; i < 40; i++) { step(match); way.push(keeper.x, keeper.y); }
      return way;
    });
    expect(places[1]).toEqual(places[0]);
    expect(places[2]).toEqual(places[0]);
  });

  /** The keeper lies in front of the striker with his hands at this distance from the ball. */
  function atFeet(goalkeeping: number, dribbling: number, ballAside: number) {
    const { match, keeper, striker } = through(3, {}, false, 8), stat = match.stat.bind(match);
    match.stat = (actor, name) => actor === keeper && name === 'goalkeeping' ? goalkeeping : actor === striker && name === 'dribbling' ? dribbling : stat(actor, name);
    step(match);
    Object.assign(striker, { x: 97, y: 34, vx: 5, vy: 0 });
    Object.assign(keeper, { x: 97.9, y: 34, vx: -4, vy: 0, facingX: -1, facingY: 0 });
    Object.assign(match.ball, { x: 97.4, y: 34 + ballAside, z: 0.11, ownerId: striker.player.id });
    Object.assign(keeper.keeper!, { phase: 'takeoff', since: match.tick - 12, duel: undefined, dive: { tick: match.tick - 12, land: match.tick + 6, up: match.tick + 40, vx: -4, vy: 0, z: 0.25, feet: striker.player.id } });
    resolveKeeperDuels(match);
    return { match, keeper, outcome: match.football.lastKeeperDuel?.outcome };
  }
  it('holds the ball as a good keeper, knocks it away as a poor one, and is less sure of it against a good dribbler', () => {
    const good = atFeet(92, 70, 0);
    expect(good.outcome).toBe('won');
    expect(good.match.ball.ownerId).toBe(good.keeper.player.id);
    const poor = atFeet(50, 70, 0);
    expect(poor.outcome).toBe('poked');
    expect(poor.match.ball.ownerId).toBeNull();
    // To the side and not back in front of the goal.
    expect(Math.abs(poor.match.ball.vy)).toBeGreaterThan(Math.abs(poor.match.ball.vx) * 2);
    expect(atFeet(78, 70, 0).outcome).toBe('won');
    expect(atFeet(78, 95, 0).outcome).toBe('poked');
  });

  it('gives a penalty and a card away when he takes the man instead of the ball', () => {
    const { match, keeper, outcome } = atFeet(75, 75, 2.6);
    expect(outcome).toBe('foul');
    for (let i = 0; i < 240 && match.rule.phase !== 'penalty'; i++) step(match);
    expect(match.rule.phase).toBe('penalty');
    expect(keeper.card).not.toBe('none');
  });

  it('goes for what he has shown when he falls for a trick, and stays up and goes with the man when he does not', () => {
    for (const falls of [true, false]) {
      const { match, keeper, striker } = winding(), before = { ...keeper.keeper!.duel! }, bool = match.rng.bool.bind(match.rng);
      expect(before.kind).toBe('smother');
      match.rng.bool = (chance) => { bool(chance); return falls; };
      for (let i = 0; i < 8; i++) step(match, { moveY: 1, moveX: 0.2, skill: i < 3 });
      expect(!!keeper.keeper!.duel!.fooled).toBe(falls);
      // Wide and quick, until he would have to go.
      while (match.tick <= before.at) step(match, { moveY: 1, moveX: 0.3, sprint: true });
      expect(!!keeper.keeper!.dive, `falls: ${falls}`).toBe(falls);
      if (falls) expect(Math.hypot(keeper.actionTarget!.x - before.x, keeper.actionTarget!.y - before.y)).toBeLessThan(1.5);
      else {
        expect(keeper.keeper!.again!.id).toBe(striker.player.id);
        const from = Math.hypot(keeper.vx, keeper.vy);
        for (let i = 0; i < 10; i++) step(match, { moveY: 1, moveX: 0.3, sprint: true });
        expect(Math.hypot(keeper.vx, keeper.vy), 'he goes along').toBeGreaterThan(from);
      }
    }
  });

  it('falls for the same trick less often every time, and more often for a good dribbler', () => {
    const chances = (dribbling: number, times: number): number[] => {
      const { match, keeper, striker } = winding(), stat = match.stat.bind(match), asked: number[] = [];
      match.stat = (actor, name) => actor === striker && name === 'dribbling' ? dribbling : actor === keeper && name === 'goalkeeping' ? 75 : stat(actor, name);
      match.rng.bool = (chance = 0.5) => { asked.push(chance); return false; };
      for (let i = 0; i < times; i++) foolKeeper(match, keeper, striker, 'ball-roll');
      return asked;
    };
    const same = chances(75, 5);
    expect(same[0]).toBeCloseTo(T.fooled.base);
    expect(same[1]).toBeLessThan(same[0]);
    expect(same[4]).toBe(T.fooled.least);
    expect(chances(92, 1)[0]).toBeGreaterThan(same[0]);
  });

  it('has nothing left to show once his hands were at the ball', () => {
    const { match, keeper } = winding();
    keeperTouched(match, keeper, true, 20);
    expect(keeper.keeper!.duel).toBeUndefined();
    expect(keeper.keeper!.phase).toBe('contact');
  });

  it('goes at once for a ball that is struck while he shows it, and gets part of the way to it', () => {
    const { match, keeper, striker } = winding(), duel = { ...keeper.keeper!.duel! };
    while (match.tick < duel.since + T.settles) step(match, straight(striker));
    const aside = keeper.y + 2.5, dx = keeper.x - match.ball.x, dy = aside - match.ball.y, way = Math.hypot(dx, dy);
    Object.assign(match.ball, { ownerId: null, vx: dx / way * 22, vy: dy / way * 22, vz: 0, lastTouch: 'home', lastTouchPlayerId: striker.player.id });
    match.activeShot = { shooterId: striker.player.id, side: 'home', xG: 0.3, targetY: aside, checkedKeeper: false, releasedTick: match.tick };
    const struck = match.tick, from = keeper.y;
    while (keeper.action !== 'keeper-dive' && match.tick < duel.at + 2) step(match);
    expect(match.tick - struck).toBeLessThanOrEqual(T.struckTicks + 1);
    expect(match.tick).toBeLessThan(duel.at);
    expect(keeper.actionTarget!.y).toBeGreaterThan(Math.min(from, duel.y) + 0.3);
    expect(keeper.actionTarget!.y).toBeLessThan(aside);
  });

  it('comes through a checkpoint in the middle of it, and an old save without it plays on', () => {
    const { match, keeper, seed } = winding(), saved = JSON.parse(JSON.stringify(match.checkpoint())) as MatchCheckpoint, copy = through(seed).match;
    expect(copy.restore(saved)).toBe(true);
    const twin = copy.actors.find((actor) => actor.player.id === keeper.player.id)!;
    expect(twin.keeper!.duel).toEqual(keeper.keeper!.duel);
    for (let i = 0; i < 90; i++) { step(match); step(copy); }
    expect(copy.stateHash()).toBe(match.stateHash());
    for (const actor of saved.actors) if (actor.keeper) { delete actor.keeper.duel; if (actor.keeper.dive) delete actor.keeper.dive.feet; }
    const old = through(seed).match;
    expect(old.restore(saved)).toBe(true);
    for (let i = 0; i < 300; i++) step(old);
    expect(old.tick).toBeGreaterThan(saved.tick);
  });

  it('runs back under a slow ball lifted over him while he is still on his feet', () => {
    const { match, keeper, striker } = through(5, {}, false, 20);
    Object.assign(keeper, { x: 99, y: 34, vx: 0, vy: 0, facingX: -1, facingY: 0 });
    Object.assign(striker, { x: 86, y: 34, vx: 0, vy: 0, facingX: 1, facingY: 0 });
    Object.assign(match.ball, { x: 86.6, y: 34, ownerId: striker.player.id });
    for (let i = 0; i < 9; i++) step(match, { lob: true, shoot: true, aimX: 1 });
    let deepest = 0;
    for (let i = 0; i < 150 && match.rule.phase === 'playing' && !match.homeScore; i++) { step(match, { aimX: 1 }); deepest = Math.max(deepest, keeper.x); }
    expect(deepest).toBeGreaterThan(100);
    expect(match.homeScore).toBe(0);
    expect(keeper.contact?.kind).toBe('hand');
  });
});
