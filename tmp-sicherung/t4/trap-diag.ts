import { createNewGame } from '../../src/app/data/generators';
import { ArcadeMatch, MATCH_TICK } from '../../src/app/core/services/arcade-match';
import { EMPTY_MATCH_COMMAND } from '../../src/app/models/match.model';
import { MATCH_TUNING } from '../../src/app/core/football/tuning';
const args = process.argv.slice(2);
for (const arg of args.slice(1)) if (/^[a-z]\w*\./.test(arg)) { const [path, value] = arg.split('='); const keys = path.split('.'); let at: any = MATCH_TUNING; for (const k of keys.slice(0, -1)) at = at[k]; at[keys.at(-1)!] = Number(value); }
const g = createNewGame({ managerName: 'Balance', clubName: 'Balance FC', seed: 20_260_809 }), A = structuredClone(g.teams[0]), B = structuredClone(g.teams[1]); A.tactics.offsideTrap = !args.includes('off');
const c: any = {}; const add = (k: string, v = 1) => { c[k] = (c[k] ?? 0) + v; };
for (let i = 0; i < Number(args[0]); i++) {
  const m = new ArcadeMatch(A, B, { mode: 'instant', controllerMode: 'auto', seed: 90000 + i, fixtureId: 'c' + i, controlledTeamId: B.id, halfMinutes: 3, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', effects: true, inputDevice: 'ai', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } } as any);
  let track: any = null, spell: any = null;
  for (let k = 0; !m.finished && k < 150000; k++) {
    if (m.phase === 'halftime') m.resumeSecondHalf(); if (m.phase === 'goalReplay') m.endReplay();
    const pk: any = m.football.pendingKick, owner = m.actors.find((a) => a.player.id === m.ball.ownerId);
    m.step(MATCH_TICK, EMPTY_MATCH_COMMAND);
    if (m.rule.phase !== 'playing') { track = null; continue; }
    const dir = m.attackDirection('away'), deep = (x: number) => dir > 0 ? x : m.pitch.length - x;
    const def = m.actors.filter((a) => a.active && a.side === 'home').map((a) => deep(a.x)).sort((x, y) => y - x), line = def[1];
    if (owner?.side === 'away' && !m.ball.ownerId && pk?.type === 'pass') {
      const t = m.actors.find((a) => a.player.id === m.intendedReceiverId); add('passes'); const speed = Math.hypot(m.ball.vx, m.ball.vy);
      if (pk.through) { add('through'); add('t.att', t?.player.positionGroup === 'ATT' ? 1 : 0); add('t.lineGap', line - (t ? deep(t.x) : 0)); add('t.runner speed', t ? t.vx * dir : 0); add('t.space', m.pitch.length - line); add('t.fromBall', deep(t?.x ?? 0) - deep(m.ball.x)); add('t.speed', speed); if (pk.lob) add('t.lob'); track = { tick: m.tick }; }
      else { track = null; if (t && t.player.positionGroup === 'ATT') add('to ATT feet'); }
    } else if (track && m.ball.ownerId) { const o = m.actors.find((a) => a.player.id === m.ball.ownerId)!; add(`-> ${o.side === 'away' ? 'own ' : 'opp '}${o.player.positionGroup}`); if (o.side === 'away') { add('own: beyond line', line - deep(o.x) < 0 ? 1 : 0); } track = null; }
    if (track && m.tick - track.tick > 300) { add('-> lost track'); track = null; }
    if (m.actors.some((a) => a.active && a.side === 'home' && a.player.positionGroup === 'DEF' && a.intentX === a.x && !m.ball.ownerId)) add('appeal ticks'); if (m.ball.ownerId && owner?.side === 'away') { add('ticks owned'); add('line behind ball', line - deep(m.ball.x)); add('ball depth', deep(m.ball.x)); if (deep(m.ball.x) > 52) add('in opp half'); if (deep(m.ball.x) > 80) add('last quarter'); }
  }
  add('goals', m.awayScore); add('shots', m.stats('away').shots);
}
const n = Number(args[0]); for (const k of Object.keys(c)) console.log(k.padEnd(20), k.startsWith('t.') ? (c[k] / c.through).toFixed(2) : k.includes('ball') ? (c[k] / c['ticks owned']).toFixed(1) : (c[k] / n).toFixed(2));
