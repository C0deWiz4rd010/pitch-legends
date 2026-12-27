// Restore in the middle = uninterrupted, with styles, subs and tactics changed all the time by a restless human
import { createNewGame, applyManagerPhilosophy } from '../../../src/app/data/generators';
import { ArcadeMatch, MATCH_TICK } from '../../../src/app/core/services/arcade-match';
import { EMPTY_MATCH_COMMAND } from '../../../src/app/models/match.model';
import { smallSidedTeam } from '../../../src/app/core/football/small-sided';
const game = createNewGame({ managerName: 'Balance', clubName: 'Balance FC', seed: 20260809 });
const P = ['possession', 'gegenpress', 'counter', 'low-block', 'balanced'] as const;
const make = (i: number) => { let h = structuredClone(game.teams[i % 12]), a = structuredClone(game.teams[(i + 5) % 12]); applyManagerPhilosophy(h, P[i % 5]); applyManagerPhilosophy(a, P[(i + 2) % 5]); if (i % 3 === 0) a.tactics.width = 'narrow'; h.tactics.offsideTrap = a.tactics.offsideTrap = i % 2 === 0; if (i % 5 === 4) { h = smallSidedTeam(h); a = smallSidedTeam(a); }
  return new ArcadeMatch(h, a, { mode: 'play', controllerMode: 'human', seed: 900 + i, fixtureId: 'o' + i, controlledTeamId: h.id, halfMinutes: 3, knockout: i % 4 === 0, difficulty: (['easy', 'normal', 'hard'] as const)[i % 3], assist: 'balanced', playerLockId: null, weather: 'clear', effects: true, smallSided: i % 5 === 4, inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: .18, shake: false, reducedMotion: true } } as any) as any; };
const command = (t: number) => ({ ...EMPTY_MATCH_COMMAND, moveX: t % 240 < 150 ? 1 : -0.4, moveY: t % 180 < 120 ? 1 : -0.5, pass: t % 210 >= 32 && t % 210 < 38, shoot: t % 480 >= 250 && t % 480 < 262, sprint: t % 120 < 80 });
const step = (m: any) => { if (m.phase === 'halftime') m.resumeSecondHalf(); if (m.phase === 'goalReplay') m.endReplay();
  if (m.tick % 700 === 1) m.setWidth((['wide', 'narrow', 'balanced'] as const)[(m.tick / 700 | 0) % 3]);
  if (m.tick % 800 === 3) m.teamOf('home').tactics.offsideTrap = !m.teamOf('home').tactics.offsideTrap; if (m.tick % 900 === 1) m.toggleCounter(); if (m.tick % 1100 === 1) m.setPressing((['low', 'gegenpress', 'medium'] as const)[(m.tick / 1100 | 0) % 3]);
  if (m.tick % 4000 === 5) { const out = m.actors.find((a: any) => a.side === m.controlledSide && a.active && a.player.positionGroup === 'ATT'), b = m.bench()[0]; if (out && b) m.makeSub(out.player.id, b.id); }
  m.step(MATCH_TICK, command(m.tick)); };
const end = (m: any) => { let g = 0; while (!m.finished && !m.shootoutRun && g++ < 80000) step(m); return m.stateHash(); };
let good = 0, all = 0, bad = 0, heat = 0, recovered = 0;
for (let i = 0; i < 20; i++) {
  const m = make(i), stop = 2500 + i * 900; while (m.tick < stop && !m.finished && !m.shootoutRun) step(m);
  if (m.finished || m.shootoutRun) continue; all++;
  if (m.football.flankHeat) heat++;
  const cp = JSON.parse(JSON.stringify(m.checkpoint())), again = make(i), ok = again.restore(cp), a = end(m), b = end(again);
  if (ok && a === b) good++; else { bad++; console.log('differs', i, i % 5 === 4 ? 'small' : 'full', ok, a, b, m.phase); }
  if (m.events.some((e: any) => e.text?.includes('recovered'))) recovered++;
}
console.log({ all, good, bad, heat, recovered });
