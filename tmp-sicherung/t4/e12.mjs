import { edit } from './ed.mjs';
import { readFileSync } from 'node:fs';
const t = readFileSync('src/app/core/football/tuning.ts','utf8').replaceAll('\r\n','\n');
const cage = t.split('\n').findIndex((l) => l.includes('  cage: {')); const L = t.split('\n');
edit('src/app/core/football/tuning.ts', [[L[cage-1]+'\n'+L[cage], `  /**
   * Five a side. Somebody is always near and every place is in range, so a shot at his feet waits for a little more (waits) and a touch
   * out of the run needs less (firstTime). corridor: how close to the line of a pass a man has to stand to be in its way.
   * meet: share of the way a keeper comes out against a lone man, and at least so far: his goal is small and a step covers much of it.
   */
  cage: { waits: 0.02, firstTime: -0.03, corridor: 1.1, meet: 0.6, meetLeast: 1.1 },`]]);
edit('src/app/core/football/tactical-intent.ts', [["Math.min(!owner || -owner.vx * direction > T.cage.runs || ballDepth < T.cage.helpDepth ? 2 : 1, count)", "Math.min(2, count)"]]);
edit('src/app/core/football/keeper-ai.ts', [["PITCH.id === 'small' ? T.cage.line : 1.1", "1.1"]]);
edit('src/app/core/services/arcade-match.ts', [["(PITCH.id === 'small' ? T.cage.room : 5.5)", "5.5 * FIELD_LENGTH / 105"], ["(PITCH.id === 'small' ? T.cage.far * T.cage.far : 14 * 14)", "square(14 * FIELD_LENGTH / 105)"]]);
edit('src/app/core/football/ai/attack.ts', [["  const plan = PITCH.id === 'small' ? T.cage.plan : 1; goalDistance /= plan;\n", ""], ["keeperOut = Math.abs(goalX - keeper.x) / plan;", "keeperOut = Math.abs(goalX - keeper.x) / scale;"], ["GOAL_WIDTH, PITCH, distance }", "GOAL_WIDTH, distance }"]]);
edit('src/app/core/football/ai/carrier.ts', [["    const ahead = PITCH.id === 'small' ? T.cage.lane : 8;\n", ""], ["direction * ahead,1", "direction * 8,1"], ["lateral * ahead,2", "lateral * 8,2"]]);
edit('src/app/core/football/actions/aerial.ts', [["T.cage.waitsFirstTime", "T.cage.firstTime"]]);
