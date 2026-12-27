import { edit } from './ed.mjs';
edit('src/app/core/football/tactical-intent.ts', [["(context.trap && reads ? -T.trap.onside : lineOvershoot(actor,instruction.forwardRuns,instruction.stayInPosition,tick))*sx));", "lineOvershoot(actor,instruction.forwardRuns,instruction.stayInPosition,tick)*(context.trap && reads ? T.trap.over : 1)*sx));"]]);
edit('src/app/core/football/tuning.ts', [["trap: { onside: 1,", "trap: { over: 1,"]]);
