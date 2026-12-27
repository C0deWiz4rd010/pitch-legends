// One-sided attacker (hardly ever passes to its left before the last quarter) against a defence with or without flank memory.
// node flank-lab.mjs <matches> <level> [path=value ...] [free]
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { createNewGame } from '../../src/app/data/generators';
import { MATCH_TUNING } from '../../src/app/core/football/tuning';
import { ArcadeMatch } from '../../src/app/core/services/arcade-match';
import { MATCH_TICK } from '../../src/app/core/football/match-types';
import { EMPTY_MATCH_COMMAND } from '../../src/app/models/match.model';
import { flankLean } from '../../src/app/core/football/ai/flank';
const args = process.argv.slice(2), count = Number(args[0]), level = args[1];
for (const arg of args.slice(2)) if (/^[a-z]\w*\./.test(arg)) { const [path, value] = arg.split('='); const keys = path.split('.'); let at: any = MATCH_TUNING; for (const k of keys.slice(0, -1)) at = at[k]; if (!(keys.at(-1)! in at)) throw new Error(path); at[keys.at(-1)!] = Number(value); }
const source = createNewGame({ managerName: 'Balance', clubName: 'Balance FC', seed: 20_260_809 });
const home = structuredClone(source.teams[0]);
const away: any = structuredClone(home); away.id += '-o'; { const map = new Map(); for (const p of away.players) { map.set(p.id, p.id + '-o'); p.id += '-o'; } for (const s of away.formation.slots) if (s.playerId) s.playerId = map.get(s.playerId); for (const k of ['captainId', 'penaltyTakerId', 'freeKickTakerId', 'cornerTakerId']) if (away.tactics[k]) away.tactics[k] = map.get(away.tactics[k]); }
home.tactics.width = 'wide'; for (const { attributes } of home.players as any[]) for (const k of Object.keys(attributes)) attributes[k] = Math.min(99, attributes[k] + 10);
const zero = () => ({ goals: 0, conceded: 0, far: 0, near: 0, middle: 0, attacks: 0, right: 0, left: 0, shots: 0, lean: 0, ticks: 0, told: 0 });
function play(from: number, to: number) {
  const s: any = zero();
  for (let i = from; i < to; i++) {
    const m: any = new ArcadeMatch(i % 2 ? away : home, i % 2 ? home : away, { mode: 'instant', controllerMode: 'auto', seed: 90000 + i, fixtureId: `f${i}`, controlledTeamId: home.id, halfMinutes: 3, difficulty: level, assist: 'balanced', playerLockId: null, weather: 'clear', effects: true, smallSided: false, inputDevice: 'ai', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } } as any);
    const mine = m.controlledSide, theirs = m.opposite(mine), { length, width } = m.pitch, pick = m.bestPassOption;
    if (!args.includes('free')) m.bestPassOption = function (actor: any, dir: 1 | -1) {
      const depth = dir > 0 ? actor.x : length - actor.x;
      if (actor.side !== mine || depth > length * 0.84) return pick.call(this, actor, dir);
      for (const limit of [0.66, 0.42]) {
        const off = this.actors.filter((a: any) => a.active && a.side === mine && a !== actor && (dir > 0 ? a.y : width - a.y) < width * limit);
        for (const a of off) a.active = false;
        const best = pick.call(this, actor, dir);
        for (const a of off) a.active = true;
        if (best) return best;
      }
      return null;
    };
    let score = 0, against = 0, entered = false, last = '', farTick = -1e9, nearTick = -1e9;
    for (let g = 0; !m.finished && g < 150000; g++) {
      if (m.phase === 'halftime') m.resumeSecondHalf();
      if (m.phase === 'goalReplay') m.endReplay();
      const c = m.owner();
      if (!args.includes('free') && c?.side === mine && c.player.positionGroup !== 'GK') { const f = m.attackDirection(mine) > 0, d = f ? c.x : length - c.x; if (d > length * 0.4 && d < length * 0.88) c.intentY = f ? width - 7 : 7; }
      m.step(MATCH_TICK, EMPTY_MATCH_COMMAND);
      const o = m.owner(), now = mine === 'home' ? m.homeScore : m.awayScore, other = mine === 'home' ? m.awayScore : m.homeScore;
      if (now > score) { s.goals++; const last8 = (t: number) => m.tick - t < 420; if (last8(farTick) && farTick > nearTick - 1) s.far++; else if (last8(nearTick)) s.near++; else s.middle++; score = now; }
      if (other > against) { s.conceded++; against = other; }
      if (!o) continue;
      if (o.side !== last) entered = false; last = o.side;
      if (o.side !== mine) continue;
      const f = m.attackDirection(mine) > 0, depth = f ? m.ball.x : length - m.ball.x, across = (f ? m.ball.y : width - m.ball.y) / width;
      s.ticks++; s.lean += Math.abs(flankLean(m, theirs));
      if (depth > length * 2 / 3) { if (across < 1 / 3) farTick = m.tick; if (across > 2 / 3) nearTick = m.tick; if (!entered) { entered = true; s.attacks++; if (across > 2 / 3) s.right++; if (across < 1 / 3) s.left++; } }
    }
    const r = m.result(); s.shots += (mine === 'home' ? r.homeStats : r.awayStats).shots;
  }
  return s;
}
if (!isMainThread) parentPort!.on('message', (j: any) => parentPort!.postMessage(play(j[0], j[1])));
else {
  const jobs: any[] = [], sum: any = zero(); for (let f = 0; f < count; f += 8) jobs.push([f, Math.min(count, f + 8)]);
  await Promise.all(Array.from({ length: 10 }, () => new Promise<void>((ok, bad) => { const w = new Worker(new URL(import.meta.url), { argv: args }); const go = () => { const j = jobs.shift(); if (!j) { void w.terminate(); ok(); } else w.postMessage(j); }; w.on('message', (r) => { for (const k in sum) sum[k] += r[k]; go(); }); w.on('error', bad); go(); })));
  const p = (v: number, n = count) => Math.round(v / n * 1000) / 1000;
  console.log(args.slice(1).join(' ').padEnd(48), `goals ${p(sum.goals)} conceded ${p(sum.conceded)} shots ${p(sum.shots)} | goals far ${p(sum.far * 100, sum.goals)} % near ${p(sum.near * 100, sum.goals)} % middle ${p(sum.middle * 100, sum.goals)} % | attacks ${p(sum.attacks)} right ${p(sum.right * 100, sum.attacks)} % left ${p(sum.left * 100, sum.attacks)} % | lean ${p(sum.lean, sum.ticks)}`);
}
