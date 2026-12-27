import { edit } from './ed.mjs';
edit('tmp/t4/shot-lab.ts', [["'ai duel normal':", "'ai through 24 normal': { kind: 'ai', d: 24, hold: 0, aim: 0 }, 'ai through 20 normal': { kind: 'ai', d: 20, hold: 0, aim: 0 }, 'ai through 20 hard': { kind: 'ai', d: 20, hold: 0, aim: 0, level: 'hard' },\n  'ai duel normal':"],
[": 32, lat =", ": c.d && c.kind === 'ai' ? c.d : 32, lat ="],
["  const aim = c.aim", "  if (c.kind === 'ai' && c.d) { me.vx = m.ball.vx = 7; for (const a of m.actors) if (a.active && a.side === 'away' && a !== keeper) a.vx = 7; keeper.x = 105 - Math.max(2, c.d * 0.25); }\n  const aim = c.aim"]]);
