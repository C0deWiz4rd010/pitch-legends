import { edit } from './ed.mjs';
edit('src/app/core/football/tuning.ts', [["pressers: 2, dropFrom: 0,", "runs: 3, helpDepth: 0,"]]);
edit('src/app/core/football/tactical-intent.ts', [["if (PITCH.id === 'small') count = Math.min(T.cage.pressers, count);", "if (PITCH.id === 'small') count = Math.min(!owner || -owner.vx * direction > T.cage.runs || ballDepth < T.cage.helpDepth ? 2 : 1, count);"]]);
