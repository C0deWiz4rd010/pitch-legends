import { edit } from './ed.mjs';
edit('src/app/core/football/tactical-intent.ts', [["    const lastLine = Math.max(ballDepth,opponents", "    if (context.trap && reads && T.trap.press && actor.player.positionGroup === 'ATT' && !instruction.stayInPosition && ballDepth > T.trap.press * sx) depth = FIELD_LENGTH;\n    const lastLine = Math.max(ballDepth,opponents"]]);
edit('src/app/core/football/tuning.ts', [["value: 0.01, near: 5,", "press: 25, value: 0.01, near: 5,"]]);
