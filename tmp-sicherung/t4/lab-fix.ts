// node lab.mjs <matches> <variants json|file> [tuning.path=value ...] [seed=n] [small=1] [gap=20] [level=hard] [workers=10] [both]
// A variant is a patch of the tactics of one side (or {side, other}); {} is balanced. Points of that side against the balanced double, seeds shared.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { readFileSync, existsSync } from 'node:fs';
import { createNewGame, applyManagerPhilosophy } from '../../src/app/data/generators';
import { smallSidedTeam } from '../../src/app/core/football/small-sided';
import { ArcadeMatch } from '../../src/app/core/services/arcade-match';
import { MATCH_TUNING } from '../../src/app/core/football/tuning';
const args = process.argv.slice(2), count = Number(args[0]);
const variants: Record<string, any> = JSON.parse(existsSync(args[1]) ? readFileSync(args[1], 'utf8') : args[1]);
const opt = (name: string, d: any) => args.find((a) => a.startsWith(name + '='))?.split('=')[1] ?? d;
for (const arg of args.slice(2)) if (/^[a-z]\w*\./.test(arg) || arg.startsWith('easesOff=')) { const [path, value] = arg.split('='); const keys = path.split('.'); let at: any = MATCH_TUNING; for (const k of keys.slice(0, -1)) at = at[k]; if (!(keys.at(-1)! in at)) throw new Error(path); at[keys.at(-1)!] = Number(value); }
const source = createNewGame({ managerName: 'Balance', clubName: 'Balance FC', seed: 20_260_809 });
const home = structuredClone(source.teams[0]);
function mirror(team: any) { const o = structuredClone(team); o.id += '-opponent'; o.isPlayerControlled = false; const map = new Map(); for (const p of o.players) { map.set(p.id, p.id + '-opponent'); p.id += '-opponent'; } for (const s of o.formation.slots) if (s.playerId) s.playerId = map.get(s.playerId); for (const k of ['captainId', 'penaltyTakerId', 'freeKickTakerId', 'cornerTakerId']) if (o.tactics[k]) o.tactics[k] = map.get(o.tactics[k]); return o; }
const away = mirror(home), small = !!Number(opt('small', 0)), gap = Number(opt('gap', 0));
const patch = (team: any, p: any, points = 0) => { const t = small ? smallSidedTeam(team) : structuredClone(team); const { roles, style, ...tactics } = p ?? {}; if (style === 'wing-play') { t.tactics.width = 'wide'; for (const s of t.formation.slots) if (['LW', 'RW'].includes(s.position)) s.roleId = 'w'; } else if (style) applyManagerPhilosophy(t, style); Object.assign(t.tactics, tactics); if (roles) for (const s of t.formation.slots) if (roles[s.position]) s.roleId = roles[s.position]; if (points) for (const { attributes } of t.players) for (const k of Object.keys(attributes) as any[]) attributes[k] = Math.min(99, Math.max(1, attributes[k] + points)); return t; };
const KEYS = ['shots', 'shotsOnTarget', 'saves', 'xG', 'possession', 'passesAttempted', 'passesCompleted', 'offsides', 'fouls'] as const;
function play(name: string, from: number, to: number) {
  const v = variants[name], side = v.side ?? v, sum: any = { n: 0, goals: 0, conc: 0, big: 0, pts: 0, pts2: 0, close: 0 }; for (const k of KEYS) sum[k] = sum['o_' + k] = 0;
  for (let i = from; i < to; i++) {
    const first = i % 2 === 0, one = patch(first ? home : away, side, gap / 2), other = patch(first ? away : home, v.other, -gap / 2);
    const r = new ArcadeMatch(first ? one : other, first ? other : one, { mode: 'instant', controllerMode: 'auto', seed: Number(opt('seed', 90000)) + i, fixtureId: `sides-${i}`, controlledTeamId: other.id, halfMinutes: 3, difficulty: opt('level', 'normal'), assist: 'balanced', playerLockId: null, weather: 'clear', effects: true, smallSided: small, inputDevice: 'ai', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } } as any).result() as any;
    const g = first ? r.homeScore : r.awayScore, c = first ? r.awayScore : r.homeScore, own = first ? r.homeStats : r.awayStats, opp = first ? r.awayStats : r.homeStats, p = g > c ? 3 : g === c ? 1 : 0;
    sum.n++; sum.goals += g; sum.conc += c; if (g - c >= 4) sum.big++; sum.pts += p; sum.pts2 += p * p; for (const k of KEYS) { sum[k] += own[k] ?? 0; sum['o_' + k] += opp[k] ?? 0; }
    for (const s of r.shots ?? []) if (s.distance < 12) sum.close++;
  }
  return sum;
}
if (!isMainThread) parentPort!.on('message', (j: any) => parentPort!.postMessage(play(j.name, j.from, j.to)));
else {
  const names = Object.keys(variants), jobs: any[] = [], res: any = {};
  for (const name of names) for (let f = 0; f < count; f += 12) jobs.push({ name, from: f, to: Math.min(count, f + 12) });
  let next = 0; const t0 = performance.now();
  await Promise.all(Array.from({ length: Math.min(jobs.length, Number(opt('workers', 10))) }, () => new Promise<void>((ok, bad) => { const w = new Worker(new URL(import.meta.url), { argv: args }); let cur: any; const go = () => { if (next >= jobs.length) { void w.terminate(); ok(); return; } cur = jobs[next++]; w.postMessage(cur); }; w.on('message', (r) => { const s = res[cur.name] ??= {}; for (const k in r) s[k] = (s[k] ?? 0) + r[k]; go(); }); w.on('error', bad); go(); })));
  console.log(`${count} each, ${Math.round((performance.now() - t0) / 1000)} s ${args.slice(2).join(' ')}`);
  console.log('variant'.padEnd(20) + 'pts ±err     goals:conc  total  shots own/opp  target tot  saves tot  xG tot  close  poss   pass%        offs own/opp fouls');
  for (const name of names) { const s = res[name], n = s.n, a = (k: string, d = 2) => (s[k] / n).toFixed(d), m = s.pts / n;
    console.log(name.padEnd(20) + `draws ${((3 * s.pts - s.pts2) / 2 / n).toFixed(3)} even ${((3 - (3 * s.pts - s.pts2) / 2 / n) / 2).toFixed(2)} big ${a('big')} ${m.toFixed(2)}±${Math.sqrt((s.pts2 / n - m * m) / n).toFixed(2)}   ${a('goals')}:${a('conc')}   ${((s.goals + s.conc) / n).toFixed(2)}   ${a('shots', 1)}/${a('o_shots', 1)}      ${((s.shotsOnTarget + s.o_shotsOnTarget) / n).toFixed(2)}        ${((s.saves + s.o_saves) / n).toFixed(2)}      ${((s.xG + s.o_xG) / n).toFixed(2)}   ${a('close', 1)}    ${a('possession', 1)}   ${(s.passesCompleted / s.passesAttempted * 100).toFixed(1)}/${(s.o_passesCompleted / s.o_passesAttempted * 100).toFixed(1)}   ${a('offsides')}/${a('o_offsides')}   ${((s.fouls + s.o_fouls) / n).toFixed(2)}`); }
}
