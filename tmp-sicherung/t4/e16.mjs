import { edit } from './ed.mjs';
edit('src/app/core/football/tactical-intent.ts', [["  /** The opponents play an offside trap. */\n  trap?: boolean;", "  /** The opponents play an offside trap. */\n  trap?: boolean;\n  /** This side plays one, and the ball has just been played past its back line: they stand and appeal. */\n  appeals?: boolean;"],
["  if (!owner) {\n    let meetX", "  if (context.appeals && actor.player.positionGroup === 'DEF') return { x: actor.x, y: actor.y, action: 'formation' };\n  if (!owner) {\n    let meetX"]]);
edit('src/app/core/football/ai/carrier.ts', [["    trap: m.teamOf(other).tactics.offsideTrap,", "    trap: m.teamOf(other).tactics.offsideTrap,\n    appeals: m.teamOf(side).tactics.offsideTrap && !m.ball.ownerId && m.lastPasser?.side === other && m.elapsed - m.lastPasser.at < T.trap.appeal && m.ball.vx * forward < -6 && behindLine(m, side),"],
["/** The team-mate whose pass gains most", `/** The ball is on its way to a man who will run in behind the back line of this side. */
function behindLine(m: ArcadeMatch, side: Side): boolean {
  const target = m.actors.find((actor) => actor.player.id === m.intendedReceiverId);
  return !!target && target.side !== side && target.player.positionGroup === 'ATT' && nearLine(m, target);
}

/** On the last line of the opponents, or a step or two short of it. */
function nearLine(m: ArcadeMatch, mate: ArcadeActor): boolean {
  const direction = m.attackDirection(mate.side);
  let first = -Infinity, second = -Infinity;
  for (const other of m.actors) {
    if (!other.active || other.side === mate.side) continue;
    const depth = direction > 0 ? other.x : FIELD_LENGTH - other.x;
    if (depth > first) { second = first; first = depth; } else if (depth > second) second = depth;
  }
  return second - (direction > 0 ? mate.x : FIELD_LENGTH - mate.x) < T.trap.near && second < FIELD_LENGTH - T.trap.space;
}

/** The team-mate whose pass gains most`],
["    if (breaking) value += breaking", "    if (against && mate.player.positionGroup === 'ATT' && forward > 0 && nearLine(m, mate) && !m.isOffside(mate, actor)) value += T.trap.value;\n    if (breaking) value += breaking"],
["  const breaking = plan.counter ? shapeContext", "  const against = m.aiLevel(actor.side) !== 'easy' && !!shapeContext(m, actor.side).trap && m.closestOpponent(actor) > T.trap.time;\n  const breaking = plan.counter ? shapeContext"],
["          const through = (forward > 16 * scale &&", "          const through = (against && target.player.positionGroup === 'ATT' && forward > 0 && nearLine(m, target)) || (forward > 16 * scale &&"]]);
edit('src/app/core/football/tuning.ts', [["value: 0, behind", "value: 0.01, near: 5, space: 28, time: 3, behind"]]);
