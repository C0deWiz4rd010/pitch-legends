import { CHALLENGES, challengeRequest } from './core/football/challenges';
import { drillState, requestFromState } from './core/football/drill-link';
import { DEFAULT_TRAINING, saveTraining, trainingRequest } from './core/football/training';
import { LESSONS, lessonRequest } from './core/football/tutorial';

const values = new Map<string, string>(), store = { get: (key: string) => values.get(key) ?? null, set: (key: string, value: string) => { values.set(key, value); } };
/** What the browser makes of it. */
const kept = (state: unknown) => JSON.parse(JSON.stringify({ navigationId: 3, ...(state as object) }));

describe('A drill in the browser history', () => {
  it('comes back as the same lesson, with the way back it was given', () => {
    for (const lesson of LESSONS) {
      const back = { returnUrl: '/match', returnLabel: { de: 'Zum ersten Spiel', en: 'To the first match' } }, again = requestFromState(kept(drillState(lessonRequest(lesson, back))), store, 1);
      expect(again).toMatchObject({ lessonId: lesson.id, difficulty: 'easy', seed: lesson.seed, autoStart: true, ...back });
    }
  });

  it('comes back as the same challenge and as the training that is set up now', () => {
    for (const challenge of CHALLENGES) expect(requestFromState(kept(drillState(challengeRequest(challenge))), store, 1)).toMatchObject({ challengeId: challenge.id, seed: challenge.seed, returnUrl: '/challenges' });
    const settings = { ...DEFAULT_TRAINING, situation: 'corner' as const, level: 'hard' as const };
    saveTraining(store, settings);
    expect(requestFromState(kept(drillState(trainingRequest(settings, 7))), store, 9)).toMatchObject({ training: settings, seed: 9, difficulty: 'hard', returnUrl: '/free-training' });
  });

  it('knows nothing of any other match, and nothing that is broken or leads away', () => {
    const label = { de: 'Weg', en: 'Away' };
    for (const state of [null, undefined, 'drill', {}, { navigationId: 2 }, { drill: null }, { drill: 'move' }, { drill: { lesson: 'flying' } }, { drill: { training: 'yes' } }, { drill: { returnUrl: '/', returnLabel: label } }]) {
      expect(requestFromState(state, store, 1)).toBeNull();
    }
    for (const returnUrl of ['https://example.com', '//example.com', 'javascript:1', 7]) expect(requestFromState({ drill: { lesson: 'move', returnUrl, returnLabel: label } }, store, 1)).toMatchObject({ returnUrl: '/tutorial' });
    expect(requestFromState({ drill: { lesson: 'move', returnUrl: '/match', returnLabel: 'Weg' } }, store, 1)).toMatchObject({ returnUrl: '/tutorial' });
  });
});
