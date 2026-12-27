// Staged chances against the keeper. node shot-lab.mjs <seeds> [tuning.path=value ...] [squad=points]
// stand: a free man stands `d` m out, the stick only aims, holds the button `hold` ticks. walk: jogs at goal while he charges. run: sprints from 32 m and shoots at `d`. ai: the computer from 34 m, chaser behind him.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { ArcadeMatch, MATCH_TICK } from '../../src/app/core/services/arcade-match';
import { createNewGame } from '../../src/app/data/generators';
import { EMPTY_MATCH_COMMAND, MatchCommand } from '../../src/app/models/match.model';
import { MATCH_TUNING } from '../../src/app/core/football/tuning';
const args = process.argv.slice(2), count = Number(args[0]) || 200;
for (const arg of args.slice(1)) if (/^[a-z]\w*\./.test(arg)) { const [path, value] = arg.split('='); const keys = path.split('.'); let at: any = MATCH_TUNING; for (const k of keys.slice(0, -1)) at = at[k]; if (!(keys.at(-1)! in at)) throw new Error(path); at[keys.at(-1)!] = Number(value); }
const teams = createNewGame({ managerName: 'Balance', clubName: 'Balance FC', seed: 20_260_809 }).teams, home = teams[0], away = teams[1];
const opt = (n: string, d: number) => Number(args.find((a) => a.startsWith(n + '='))?.split('=')[1] ?? d);
interface Cell { kind: 'stand' | 'walk' | 'run' | 'ai' | 'settle'; d: number; hold: number; aim: number; lat?: number; level?: string; driven?: boolean; post?: number }
const CELLS: Record<string, Cell> = {
  'stand 18 power': { kind: 'stand', d: 18, hold: 54, aim: 0.8 }, 'stand 20 power': { kind: 'stand', d: 20, hold: 54, aim: 0.8 },
  'stand 19 power wide aim': { kind: 'stand', d: 19, hold: 54, aim: 1 }, 'stand 19 half': { kind: 'stand', d: 19, hold: 30, aim: 0.8 }, 'stand 19 centre': { kind: 'stand', d: 19, hold: 54, aim: 0 },
  'stand 18 driven': { kind: 'stand', d: 18, hold: 54, aim: 0.8, driven: true }, 'stand 20 driven': { kind: 'stand', d: 20, hold: 54, aim: 0.8, driven: true }, 'stand 19 finesse': { kind: 'stand', d: 19, hold: 40, aim: 0.8, driven: false },
  'stand 24 power': { kind: 'stand', d: 24, hold: 54, aim: 0.8 }, 'stand 14 half': { kind: 'stand', d: 14, hold: 30, aim: 0.8 }, 'stand 11 half': { kind: 'stand', d: 11, hold: 30, aim: 0.8 },
  'walk 19 power': { kind: 'walk', d: 19, hold: 54, aim: 0.8 }, 'arrives, stands 19': { kind: 'settle', d: 19, hold: 54, aim: 0.8 },
  'run 19 power': { kind: 'run', d: 19, hold: 40, aim: 0.8 }, 'run 13 half': { kind: 'run', d: 13, hold: 22, aim: 0.8 }, 'run 10 half': { kind: 'run', d: 10, hold: 20, aim: 0.8 },
  'ai through 24 normal': { kind: 'ai', d: 24, hold: 0, aim: 0 }, 'ai through 20 normal': { kind: 'ai', d: 20, hold: 0, aim: 0 }, 'ai through 20 hard': { kind: 'ai', d: 20, hold: 0, aim: 0, level: 'hard' },
  'ai duel normal': { kind: 'ai', d: 0, hold: 0, aim: 0 }, 'ai duel hard': { kind: 'ai', d: 0, hold: 0, aim: 0, level: 'hard' }, 'ai duel easy': { kind: 'ai', d: 0, hold: 0, aim: 0, level: 'easy' },
};
function play(name: string, seed: number) {
  const c = CELLS[name], human = c.kind !== 'ai';
  const m = new ArcadeMatch(home, away, { mode: 'play', controllerMode: human ? 'human' : 'auto', seed: 500 + seed, fixtureId: 'lab', controlledTeamId: human ? home.id : away.id, halfMinutes: 3, difficulty: c.level ?? 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } } as any);
  const from = c.kind === 'stand' || c.kind === 'walk' ? c.d + (c.kind === 'walk' ? 5 : 0) : c.d && c.kind === 'ai' ? c.d : 32, lat = [-6, -3, 0, 3, 6][seed % 5], y = 34 + lat, x = 105 - from;
  const chaser = c.kind === 'ai' ? [{ index: 3, x: x - 4, y: y + (seed % 2 ? 3 : -3) }] : [];
  m.setupScenario({ home: [{ index: 9 + seed % 2, x: x - 0.5, y }], away: [{ index: 0, x: 103.5, y: 34 }, ...chaser], ball: { x, y, owner: { side: 'home', index: 9 + seed % 2 } } });
  const me = m.actors.filter((a) => a.side === 'home')[9 + seed % 2], keeper = m.actors.filter((a) => a.side === 'away')[0];
  if (c.kind === 'ai' && c.d) { me.vx = m.ball.vx = 7; for (const a of m.actors) if (a.active && a.side === 'away' && a !== keeper) a.vx = 7; keeper.x = 105 - Math.max(2, c.d * 0.25); }
  const aim = c.aim * (seed % 2 ? 1 : -1);
  if (seed === 0 && name === 'stand 18 power') console.log('shooter', m.stat(me, 'shooting'), m.stat(m.actors.filter((a) => a.side === 'home')[10], 'shooting'), 'keeper', m.stat(keeper, 'goalkeeping'));
  if (opt('shooting', 0)) { const s = m.stat.bind(m); m.stat = ((a: any, k: any) => a === me && k === 'shooting' ? opt('shooting', 0) : a === keeper && k === 'goalkeeping' ? opt('gk', 75) : s(a, k)) as any; }
  let held = 0, shot = false, out = 0, dist = 0, close = 99;
  // He has been standing there for a moment.
  for (let i = 0; i < 600; i++) {
    const left = 105 - me.x, cmd: Partial<MatchCommand> = {};
    if (human && !shot) {
      const charging = c.kind === 'stand' ? i > 30 : c.kind === 'walk' ? i > 6 : c.kind === 'settle' ? left < c.d + 1.5 : left < c.d + c.hold / 60 * 7.5;
      if (c.kind === 'walk') Object.assign(cmd, { moveX: 0.6 }); if (c.kind === 'run') Object.assign(cmd, { moveX: 1, moveY: (34 - me.y) / 20, sprint: true }); if (c.kind === 'settle' && !charging) Object.assign(cmd, { moveX: 1 });
      if (charging) { Object.assign(cmd, { aimX: 1, aimY: aim, shoot: held < c.hold, lob: !!c.driven, skill: c.driven !== undefined }); held++; }
    }
    m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...cmd } as any);
    if (m.activeShot && !shot) { shot = true; out = 105 - keeper.x; dist = 105 - me.x; }
    if (m.homeScore) return { goal: 1, shot: 1, on: 1, out, dist };
    if (shot && (m.rule.phase !== 'playing' || (m.ball.ownerId && m.ball.ownerId !== me.player.id))) break;
    if (m.ball.ownerId === keeper.player.id || m.rule.phase !== 'playing') break;
  }
  return { goal: 0, shot: +shot, on: m.homeStats.shotsOnTarget ? 1 : 0, out, dist };
}
if (!isMainThread) parentPort!.on('message', (j: any) => parentPort!.postMessage(j.seeds.map((s: number) => play(j.name, s))));
else {
  const jobs: any[] = [], res: Record<string, any[]> = {}; const names = Object.keys(CELLS);
  for (const name of names) { res[name] = []; for (let s = 0; s < count; s += 25) jobs.push({ name, seeds: Array.from({ length: Math.min(25, count - s) }, (_, i) => s + i) }); }
  let next = 0;
  await Promise.all(Array.from({ length: 8 }, () => new Promise<void>((ok, bad) => { const w = new Worker(new URL(import.meta.url), { argv: args }); let cur: any; const go = () => { if (next >= jobs.length) { void w.terminate(); ok(); return; } cur = jobs[next++]; w.postMessage(cur); }; w.on('message', (r) => { res[cur.name].push(...r); go(); }); w.on('error', bad); go(); })));
  console.log(`${count} each ${args.slice(1).join(' ')}`);
  for (const name of names) { const r = res[name], sum = (k: string) => r.reduce((a, b) => a + b[k], 0), n = sum('shot') || 1; console.log(`${name.padEnd(26)} goals ${(sum('goal') / r.length * 100).toFixed(1).padStart(5)} %  shots ${(sum('shot') / r.length * 100).toFixed(0).padStart(3)} %  on target ${(sum('on') / r.length * 100).toFixed(0).padStart(3)} %  keeper out ${(sum('out') / n).toFixed(2)} m  from ${(sum('dist') / n).toFixed(1)} m`); }
}
