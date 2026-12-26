import { instructionParts } from './core/controls/action-names';
import { defaultControlPrefs } from './core/controls/control-prefs';
import { LESSONS, Lesson, TutorialController, completeLesson, lessonById, lessonRequest, lessonTeams, loadTutorialProgress, nextLesson } from './core/football/tutorial';
import { ArcadeMatch, MATCH_TICK } from './core/services/arcade-match';
import { EMPTY_MATCH_COMMAND, MatchCommand, MatchConfig } from './models/match.model';
import { lessonPlayer } from '../../tools/lesson-players';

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
