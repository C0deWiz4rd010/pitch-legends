// Header step: stands at a place inside the marked circle (centre 97 / 33, radius 1.6) and presses 0.2 s before the ball arrives.
import { LESSONS, TutorialController, lessonTeams } from '../../src/app/core/football/tutorial';
import { ArcadeMatch, MATCH_TICK } from '../../src/app/core/services/arcade-match';
import { EMPTY_MATCH_COMMAND, MatchCommand } from '../../src/app/models/match.model';
const eight = (x: number, y: number) => { const g = Math.hypot(x, y) || 1; return [x / g > .38 ? 1 : x / g < -.38 ? -1 : 0, y / g > .38 ? 1 : y / g < -.38 ? -1 : 0]; };
const lesson = LESSONS[5], { home, away } = lessonTeams(lesson);
for (const assist of ['balanced', 'assisted', 'manual']) for (const lead of [15, 9]) { console.log(`assist ${assist}, press ${(lead / 60).toFixed(2)} s early: % that counts / % in the net but refused`);
for (let dy = -1.5; dy <= 1.5; dy += 0.75) { let row = `y ${(33 + dy).toFixed(2)} `; for (let dx = -1.5; dx <= 1.5; dx += 0.5) { if (Math.hypot(dx, dy) > 1.6) { row += '     .     '; continue; } let ok = 0, foot = 0; const N = 30;
  for (let k = 0; k < N; k++) { const m = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', seed: lesson.seed + k * 101, controlledTeamId: home.id, halfMinutes: 8, difficulty: 'easy', assist, autoSwitch: 'receivers', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: .18, shake: false, reducedMotion: true } } as any);
    const c: any = new TutorialController(lesson, m); c.step = 1; c.start(); let p: number | undefined;
    for (let t = 0; t < 400; t++) { const me = m.actors.find((a) => a.player.id === m.selectedPlayerId)!, b = m.ball, sec = Math.max(0, (b.vz + Math.sqrt(Math.max(0, b.vz * b.vz + 19.6 * (b.z - 2)))) / 9.8); if (sec * 60 <= lead && b.vz < 0) p ??= t; const gx = 97 + dx - me.x, gy = 33 + dy - me.y, near = Math.hypot(gx, gy) < 0.15; const [x, y] = near ? [0, 0] : eight(gx, gy), slow = Math.hypot(gx, gy) < 1 ? .5 : 1;
      m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', moveX: x * slow, moveY: y * slow, aimX: x, aimY: y, shoot: p !== undefined && t - p < 7 } as MatchCommand); c.afterStep(); const f = c.hud().flash; if (f) { if (f.good) ok++; else if (f.de.startsWith('Drin')) foot++; break; } } }
  row += `${String(Math.round(ok / N * 100)).padStart(4)}/${String(Math.round(foot / N * 100)).padEnd(4)}  `; } console.log(row); } }
console.log('columns: x = 95.5 ... 98.5 (goal line 105)');
