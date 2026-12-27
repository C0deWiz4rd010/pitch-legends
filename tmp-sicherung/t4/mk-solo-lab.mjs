import { readFileSync, writeFileSync } from 'node:fs';
let s = readFileSync('tools/solo-check.ts', 'utf8').replaceAll('\r\n', '\n').replaceAll("'../src/", "'../../src/");
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error(a); s = s.replace(a, () => b); };
rep("interface Style {", `import { MATCH_TUNING } from '../../src/app/core/football/tuning';
for (const arg of (process.env.TUNE ?? '').split(' ').filter(Boolean)) { const [path, value] = arg.split('='); const keys = path.split('.'); let at: any = MATCH_TUNING; for (const k of keys.slice(0, -1)) at = at[k]; if (!(keys.at(-1)! in at)) throw new Error(path); at[keys.at(-1)!] = Number(value); }
const SHOTS = { n: 0, d: 0, near: 0, out: 0, goal: 0, block: 0, save: 0, on: 0, alone: 0, blockers: 0 };
interface Style {`);
rep("  let mode = ''", "  let mode2: any = null, track: any = null;\n  let mode = ''");
rep("    m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...c });", `    const before = m.homeScore + m.awayScore;
    m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...c });
    const sh: any = m.activeShot;
    if (process.env.SHOTS && sh && sh.side === m.controlledSide && sh !== mode2) { mode2 = sh; const s0 = m.actors.find((a) => a.player.id === sh.shooterId)!, kp = m.actors.find((a) => a.active && a.side !== sh.side && a.player.positionGroup === 'GK')!, d0 = m.attackDirection(sh.side), gx = d0 > 0 ? length : 0;
      const opp = m.actors.filter((a) => a.active && a.side !== sh.side && a.player.positionGroup !== 'GK'), goalside = opp.filter((a) => Math.abs(gx - a.x) < Math.abs(gx - s0.x)).length;
      track = { tick: m.tick }; SHOTS.n++; SHOTS.d += Math.abs(gx - s0.x); SHOTS.out += Math.abs(gx - kp.x); SHOTS.near += Math.min(9, ...opp.map((a) => Math.hypot(a.x - s0.x, a.y - s0.y))); SHOTS.blockers += goalside; }
    if (track) { if (m.homeScore + m.awayScore > before) { SHOTS.goal++; track = null; } else if (!sh) { const a = m.actors.find((x) => x.player.id === m.ball.lastTouchPlayerId); if (a?.player.positionGroup === 'GK') SHOTS.save++; else if (a && a.side !== m.controlledSide && m.tick - track.tick < 40) SHOTS.block++; track = null; } }`);
rep("parentPort!.postMessage(play(...job))", "{ const r = play(...job); parentPort!.postMessage({ ...r, SH: { ...SHOTS } }); for (const k of Object.keys(SHOTS) as (keyof typeof SHOTS)[]) SHOTS[k] = 0; }");
rep("  process.exit(failed ? 1 : 0);", `  if (process.env.SHOTS) for (const cell of cells) for (const style of stylesOf(cell)) { const t: any = {}; for (const r of results.get(\`\${cell} \${style}\`)! as any[]) for (const k in r.SH) t[k] = (t[k] ?? 0) + r.SH[k]; console.log(cell, style, 'shots', t.n, 'dist', (t.d / t.n).toFixed(1), 'keeper out', (t.out / t.n).toFixed(1), 'nearest', (t.near / t.n).toFixed(1), 'goalside', (t.blockers / t.n).toFixed(1), 'goal', (t.goal / t.n).toFixed(2), 'save', (t.save / t.n).toFixed(2), 'block', (t.block / t.n).toFixed(2)); }
  process.exit(0);`);
writeFileSync('tmp/t4/solo-lab.ts', s);
