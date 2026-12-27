import { edit } from './ed.mjs';
edit('src/app/core/football/tuning.ts', [[`   * Playing against an offside trap. The attackers know it: they wait \`onside\` (m) short of the line instead of on it and start when a
   * team-mate has time on the ball, and the ball goes into their run this much more often. The defenders who set it stand and appeal for so many
   * ticks after a ball played past them before they turn.
   */`, `   * The offside trap. The back line steps up this share of the way to \`behind\` metres behind the ball, but only while the man on the ball is under
   * pressure: with an opponent at \`tight\` metres in full, at \`free\` metres not at all. Whoever starts in time beats it: once the ball is played to a man
   * within \`near\` metres of the line, with \`space\` metres or more behind it, the defenders stand and appeal for so many seconds before they turn.
   */`],
["trap: { over: 1, into: 0.4, appeal: 0, press: 25, value: 0.01, near: 5, space: 28, time: 3, behind: 8, drops: 1, step: 0.5 },", "trap: { step: 0.3, behind: 8, tight: 2, free: 6, appeal: 0.6, near: 5, space: 28 },"]]);
edit('src/app/core/football/tactical-intent.ts', [["  /** The opponents play an offside trap. */\n  trap?: boolean;\n", ""],
["    if (context.trap && reads && T.trap.press && actor.player.positionGroup === 'ATT' && !instruction.stayInPosition && ballDepth > T.trap.press * sx) depth = FIELD_LENGTH;\n", ""],
["lineOvershoot(actor,instruction.forwardRuns,instruction.stayInPosition,tick)*(context.trap && reads ? T.trap.over : 1)*sx", "lineOvershoot(actor,instruction.forwardRuns,instruction.stayInPosition,tick)*sx"],
["      const time = owner ? clamp((len2(frame.pressers[0].x - owner.x, frame.pressers[0].y - owner.y) - 2) / 4, 0, 1) : 0;\n      depth += (clamp(ballDepth-T.trap.behind*sx+line,20*sx,FIELD_LENGTH/2+.5) - depth) * T.trap.step * (1 - time * T.trap.drops);",
 "      // Together, but only while the man on the ball cannot pick out a runner: with time on the ball the line has to hold back.\n      const first = frame.pressers[0], tight = owner && first ? clamp((T.trap.free - len2(first.x - owner.x, first.y - owner.y)) / (T.trap.free - T.trap.tight), 0, 1) : 1;\n      depth += (clamp(ballDepth-T.trap.behind*sx+line,20*sx,FIELD_LENGTH/2+.5) - depth) * T.trap.step * tight;"]]);
edit('src/app/core/football/ai/carrier.ts', [["    trap: m.teamOf(other).tactics.offsideTrap,\n", ""], ["breaking * T.style.breakThrough + (against ? T.trap.into : 0);", "breaking * T.style.breakThrough;"],
["    // Easy opponents run into an offside trap again and again.\n    const against = m.aiLevel(actor.side) !== 'easy' && !!shapeContext(m, actor.side).trap;\n", ""],
["  const against = m.aiLevel(actor.side) !== 'easy' && !!shapeContext(m, actor.side).trap && m.closestOpponent(actor) > T.trap.time;\n", ""],
["    if (against && mate.player.positionGroup === 'ATT' && forward > 0 && nearLine(m, mate) && !m.isOffside(mate, actor)) value += T.trap.value;\n", ""],
["(against && target.player.positionGroup === 'ATT' && forward > 0 && nearLine(m, target)) || ", ""],
["m.lastPasser?.side === other && m.elapsed - m.lastPasser.at < T.trap.appeal && m.ball.vx * forward < -6 && behindLine(m, side),", "m.lastPasser?.side === other && m.elapsed - m.lastPasser.at < T.trap.appeal && m.ball.vx * forward < -6 && behindLine(m, side),"],
[`  return !!target && target.side !== side && target.player.positionGroup !== 'DEF' && nearLine(m, target);
}

/** On the last line of the opponents, or a step or two short of it. */
function nearLine(m: ArcadeMatch, mate: ArcadeActor): boolean {
  const direction = m.attackDirection(mate.side);
  let first`, `  if (!target || target.side === side || target.player.positionGroup === 'DEF') return false;
  const direction = m.attackDirection(target.side);
  let first`], ["other.side === mate.side) continue;\n    const depth", "other.side === target.side) continue;\n    const depth"], ["(direction > 0 ? mate.x : FIELD_LENGTH - mate.x) < T.trap.near", "(direction > 0 ? target.x : FIELD_LENGTH - target.x) < T.trap.near"],
["/** The ball is on its way to a man who will run in behind the back line of this side. */", "/** The ball is on its way to a man on the back line of this side or just short of it, and there is room behind it. */"]]);
