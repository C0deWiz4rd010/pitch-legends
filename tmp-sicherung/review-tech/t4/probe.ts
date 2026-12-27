// Keeper target while alone, stamina in the cage, and what the appeal does. node probe.mjs <matches> <small 0|1> <trap 0|1>
import { createNewGame } from '../../../src/app/data/generators';
import { smallSidedTeam } from '../../../src/app/core/football/small-sided';
import { ArcadeMatch, MATCH_TICK, FIELD_LENGTH } from '../../../src/app/core/services/arcade-match';
import { keeperIsAlone } from '../../../src/app/core/football/ai/keeper';
import { EMPTY_MATCH_COMMAND } from '../../../src/app/models/match.model';
const [count, small, trap] = process.argv.slice(2).map(Number);
const source = createNewGame({ managerName: 'B', clubName: 'B', seed: 20_260_809 });
let alone = 0, travel = 0, moved = 0, jumps = 0, flips = 0, stamina = 0, low = 0, n = 0, goals = 0, shots = 0, sprints = 0, ticks = 0;
const kinds: Record<string, number> = {}; let appeals = 0, front = 0, frozen = 0, near = 0;
for (let i = 0; i < count; i++) {
  let [h, a] = [structuredClone(source.teams[0]), structuredClone(source.teams[1])];
  if (small) [h, a] = [smallSidedTeam(h), smallSidedTeam(a)];
  if (trap) h.tactics.offsideTrap = true;
  const m: any = new ArcadeMatch(h, a, { mode: 'instant', controllerMode: 'auto', controlledTeamId: h.id, halfMinutes: 3, seed: 5000 + i, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'ai', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true }, smallSided: !!small } as any);
  const last: any = {}; let was = false;
  for (let t = 0; t < 60 * 420 && !m.finished; t++) {
    if (m.phase === 'halftime') m.resumeSecondHalf();
    if (m.phase === 'goalReplay') m.endReplay();
    m.step(MATCH_TICK, EMPTY_MATCH_COMMAND);
    for (const k of m.actors) { if (k.player.positionGroup === 'GK') {
      const owner = m.owner(), dir = m.attackDirection(k.side);
      if (k.active && owner && keeperIsAlone(m, k, owner, dir)) {
        const l = last[k.player.id]; alone++;
        if (l && l.t === t - 1) { const d = k.intentX - l.x; travel += Math.abs(d); moved += Math.abs(k.x - l.px); if (Math.abs(d) > 0.5) jumps++; if (Math.abs(d) > 0.02) { if (l.s && Math.sign(d) !== l.s) flips++; l.s = Math.sign(d); } }
        last[k.player.id] = { t, x: k.intentX, px: k.x, s: l && l.t === t - 1 ? l.s : 0 };
      }
    } else if (k.active && m.phase !== 'finished') { ticks++; const v = Math.hypot(k.vx, k.vy); if (v > 6) sprints++; } }
    if (trap) {
      const b = m.ball, lp = m.lastPasser, f = m.attackDirection('home');
      const on = !b.ownerId && lp?.side === 'away' && m.elapsed - lp.at < 0.6 && b.vx * f < -6;
      const defs = m.actors.filter((x: any) => x.active && x.side === 'home' && x.player.positionGroup === 'DEF');
      const still = on && defs.length && defs.every((x: any) => Math.hypot(x.intentX - x.x, x.intentY - x.y) < 0.35);
      if (still && !was) {
        appeals++;
        const target = m.actors.find((x: any) => x.player.id === m.intendedReceiverId), depth = (x: any) => f > 0 ? x.x : FIELD_LENGTH - x.x;
        if (target) { const line = defs.map(depth).sort((p: number, q: number) => p - q)[0]; const ahead = depth(target) - line; if (ahead > 0.5) front++;
          const fast = target.vx * -f; const kind = fast > 3 ? 'running' : 'standing'; kinds[kind] = (kinds[kind] ?? 0) + 1;
          if (defs.some((x: any) => Math.hypot(x.x - target.x, x.y - target.y) < 2.5)) near++; }
      }
      was = !!still;
    }
  }
  for (const k of m.actors) if (k.player.positionGroup !== 'GK' && k.active) { stamina += k.stamina; n++; if (k.stamina < 26) low++; }
  const r = m.result(); goals += r.homeScore + r.awayScore; shots += r.homeStats.shots + r.awayStats.shots;
}
console.log(JSON.stringify({ count, small, trap, goals: goals / count, shots: shots / count, aloneS: +(alone / 60 / count).toFixed(1), targetMps: +(travel / alone * 60).toFixed(2), keeperMps: +(moved / alone * 60).toFixed(2), jumpsPerMatch: jumps / count, flipsPerS: +(flips / alone * 60).toFixed(2), stamina: +(stamina / n).toFixed(1), lowShare: +(low / n).toFixed(3), sprintShare: +(sprints / ticks).toFixed(3), appeals: appeals / count, front, near, kinds }));
