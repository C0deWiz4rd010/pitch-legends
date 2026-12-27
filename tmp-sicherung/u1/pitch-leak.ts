import { ArcadeMatch, MATCH_TICK } from '../../src/app/core/services/arcade-match';
import { applyPitch, SMALL_PITCH } from '../../src/app/core/football/match-types';
import { LESSONS, TutorialController, lessonTeams } from '../../src/app/core/football/tutorial';
import { lessonPlayer } from '../../tools/lesson-players';
import { DEFAULT_TRAINING, trainingSetup } from '../../src/app/core/football/training';
applyPitch(SMALL_PITCH);
console.log('training preview after 5v5', JSON.stringify(trainingSetup(DEFAULT_TRAINING, 0).ball));
for (const lesson of LESSONS) { applyPitch(SMALL_PITCH); const { home, away } = lessonTeams(lesson);
  const m = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', controlledTeamId: home.id, halfMinutes: 8, seed: lesson.seed, difficulty: 'easy', assist: 'balanced', autoSwitch: 'receivers', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: .18, shake: false, reducedMotion: true } } as any);
  const d = new TutorialController(lesson, m); d.start(); const p = lessonPlayer(lesson.id, 1); let t = 0;
  try { for (; t < 7200 && !d.done; t++) { m.step(MATCH_TICK, p(m, d.hud().lesson!.step - 1)); d.afterStep(); } } catch (e) { console.log(e); }
  console.log(lesson.id, d.done, (t / 60).toFixed(1)); }
