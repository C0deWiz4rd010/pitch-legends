import { instructionParts } from './core/controls/action-names';
import { defaultControlPrefs } from './core/controls/control-prefs';
import { LESSONS, Lesson, TutorialController, completeLesson, lessonById, lessonRequest, lessonTeams, loadTutorialProgress, nextLesson } from './core/football/tutorial';
import { ArcadeMatch, MATCH_TICK } from './core/services/arcade-match';
import { EMPTY_MATCH_COMMAND, MatchCommand, MatchConfig } from './models/match.model';
import { HAND_DEVICES, handsPlayer, lessonPlayer } from '../../tools/lesson-players';
import { restlessPlayer } from '../../tools/scenario-checks';

function begin(lesson: Lesson, extra: Partial<MatchConfig> = {}) {
  const { home, away } = lessonTeams(lesson);
  const match = new ArcadeMatch(home, away, {
    mode: 'play', controllerMode: 'human', controlledTeamId: home.id, halfMinutes: 8, seed: lesson.seed, difficulty: 'easy', assist: 'balanced', autoSwitch: 'receivers', playerLockId: null, weather: 'clear',
    inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true }, ...extra,
  });
  const drill = new TutorialController(lesson, match);
  drill.start();
  return { match, drill };
}

/** Plays on until the lesson is over or the time is up; says how long it took. */
function play({ match, drill }: ReturnType<typeof begin>, player: (match: ArcadeMatch, step: number) => MatchCommand, seconds: number): number {
  let tick = 0;
  for (; tick < seconds * 60 && !drill.done; tick++) {
    match.step(MATCH_TICK, player(match, drill.hud().lesson!.step - 1));
    drill.afterStep();
  }
  return tick / 60;
}

/** One try of a step: what is said at the end of it and after how many seconds. Counting starts when the player may begin. */
function attempt(id: Lesson['id'], step: number, act: (match: ArcadeMatch, tick: number) => Partial<MatchCommand>, { round = 0, seconds = 40, extra = {} as Partial<MatchConfig> } = {}) {
  const { match, drill } = begin(lessonById(id)!, extra);
  Object.assign(drill, { step, count: round });
  drill.repeat();
  for (let tick = 0; tick < seconds * 60; tick++) {
    match.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...act(match, tick) });
    drill.afterStep();
    const { flash } = drill.hud();
    if (flash) return { said: flash.de, good: !!flash.good, seconds: tick / 60, match, drill };
  }
  return { said: '', good: false, seconds, match, drill };
}

function memory(start: Record<string, string> = {}) {
  const values = new Map(Object.entries(start));
  return { values, get: (key: string) => values.get(key) ?? null, set: (key: string, value: string) => { values.set(key, value); } };
}

describe('Tutorial', () => {
  for (const lesson of LESSONS) describe(lesson.id, () => {
    for (const [name, extra] of Object.entries<Partial<MatchConfig>>({
      'as set': {}, 'with switching by hand': { autoSwitch: 'manual' }, 'without help in aiming': { autoSwitch: 'assisted', assist: 'manual' }, 'with much help': { assist: 'assisted' },
    })) it(`can be done by a beginner who follows the sentences, ${name}`, () => {
      for (const seed of [1, 2, 3]) {
        const run = begin(lesson, extra), seconds = play(run, lessonPlayer(lesson.id, seed), 120);
        expect(run.drill.done, `person ${seed}`).toBe(true);
        expect(seconds).toBeGreaterThan(5);
      }
    });

    for (const device of HAND_DEVICES) it(`can be done with real hands on ${device}, and every failed try says why`, () => {
      for (const seed of [1, 2, 3, 4]) {
        const run = begin(lesson, { inputDevice: device }), hands = handsPlayer(lesson.id, seed, device);
        let quiet = 0, longest = 0;
        const seconds = play(run, (match, step) => {
          quiet = run.drill.hud().flash ? 0 : quiet + 1;
          longest = Math.max(longest, quiet);
          return hands(match, step, run.drill.markers());
        }, 180);
        expect(run.drill.done, `person ${seed}`).toBe(true);
        expect(seconds).toBeLessThan(180);
        expect(longest / 60, `person ${seed}`).toBeLessThan(21);
      }
    }, 60_000);

    it('answers whatever somebody does and never ends in a replay', () => {
      for (let step = 0; step < lesson.steps.length; step++) for (const seed of [1, 2]) {
        const { match, drill } = begin(lesson), hands = restlessPlayer(seed * 31 + step);
        Object.assign(drill, { step });
        drill.repeat();
        let quiet = 0;
        for (let tick = 0; tick < 60 * 60 && !drill.done; tick++) {
          match.step(MATCH_TICK, hands());
          drill.afterStep();
          quiet = drill.hud().flash ? 0 : quiet + 1;
          expect(quiet / 60, `step ${drill.hud().lesson!.step}`).toBeLessThan(32);
          if (!drill.done) expect(match.phase, `step ${drill.hud().lesson!.step}`).not.toBe('goalReplay');
        }
      }
    }, 60_000);

    it('is not passed by doing nothing', () => {
      const run = begin(lesson);
      let best = 0;
      for (let tick = 0; tick < 60 * 90; tick++) {
        run.match.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard' });
        run.drill.afterStep();
        const { step, count } = run.drill.hud().lesson!;
        best = Math.max(best, step - 1 + count);
      }
      expect([run.drill.done, best]).toEqual([false, 0]);
    });

    it('goes the same way with the same seed and the same hands', () => {
      const [first, second] = [0, 1].map(() => {
        const run = begin(lesson);
        return [play(run, lessonPlayer(lesson.id, 5), 120), run.match.stateHash()];
      });
      expect(second).toEqual(first);
    });

    it('has two or three steps with one sentence each and a mark on the pitch', () => {
      expect(lesson.steps.length).toBeGreaterThanOrEqual(2);
      expect(lesson.steps.length).toBeLessThanOrEqual(3);
      for (const step of lesson.steps) for (const locale of ['de', 'en'] as const) for (const device of ['keyboard', 'gamepad', 'touch'] as const) {
        const parts = instructionParts(step.text[locale], { prefs: defaultControlPrefs(), device, locale }), sentence = parts.map((part) => part.text).join('');
        expect(sentence).toMatch(/^\p{Lu}[^{}]+[.!]$/u);
        expect(sentence.length, sentence).toBeLessThan(110);
      }
      const run = begin(lesson), marked = new Set<number>(), player = lessonPlayer(lesson.id, 1);
      play(run, (match, step) => { if (run.drill.markers().length) marked.add(step); return player(match, step); }, 120);
      expect(marked.size).toBe(lesson.steps.length);
    });
  });

  describe('the pass', () => {
    it('gets to the marked man from each of the three places with a direction a keyboard knows', () => {
      for (const round of [0, 1, 2]) for (const wait of [10, 60, 300, 600]) for (const ticks of [3, 10, 20]) {
        const aims = [[1, -1], [1, 1], [0, -1]][round], result = attempt('pass', 0, (_, tick) => tick < wait ? {} : { aimX: aims[0], aimY: aims[1], pass: tick < wait + ticks }, { round });
        expect(result, `place ${round}, ${wait} ticks of reading, ${ticks} held`).toMatchObject({ good: true });
      }
    });

    it('gets through on both sides, however long somebody reads first', () => {
      for (const round of [0, 1]) for (const wait of [10, 120, 800]) for (const ticks of [3, 12, 24]) {
        const result = attempt('pass', 1, (_, tick) => tick < wait ? {} : { aimX: Math.SQRT1_2, aimY: (round ? 1 : -1) * Math.SQRT1_2, through: tick < wait + ticks }, { round });
        expect(result, `side ${round}, ${wait} ticks of reading, ${ticks} held`).toMatchObject({ good: true });
      }
    });

    it('says something within three seconds when nobody gets it', () => {
      const result = attempt('pass', 0, (_, tick) => ({ aimX: -1, pass: tick < 10 }));
      expect(result.said).toBe('Vorbei, lenke genauer zu ihm');
      expect(result.seconds).toBeLessThan(3.5);
    });

    it('blames the direction, not the strength, for a ball played past him, whichever way and however hard', () => {
      for (const [step, button, fine] of [[0, 'pass', ['1,-1']], [0, 'lob', ['1,-1']], [1, 'through', ['1,-1', '1,0']]] as const) for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) {
        if ((!x && !y) || (fine as readonly string[]).includes(`${x},${y}`)) continue;
        for (const ticks of [4, 24, 60]) {
          const result = attempt('pass', step, (_, tick) => ({ aimX: x, aimY: y, [button]: tick < ticks })), name = `step ${step + 1}, ${button} to ${x},${y}, ${ticks} held`;
          expect(['Vorbei, lenke genauer zu ihm', 'Das war der andere Mann', 'Das war ein hoher Ball, spiel ihn steil'], name).toContain(result.said);
          // The other man stands on the other side.
          if (result.said === 'Das war der andere Mann') expect(y, name).toBe(1);
          expect(result.seconds, name).toBeLessThan(5);
        }
      }
    });

    it('asks for a flat ball at once when the marked man can only head it back', () => {
      for (const round of [0, 1, 2]) for (const ticks of [20, 24, 30]) {
        const aims = [[1, -1], [1, 1], [0, -1]][round], result = attempt('pass', 0, (_, tick) => ({ aimX: aims[0], aimY: aims[1], lob: tick < ticks }), { round });
        expect(result.said, `place ${round}, ${ticks} held`).toBe('Das war ein hoher Ball, spiel ihn flach');
        expect(result.seconds).toBeLessThan(4);
      }
    });

    it('asks for it when somebody only runs about', () => {
      expect(attempt('pass', 0, (_, tick) => ({ moveX: Math.cos(tick / 60), moveY: Math.sin(tick / 60) })).said).toBe('Spiel den Pass, statt zu laufen');
    });
  });

  it('gives a reason for a corner that is shot, however long the button is held', () => {
    for (const ticks of [5, 24, 45]) {
      const result = attempt('setpiece', 0, (_, tick) => ({ aimY: 1, shoot: tick < ticks }));
      expect(result.said).toBe('Nicht schießen, flanke hoch vor das Tor');
      expect(result.seconds).toBeLessThan(ticks / 60 + 2);
    }
  });

  it('counts a corner that comes down in front of goal, from both sides and for every short press', () => {
    for (const round of [0, 1]) for (const ticks of [3, 15, 30, 45]) {
      expect(attempt('setpiece', 0, (_, tick) => ({ lob: tick < ticks }), { round }), `side ${round}, ${ticks} ticks`).toMatchObject({ good: true });
    }
  });

  describe('the header', () => {
    /** Goes to the circle (or runs away from it) and presses shoot from `from` to `to` ticks before the ball is at head height. */
    const header = (from: number, to: number, run = true) => {
      let served = -1;
      return attempt('setpiece', 1, (match, tick) => {
        if (served < 0 && match.ball.vz > 0) served = tick;
        const me = match.actors.find((actor) => actor.player.id === match.selectedPlayerId)!, circle = { x: 105 - 8.3, y: 34 - 5 }, gap = Math.hypot(circle.x - me.x, circle.y - me.y);
        const left = served < 0 ? 999 : ARRIVAL - (tick - served);
        return { aimX: 1, shoot: left <= from && left > to, ...(!run ? { moveX: -1 } : gap > 0.3 && { moveX: (circle.x - me.x) / gap, moveY: (circle.y - me.y) / gap }) };
      });
    };
    /** Ticks from the cross to head height. */
    const ARRIVAL = 108;

    it('sends the ball through the circle at head height', () => {
      const { match, drill } = begin(lessonById('setpiece')!);
      Object.assign(drill, { step: 1 });
      drill.repeat();
      const [circle] = drill.markers();
      for (const actor of match.actors) actor.active = actor.player.id === match.selectedPlayerId;
      let at: { x: number; y: number } | undefined;
      for (let tick = 0, high = false; tick < 600 && !at; tick++) {
        match.step(MATCH_TICK, EMPTY_MATCH_COMMAND);
        drill.afterStep();
        high ||= match.ball.z > 2.2;
        if (high && match.ball.z <= 2) at = { x: match.ball.x, y: match.ball.y };
      }
      expect(Math.hypot(at!.x - circle.x, at!.y - circle.y)).toBeLessThan(circle.radius!);
    });

    it('goes in with a tap shortly before', () => {
      for (const from of [10, 14, 18]) expect(header(from, from - 4), `${from} ticks before`).toMatchObject({ good: true });
    });

    it('names the one thing that was wrong', () => {
      expect(header(14, 10, false).said).toBe('Zu weit weg, lauf in den Kreis');
      expect(header(0, 0).said).toBe('Drücke auf Schuss, bevor der Ball da ist');
      expect(header(14, -40).said).toBe('Lass den Knopf los, bevor der Ball da ist');
      expect(header(60, 55).said).toBe('Zu früh, warte noch kurz');
    });
  });

  it('calls a saved shot saved and a carried goal carried', () => {
    const shots = Array.from({ length: 12 }, (_, at) => attempt('shoot', 2, (_match, tick) => ({ moveX: 1, aimX: 1, shoot: tick >= 50 + at * 3 && tick < 68 + at * 3 })));
    const saved = shots.filter(({ match }) => match.events.some((event) => event.type === 'save'));
    expect(saved.length).toBeGreaterThan(0);
    for (const shot of saved) if (!shot.good) expect(shot.said).toBe('Gehalten, ziel näher an den Pfosten');
    expect(attempt('shoot', 0, () => ({ moveX: 1, aimX: 1, sprint: true })).said).toBe('Bitte schießen, nicht hineinlaufen');
  });

  it('calls a pass or a lob into the empty goal a pass, whether it goes in or not', () => {
    const scored: string[] = [];
    for (const kind of ['pass', 'lob'] as const) for (let at = 60; at <= 150; at += 10) for (const hold of [6, 20, 34]) {
      const { said, match } = attempt('shoot', 0, (_match, tick) => ({ moveX: tick < at + hold ? 1 : 0, aimX: 1, [kind]: tick >= at && tick < at + hold }));
      if (match.homeScore) scored.push(said);
    }
    expect(scored.length).toBeGreaterThan(3);
    expect(new Set(scored)).toEqual(new Set(['Das war ein Pass, bitte schießen']));
  });

  it('places a failed try again at once and keeps what has already worked', () => {
    const run = begin(lessonById('shoot')!), { match, drill } = run;
    play(run, (current, step) => step === 1 && drill.hud().lesson!.count === 1 ? { ...EMPTY_MATCH_COMMAND } : lessonPlayerOnce(current, step), 60);
    expect(drill.hud().lesson).toMatchObject({ step: 2, count: 1 });
    match.setRestart('goalKick', 'away', 100, 34);
    const epoch = match.teleportEpoch;
    match.step(MATCH_TICK, EMPTY_MATCH_COMMAND);
    drill.afterStep();
    expect(match.teleportEpoch).toBeGreaterThan(epoch);
    expect(match.rule.phase).toBe('playing');
    expect(drill.hud().lesson).toMatchObject({ step: 2, count: 1 });
    expect(drill.hud().flash?.good).toBeFalsy();
  });
  const lessonPlayerOnce = lessonPlayer('shoot', 1);

  it('starts the running try again when asked, circles included', () => {
    const run = begin(lessonById('move')!), { match, drill } = run, player = lessonPlayer('move', 1);
    for (let tick = 0; tick < 1200 && drill.hud().lesson!.count < 2; tick++) { match.step(MATCH_TICK, player(match, 0)); drill.afterStep(); }
    expect(drill.markers().filter((marker) => marker.done).length).toBe(2);
    drill.repeat();
    expect(drill.hud().lesson).toMatchObject({ step: 1, count: 0 });
    expect(drill.markers().every((marker) => !marker.done)).toBe(true);
  });

  it('hands the match page an easy match that is not part of a career', () => {
    for (const lesson of LESSONS) {
      const request = lessonRequest(lesson);
      expect(request).toMatchObject({ difficulty: 'easy', autoStart: true, lessonId: lesson.id, returnUrl: '/tutorial' });
      expect(request.controlledTeamId).toBe(request.home.id);
    }
    expect(lessonRequest(LESSONS[0], { returnUrl: '/modes', returnLabel: { de: 'Spielmodi', en: 'Game modes' } }).returnUrl).toBe('/modes');
  });

  it('remembers what has been played, apart from the career, and survives a broken note', () => {
    const store = memory();
    expect(nextLesson(loadTutorialProgress(store))).toBe(LESSONS[0]);
    completeLesson(store, 'move');
    completeLesson(store, 'shoot');
    const progress = completeLesson(store, 'move');
    expect([...store.values.keys()]).toEqual(['pitch-legends:tutorial:v1']);
    expect(progress).toEqual(loadTutorialProgress(store));
    expect(nextLesson(progress)?.id).toBe('pass');
    for (const lesson of LESSONS) completeLesson(store, lesson.id);
    expect(nextLesson(loadTutorialProgress(store))).toBeUndefined();
    for (const broken of ['{', 'null', '[]', '7', '{"flying":true,"pass":"x"}']) expect(nextLesson(loadTutorialProgress(memory({ 'pitch-legends:tutorial:v1': broken }))), broken).toBeTruthy();
  });
});
