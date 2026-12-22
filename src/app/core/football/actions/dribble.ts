import { clamp } from '../../util';
import { ArcadeActor, len2 } from '../match-types';
import { accelerateTowards } from '../movement';
import type { ArcadeMatch } from '../../services/arcade-match';
import { MATCH_TUNING as T } from '../tuning';
import { controlFoot } from './skill';

/** The opponent a carrier shields the ball from: the nearest one within range, unless the carrier is running flat out. */
export function shieldFrom(m: ArcadeMatch, owner: ArcadeActor): ArcadeActor | undefined {
  if (owner.player.positionGroup === 'GK') return undefined;
  // In a roulette the body turns between man and ball whatever the pace.
  if (owner.action !== 'roulette' && (m.isHumanControlled(owner) ? !m.previousInput.jockey : len2(owner.vx, owner.vy) > m.maxSpeed(owner, false) * 0.95)) return undefined;
  let nearest: ArcadeActor | undefined;
  let gap = T.shield.range;
  for (const other of m.actors) {
    if (!other.active || other.side === owner.side) continue;
    const away = len2(other.x - owner.x, other.y - owner.y);
    if (away < gap) { gap = away; nearest = other; }
  }
  return nearest;
}

const NO_OFFSET = { x: 0, y: 0 };

/** Where shielding moves the ball: across the body, to the side away from the opponent. */
export function shieldOffset(m: ArcadeMatch, owner: ArcadeActor): { x: number; y: number } {
  const threat = shieldFrom(m, owner);
  if (!threat) return NO_OFFSET;
  const dx = owner.x - threat.x, dy = owner.y - threat.y, gap = len2(dx, dy) || 1;
  const across = (-owner.facingY * dx + owner.facingX * dy) / gap;
  return { x: -owner.facingY * across * T.shield.offset, y: owner.facingX * across * T.shield.offset };
}

/** Returns whether a new touch was made. Ball velocity evolves freely between these contacts. */
export function directDribbleTouch(m: ArcadeMatch, owner: ArcadeActor, speed: number, close: boolean, reach: number): boolean {
  const ball = m.ball;
  if (ball.controlledTouch < 0.085 || ball.z > 0.32) return false;
  const control = m.stat(owner, 'dribbling') / 100;
  const space = clamp((m.closestOpponent(owner) - 1.2) / 4, 0, 1);
  const sprintShare = close ? 0 : clamp((speed - 4.6) / 3, 0, 1);
  const interval = close ? 0.135 - control * 0.015
    : 0.202 - control * 0.04 - (1 - space) * 0.025 + sprintShare * space * T.dribble.sprintInterval;
  const remaining = interval - ball.controlledTouch;
  const dx = ball.x - owner.x, dy = ball.y - owner.y;
  const early = remaining > 0 && len2(dx + (ball.vx - owner.vx) * remaining, dy + (ball.vy - owner.vy) * remaining) > reach - 0.27;
  if (remaining > 0 && !early) return false;

  // The hips begin to turn before the run changes direction. Use both facing and momentum to place the next touch.
  const motion = Math.min(0.42, speed * 0.085);
  const tx = owner.facingX * (1 - motion) + (speed > 0 ? owner.vx / speed * motion : 0);
  const ty = owner.facingY * (1 - motion) + (speed > 0 ? owner.vy / speed * motion : 0);
  const directionLength = len2(tx, ty) || 1;
  const lead = close ? 0.29 : early ? 0.42 : 0.40 + space * 0.13 + sprintShare * (0.16 + space * T.dribble.sprintLead);
  const foot = controlFoot(m, owner);
  const side = foot === 'right' ? 0.095 : -0.095;
  const cover = shieldOffset(m, owner);
  const targetX = tx / directionLength * lead - owner.facingY * side + cover.x;
  const targetY = ty / directionLength * lead + owner.facingX * side + cover.y;
  const correction = accelerateTowards(ball.vx, ball.vy,
    owner.vx + (targetX - dx) / interval, owner.vy + (targetY - dy) / interval, close ? 5.8 : 7 + control * 2);
  ball.vx = correction.x;
  ball.vy = correction.y;
  ball.vz = speed > 1 ? 0.08 + sprintShare * 0.16 : 0;
  owner.contact = { tick: m.tick, x: ball.x, y: ball.y, z: ball.z, kind: 'foot', foot, dribble: true };
  return true;
}
