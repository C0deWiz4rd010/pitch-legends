// Lab: any tactics patch against the balanced double. node lab.mjs <matches> <variants.json|inline json> [set path=value ...] [workers=n] [seed=n]
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { readFileSync, existsSync } from 'node:fs';
import { createNewGame } from '../../src/app/data/generators';
import { MATCH_TUNING } from '../../src/app/core/football/tuning';
import { StyleSums, measureStyle, styleReport } from '../../tools/balance-styles';
const args = process.argv.slice(2), count = Number(args[0]);
const variants: Record<string, any> = JSON.parse(existsSync(args[1]) ? readFileSync(args[1], 'utf8') : args[1]);
const opt = (name: string, d: number) => Number(args.find((a) => a.startsWith(name + '='))?.split('=')[1] ?? d);
for (const arg of args.slice(2)) if (/^[a-z]\w*\./.test(arg)) { const [path, value] = arg.split('='); const keys = path.split('.'); let at: any = MATCH_TUNING; for (const k of keys.slice(0, -1)) at = at[k]; if (!(keys.at(-1)! in at)) throw new Error(path); at[keys.at(-1)!] = Number(value); }
const source = createNewGame({ managerName: 'Balance', clubName: 'Balance FC', seed: 20_260_809 });
const home = structuredClone(source.teams[0]);
function mirror(team: any) { const o = structuredClone(team); o.id += '-opponent'; o.isPlayerControlled = false; const map = new Map(); for (const p of o.players) { map.set(p.id, p.id + '-opponent'); p.id += '-opponent'; } for (const s of o.formation.slots) if (s.playerId) s.playerId = map.get(s.playerId); for (const k of ['captainId', 'penaltyTakerId', 'freeKickTakerId', 'cornerTakerId']) if (o.tactics[k]) o.tactics[k] = map.get(o.tactics[k]); return o; }
const away = mirror(home);
const patch = (team: any, p: any) => { const t = structuredClone(team); if (!p) return t; const { roles, ...tactics } = p; Object.assign(t.tactics, tactics); if (roles) for (const s of t.formation.slots) if (roles[s.position]) s.roleId = roles[s.position]; return t; };
function play(name: string, from: number, to: number) {
  const v = variants[name], out: [StyleSums, StyleSums][] = [];
  for (let i = from; i < to; i++) {
    const first = i % 2 === 0, one = patch(first ? home : away, v.side ?? v), other = patch(first ? away : home, v.other);
    const r = measureStyle(first ? one : other, first ? other : one, { mode: 'instant', controllerMode: 'auto', seed: opt('seed', 90000) + i, fixtureId: `sides-${i}`, controlledTeamId: other.id, halfMinutes: 3, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', effects: true, smallSided: false, inputDevice: 'ai', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } } as any);
    out.push(first ? [r.home, r.away] : [r.away, r.home]);
  }
  return out;
}
if (!isMainThread) parentPort!.on('message', (j: any) => parentPort!.postMessage(play(j.name, j.from, j.to)));
else {
  const names = Object.keys(variants), jobs: any[] = [], res: any = {};
  for (const name of names) { res[name] = []; for (let f = 0; f < count; f += 8) jobs.push({ name, from: f, to: Math.min(count, f + 8) }); }
  let next = 0; const t0 = performance.now();
  await Promise.all(Array.from({ length: Math.min(jobs.length, opt('workers', 10)) }, () => new Promise<void>((ok, bad) => { const w = new Worker(new URL(import.meta.url), { argv: args }); let cur: any; const go = () => { if (next >= jobs.length) { void w.terminate(); ok(); return; } cur = jobs[next++]; w.postMessage(cur); }; w.on('message', (r) => { res[cur.name].push(...r); go(); }); w.on('error', bad); go(); })));
  const add = (all: StyleSums[]) => all.reduce((s, p) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v + (p as any)[k]])) as StyleSums);
  const rows = ['goals', 'conceded', 'points', 'total', 'possession', 'passAccuracy', 'passMetres', 'passesPerPossession', 'crosses', 'leftCentreRight', 'wideAttacks', 'ballWins', 'ballWinDepth', 'highBallWins', 'shots', 'fouls'];
  const short: any = { passAccuracy: 'pass%', passMetres: 'metres', passesPerPossession: 'pp', leftCentreRight: 'LCR', wideAttacks: 'wide%', ballWins: 'wins', ballWinDepth: 'winH', highBallWins: 'high%', conceded: 'conc', possession: 'poss', crosses: 'cross' };
  console.log(`${count} each, ${Math.round((performance.now() - t0) / 1000)} s ${args.slice(2).join(' ')}`);
  console.log('variant'.padEnd(22) + rows.map((r) => (short[r] ?? r).padEnd(r === 'leftCentreRight' ? 19 : 7)).join(''));
  for (const name of names) for (const who of [0, 1]) {
    const s = add(res[name].map((p: any) => p[who])), r: any = styleReport(s); r.total = Math.round((r.goals + r.conceded) * 100) / 100; if (who && !args.includes('both')) continue;
    console.log((who ? '   other' : name).padEnd(22) + rows.map((k) => String([r[k]].flat().map((x: number) => k === 'leftCentreRight' ? Math.round(x) : x).join(' ')).padEnd(k === 'leftCentreRight' ? 19 : 7)).join(''));
  }
}
