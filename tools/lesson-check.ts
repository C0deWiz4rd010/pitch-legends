import { LESSONS, Lesson, TutorialController, lessonTeams } from '../src/app/core/football/tutorial';
import { ArcadeMatch, MATCH_TICK } from '../src/app/core/services/arcade-match';
import { EMPTY_MATCH_COMMAND, MatchConfig } from '../src/app/models/match.model';
import { lessonPlayer } from './lesson-players';

/**
 * Plays the lessons with a scripted beginner and reports how many tries and seconds every step takes him.
 * npm run lesson:check -- [people] [lesson,...] [receivers|assisted|manual] [assisted|balanced|manual]
 */
const people = Math.max(1, Number(process.argv[2]) || 40), wanted = process.argv[3]?.split(',').filter(Boolean);
const autoSwitch = (process.argv[4] || 'receivers') as MatchConfig['autoSwitch'], assist = (process.argv[5] || 'balanced') as MatchConfig['assist'];
const LONGEST = 60 * 240;

function play(lesson: Lesson, seed: number | null) {
  const { home, away } = lessonTeams(lesson);
  const match = new ArcadeMatch(home, away, {
    mode: 'play', controllerMode: 'human', seed: lesson.seed, controlledTeamId: home.id, halfMinutes: 8, difficulty: 'easy', assist, autoSwitch, playerLockId: null,
    weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true },
  });
  const controller = new TutorialController(lesson, match), act = seed === null ? () => EMPTY_MATCH_COMMAND : lessonPlayer(lesson.id, seed);
  const steps = lesson.steps.map(() => ({ ticks: 0, fails: new Map<string, number>() }));
  let flash: unknown = null, passed = 0;
  controller.start();
  let ticks = 0;
  for (; ticks < LONGEST && !controller.done; ticks++) {
    const step = controller.hud().lesson!.step - 1;
    match.step(MATCH_TICK, act(match, step));
    controller.afterStep();
    const hud = controller.hud();
    steps[step].ticks++;
    if (hud.flash && hud.flash !== flash) {
      if (hud.flash.good) passed++;
      else steps[step].fails.set(hud.flash.de, (steps[step].fails.get(hud.flash.de) ?? 0) + 1);
    }
    flash = hud.flash;
  }
  return { steps, ticks, done: controller.done, passed };
}

for (const lesson of LESSONS) {
  if (wanted?.length && !wanted.includes(lesson.id)) continue;
  const idle = play(lesson, null), runs = Array.from({ length: people }, (_, index) => play(lesson, index + 1));
  const seconds = runs.map((run) => run.ticks / 60).sort((a, b) => a - b), done = runs.filter((run) => run.done).length;
  console.log(`${lesson.id.padEnd(9)} done ${done}/${people}  seconds median ${seconds[people >> 1].toFixed(0)}, longest ${seconds.at(-1)!.toFixed(0)}  idle: ${idle.passed} successes`);
  lesson.steps.forEach((_, index) => {
    const fails = new Map<string, number>();
    for (const run of runs) for (const [text, count] of run.steps[index].fails) fails.set(text, (fails.get(text) ?? 0) + count);
    const time = runs.map((run) => run.steps[index].ticks / 60).sort((a, b) => a - b);
    console.log(`   ${index + 1}: ${time[people >> 1].toFixed(1)} s, longest ${time.at(-1)!.toFixed(0)}  failed per person ${[...fails].map(([text, count]) => `"${text}" ${(count / people).toFixed(2)}`).join(', ') || 'never'}`);
  });
}
