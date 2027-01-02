import { clamp } from '../util';
import { ArcadeActor, FIELD_LENGTH, FIELD_WIDTH, PITCH, distance, len2 } from './match-types';
import { MATCH_TUNING as T } from './tuning';

/** Distance to the nearest active opponent; 99 when nobody is on the pitch. */
export function closestOpponentDistance(actor: ArcadeActor, actors: readonly ArcadeActor[]): number {
  let best = 99;
  for (const candidate of actors) {
    if (!candidate.active || candidate.side === actor.side) continue;
    const gap = distance(actor, candidate);
    if (gap < best) best = gap;
  }
  return best;
}

/** Offside position when the ball is played: opponent half, beyond the second-last defender and the passer. */
export function isOffsidePosition(target: ArcadeActor, passer: ArcadeActor, actors: readonly ArcadeActor[], direction: 1 | -1): boolean {
  if ((direction > 0 && target.x < FIELD_LENGTH / 2) || (direction < 0 && target.x > FIELD_LENGTH / 2)) return false;
  // The second-last defender, found in one pass without building and sorting a list for every pass option.
  let first = direction > 0 ? -Infinity : Infinity, second = first, count = 0;
  for (const actor of actors) {
    if (!actor.active || actor.side === passer.side) continue;
    count++;
    if (direction > 0) { if (actor.x > first) { second = first; first = actor.x; } else if (actor.x > second) second = actor.x; }
    else if (actor.x < first) { second = first; first = actor.x; } else if (actor.x < second) second = actor.x;
  }
  if (count < 2) return false;
  return direction > 0 ? target.x > second && target.x > passer.x : target.x < second && target.x < passer.x;
}

/** Number of opponents within 2.2 m of the straight pass corridor. With `blur` metres each one fades in and out around that limit. */
export function passLanePressure(from: Pick<ArcadeActor, 'x' | 'y' | 'side'>, to: { x: number; y: number }, actors: readonly ArcadeActor[], blur = 0): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length2 = dx * dx + dy * dy || 1, half = PITCH.id === 'small' ? T.cage.corridor : 2.2;
  let pressure = 0;
  for (const opponent of actors) {
    if (!opponent.active || opponent.side === from.side) continue;
    const t = clamp(((opponent.x - from.x) * dx + (opponent.y - from.y) * dy) / length2, 0, 1);
    const px = from.x + dx * t;
    const py = from.y + dy * t;
    const gap = len2(opponent.x - px, opponent.y - py);
    if (blur > 0) pressure += clamp((half + blur - gap) / (2 * blur), 0, 1);
    else if (gap < half) pressure++;
  }
  return pressure;
}

/**
 * Where a second defender closes the space behind the first one: on the way from the carrier to the goal, on the side the first man leaves
 * open. `direction` is the way his own side attacks.
 */
export function coverSpot(carrier: Pick<ArcadeActor, 'x' | 'y' | 'vx' | 'vy'>, first: ArcadeActor | undefined, direction: 1 | -1): { x: number; y: number } {
  const dx = (direction > 0 ? 0 : FIELD_LENGTH) - carrier.x, dy = FIELD_WIDTH / 2 - carrier.y, goal = len2(dx, dy) || 1, x = dx / goal, y = dy / goal;
  const depth = Math.min(T.second.coverDepth, goal * 0.55);
  // Opposite to the first man, and inside when he stands right in the lane.
  const across = first ? (first.x - carrier.x) * -y + (first.y - carrier.y) * x : 0;
  const open = Math.abs(across) > 0.4 ? -Math.sign(across) : Math.sign(dy * x) || 1;
  return {
    x: clamp(carrier.x + carrier.vx * 0.3 + x * depth - y * open * T.second.coverSide, 1, FIELD_LENGTH - 1),
    y: clamp(carrier.y + carrier.vy * 0.3 + y * depth + x * open * T.second.coverSide, 1, FIELD_WIDTH - 1),
  };
}
