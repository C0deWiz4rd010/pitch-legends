// Tore je Versuch: Technik gegen Torwartstaerke. node grid.mjs <challenge> <keeper,..> <striker|0> <people>
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { CHALLENGES, ChallengeController } from '../../src/app/core/football/challenges';
import { createPracticeTeams } from '../../src/app/core/football/practice';
import { ArcadeMatch, MATCH_TICK } from '../../src/app/core/services/arcade-match';
import { Technique, challengePlayer } from '../../tools/challenge-players';
function run(id: any, keeper: number, striker: number, people: number, t: Technique) {
  const d = CHALLENGES.find((c) => c.id === id)!; const scores: number[] = [];
  for (let p = 1; p <= people; p++) {
    const { home, away } = createPracticeTeams(d.seed), config: any = { mode: 'play', controllerMode: 'human', seed: d.seed, controlledTeamId: home.id, halfMinutes: 8, difficulty: 'normal', assist: 'balanced', weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } };
    let m = new ArcadeMatch(home, away, config);
    for (let i = 0; i < 4; i++) {
      const h = m.actors.filter(a => a.side === 'home')[9], k = m.actors.find(a => a.side === 'away')!;
      if (keeper) away.players.find(q => q.id === k.player.id)!.attributes.goalkeeping += keeper - m.stat(k, 'goalkeeping');
      if (striker) home.players.find(q => q.id === h.player.id)!.attributes.shooting += striker - m.stat(h, 'shooting');
      m = new ArcadeMatch(home, away, config);
    }
    const c = new ChallengeController(d, m), act = challengePlayer(id, 'good', p, t);
    c.start();
    for (let i = 0; i < 60 * 400 && !c.done; i++) { m.step(MATCH_TICK, act(m)); c.afterStep(); }
    scores.push(c.outcome().score);
  }
  return scores;
}
if (!isMainThread) parentPort!.on('message', (j: any[]) => parentPort!.postMessage((run as any)(...j)));
else {
  const [id, keepers, striker, people] = [process.argv[2], process.argv[3].split(',').map(Number), Number(process.argv[4]), Number(process.argv[5])];
  const attempts = id === 'finishing' ? 8 : 5, jobs: any[] = [];
  const off: any = [1.5, 5, 0.12];
  for (const finesse of [false, true]) for (const distance of id === 'finishing' ? [20, 17, 14, 12, 10] : [0]) for (const sprint of id === 'finishing' ? [false, true] : [false]) for (const hold of [5, 16, 28, 42]) for (const aim of [0.6, 0.9]) for (const k of keepers) jobs.push([id, k, striker, people, { distance, hold, aim, finesse, sprint, off }]);
  const out: any[] = []; let next = 0;
  await Promise.all(Array.from({ length: Math.min(8, availableParallelism()) }, () => new Promise<void>((ok) => { const w = new Worker(new URL(import.meta.url)); let j = next++; w.on('error', (e) => { throw e; }); w.on('message', (r) => { out[j] = r; if (next >= jobs.length) { void w.terminate(); ok(); return; } j = next++; w.postMessage(jobs[j]); }); w.postMessage(jobs[j]); })));
  const rows = new Map<string, string[]>();
  jobs.forEach((j, i) => { const t = j[4], key = `${t.finesse ? 'fin' : '   '} d${t.distance} ${t.sprint ? 'spr' : '   '} h${t.hold} a${t.aim}`; const mean = out[i].reduce((a: number, b: number) => a + b, 0) / people / attempts * 100; rows.set(key, [...(rows.get(key) ?? []), mean.toFixed(0).padStart(4)]); });
  console.log(id, 'keeper', keepers.join(' '), 'striker', striker); for (const [k, v] of rows) console.log(k.padEnd(24), v.join(' '));
}
