import type { ArcadeMatch } from '../../services/arcade-match';
import type { MatchCommand } from '../../../models/match.model';
import { clamp } from '../../util';
import { isDown } from '../action-timing';
import { ArcadeActor, FIELD_LENGTH, FIELD_WIDTH, MATCH_TICK, distance, len2 } from '../match-types';
import { turnTowards } from '../movement';
import { coverSpot } from '../pitch-analysis';
import { reachTime, runTime } from '../switching';
import { MATCH_TUNING as T } from '../tuning';

/**
 * Defending without the leg: containing the carrier, and what the second man does meanwhile. The player, his team-mates and the
 * opponents all move by the same functions; only when they contain and when they go in differs.
 */

const ownGoalX = (m: ArcadeMatch, actor: ArcadeActor): number => m.attackDirection(actor.side) > 0 ? 0 : FIELD_LENGTH;

/** The direction that has to be closed: towards the goal, and out wide a little further inside, so that the wing stays the only way. */
function closedLane(m: ArcadeMatch, actor: ArcadeActor, carrier: ArcadeActor): { x: number; y: number } {
  const dx = ownGoalX(m, actor) - carrier.x, dy = FIELD_WIDTH / 2 - carrier.y, length = len2(dx, dy) || 1;
  const wide = clamp((Math.abs(dy) / (FIELD_WIDTH / 2) - T.jockey.wideFrom) / (1 - T.jockey.wideFrom), 0, 1);
  const x = dx / length, y = dy / length + Math.sign(dy) * wide * T.jockey.inside, scale = len2(x, y) || 1;
  return { x: x / scale, y: y / scale };
}

/** An opponent who has pushed the ball a few steps ahead and runs after it: whoever contains him must not stop because nobody holds the ball for a moment. */
export function lastCarrier(m: ArcadeMatch, side: ArcadeActor['side']): ArcadeActor | undefined {
  const last = m.ball.ownerId || m.ball.lastTouch === side ? undefined : m.actors.find((actor) => actor.player.id === m.ball.lastTouchPlayerId);
  return last?.active && last.side !== side && distance(last, m.ball) < T.jockey.looseRange ? last : undefined;
}

/** True when he stands between the carrier and the goal, near enough to the closed lane to slow the carrier down. */
export function isGoalSide(m: ArcadeMatch, actor: ArcadeActor, carrier: ArcadeActor): boolean {
  const lane = closedLane(m, actor, carrier), gap = distance(actor, carrier) || 1;
  return ((actor.x - carrier.x) * lane.x + (actor.y - carrier.y) * lane.y) / gap > 0.45;
}

/**
 * One tick of containing. He gives ground at the pace of the carrier, on the goal side, chest to the ball. The stick moves his place
 * around the carrier: towards him to step in, sideways to offer one side. Slower than a run, but the low stance turns quickly.
 */
export function containCarrier(m: ArcadeMatch, actor: ArcadeActor, carrier: ArcadeActor, dt: number, stickX = 0, stickY = 0): void {
  const lane = closedLane(m, actor, carrier);
  const coming = clamp(carrier.vx * lane.x + carrier.vy * lane.y, 0, 9);
  const room = T.jockey.room + coming * T.jockey.roomPerPace;
  const x = carrier.x + lane.x * room + stickX * T.jockey.stick, y = carrier.y + lane.y * room + stickY * T.jockey.stick;
  const top = m.maxSpeed(actor, false) * T.jockey.speed;
  const { facingX, facingY } = actor;
  m.moveActor(actor, (carrier.vx + (x - actor.x) * T.jockey.close) / top, (carrier.vy + (y - actor.y) * T.jockey.close) / top, false, dt, T.jockey.speed, true, T.jockey.agility);
  // Whatever way the feet go, the chest stays with the ball.
  const facing = turnTowards(facingX, facingY, (carrier.x + m.ball.x) / 2 - actor.x, (carrier.y + m.ball.y) / 2 - actor.y, T.jockey.turn * dt);
  actor.facingX = facing.x; actor.facingY = facing.y;
  m.setAction(actor, 'jockey');
}

/**
 * Whether an AI defender who has reached the carrier waits instead of putting a foot in: in front of a man who comes at him with the
 * ball under control. He goes in once the carrier slows down, turns away or gets near the goal.
 */
export function aiContains(m: ArcadeMatch, actor: ArcadeActor, carrier: ArcadeActor): boolean {
  if (m.aiLevel(actor.side) === 'easy' || carrier.player.positionGroup === 'GK' || distance(actor, carrier) > T.jockey.aiRange || !isGoalSide(m, actor, carrier)) return false;
  const goal = len2(ownGoalX(m, actor) - carrier.x, FIELD_WIDTH / 2 - carrier.y);
  // In front of the goal waiting only gives him the shot.
  if (goal < T.jockey.aiGoal * FIELD_LENGTH / 105) return false;
  // Only the pace towards the goal counts: a man who runs round in circles or away from it is attacked, or he could keep the ball for ever.
  const lane = closedLane(m, actor, carrier);
  return Math.max(carrier.vx * lane.x + carrier.vy * lane.y, -carrier.vx * m.attackDirection(actor.side)) > T.jockey.aiPace;
}

/**
 * Containing by the computer: he leans his place towards the pass that would hurt most, the way a player does with the stick, so that the
 * ball has to go around him.
 */
export function aiContain(m: ArcadeMatch, actor: ArcadeActor, carrier: ArcadeActor, dt: number): void {
  const forward = -m.attackDirection(actor.side);
  let x = 0, y = 0, danger = 0;
  for (const mate of m.actors) {
    if (!mate.active || mate.side !== carrier.side || mate === carrier || mate.player.positionGroup === 'GK') continue;
    const dx = mate.x - carrier.x, dy = mate.y - carrier.y, gap = len2(dx, dy), gain = dx * forward;
    if (gap < 4 || gap > 24 || gain <= 2) continue;
    const score = gain - gap * 0.35 - Math.abs(mate.y - FIELD_WIDTH / 2) * 0.2;
    if (score > danger) { danger = score; x = dx / gap; y = dy / gap; }
  }
  containCarrier(m, actor, carrier, dt, x * T.jockey.aiLane, y * T.jockey.aiLane);
}

/**
 * Who helps while the button is held. `cover` closes the space, otherwise he goes for the carrier. He is kept until the button is let go,
 * unless the ball has moved on and somebody else would be there clearly earlier.
 */
export function updateSecondDefender(m: ArcadeMatch, input: MatchCommand): ArcadeActor | undefined {
  const running = m.football.secondDefender, tired = m.football.secondEffort;
  const carrier = m.owner();
  if (tired) {
    tired.seconds -= MATCH_TICK * T.second.rest;
    if (tired.seconds <= 0) m.football.secondEffort = null;
    else if (tired.seconds < T.second.breath * T.second.again) tired.spent = false;
  }
  const wanted = input.skill && m.config.controllerMode === 'human' && (carrier ? carrier.side !== m.controlledSide : !!running && m.ball.lastTouch !== m.controlledSide);
  const release = () => {
    const helper = m.actors.find((actor) => actor.player.id === running?.id);
    // Back to his place at once instead of at his next decision.
    if (helper) helper.decisionCooldown = 0;
    m.football.secondDefender = null;
  };
  if (!wanted) { if (running) release(); return undefined; }
  const effort = (m.football.secondEffort ??= { seconds: 0, spent: false });
  effort.seconds = Math.min(T.second.breath, effort.seconds + MATCH_TICK * (1 + T.second.rest));
  if (effort.seconds >= T.second.breath) effort.spent = true;
  const cover = !!input.modifier;
  const current = running && running.cover === cover ? m.actors.find((actor) => actor.active && actor.player.id === running.id) : undefined;
  const kept = current && current.player.id !== m.selectedPlayerId && !isDown(current, m.tick) ? current : undefined;
  // On its way to the next opponent the ball belongs to nobody: he goes on after it.
  if (!carrier) { if (running && !kept) release(); return kept; }
  const first = m.actors.find((actor) => actor.player.id === m.selectedPlayerId);
  const spot = cover ? coverSpot(carrier, first, m.attackDirection(m.controlledSide)) : null;
  let best: ArcadeActor | undefined, bestTime = Infinity, keptTime = Infinity;
  for (const actor of m.actors) {
    if (!actor.active || actor.side !== m.controlledSide || actor === first || actor.player.positionGroup === 'GK' || isDown(actor, m.tick)) continue;
    const time = spot ? runTime(m, actor, spot.x, spot.y) : reachTime(m, actor);
    if (actor === kept) keptTime = time;
    if (time < bestTime) { best = actor; bestTime = time; }
  }
  if (kept && running) {
    const passed = running.carrierId !== carrier.player.id;
    running.carrierId = carrier.player.id;
    if (!best || keptTime - bestTime <= T.second.lead) { running.rival = null; return kept; }
    // Against a new carrier at once, otherwise only when it stays that way: nobody turns round for a moment's advantage.
    if (!passed) {
      if (running.rival?.id !== best.player.id) running.rival = { id: best.player.id, sinceTick: m.tick };
      if (m.tick - running.rival.sinceTick < T.switching.settleTicks) return kept;
    }
  }
  if (running) release();
  if (best) m.football.secondDefender = { id: best.player.id, cover, carrierId: carrier.player.id };
  return best;
}

/** The run of the second man. Pressing he cuts the carrier off on the side the first one leaves open; covering he waits behind him. It costs him extra strength. */
export function moveSecondDefender(m: ArcadeMatch, actor: ArcadeActor, dt: number): void {
  const carrier = m.owner(), first = m.actors.find((candidate) => candidate.player.id === m.selectedPlayerId);
  // Closing down at full pace takes the breath away: whoever holds the button all the time gets a man who only jogs along.
  const fresh = actor.stamina > T.second.tiredBelow && !m.football.secondEffort?.spent;
  if (!carrier || carrier.side === actor.side) m.moveActor(actor, m.ball.x + m.ball.vx * 0.3 - actor.x, m.ball.y + m.ball.vy * 0.3 - actor.y, fresh, dt);
  else if (m.football.secondDefender?.cover) {
    const spot = coverSpot(carrier, first, m.attackDirection(actor.side)), gap = len2(spot.x - actor.x, spot.y - actor.y);
    if (gap < 2.2) {
      const top = m.maxSpeed(actor, false), { facingX, facingY } = actor;
      m.moveActor(actor, (carrier.vx + (spot.x - actor.x) * 2) / top, (carrier.vy + (spot.y - actor.y) * 2) / top, false, dt);
      const facing = turnTowards(facingX, facingY, carrier.x - actor.x, carrier.y - actor.y, T.jockey.turn * dt);
      actor.facingX = facing.x; actor.facingY = facing.y;
      m.setAction(actor, 'jockey');
      return;
    }
    m.moveActor(actor, spot.x - actor.x, spot.y - actor.y, fresh, dt);
  } else {
    const gap = distance(actor, carrier), lead = clamp(gap / 9, 0.1, 0.9);
    // From the other side than the first man, until he is there.
    const side = first ? Math.sign((first.x - carrier.x) * (actor.y - carrier.y) - (first.y - carrier.y) * (actor.x - carrier.x)) || 1 : 0;
    const away = first ? distance(first, carrier) || 1 : 1, wide = first && gap > 2.5 && away < 6 ? Math.min(1.4, (gap - 2.5) * 0.4) * side : 0;
    const x = carrier.x + carrier.vx * lead - (first ? (first.y - carrier.y) / away * wide : 0), y = carrier.y + carrier.vy * lead + (first ? (first.x - carrier.x) / away * wide : 0);
    m.moveActor(actor, x - actor.x, y - actor.y, fresh, dt);
  }
  actor.stamina = clamp(actor.stamina - dt * 90 / m.totalSeconds * T.second.drain, 0, 100);
  m.setAction(actor, 'support-press');
}
