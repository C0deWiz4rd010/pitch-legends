import { edit } from './ed.mjs';
edit('src/app/core/football/tactical-intent.ts', [["      depth = clamp(ballDepth-(T.trap.behind + T.trap.drops * time)*sx+line,T.trap.base*sx,FIELD_LENGTH/2+.5);", "      depth += (clamp(ballDepth-T.trap.behind*sx+line,20*sx,FIELD_LENGTH/2+.5) - depth) * T.trap.step * (1 - time * T.trap.drops);"]]);
edit('src/app/core/football/tuning.ts', [["behind: 8, drops: 0, base: 20", "behind: 8, drops: 1, step: 0.5"]]);
