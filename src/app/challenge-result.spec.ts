import { CHALLENGES, ChallengeController, type ChallengeOutcome, challengeTeams, loadChallengeRecords, saveChallengeResult, scoreText } from './core/football/challenges';
import { MATCH_TICK } from './core/football/match-types';
import { ArcadeMatch } from './core/services/arcade-match';
import { EMPTY_MATCH_COMMAND } from './models/match.model';

describe('Result of a challenge', () => {
  const byId = (id: string) => CHALLENGES.find((challenge) => challenge.id === id)!;
  const store = () => { const entries = new Map<string, string>(); return { get: (key: string) => entries.get(key) ?? null, set: (key: string, value: string) => entries.set(key, value) }; };

  it('is no personal best when the time on the dribble course runs out', () => {
    const definition = byId('slalom'), { home, away } = challengeTeams(definition), records = store();
    const match = new ArcadeMatch(home, away, {
      mode: 'play', controllerMode: 'human', controlledTeamId: home.id, halfMinutes: 8, seed: definition.seed, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear',
      inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true },
    });
    const controller = new ChallengeController(definition, match);
    controller.start();
    for (let tick = 0; tick < 60 * 70 && !controller.done; tick++) { match.step(MATCH_TICK, EMPTY_MATCH_COMMAND); controller.afterStep(); }
    expect(controller.outcome()).toMatchObject({ unfinished: true, medal: null });
    expect(saveChallengeResult(records, controller.outcome())).toBe(false);
    expect(loadChallengeRecords(records).slalom).toBeUndefined();
    const done: ChallengeOutcome = { id: 'slalom', score: 15.5, medal: 'silver' };
    expect(saveChallengeResult(records, done)).toBe(true);
    saveChallengeResult(records, controller.outcome());
    expect(loadChallengeRecords(records).slalom?.best).toBe(15.5);
  });

  it('does not celebrate a first round without a single goal', () => {
    const records = store();
    expect(saveChallengeResult(records, { id: 'penalty', score: 0, medal: null })).toBe(false);
    expect(saveChallengeResult(records, { id: 'penalty', score: 2, medal: null })).toBe(true);
    expect(loadChallengeRecords(records).penalty).toMatchObject({ best: 2, attempts: 2 });
  });

  it('reads as a person would say it', () => {
    expect(scoreText(byId('freekick'), 1)).toEqual({ de: '1 Tor', en: '1 goal' });
    expect(scoreText(byId('freekick'), 0)).toEqual({ de: '0 Tore', en: '0 goals' });
    expect(scoreText(byId('passing'), 18)).toEqual({ de: '18 Pässe', en: '18 passes' });
    expect(scoreText(byId('slalom'), 14)).toEqual({ de: '14,0 s', en: '14.0 s' });
  });
});
