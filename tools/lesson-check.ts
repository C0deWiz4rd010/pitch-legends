import { LESSONS, Lesson, TutorialController, lessonTeams } from '../src/app/core/football/tutorial';
import type { DrillMarker } from '../src/app/core/football/drill';
import { ArcadeMatch, MATCH_TICK } from '../src/app/core/services/arcade-match';
import { EMPTY_MATCH_COMMAND, MatchCommand, MatchConfig } from '../src/app/models/match.model';
import { HAND_DEVICES, HandDevice, handsPlayer, lessonPlayer } from './lesson-players';

/**
 * Plays the lessons with a scripted beginner and reports how many tries and seconds every step takes him, and how long the longest try stays
 * without an answer. `exact` aims as no hand can; `hands` plays once with each kind of real hands.
 * npm run lesson:check -- [people] [lesson,...] [receivers|assisted|manual] [assisted|balanced|manual] [exact|hands|keyboard|gamepad|touch]
 */
const people = Math.max(1, Number(process.argv[2]) || 40), wanted = process.argv[3]?.split(',').filter((id) => id && id !== 'all');
const autoSwitch = (process.argv[4] || 'receivers') as MatchConfig['autoSwitch'], assist = (process.argv[5] || 'balanced') as MatchConfig['assist'];
const hands = process.argv[6] || 'exact';
const LONGEST = 60 * 240;
type Player = (match: ArcadeMatch, step: number, markers: readonly DrillMarker[]) => MatchCommand;

function play(lesson: Lesson, act: Player) {
  const { home, away } = lessonTeams(lesson);
  const match = new ArcadeMatch(home, away, {
    mode: 'play', controllerMode: 'human', seed: lesson.seed, controlledTeamId: home.id, halfMinutes: 8, difficulty: 'easy', assist, autoSwitch, playerLockId: null,
    weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true },
  });
  const controller = new TutorialController(lesson, match);
  const steps = lesson.steps.map(() => ({ ticks: 0, passed: 0, longest: 0, fails: new Map<string, number>() }));
  controller.start();
  let flash: unknown = controller.hud().flash, ticks = 0, answered = 0;
  for (; ticks < LONGEST && !controller.done; ticks++) {
    const step = controller.hud().lesson!.step - 1;
    match.step(MATCH_TICK, act(match, step, controller.markers()));
    controller.afterStep();
    const hud = controller.hud(), entry = steps[step];
    entry.ticks++;
    if (hud.flash && hud.flash !== flash) {
      if (hud.flash.good) entry.passed++;
      else entry.fails.set(hud.flash.de, (entry.fails.get(hud.flash.de) ?? 0) + 1);
      answered = ticks;
    }
    entry.longest = Math.max(entry.longest, ticks - answered);
    flash = hud.flash;
  }
  return { steps, ticks, done: controller.done };
}

const at = (values: number[], share: number) => values.sort((a, b) => a - b)[Math.min(values.length - 1, Math.floor(values.length * share))];
const kinds = hands === 'hands' ? HAND_DEVICES : [hands as HandDevice | 'exact'];
for (const lesson of LESSONS) {
  if (wanted?.length && !wanted.includes(lesson.id)) continue;
  const idle = play(lesson, () => EMPTY_MATCH_COMMAND).steps.reduce((sum, step) => sum + step.passed, 0);
  for (const kind of kinds) {
    const runs = Array.from({ length: people }, (_, index) => play(lesson, kind === 'exact' ? lessonPlayer(lesson.id, index + 1) : handsPlayer(lesson.id, index + 1, kind)));
    const seconds = runs.map((run) => run.ticks / 60), done = runs.filter((run) => run.done).length;
    console.log(`${lesson.id.padEnd(9)} ${kind.padEnd(9)} done ${done}/${people}  seconds median ${at(seconds, 0.5).toFixed(0)}, longest ${at(seconds, 1).toFixed(0)}  idle: ${idle} successes`);
    lesson.steps.forEach((_, index) => {
      const fails = new Map<string, number>(), steps = runs.map((run) => run.steps[index]).filter((step) => step.ticks);
      if (!steps.length) { console.log(`   ${index + 1}: nobody got here`); return; }
      for (const step of steps) for (const [text, count] of step.fails) fails.set(text, (fails.get(text) ?? 0) + count);
      const failed = steps.map((step) => [...step.fails.values()].reduce((sum, count) => sum + count, 0)), passed = steps.reduce((sum, step) => sum + step.passed, 0);
      const time = steps.map((step) => step.ticks / 60), share = passed / Math.max(1, passed + failed.reduce((sum, count) => sum + count, 0));
      console.log(`   ${index + 1}: ${at(time, 0.5).toFixed(1)} s, longest ${at(time, 1).toFixed(0)}  worked ${(share * 100).toFixed(0).padStart(3)} %  failed tries median ${at(failed, 0.5)}, 9 in 10 up to ${at(failed, 0.9)}, worst ${at(failed, 1)}`
        + `  longest without an answer ${(Math.max(...steps.map((step) => step.longest)) / 60).toFixed(0)} s  ${[...fails].map(([text, count]) => `"${text}" ${(count / people).toFixed(2)}`).join(', ')}`);
    });
  }
}
