import { edit } from './ed.mjs';
edit('src/app/core/football/tuning.ts', [["cage: { waits: 0.06,", "cage: { waits: 0.04, pressers: 2, dropFrom: 0,"]]);
edit('src/app/core/football/tactical-intent.ts', [["if (PITCH.id === 'small') count = Math.min(2, count);", "if (PITCH.id === 'small') count = Math.min(T.cage.pressers, count);"]]);
