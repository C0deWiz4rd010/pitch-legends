import { LESSONS, TutorialController, lessonTeams } from '../../src/app/core/football/tutorial';
import { ArcadeMatch, MATCH_TICK } from '../../src/app/core/services/arcade-match';
import { lessonPlayer } from '../../tools/lesson-players';
const [id, stepAt, seed, n, every] = [process.argv[2], +process.argv[3], +process.argv[4] || 1, +process.argv[5] || 400, +process.argv[6] || 10];
const lesson = LESSONS.find((l) => l.id === id)!;
const { home, away } = lessonTeams(lesson);
const m = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', seed: lesson.seed, controlledTeamId: home.id, halfMinutes: 8, difficulty: 'easy', assist: 'balanced', autoSwitch: (process.argv[7] as 'manual') || 'receivers', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
const c = new TutorialController(lesson, m), act = lessonPlayer(lesson.id, seed);
(c as any).step = stepAt; c.start();
let f: unknown = null;
for (let t = 0; t < n && !c.done; t++) {
  const cmd = act(m, c.hud().lesson!.step - 1); m.step(MATCH_TICK, cmd); c.afterStep();
  const h = c.hud();
  if (h.flash && h.flash !== f) console.log('>>>', t, h.flash.de);
  f = h.flash;
  if (t % every) continue;
  const b = m.ball, keys = Object.entries(cmd).filter(([k, v]) => v && k !== 'device').map(([k, v]) => k + (typeof v === 'number' ? '=' + v.toFixed(1) : '')).join(' ');
  console.log(t, m.rule.phase, `ball ${b.x.toFixed(1)},${b.y.toFixed(1)},${b.z.toFixed(1)}`, 'own', m.actors.findIndex((a) => a.player.id === b.ownerId), 'sel', m.actors.findIndex((a) => a.player.id === m.selectedPlayerId), m.actors.map((a, i) => a.active ? `${i}:${a.x.toFixed(1)},${a.y.toFixed(1)}:${a.action}` : '').filter(Boolean).join(' '), '|', keys, m.football.queuedAction?.kind ?? '', m.football.pendingKick?.type ?? '');
}
