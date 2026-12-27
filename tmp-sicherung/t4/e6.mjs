import { edit } from './ed.mjs';
edit('src/app/core/football/tuning.ts', [["cage: { waits: 0.06, waitsFirstTime: 0, solo: 0 },", "cage: { waits: 0.06, waitsFirstTime: 0, line: 1, meet: 0.42, meetLeast: 2.5 },"]]);
edit('src/app/core/football/keeper-ai.ts', [["full = clamp(ballDepth * k.oneOnOneDepth, 2.5, 9);", "full = PITCH.id === 'small' ? clamp(ballDepth * T.cage.meet, T.cage.meetLeast, 9) : clamp(ballDepth * k.oneOnOneDepth, 2.5, 9);"],
["clamp(ballDepth * 0.11, 1.1, 5);", "clamp(ballDepth * 0.11, PITCH.id === 'small' ? T.cage.line : 1.1, 5);"], ["GOAL_WIDTH, distance }", "GOAL_WIDTH, PITCH, distance }"]]);
