import { edit } from './ed.mjs';
edit('src/app/core/football/tuning.ts', [["runs: 3, helpDepth: 0,", "runs: 0, helpDepth: 99, room: 5.5, far: 14, plan: 1, lane: 8,"]]);
edit('src/app/core/services/arcade-match.ts', [["this.closestOpponent(actor) > 5.5;", "this.closestOpponent(actor) > (PITCH.id === 'small' ? T.cage.room : 5.5);"],
["dx * dx + dy * dy > 14 * 14)", "dx * dx + dy * dy > (PITCH.id === 'small' ? T.cage.far * T.cage.far : 14 * 14))"]]);
edit('src/app/core/football/ai/attack.ts', [["  const direction = m.attackDirection(actor.side);\n  const goalX = direction > 0 ? FIELD_LENGTH : 0;", "  const direction = m.attackDirection(actor.side);\n  const plan = PITCH.id === 'small' ? T.cage.plan : 1; goalDistance /= plan;\n  const goalX = direction > 0 ? FIELD_LENGTH : 0;"],
["keeperOut = Math.abs(goalX - keeper.x);", "keeperOut = Math.abs(goalX - keeper.x) / plan;"], ["GOAL_WIDTH, distance }", "GOAL_WIDTH, PITCH, distance }"]]);
edit('src/app/core/football/ai/carrier.ts', [["clamp(actor.x + direction * 8,1,FIELD_LENGTH - 1), y:clamp(actor.y + lateral * 8,2,FIELD_WIDTH - 2)", "clamp(actor.x + direction * ahead,1,FIELD_LENGTH - 1), y:clamp(actor.y + lateral * ahead,2,FIELD_WIDTH - 2)"],
["    const openLane = [", "    const ahead = PITCH.id === 'small' ? T.cage.lane : 8;\n    const openLane = ["]]);
