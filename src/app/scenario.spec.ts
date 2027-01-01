import { ArcadeMatch, MATCH_TICK, ScenarioSetup } from './core/services/arcade-match';
import { FIELD_LENGTH, FIELD_WIDTH, PITCH } from './core/football/match-types';
import { createPracticeTeams } from './core/football/practice';
import { freshFootball, serve, wake } from './core/football/scenario';
import { smallSidedTeam } from './core/football/small-sided';
import { EMPTY_MATCH_COMMAND, MatchConfig, Side } from './models/match.model';
import { begin, restlessPlayer } from '../../tools/scenario-checks';

const MIDDLE = 34;

function newMatch(extra: Partial<MatchConfig> = {}): ArcadeMatch {
  const { home, away } = createPracticeTeams(4100);
  return new ArcadeMatch(home, away, {
    mode: 'play', controllerMode: 'human', controlledTeamId: home.id, halfMinutes: 3, seed: 4100, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear',
    inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true }, ...extra,
  });
}

/** Five against five and a keeper on either side. */
const PLAY: ScenarioSetup = {
  home: [{ index: 0, x: 2, y: MIDDLE }, ...[2, 3, 5, 7, 9].map((index, at) => ({ index, x: 40 + at * 6, y: 20 + at * 7 }))],
  away: [{ index: 0, x: 103, y: MIDDLE }, ...[2, 3, 5, 7, 9].map((index, at) => ({ index, x: 74 - at * 4, y: 48 - at * 7 }))],
  ball: { x: 46.6, y: 27, owner: { side: 'home', index: 3 } },
};

describe('Scenarios: the base of challenges, tutorial and training', () => {
  it('never reaches half-time or full time by the clock', () => {
    const match = newMatch({ controllerMode: 'auto' });
    match.setupScenario(PLAY);
    for (let tick = 0; tick < 60 * 60 * 10; tick++) {
      if (match.phase === 'goalReplay') match.setupScenario(PLAY);
      match.step(MATCH_TICK);
      if (match.phase === 'halftime' || match.finished) break;
    }
    expect(match.finished).toBe(false);
    expect(match.halftimeReached).toBe(false);
    // Longer than the whole match would have been, added time included.
    expect(match.elapsed).toBeGreaterThan(match.totalSeconds + 60);
    expect(match.stoppageMinute).toBe(0);
    expect(match.events.some((event) => event.type === 'halftime' || event.type === 'fulltime' || event.type === 'sub')).toBe(false);
  }, 60_000);

  it('stands still without a man to control instead of breaking', () => {
    for (const phase of ['playing', 'advantage'] as const) for (const playerLockId of [null, 'nobody']) {
      const match = newMatch({ playerLockId });
      match.setupScenario(PLAY);
      for (let tick = 0; tick < 30; tick++) match.step(MATCH_TICK);
      for (const actor of match.actors) if (actor.side === match.controlledSide) actor.active = false;
      match.rule = { ...match.rule, phase, advantageSide: phase === 'advantage' ? 'away' : undefined } as typeof match.rule;
      const selected = match.selectedPlayerId, hands = restlessPlayer(3);
      for (let tick = 0; tick < 120; tick++) match.step(MATCH_TICK, hands());
      match.setControllerMode('auto');
      match.setControllerMode('human');
      for (let tick = 0; tick < 60; tick++) match.step(MATCH_TICK, hands());
      expect(match.selectedPlayerId).toBe(selected);
      expect(match.isFiniteState()).toBe(true);
    }
  });

  it('ends a match at its score once a side has nobody left, but not a drill', () => {
    for (const drill of [true, false]) for (const knockout of [false, true]) for (const side of ['home', 'away'] as const) {
      const match = newMatch({ knockout });
      match.scenarioActive = drill;
      for (let tick = 0; tick < 120; tick++) match.step(MATCH_TICK);
      for (const actor of match.actors) if (actor.side === side) Object.assign(actor, { active: false, card: 'red' });
      if (!knockout) match.homeScore = 2;
      match.resetKickoff(side);
      for (let tick = 0; tick < 60; tick++) match.step(MATCH_TICK);
      expect(match.finished).toBe(!drill);
      if (drill) continue;
      const result = match.result();
      expect([result.homeScore, result.awayScore]).toEqual([knockout ? 0 : 2, 0]);
      expect(result.events.slice(-4).some((event) => event.messageKey === 'match.abandoned' && event.side === side)).toBe(!knockout);
      expect(result.events.at(-1)?.type).toBe('fulltime');
      expect(result.shootout?.winner).toBe(knockout ? (side === 'home' ? 'away' : 'home') : undefined);
    }
  });

  it('finishes a five-a-side match in which every man of the player is sent off', () => {
    const { home, away } = createPracticeTeams(4100), cage = smallSidedTeam(home);
    const match = new ArcadeMatch(cage, smallSidedTeam(away), { ...newMatch().config, controlledTeamId: cage.id, smallSided: true, keeperControl: 'manual', seed: 4100 });
    for (let tick = 0; tick < 300; tick++) match.step(MATCH_TICK);
    // The referee has them all off one after the other; the last foul gives the free kick.
    const victim = match.actors.find((actor) => actor.side === 'away' && actor.player.positionGroup !== 'GK')!;
    for (const actor of match.actors.filter((candidate) => candidate.side === 'home')) { actor.card = 'yellow'; match.callFoul(actor, victim, true, 12); }
    expect(match.actors.some((actor) => actor.active && actor.side === 'home')).toBe(false);
    for (let tick = 0; tick < 60 * 60 * 8 && !match.finished; tick++) {
      if (match.phase === 'halftime') match.resumeSecondHalf();
      if (match.phase === 'goalReplay') match.endReplay();
      match.step(MATCH_TICK);
    }
    expect(match.finished).toBe(true);
  });

  it('lets an opponent take a pass that has been touched or has come to rest, in a drill and in a match', () => {
    for (const drill of [true, false]) for (const pace of [0, 4]) {
      const match = newMatch({ controllerMode: 'auto' });
      match.setupScenario({ home: [{ index: 9, x: 30, y: 34 }], away: [{ index: 2, x: 66, y: 34 }], ball: { x: 66.3, y: 34 } });
      match.scenarioActive = drill;
      const passer = match.actors.find((actor) => actor.active && actor.side === 'home')!, opponent = match.actors.find((actor) => actor.active && actor.side === 'away')!;
      // He has had his try and only got a toe to it, or the pass has died at his feet.
      Object.assign(match.ball, { vx: pace, lastTouch: pace ? 'away' : 'home', lastTouchPlayerId: (pace ? opponent : passer).player.id, controlledTouch: 0 });
      match.lastPasser = { id: passer.player.id, side: 'home', at: match.elapsed };
      match.football.interceptTried = [opponent.player.id];
      let ticks = 0;
      while (match.ball.ownerId !== opponent.player.id && ticks < 180) { match.step(MATCH_TICK); ticks++; }
      expect(ticks, `drill ${drill}, pace ${pace}`).toBeLessThan(90);
      // After a deflection he has to find his feet first.
      if (pace) expect(ticks / 60).toBeGreaterThanOrEqual(0.34);
    }
  });

  it('never leaves an opponent beside a pass nobody wants', () => {
    for (const hold of [6, 12, 20, 30]) {
      const match = newMatch();
      match.setupScenario({ home: [{ index: 9, x: 56, y: 34 }], away: [{ index: 2, x: 66, y: 34 }], ball: { x: 56.6, y: 34, owner: { side: 'home', index: 9 } } });
      const opponent = match.actors.find((actor) => actor.active && actor.side === 'away')!;
      let beside = 0, longest = 0;
      for (let tick = 0; tick < 15 * 60; tick++) {
        match.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, aimX: 1, pass: tick > 30 && tick < 30 + hold });
        beside = match.rule.phase === 'playing' && !match.ball.ownerId && Math.hypot(opponent.x - match.ball.x, opponent.y - match.ball.y) < 1.5 ? beside + 1 : 0;
        longest = Math.max(longest, beside);
      }
      expect(longest / 60, `held for ${hold}`).toBeLessThan(1.5);
    }
  });

  it('still blows for half-time in a normal match', () => {
    const match = newMatch({ controllerMode: 'auto' });
    for (let tick = 0; tick < 60 * 60 * 10 && !match.halftimeReached; tick++) {
      if (match.phase === 'goalReplay') match.endReplay();
      match.step(MATCH_TICK);
    }
    expect(match.phase).toBe('halftime');
  }, 60_000);

  const spots: Record<'corner' | 'throwIn' | 'goalKick' | 'freeKick' | 'penalty', (side: Side) => [number, number]> = {
    corner: (side) => [side === 'home' ? FIELD_LENGTH : 0, 0],
    throwIn: () => [60, 0],
    goalKick: (side) => [side === 'home' ? PITCH.goalAreaDepth : FIELD_LENGTH - PITCH.goalAreaDepth, FIELD_WIDTH / 2],
    freeKick: () => [60, 12],
    penalty: (side) => [side === 'home' ? FIELD_LENGTH - PITCH.penaltySpot : PITCH.penaltySpot, FIELD_WIDTH / 2],
  };
  for (const phase of ['corner', 'throwIn', 'goalKick', 'freeKick', 'penalty'] as const) for (const side of ['home', 'away'] as const) {
    it(`starts with a ${phase} for ${side} on the legal spot, and it is played`, () => {
      const match = newMatch({ controllerMode: 'auto' });
      // The position only has to be roughly right; the laws say where the ball goes.
      match.setupScenario({ ...PLAY, ball: { x: 60, y: 12 }, restart: { phase, side } });
      expect(match.rule.phase).toBe(phase);
      expect([match.ball.x, match.ball.y]).toEqual(spots[phase](side));
      for (let tick = 0; tick < 200 && match.rule.phase === phase; tick++) match.step(MATCH_TICK);
      expect(match.rule.phase).toBe('playing');
      expect(match.ball.lastTouch).toBe(side);
    });
  }

  it('waits for the player at his own restart and copes with a lone taker', () => {
    for (const phase of ['corner', 'throwIn', 'goalKick', 'freeKick', 'penalty'] as const) {
      const match = newMatch();
      match.setupScenario({ home: [{ index: 9, x: 58, y: 12 }], away: [], ball: { x: 60, y: 12 }, restart: { phase, side: 'home' } });
      for (let tick = 0; tick < 60 * 20; tick++) match.step(MATCH_TICK);
      expect(match.rule.phase).toBe(phase);
      for (let tick = 0; tick < 60 && match.rule.phase === phase; tick++) match.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, aimX: 1, pass: tick < 12 });
      expect(match.rule.phase).not.toBe(phase);
      expect(match.isFiniteState()).toBe(true);
    }
  });

  it('leaves nothing behind after a hundred repeats of restless play', () => {
    const fresh = newMatch(), match = newMatch(), act = restlessPlayer(7);
    fresh.setupScenario(PLAY);
    const expected = begin(fresh), left = { contact: 0, recovery: 0, held: 0, replay: 0 };
    for (let repeat = 0; repeat < 100; repeat++) {
      match.setupScenario(PLAY);
      expect(begin(match)).toBe(expected);
      for (let tick = 0; tick < 60 + (repeat * 37) % 240; tick++) match.step(MATCH_TICK, act());
      expect(match.isFiniteState()).toBe(true);
      // There really was something to clear.
      left.contact += +match.actors.some((actor) => actor.contact);
      left.recovery += +!!match.football.recoveryUntil;
      left.held += +Object.values(match.previousInput).some((value) => value === true);
      left.replay += +(match.replayBuffer.latest().length > 0);
    }
    for (const count of Object.values(left)) expect(count).toBeGreaterThan(50);
    expect(match.actors.filter((actor) => actor.active)).toHaveLength(12);
  }, 60_000);

  it('clears a card, an injury, a kick on its way and a celebration', () => {
    const fresh = newMatch(), match = newMatch(), [striker] = match.actors.filter((actor) => actor.side === 'home').slice(9);
    fresh.setupScenario(PLAY);
    match.setupScenario(PLAY);
    striker.card = 'red';
    striker.active = false;
    striker.tackleCooldown = striker.skillCooldown = 3;
    Object.assign(match.football, {
      injuredIds: [striker.player.id], recoveryUntil: { [striker.player.id]: match.tick + 500 }, beatenUntil: { [striker.player.id]: match.tick + 500 }, tricksSeen: { [striker.player.id]: { elastico: 3 } },
      flankHeat: { home: 1, away: 0 }, lastTackle: { tick: match.tick, actorId: striker.player.id, outcome: 'won' }, tackled: { actorId: 'a', carrierId: 'b' },
      pendingKick: { actorId: striker.player.id, startTick: 0, contactTick: match.tick + 9, type: 'shoot', power: 1, aimX: 1, aimY: 0 }, ignoreRelease: true, pendingYellow: striker.player.id,
    });
    match.scoreGoal('home');
    expect(match.phase).toBe('goalReplay');
    match.setupScenario(PLAY);
    expect(begin(match)).toBe(begin(fresh));
    expect(Object.keys(match.football).sort()).toEqual([...Object.keys(freshFootball()), 'pendingKick', 'stoppage'].sort());
    expect(match.homeScore).toBe(1);
    match.step(MATCH_TICK);
    expect(match.elapsed).toBeGreaterThan(0);
  });

  it('plays on the same whatever the score, and substitutes nobody', () => {
    const played = (goals: number) => {
      const match = newMatch({ controllerMode: 'auto' });
      match.homeScore = goals;
      match.setupScenario({ ...PLAY, restart: { phase: 'throwIn', side: 'away' }, ball: { x: 60, y: 0 } });
      match.football.injuredIds = [match.actors.find((actor) => actor.side === 'away' && actor.active && actor.player.positionGroup !== 'GK')!.player.id];
      for (let tick = 0; tick < 300; tick++) match.step(MATCH_TICK);
      expect(match.lead('home')).toBe(0);
      expect(match.football.opponentSubs).toBeUndefined();
      return JSON.stringify([match.ball, match.actors.map(({ x, y }) => [x, y]), match.rng.snapshot()]);
    };
    expect(played(9)).toBe(played(0));
  });

  it('keeps a man on hold on his spot until he is let go, and counts the tries it has placed', () => {
    const match = newMatch({ difficulty: 'easy' }), before = match.placedEpoch, held = match.actors.filter((actor) => actor.side === 'home')[7];
    const placed: ScenarioSetup = { home: [{ index: 5, x: 48, y: MIDDLE }, { index: 7, x: 60, y: MIDDLE - 12, hold: true }], away: [], ball: { x: 48.6, y: MIDDLE, owner: { side: 'home', index: 5 } } };
    match.setupScenario(placed);
    expect(match.placedEpoch).toBe(before + 1);
    for (let tick = 0; tick < 60 * 20; tick++) match.step(MATCH_TICK);
    expect(Math.hypot(held.x - 60, held.y - (MIDDLE - 12))).toBeLessThan(0.5);
    wake(match);
    for (let tick = 0; tick < 60 * 5; tick++) match.step(MATCH_TICK);
    expect(Math.hypot(held.x - 60, held.y - (MIDDLE - 12))).toBeGreaterThan(0.5);
    expect(match.placedEpoch).toBe(before + 1);
  });

  it('sends off a waiting ball', () => {
    const match = newMatch();
    match.setupScenario({ home: [{ index: 9, x: 95, y: MIDDLE }], away: [], ball: { x: 97, y: 6 } });
    for (let tick = 0; tick < 30; tick++) match.step(MATCH_TICK);
    expect(match.ball.y).toBeCloseTo(6, 1);
    serve(match, { z: 0.5, vx: 0, vy: 13, vz: 10 });
    for (let tick = 0; tick < 60; tick++) match.step(MATCH_TICK);
    expect(match.ball.y).toBeGreaterThan(14);
    expect(match.ball.z).toBeGreaterThan(2);
  });

  it('gives the same match for the same seed and the same inputs, repeats included', () => {
    const play = () => {
      const match = newMatch(), act = restlessPlayer(3);
      for (let repeat = 0; repeat < 6; repeat++) {
        match.setupScenario(repeat % 2 ? { ...PLAY, restart: { phase: 'corner', side: 'home' }, ball: { x: FIELD_LENGTH, y: FIELD_WIDTH } } : PLAY);
        for (let tick = 0; tick < 240; tick++) match.step(MATCH_TICK, act());
      }
      return match.stateHash();
    };
    expect(play()).toBe(play());
  });
});
