import { edit } from './ed.mjs';
edit('src/app/core/football/tuning.ts', [["room: 5.5, far: 14, plan: 1, lane: 8,", "room: 2.4, far: 6.1, plan: 0.44, lane: 8, corridor: 2.2, margin: 0.08,"]]);
edit('src/app/core/football/pitch-analysis.ts', [["  const length2 = dx * dx + dy * dy || 1;\n  let pressure = 0;", "  const length2 = dx * dx + dy * dy || 1, half = PITCH.id === 'small' ? T.cage.corridor : 2.2;\n  let pressure = 0;"],
["clamp((2.2 + blur - gap)", "clamp((half + blur - gap)"], ["else if (gap < 2.2) pressure++;", "else if (gap < half) pressure++;"], ["FIELD_WIDTH, distance", "FIELD_WIDTH, PITCH, distance"]]);
edit('src/app/core/football/ai/carrier.ts', [["ownValue: number, margin = 0.08)", "ownValue: number, margin = 0.08)"]]);
