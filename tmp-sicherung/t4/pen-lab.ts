// Penalties taken by the player against the automatic keeper: goals per target and power. node pen-lab.mjs <seeds> [stay,stay]
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { ArcadeMatch, MATCH_TICK } from '../../src/app/core/services/arcade-match';
import { createNewGame } from '../../src/app/data/generators';
import { kickOutcome, aiKeeperDive, aiShooterChoice } from '../../src/app/core/football/shootout';
import { Rng } from '../../src/app/core/util';
import { EMPTY_MATCH_COMMAND } from '../../src/app/models/match.model';
import { MATCH_TUNING } from '../../src/app/core/football/tuning';
const count = Number(process.argv[2]) || 500, stays = (process.argv[3] ?? '0.2,0.33').split(',').map(Number);
const teams = createNewGame({ managerName: 'Balance', clubName: 'Balance FC', seed: 20_260_809 }).teams;
const AIMS = [0, 0.3, 0.5, 0.8, 1], HOLDS = [4, 14, 28, 54];
function play(stay: number, aim: number, hold: number, seed: number, ai: boolean) {
  (MATCH_TUNING.keeper as any).penaltyStay = stay;
  const m = new ArcadeMatch(teams[0], teams[1], { mode: 'play', controllerMode: ai ? 'auto' : 'human', seed: 900 + seed, fixtureId: 'pen', controlledTeamId: ai ? teams[1].id : teams[0].id, halfMinutes: 3, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } } as any);
  m.setupScenario({ home: [{ index: 5 + seed % 6, x: 92, y: 34 }], away: [{ index: 0, x: 103.8, y: 34 }], ball: { x: 94, y: 34 }, restart: { phase: 'penalty', side: 'home' } } as any);
  let held = 0;
  for (let i = 0; i < 700; i++) {
    const waiting = m.rule.phase === 'penalty', shoot = !ai && waiting && i > 20 && held < hold;
    if (shoot) held++;
    m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', shoot, aimX: 1, aimY: seed % 2 ? aim : -aim } as any);
    if (m.homeScore) return 1;
    if (!waiting && i > 40 && (m.rule.phase !== 'playing' || (m.ball.ownerId && m.ball.ownerId !== m.actors.find((a) => a.active && a.side === 'home')!.player.id))) return 0;
  }
  return 0;
}
if (!isMainThread) parentPort!.on('message', (j: any) => { let g = 0; for (let s = j.from; s < j.to; s++) g += play(j.stay, j.aim, j.hold, s, j.ai); parentPort!.postMessage(g); });
else {
  const jobs: any[] = [], res: Record<string, number> = {};
  for (const stay of stays) { for (const aim of AIMS) for (const hold of HOLDS) for (let from = 0; from < count; from += 50) jobs.push({ stay, aim, hold, from, to: Math.min(count, from + 50) }); for (let from = 0; from < count; from += 50) jobs.push({ stay, aim: 0, hold: 0, ai: true, from, to: Math.min(count, from + 50) }); }
  let next = 0;
  await Promise.all(Array.from({ length: 10 }, () => new Promise<void>((ok, bad) => { const w = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2) }); let cur: any; const go = () => { if (next >= jobs.length) { void w.terminate(); ok(); return; } cur = jobs[next++]; w.postMessage(cur); }; w.on('message', (g) => { const k = `${cur.stay}|${cur.ai ? 'ai' : cur.aim + '|' + cur.hold}`; res[k] = (res[k] ?? 0) + g; go(); }); w.on('error', bad); go(); })));
  for (const stay of stays) {
    console.log(`stay ${stay}, ${count} each; computer as taker ${(res[`${stay}|ai`] / count * 100).toFixed(1)} %`);
    console.log('aim'.padEnd(8) + HOLDS.map((h) => `hold ${h}`.padEnd(10)).join(''));
    for (const aim of AIMS) console.log(String(aim).padEnd(8) + HOLDS.map((h) => (res[`${stay}|${aim}|${h}`] / count * 100).toFixed(1).padEnd(10)).join(''));
    (MATCH_TUNING.keeper as any).penaltyStay = stay; const rng = new Rng(5), n = 40000; const line: string[] = [];
    for (const aim of [0, 1] as const) for (const power of [false, true]) { let g = 0; for (let i = 0; i < n; i++) if (kickOutcome(72, 72, 0, { aim, power }, aiKeeperDive(rng), rng).scored) g++; line.push(`${aim ? 'corner' : 'middle'}${power ? ' hard' : ''} ${(g / n * 100).toFixed(1)}`); }
    for (const dive of [0, 1] as const) { let g = 0; for (let i = 0; i < n; i++) if (kickOutcome(72, 72, 0, aiShooterChoice(rng), dive, rng, 0).scored) g++; line.push(`keep ${dive ? 'corner' : 'middle'} ${(g / n * 100).toFixed(1)}`); }
    console.log('shoot-out (40000): ' + line.join(', '));
  }
}
