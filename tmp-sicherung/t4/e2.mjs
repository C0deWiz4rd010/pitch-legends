import { edit } from './ed.mjs';
edit('tmp/t4/shot-lab.ts', [["lat?: number; level?: string }", "lat?: number; level?: string; driven?: boolean; post?: number }"],
["  'stand 24 power'", "  'stand 18 driven': { kind: 'stand', d: 18, hold: 54, aim: 0.8, driven: true }, 'stand 20 driven': { kind: 'stand', d: 20, hold: 54, aim: 0.8, driven: true }, 'stand 19 finesse': { kind: 'stand', d: 19, hold: 40, aim: 0.8, driven: false },\n  'stand 24 power'"],
["shoot: held < c.hold });", "shoot: held < c.hold, lob: !!c.driven, skill: c.driven !== undefined });"],
["  let held = 0,", "  if (seed === 0 && name === 'stand 18 power') console.log('shooter', m.stat(me, 'shooting'), m.stat(m.actors.filter((a) => a.side === 'home')[10], 'shooting'), 'keeper', m.stat(keeper, 'goalkeeping'));\n  if (opt('shooting', 0)) { const s = m.stat.bind(m); m.stat = ((a: any, k: any) => a === me && k === 'shooting' ? opt('shooting', 0) : a === keeper && k === 'goalkeeping' ? opt('gk', 75) : s(a, k)) as any; }\n  let held = 0,"],
["interface Cell", "const opt = (n: string, d: number) => Number(args.find((a) => a.startsWith(n + '='))?.split('=')[1] ?? d);\ninterface Cell"]]);
