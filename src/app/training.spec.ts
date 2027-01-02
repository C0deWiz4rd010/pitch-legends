import { ArcadeMatch, MATCH_TICK } from './core/services/arcade-match';
import { FULL_PITCH, SMALL_PITCH, applyPitch } from './core/football/match-types';
import { isOffsidePosition } from './core/football/pitch-analysis';
import { DEFAULT_TRAINING, MOST_PLAYERS, SITUATIONS, TRAINING_SITUATIONS, TrainingController, TrainingSettings, TrainingSituation, loadTraining, saveTraining, trainingRequest, trainingSetup } from './core/football/training';
import { EMPTY_MATCH_COMMAND, MatchCommand } from './models/match.model';
import { challengePlayer } from '../../tools/challenge-players';
import { begin as stateOf, restlessPlayer } from '../../tools/scenario-checks';

type Choice = Partial<Omit<TrainingSettings, 'players'>> & { own?: number; opponents?: number };

function choose({ own, opponents, ...rest }: Choice): TrainingSettings {
  const settings = { ...DEFAULT_TRAINING, ...rest }, usual = settings.players[settings.situation];
  return { ...settings, players: { ...settings.players, [settings.situation]: { own: own ?? usual.own, opponents: opponents ?? usual.opponents } } };
}

function begin(choice: Choice, seed = 7) {
  const settings = choose(choice), { home, away, halfMinutes, difficulty } = trainingRequest(settings, seed);
  const match = new ArcadeMatch(home, away, {
    mode: 'play', controllerMode: 'human', controlledTeamId: home.id, halfMinutes: halfMinutes!, seed, difficulty: difficulty!, assist: 'balanced', autoSwitch: 'receivers', playerLockId: null, weather: 'clear',
    inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true },
  });
  const drill = new TrainingController(settings, match);
  drill.start();
  return { match, drill };
}

function play({ match, drill }: ReturnType<typeof begin>, player: (match: ArcadeMatch) => MatchCommand, seconds: number, until: () => boolean = () => false): void {
  for (let tick = 0; tick < seconds * 60 && !until(); tick++) {
    match.step(MATCH_TICK, player(match));
    drill.afterStep();
  }
}

const still = () => EMPTY_MATCH_COMMAND;
const NUMBERS: [number, number][] = [[1, 0], [1, 1], [2, 3], [5, 5], [10, 0], [1, 10], [10, 10]];

function memory(start: Record<string, string> = {}) {
  const values = new Map(Object.entries(start));
  return { values, get: (key: string) => values.get(key) ?? null, set: (key: string, value: string) => { values.set(key, value); } };
}

describe('Free training', () => {
  for (const situation of TRAINING_SITUATIONS) describe(situation, () => {
    it('puts exactly the chosen players on the pitch, apart from each other and onside', () => {
      for (const keeper of [true, false]) for (const [wanted, opponents] of NUMBERS) for (let round = 0; round < 8; round++) {
        const own = Math.max(wanted, SITUATIONS[situation].fewest), settings = choose({ situation, keeper, own, opponents });
        const { match } = begin({ situation, keeper, own, opponents }), setup = trainingSetup(settings, round);
        match.setupScenario(setup);
        const active = match.actors.filter((actor) => actor.active), field = active.filter((actor) => actor.player.positionGroup !== 'GK');
        expect(field.filter((actor) => actor.side === 'home')).toHaveLength(own);
        expect(field.filter((actor) => actor.side === 'away')).toHaveLength(opponents);
        expect(active.some((actor) => actor.side === 'away' && actor.player.positionGroup === 'GK')).toBe(keeper);
        expect(active.some((actor) => actor.side === 'home' && actor.player.positionGroup === 'GK')).toBe(keeper && opponents > 0);
        const placed = [...setup.home, ...setup.away], where = `${opponents} opponents, round ${round}`;
        for (const [at, man] of placed.entries()) {
          expect(man.x > 0 && man.x < FULL_PITCH.length && man.y > 0 && man.y < FULL_PITCH.width, `${where}, on the pitch`).toBe(true);
          for (const other of placed.slice(at + 1)) expect(Math.hypot(man.x - other.x, man.y - other.y), where).toBeGreaterThan(1.5);
        }
        const [taker, ...mates] = setup.home.filter((man) => man.index).map((man) => match.actors.find((actor) => actor.side === 'home' && Math.hypot(actor.x - man.x, actor.y - man.y) < 0.01) ?? null);
        if (taker && situation !== 'corner') for (const mate of mates) if (mate) expect(isOffsidePosition(mate, taker, match.actors, 1), where).toBe(false);
      }
    });

    it('leaves nothing behind after a hundred repeats', () => {
      const run = begin({ situation, own: 4, opponents: 4 }), first = stateOf(run.match), hands = restlessPlayer(3);
      for (let time = 0; time < 100; time++) {
        const attempt = run.drill.hud().attempt;
        // Broken off before anything could be decided: the same try once more.
        play(run, hands, 0.3, () => run.drill.hud().attempt !== attempt);
        run.drill.repeat();
      }
      const again = begin({ situation, own: 4, opponents: 4 });
      again.match.setupScenario(trainingSetup(choose({ situation, own: 4, opponents: 4 }), run.drill.hud().attempt - 1));
      expect(stateOf(run.match)).toBe(stateOf(again.match));
      if (run.drill.hud().attempt === 1) expect(stateOf(run.match)).toBe(first);
    }, 30_000);

    it('never gets stuck and never sees a clock, whoever is on the pitch', () => {
      for (const autoRepeat of [true, false]) for (const keeper of [true, false]) for (const [wanted, opponents] of [[1, 0], [2, 5], [10, 10]]) {
        const run = begin({ situation, keeper, autoRepeat, own: Math.max(wanted, SITUATIONS[situation].fewest), opponents }), hands = restlessPlayer(wanted + opponents);
        let stopped = 0, longest = 0;
        play(run, (match) => { stopped = match.rule.phase === 'playing' || match.rule.phase === 'advantage' ? 0 : stopped + 1; longest = Math.max(longest, stopped); return hands(); }, 45);
        expect(longest / 60, `${wanted} against ${opponents}, keeper ${keeper}, by itself ${autoRepeat}`).toBeLessThan(10);
        expect(['firstHalf', 'stoppage']).toContain(run.match.phase);
        expect(run.match.isFiniteState()).toBe(true);
      }
    }, 60_000);
  });

  it('plays the same with the same seed and the same hands', () => {
    const hash = (seed: number) => { const run = begin({ situation: 'open' }, seed); play(run, restlessPlayer(11), 40); return run.match.stateHash(); };
    expect(hash(5)).toBe(hash(5));
    expect(hash(5)).not.toBe(hash(6));
  });

  it('trains for ten minutes without half-time', () => {
    const run = begin({ situation: 'open', autoRepeat: false }), hands = restlessPlayer(2);
    // Ten minutes of play: free kicks and throw-ins come on top, and how many there are is the referee's business.
    play(run, hands, 660, () => run.match.elapsed > 600);
    expect(run.match.elapsed).toBeGreaterThan(600);
    expect(run.match.halftimeReached).toBe(false);
    expect(run.match.finished).toBe(false);
    expect(run.drill.done).toBe(false);
  }, 60_000);

  for (const autoRepeat of [true, false]) it(`places the next try in the very step of a goal (by itself: ${autoRepeat})`, () => {
    const run = begin({ situation: 'finishing', keeper: false, autoRepeat }), shooter = challengePlayer('finishing', 'good', 1);
    play(run, shooter, 60, () => run.drill.hud().score > 0);
    expect(run.drill.hud()).toMatchObject({ score: 1, flash: { en: 'Goal!', good: true } });
    expect(run.match.phase).toBe('firstHalf');
    const placed = trainingSetup(choose({ situation: 'finishing', keeper: false }), run.drill.hud().attempt - 1);
    expect([run.match.ball.x, run.match.ball.y]).toEqual([placed.ball.x, placed.ball.y]);
  });

  for (const keeper of [true, false]) for (const autoRepeat of [true, false]) describe(`with his only man sent off (keeper: ${keeper}, by itself: ${autoRepeat})`, () => {
    const sentOff = (moving: boolean) => {
      const run = begin({ situation: 'open', own: 1, opponents: 1, keeper, autoRepeat }), { match } = run;
      play(run, still, 1);
      const own = match.actors.find((actor) => actor.active && actor.side === 'home' && actor.player.positionGroup !== 'GK')!, opponent = match.actors.find((actor) => actor.active && actor.side === 'away' && actor.player.positionGroup !== 'GK')!;
      own.card = 'yellow';
      // On the move the advantage is played, standing it is a free kick at once.
      opponent.vx = moving ? -5 : 0;
      opponent.vy = 0;
      match.callFoul(own, opponent, true, 12);
      expect(own).toMatchObject({ card: 'red', active: false });
      return { run, own };
    };

    it('says so and places the next try', () => {
      for (const moving of [true, false]) {
        const { run, own } = sentOff(moving);
        const flashes = new Set<string>();
        play(run, still, 2, () => { const { flash } = run.drill.hud(); if (flash) flashes.add(flash.en); return run.drill.hud().attempt > 1; });
        expect([...flashes], `moving ${moving}`).toContain('Red card, sent off');
        expect(run.drill.hud().attempt).toBe(2);
        const back = run.match.actors.filter((actor) => actor.active && actor.side === 'home' && actor.player.positionGroup !== 'GK');
        expect(back.map((actor) => actor.player.id)).toEqual([run.match.selectedPlayerId]);
        expect(own.card).toBe('none');
      }
    });

    it('survives it when the keeper goes as well before the next try', () => {
      const { run } = sentOff(true), { match } = run;
      play(run, still, 0.2);
      const other = match.actors.find((actor) => actor.active && actor.side === 'home'), opponent = match.actors.find((actor) => actor.active && actor.side === 'away')!;
      expect(!!other).toBe(keeper);
      if (other) { other.card = 'yellow'; match.callFoul(other, opponent, true, 12); }
      expect(match.actors.some((actor) => actor.active && actor.side === 'home')).toBe(false);
      play(run, restlessPlayer(5), 3);
      expect(run.drill.hud().attempt).toBeGreaterThan(1);
      expect(match.actors.some((actor) => actor.active && actor.player.id === match.selectedPlayerId)).toBe(true);
    });
  });

  it('plays on a man down when there is another one left', () => {
    const run = begin({ situation: 'open', own: 2, opponents: 2, autoRepeat: false }), { match } = run;
    play(run, still, 1);
    const own = match.actors.find((actor) => actor.active && actor.side === 'home' && actor.player.positionGroup !== 'GK')!, opponent = match.actors.find((actor) => actor.active && actor.side === 'away')!;
    own.card = 'yellow';
    match.callFoul(own, opponent, true, 12);
    play(run, still, 3);
    expect(run.drill.hud().attempt).toBe(1);
    expect(own.active).toBe(false);
  });

  it('sends a lone opponent at the goal instead of into the corner', () => {
    for (const keeper of [true, false]) for (let seed = 1; seed <= 5; seed++) {
      const run = begin({ situation: 'open', own: 1, opponents: 1, keeper }, seed), { match } = run;
      let spell = 0, longest = 0, tick = 0, atKeeper = false;
      // One shot, and then the player only watches.
      play(run, () => ({ ...EMPTY_MATCH_COMMAND, aimX: 1, shoot: ++tick > 20 && tick < 40 }), 60, () => {
        const owner = match.actors.find((actor) => actor.player.id === match.ball.ownerId);
        spell = owner?.side === 'away' && owner.player.positionGroup !== 'GK' ? spell + 1 : 0;
        longest = Math.max(longest, spell);
        const duel = match.football.lastKeeperDuel;
        atKeeper ||= match.actors.some((actor) => actor.side === 'away' && actor.player.id === duel?.carrierId);
        return false;
      });
      // From his own goal to the other one it is 15 s. With a keeper in it he runs at him instead of shooting from 24 m: 15.10 s at most here, 15.55 s in 60 matches.
      expect(longest / 60, `keeper ${keeper}, seed ${seed}`).toBeLessThan(keeper ? 15.7 : 15);
      // He shoots, or the keeper has taken it off his feet.
      expect(match.stats('away').shots > 0 || atKeeper, `keeper ${keeper}, seed ${seed}`).toBe(true);
    }
  }, 30_000);

  it('goes on by itself when the ball is out, or waits for the player if he wants that', () => {
    const away: MatchCommand = { ...EMPTY_MATCH_COMMAND, moveX: -0.2, moveY: -1, aimX: -0.2, aimY: -1, sprint: true };
    const itself = begin({ situation: 'finishing', opponents: 3 }), asked = begin({ situation: 'finishing', opponents: 3, autoRepeat: false });
    play(itself, () => away, 30, () => itself.drill.hud().attempt > 1);
    expect(itself.drill.hud().attempt).toBe(2);
    play(asked, () => away, 30);
    expect(asked.drill.hud().attempt).toBe(1);
    // That try was over long ago: asking brings the next one.
    asked.drill.repeat();
    expect(asked.drill.hud()).toMatchObject({ attempt: 2, flash: null });
  });

  it('places a try that is broken off again just as it was', () => {
    const run = begin({ situation: 'freeKick' }), first = stateOf(run.match);
    play(run, still, 2);
    run.drill.repeat();
    expect(run.drill.hud().attempt).toBe(1);
    expect(stateOf(run.match)).toBe(first);
  });

  it('is set up on the full pitch, even right after a match on the small one', () => {
    const before = trainingSetup(DEFAULT_TRAINING, 0);
    applyPitch(SMALL_PITCH);
    const after = trainingSetup(DEFAULT_TRAINING, 0);
    applyPitch(FULL_PITCH);
    expect(after).toEqual(before);
  });

  it('changes sides or spots from try to try', () => {
    const at = (situation: TrainingSituation, round: number) => trainingSetup(choose({ situation }), round).ball.y;
    for (const situation of ['open', 'oneOnOne', 'cross', 'corner'] as const) expect(at(situation, 0) + at(situation, 1)).toBeCloseTo(FULL_PITCH.width);
    expect(new Set([0, 1, 2, 3, 4].map((round) => at('freeKick', round))).size).toBe(5);
    expect(new Set([0, 1, 2, 3, 4, 5, 6, 7].map((round) => at('finishing', round))).size).toBe(8);
  });

  it('makes a stronger keeper on a higher level', () => {
    const goals = (level: TrainingSettings['level']) => {
      let sum = 0;
      for (let seed = 1; seed <= 12; seed++) { const run = begin({ situation: 'finishing', level }, seed); play(run, challengePlayer('finishing', 'good', seed), 120, () => run.drill.hud().attempt > 8); sum += run.drill.hud().score; }
      return sum;
    };
    const [easy, normal, hard] = [goals('easy'), goals('normal'), goals('hard')];
    expect(easy).toBeGreaterThan(normal);
    expect(normal).toBeGreaterThan(hard);
    expect(hard).toBeGreaterThan(0);
  }, 60_000);

  describe('settings', () => {
    it('are remembered, with the numbers of every situation', () => {
      const store = memory(), settings = { ...choose({ situation: 'corner', own: 8, opponents: 3 }), level: 'hard', keeper: false, autoRepeat: false } as const;
      expect(loadTraining(store)).toEqual(DEFAULT_TRAINING);
      saveTraining(store, settings);
      expect(loadTraining(store)).toEqual(settings);
      expect(loadTraining(store).players.penalty).toEqual(SITUATIONS.penalty.usual);
    });

    it('survive a note that is broken or out of bounds', () => {
      const key = [...(() => { const store = memory(); saveTraining(store, DEFAULT_TRAINING); return store.values.keys(); })()][0];
      for (const broken of ['{', 'null', '7', '[]', '{"situation":"golf","level":9,"keeper":"no","players":null}', '{"players":{"open":4}}']) expect(loadTraining(memory({ [key]: broken })), broken).toEqual(DEFAULT_TRAINING);
      const wild = loadTraining(memory({ [key]: '{"players":{"corner":{"own":0,"opponents":99},"open":{"own":3.4,"opponents":-2}}}' })).players;
      expect(wild.corner).toEqual({ own: 2, opponents: MOST_PLAYERS });
      expect(wild.open).toEqual({ own: 3, opponents: 0 });
    });
  });
});
