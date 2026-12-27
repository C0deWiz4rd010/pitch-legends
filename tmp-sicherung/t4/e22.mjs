import { edit } from './ed.mjs';
edit('src/app/core/football/tuning.ts', [["  trap: { step: 0.3,", "  narrow: { own: 0.72, block: 0.72, channel: 8 },\n  trap: { step: 0.3,"]]);
edit('src/app/core/football/tactical-intent.ts', [["t.width === 'narrow' ? .72 : 1;", "t.width === 'narrow' ? ownBall ? T.narrow.own : T.narrow.block : 1;"], ["(t.width==='narrow'?8:13)", "(t.width==='narrow'?T.narrow.channel:13)"]]);
