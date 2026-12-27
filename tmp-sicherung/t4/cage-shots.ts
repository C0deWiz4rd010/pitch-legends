// What becomes of the shots in the cage, by distance. node cage-shots.mjs <matches> [path=value]
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { createNewGame } from '../../src/app/data/generators';
import { smallSidedTeam } from '../../src/app/core/football/small-sided';
import { ArcadeMatch, MATCH_TICK } from '../../src/app/core/services/arcade-match';
import { EMPTY_MATCH_COMMAND } from '../../src/app/models/match.model';
import { MATCH_TUNING } from '../../src/app/core/football/tuning';
const args = process.argv.slice(2), count = Number(args[0]), full = args.includes('full');
for (const arg of args.slice(1)) if (/^[a-z]\w*\./.test(arg)) { const [path, value] = arg.split('='); const keys = path.split('.'); let at: any = MATCH_TUNING; for (const k of keys.slice(0, -1)) at = at[k]; if (!(keys.at(-1)! in at)) throw new Error(path); at[keys.at(-1)!] = Number(value); }
const g = createNewGame({ managerName: 'Balance', clubName: 'Balance FC', seed: 20_260_809 }); const [A, B] = [g.teams[0], g.teams[1]].map((t) => full ? t : smallSidedTeam(t));
const EDGES = full ? [6, 11, 16, 22, 30, 60] : [3, 5, 7, 9, 12, 30];
function play(i: number) {
  const m = new ArcadeMatch(A, B, { mode: 'instant', controllerMode: 'auto', seed: 90000 + i, fixtureId: 'c' + i, controlledTeamId: B.id, halfMinutes: 3, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', effects: true, smallSided: !full, inputDevice: 'ai', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } } as any);
  const out: any[] = []; let open: any = null, last: any = null; let n = m.events.filter((e) => e.type === 'shot').length, first = false;
  for (let k = 0; !m.finished && k < 150000; k++) {
    if (m.phase === 'halftime') m.resumeSecondHalf(); if (m.phase === 'goalReplay') m.endReplay();
    const goals = m.homeScore + m.awayScore, pend = m.football.pendingKick?.type;
    m.step(MATCH_TICK, EMPTY_MATCH_COMMAND);
    const shot = m.activeShot as any;
    if (shot && shot !== last) { last = shot; const s = m.actors.find((a) => a.player.id === shot.shooterId)!, kp = m.actors.find((a) => a.active && a.side !== shot.side && a.player.positionGroup === 'GK')!, dir = m.attackDirection(shot.side), gx = dir > 0 ? m.pitch.length : 0;
      open = { d: Math.abs(gx - s.x), out: Math.abs(gx - kp.x), first: pend === 'first-time', on: 0, goal: 0, wide: 0, block: 0, save: 0, t: m.tick, press: Math.min(...m.actors.filter((a) => a.active && a.side !== shot.side && a.player.positionGroup !== 'GK').map((a) => Math.hypot(a.x - s.x, a.y - s.y))) }; out.push(open); }
    if (open) { if (shot && !shot.awaitingOnTarget) open.on = 1; if (m.homeScore + m.awayScore > goals) { open.goal = 1; open = null; } else if (!shot) { const lt = m.ball.lastTouchPlayerId, a = m.actors.find((x) => x.player.id === lt); if (a?.player.positionGroup === 'GK') open.save = 1; else if (a && m.tick - open.t < 40) open.block = 1; else open.wide = 1; if (m.tick - open.t > 0) open = null; } }
  }
  return out;
}
if (!isMainThread) parentPort!.on('message', (js: number[]) => parentPort!.postMessage(js.flatMap(play)));
else {
  const jobs: number[][] = []; for (let i = 0; i < count; i += 8) jobs.push(Array.from({ length: Math.min(8, count - i) }, (_, k) => i + k)); const all: any[] = []; let next = 0;
  await Promise.all(Array.from({ length: 10 }, () => new Promise<void>((ok, bad) => { const w = new Worker(new URL(import.meta.url), { argv: args }); const go = () => { if (next >= jobs.length) { void w.terminate(); ok(); return; } w.postMessage(jobs[next++]); }; w.on('message', (r) => { all.push(...r); go(); }); w.on('error', bad); go(); })));
  console.log(`${count} matches ${args.slice(1).join(' ')}: ${(all.length / count).toFixed(1)} shots, ${(all.filter((s) => s.goal).length / count).toFixed(2)} goals`);
  let from = 0; for (const to of [...EDGES, 'first']) { const r = to === 'first' ? all.filter((s) => s.first) : all.filter((s) => s.d >= from && s.d < to), p = (k: string) => (r.reduce((a, b) => a + b[k], 0) / r.length * 100).toFixed(0).padStart(3), avg = (k: string) => (r.reduce((a, b) => a + b[k], 0) / r.length).toFixed(1);
    console.log(`${(to === 'first' ? 'first time' : `${from}-${to} m`).padEnd(12)} ${(r.length / count).toFixed(1).padStart(5)} per match  goal ${p('goal')} %  on target ${p('on')} %  save ${p('save')} %  block ${p('block')} %  keeper out ${avg('out')} m  nearest ${avg('press')} m`); if (to !== 'first') from = to as number; }
}
