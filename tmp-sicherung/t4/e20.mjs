import { edit } from './ed.mjs';
edit('src/app/core/football/ai/carrier.ts', [["target.side !== side && target.player.positionGroup === 'ATT' && nearLine(m, target);", "target.side !== side && target.player.positionGroup !== 'DEF' && nearLine(m, target);"]]);
