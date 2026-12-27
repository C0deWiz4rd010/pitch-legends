// A newcomer who does literally what the sentence says, on a keyboard with eight directions: per try success, message, or nothing for 6 s.
import { LESSONS, TutorialController, lessonTeams } from '../../src/app/core/football/tutorial';
import { ArcadeMatch, MATCH_TICK } from '../../src/app/core/services/arcade-match';
import { EMPTY_MATCH_COMMAND, MatchCommand } from '../../src/app/models/match.model';
const eight = (x: number, y: number) => { const g = Math.hypot(x, y) || 1, sx = x / g > .38 ? 1 : x / g < -.38 ? -1 : 0, sy = y / g > .38 ? 1 : y / g < -.38 ? -1 : 0; return [sx, sy]; };
type Plan = { name: string; lesson: string; step: number; act: (m: ArcadeMatch, t: number, me: any, mark: any, k: number) => Partial<MatchCommand>; analog?: boolean };
const go = (x: number, y: number) => ({ moveX: x, moveY: y, aimX: x, aimY: y });
const passPlan = (name: string, button: 'pass' | 'through', step: number, hold: number, after: 'letgo' | 'keep' | 'chase', analog = false): Plan => ({ name, lesson: 'pass', step, analog, act: (m, t, me, mark, k) => {
  const w = 40 + (k * 13) % 50; if (t < w) return {};
  if (t < w + 12 + hold + 4 || (after === 'keep' && t < w + 12 + hold + 100)) { const o = m.actors.filter((a) => a.side === 'home')[5]; const from = t < w + 12 + hold + 1 ? me : null; if (from) { const v = [mark.x - me.x, mark.y - me.y], g = Math.hypot(v[0], v[1]) || 1; last = analog ? [v[0] / g, v[1] / g] : eight(v[0], v[1]); } return { ...go(last[0], last[1]), [button]: t >= w + 12 && t < w + 12 + hold }; }
  if (after === 'chase' && t > w + hold + 50 && !m.ball.ownerId) { const e = eight(m.ball.x - me.x, m.ball.y - me.y); return go(e[0], e[1]); }
  return {};
} });
let last = [1, 0];
const plans: Plan[] = [];
for (const [n, a] of [['keyboard', false], ['stick', true]] as const) for (const after of ['letgo', 'keep', 'chase'] as const) for (const hold of [6, 14]) plans.push(passPlan(`pass ${n} hold ${hold} ${after}`, 'pass', 0, hold, after, a));
for (const [n, a] of [['keyboard', false], ['stick', true]] as const) for (const hold of [6, 12]) plans.push(passPlan(`through ${n} hold ${hold} letgo`, 'through', 1, hold, 'letgo', a));
for (const [n, aimed] of [['no aim', false], ['aims', true]] as const) for (const hold of [10, 22]) plans.push({ name: `corner ${n} hold ${hold}`, lesson: 'setpiece', step: 0, act: (m, t, me, _mark, k) => { const w = 60 + (k * 13) % 50; return t >= w && t < w + hold + 4 ? { ...(aimed ? go(0, m.ball.y < 34 ? 1 : -1) : {}), lob: t < w + hold } : {}; } });
plans.push({ name: 'shoot corner of goal 45 deg', lesson: 'shoot', step: 1, act: (m, t, me, mark, k) => { const w = 40 + (k * 13) % 50; return t >= w && t < w + 28 ? { ...go(1, Math.sign(mark.y - 34)), shoot: t < w + 24 } : {}; } });
plans.push({ name: 'shoot half ring, no direction', lesson: 'shoot', step: 0, act: (m, t, me, mark, k) => { const w = 40 + (k * 13) % 50; return t >= w && t < w + 27 ? { shoot: t < w + 26 } : {}; } });
for (const plan of plans) {
  const out = new Map<string, number>(), lesson = LESSONS.find((l) => l.id === plan.lesson)!; const N = 60;
  const { home, away } = lessonTeams(lesson);
  for (let run = 0; run < N; run++) {
    const m = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', seed: lesson.seed + run * 101, controlledTeamId: home.id, halfMinutes: 8, difficulty: 'easy', assist: 'balanced', autoSwitch: 'receivers', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: .18, shake: false, reducedMotion: true } } as any);
    const c: any = new TutorialController(lesson, m); c.step = plan.step; c.count = run % lesson.steps[plan.step].goals; c.start();
    let result = 'nothing for 6 s'; let since = -1;
    for (let t = 0; t < 700; t++) {
      const me = m.actors.find((a) => a.player.id === m.selectedPlayerId), mark = c.markers()[0] ?? { x: 0, y: 0 };
      const cmd = plan.act(m, t, me, mark, run); m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...cmd } as MatchCommand); c.afterStep();
      if (cmd.pass || cmd.through || cmd.lob || cmd.shoot) since = t;
      const f = c.hud().flash; if (f) { result = f.good ? 'OK' : f.de; break; }
      if (since >= 0 && t - since > 360) break;
    }
    out.set(result, (out.get(result) ?? 0) + 1);
  }
  console.log(plan.name.padEnd(34), [...out].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round(v / N * 100)}%`).join(', '));
}
