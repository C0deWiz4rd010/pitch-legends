import { edit } from './ed.mjs';
edit('src/app/core/football/tuning.ts', [["  /** Which flank the attacks come down (`ai/flank.ts`). */", `  /**
   * Playing against an offside trap. The attackers know it: they wait \`onside\` (m) short of the line instead of on it and start when a
   * team-mate has time on the ball, and the ball goes into their run this much more often. The defenders who set it stand and appeal for so many
   * ticks after a ball played past them before they turn.
   */
  trap: { onside: 1, into: 0.4, appeal: 0, room: 99, value: 0 },
  /** Which flank the attacks come down (\`ai/flank.ts\`). */`]]);
edit('src/app/core/football/tactical-intent.ts', [["  breaking?: number;", "  breaking?: number;\n  /** The opponents play an offside trap. */\n  trap?: boolean;"],
["lastLine-1.1+lineOvershoot(actor,instruction.forwardRuns,instruction.stayInPosition,tick)*sx));", "lastLine-1.1+(context.trap && reads ? -T.trap.onside : lineOvershoot(actor,instruction.forwardRuns,instruction.stayInPosition,tick))*sx));"]]);
edit('src/app/core/football/ai/carrier.ts', [["    flank: flankLean(m, side),", "    flank: flankLean(m, side),\n    trap: m.teamOf(other).tactics.offsideTrap,"],
["breaking * T.style.breakThrough;", "breaking * T.style.breakThrough + (against ? T.trap.into : 0);"],
["breaking = shapeContext(m, actor.side).breaking ?? 0;\n", "breaking = shapeContext(m, actor.side).breaking ?? 0;\n    // Easy opponents run into an offside trap again and again.\n    const against = m.aiLevel(actor.side) !== 'easy' && !!shapeContext(m, actor.side).trap;\n"]]);
