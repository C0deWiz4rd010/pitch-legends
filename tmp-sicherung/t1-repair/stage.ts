import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { ArcadeMatch, MATCH_TICK } from '../../src/app/core/services/arcade-match';
import { createPracticeTeams } from '../../src/app/core/football/practice';
import { EMPTY_MATCH_COMMAND } from '../../src/app/models/match.model';
// A man put at the edge of the pitch, who stands or shields there: how long he keeps the ball, and whether the men sent run on the spot.
const PLACES: Record<string, [number, number, [number, number][]]> = {
  middle: [25, 34, [[1, 0], [-1, 0], [0, -1]]],
  line08: [25, 0.8, [[0, -1], [1, 0], [-1, 0], [0, 1]]], line15: [25, 1.5, [[0, -1], [1, 0], [-1, 0], [0, 1]]], line22: [25, 2.2, [[0, -1], [1, 0], [-1, 0]]],
  corner08: [0.8, 0.8, [[-1, 0], [0, -1], [-0.7, -0.7], [0.7, 0.7]]], corner15: [1.5, 1.5, [[-1, 0], [0, -1], [-0.7, -0.7], [0.7, 0.7]]], cornerFar: [103.5, 66.5, [[1, 0], [0, 1], [0.7, 0.7]]],
  goalLine: [104.2, 22, [[1, 0], [0, 1], [0, -1]]],
};
function run(place: string, face: number, shield: boolean, seed: number, level: string) {
  const [x, y, faces] = PLACES[place], [fx, fy] = faces[face], { home, away } = createPracticeTeams();
  const m = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', seed, fixtureId: 'look', controlledTeamId: home.id, halfMinutes: 3, difficulty: level as never, assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
  m.rule = { ...m.rule, phase: 'playing', restartSide: null }; m.phase = 'firstHalf'; m.tick = 100;
  const me = m.actors.find((a) => a.side === 'home' && a.player.positionGroup === 'DEF')!;
  Object.assign(me, { x, y, vx: 0, vy: 0, facingX: fx, facingY: fy }); m.selectedPlayerId = me.player.id;
  Object.assign(m.ball, { x: x + fx * 0.35, y: y + fy * 0.35, z: 0.11, vx: 0, vy: 0, vz: 0, ownerId: me.player.id, lastTouch: 'home', lastTouchPlayerId: me.player.id, controlledTouch: 0 });
  let t = 0, near = 0, stuck = 0, note = '', end = 'time';
  for (; t < 3600; t++) {
    const before = (m.football.settled?.sent ?? []).map((id) => { const a = m.actors.find((q) => q.player.id === id)!; return { a, x: a.x, y: a.y }; });
    m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', jockey: shield });
    const o = m.owner();
    if (m.rule.phase !== 'playing' && m.rule.phase !== 'advantage') { end = m.stats('away').fouls ? 'foul' : 'out'; break; }
    if (o && o !== me) { end = 'won'; break; }
    for (const { a, x: ox, y: oy } of before) if (Math.hypot(a.x - me.x, a.y - me.y) < 3) { near++; const v = Math.hypot(a.vx, a.vy); if (v > 0.8 && Math.hypot(a.x - ox, a.y - oy) * 60 < v * 0.4) stuck++; }
    if (t === 720) note = `me ${me.x.toFixed(2)},${me.y.toFixed(2)} face ${me.facingX.toFixed(1)},${me.facingY.toFixed(1)} ball ${(m.ball.x - me.x).toFixed(2)},${(m.ball.y - me.y).toFixed(2)} sent ${before.map(({ a }) => `${(a.x - me.x).toFixed(2)},${(a.y - me.y).toFixed(2)}`).join(' / ')}`;
  }
  return { t: t / 60, near, stuck, note: note && `f${face} s${seed} ${note}`, end };
}
type Job = [string, number, boolean, number, string];
if (!isMainThread) parentPort!.on('message', (j: Job) => parentPort!.postMessage(run(...j)));
else {
  const n = +process.argv[2] || 24, level = process.argv[3] || 'normal', places = process.argv[4]?.split(',') ?? Object.keys(PLACES), notes = +(process.argv[5] ?? 0), jobs: Job[] = [];
  for (const p of places) for (const s of [false, true]) PLACES[p][2].forEach((_, f) => { for (let i = 1; i <= n; i++) jobs.push([p, f, s, i, level]); });
  const res: ReturnType<typeof run>[] = []; let next = 0;
  await Promise.all(Array.from({ length: Math.min(10, availableParallelism()) }, () => new Promise<void>((ok, bad) => {
    const w = new Worker(new URL(import.meta.url)); let j = next++; w.on('error', bad);
    w.on('message', (r) => { res[j] = r; if (next >= jobs.length) { void w.terminate(); ok(); return; } w.postMessage(jobs[j = next++]); }); w.postMessage(jobs[j]);
  })));
  for (const p of places) for (const s of [false, true]) {
    const faces = PLACES[p][2].map((_, f) => res.filter((_, i) => jobs[i][0] === p && jobs[i][2] === s && jobs[i][1] === f)), all = faces.flat(), ts = all.map((r) => r.t).sort((a, b) => a - b), sum = (k: 'near' | 'stuck') => all.reduce((a, r) => a + r[k], 0);
    const ends = ['won', 'foul', 'out', 'time'].map((e) => `${e} ${(all.filter((r) => r.end === e).length / all.length * 100).toFixed(0)}`).join(' ');
    console.log(`${p.padEnd(10)}${s ? 'shield' : 'stand '} mean ${(ts.reduce((a, b) => a + b, 0) / ts.length).toFixed(1).padStart(5)} p95 ${ts[Math.floor(ts.length * 0.95)].toFixed(1).padStart(5)} max ${ts.at(-1)!.toFixed(0).padStart(3)} >12s ${(ts.filter((v) => v > 12).length / ts.length * 100).toFixed(0).padStart(3)}% | on the spot ${(sum('stuck') / Math.max(1, sum('near')) * 100).toFixed(0).padStart(3)}% | ${ends} | by facing ${faces.map((f) => (f.reduce((a, r) => a + r.t, 0) / f.length).toFixed(1)).join(' ')}`);
    for (const r of all.filter((r) => r.note).slice(0, notes)) console.log('   ', r.t.toFixed(0), r.note);
  }
}
