import { edit } from './ed.mjs';
edit('src/app/core/football/tuning.ts', [["trap: { onside: 1, into: 0.4, appeal: 0, room: 99, value: 0 },", "trap: { onside: 1, into: 0.4, appeal: 0, value: 0, behind: 8, drops: 0, base: 20 },"]]);
edit('src/app/core/football/tactical-intent.ts', [["ballDepth > FIELD_WIDTH/2) depth = clamp(ballDepth-8*sx+line,20*sx,FIELD_LENGTH/2+.5);", `ballDepth > FIELD_WIDTH/2) {
      const time = owner ? clamp((len2(frame.pressers[0].x - owner.x, frame.pressers[0].y - owner.y) - 2) / 4, 0, 1) : 0;
      depth = clamp(ballDepth-(T.trap.behind + T.trap.drops * time)*sx+line,T.trap.base*sx,FIELD_LENGTH/2+.5);
    }`]]);
