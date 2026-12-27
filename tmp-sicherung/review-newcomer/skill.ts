// Real devices cannot aim without walking (aim = move on keyboard and touch). How often do simple, sensible plays work under that rule?
import { LESSONS, TutorialController, lessonTeams } from '../../src/app/core/football/tutorial';
import { ArcadeMatch, MATCH_TICK } from '../../src/app/core/services/arcade-match';
import { EMPTY_MATCH_COMMAND, MatchCommand } from '../../src/app/models/match.model';
const eight = (x: number, y: number) => { const g = Math.hypot(x, y) || 1; return [x / g > .38 ? 1 : x / g < -.38 ? -1 : 0, y / g > .38 ? 1 : y / g < -.38 ? -1 : 0]; };
const unit = (x: number, y: number) => { const g = Math.hypot(x, y) || 1; return [x / g, y / g]; };
type S = { m: ArcadeMatch; t: number; me: any; k: number; mem: any; rival: any };
const go = ([x, y]: number[]) => ({ moveX: x, moveY: y, aimX: x, aimY: y });
const stand = ([x, y]: number[]) => ({ aimX: x, aimY: y });
const plans: { name: string; lesson: string; step: number; act: (s: S) => Partial<MatchCommand> }[] = [];
for (const [dn, dir] of [['keys', eight], ['stick', unit]] as const) for (const dist of [18, 14, 10]) for (const [an, aim] of [
  ['straight at goal', () => [1, 0]], ['into the far corner', (me: any) => [105 - me.x, 34 + (me.y > 34 ? -2.9 : 2.9) - me.y]], ['into the near corner', (me: any) => [105 - me.x, 34 + (me.y > 34 ? 2.9 : -2.9) - me.y]], ['45 deg to the far side', (me: any) => [1, me.y > 34 ? -1 : 1]]] as const)
  plans.push({ name: `shoot3 ${dn} from ${dist} m ${an}`, lesson: 'shoot', step: 2, act: (s) => { const { me, mem, t } = s; if (t < 30 + s.k % 40) return {};
    if (mem.at === undefined) { if (105 - me.x > dist) return go(dir(105 - me.x, (34 - me.y) * .6)); mem.at = t; }
    const n = t - mem.at; return n < 28 ? { ...go(dir(...(aim(me) as [number, number]))), shoot: n < 24 } : {}; } });
for (const lead of [36, 28, 22, 18, 14, 10, 6, 3, 0]) for (const off of [0, 1]) plans.push({ name: `header press ${(lead / 60).toFixed(2)} s early, ${off} m off the middle`, lesson: 'setpiece', step: 1, act: (s) => { const { m, me } = s; const goal = { x: 97 - off, y: 33 }; const b = m.ball, sec = b.z > 0 ? Math.max(0, (b.vz + Math.sqrt(Math.max(0, b.vz * b.vz + 19.6 * (b.z - 2)))) / 9.8) : 0; const n = sec * 60; const near = Math.hypot(goal.x - me.x, goal.y - me.y) < 0.4; if (n <= lead && b.vz < 0) s.mem.p ??= s.t; const shoot = s.mem.p !== undefined && s.t - s.mem.p < 7; return { ...(near ? {} : go(eight(goal.x - me.x, goal.y - me.y))), shoot }; } });
for (const [n, f] of [['walks round him', (g: number, up: number) => g < 4 ? [1, up] : [1, 0]], ['sprints round him', (g: number, up: number) => g < 5 ? [1, up] : [1, 0]], ['sprints straight on', () => [1, 0]], ['wide arc from the start', (g: number, up: number) => [1, up]]] as const)
  plans.push({ name: `dribble3 ${n}`, lesson: 'dribble', step: 2, act: (s) => { const { me, rival, t } = s; if (t < 30 + s.k % 40) return {}; const passed = rival.x < me.x - 1; const up = s.k % 2 ? 1 : -1; return { ...go(passed ? eight(76 - me.x, 34 - me.y) : f(Math.hypot(rival.x - me.x, rival.y - me.y), up) as number[]), sprint: n.includes('sprint') }; } });
for (const [n, dir] of [['keys', eight], ['stick', unit]] as const) for (const dash of [false, true]) plans.push({ name: `defend3 ${n} ${dash ? 'sprints' : 'walks'} to him, presses at 1.6 m`, lesson: 'defend', step: 2, act: (s) => { const { m, me, t } = s; if (t < 30 + s.k % 40) return {}; const g = Math.hypot(m.ball.x - me.x, m.ball.y - me.y); if (g < 1.6) s.mem.p ??= t; const n = s.mem.p === undefined ? 99 : t - s.mem.p; if (n > 40) s.mem.p = undefined; return { ...go(dir(m.ball.x - me.x, m.ball.y - me.y)), sprint: dash && g > 4, pass: n < 7 }; } });
const N = 100;
for (const plan of plans) {
  const lesson = LESSONS.find((l) => l.id === plan.lesson)!, { home, away } = lessonTeams(lesson), out = new Map<string, number>();
  for (let k = 0; k < N; k++) {
    const m = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', seed: lesson.seed + k * 101, controlledTeamId: home.id, halfMinutes: 8, difficulty: 'easy', assist: 'balanced', autoSwitch: 'receivers', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: .18, shake: false, reducedMotion: true } } as any);
    const c: any = new TutorialController(lesson, m); c.step = plan.step; c.count = k % lesson.steps[plan.step].goals; c.start();
    let result = 'nothing in 20 s'; const mem = {};
    for (let t = 0; t < 1200; t++) {
      const me = m.actors.find((a) => a.player.id === m.selectedPlayerId), rival = m.actors.find((a) => a.active && a.side === 'away' && a.player.positionGroup !== 'GK');
      m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...plan.act({ m, t, me, k, mem, rival }) } as MatchCommand); c.afterStep();
      const f = c.hud().flash; if (f) { result = f.good ? 'OK' : f.de; break; }
    }
    out.set(result, (out.get(result) ?? 0) + 1);
  }
  console.log(plan.name.padEnd(52), [...out].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round(v / N * 100)}%`).join(', '));
}
