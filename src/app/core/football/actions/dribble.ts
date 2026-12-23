import { clamp } from '../../util';
import { actionIsPlaying } from '../action-timing';
import { ArcadeActor, FIELD_LENGTH, len2 } from '../match-types';
import { accelerateTowards } from '../movement';
import type { ArcadeMatch } from '../../services/arcade-match';
import { ARCADE_MATCH_TUNING, MATCH_TUNING as T } from '../tuning';
import type { MatchCommand } from '../../../models/match.model';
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

/** The velocity the player asks for with the stick, when that is slower than a sprint: then the ball has to come in with him. Null at a sprint. */
export function gatherVelocity(m: ArcadeMatch, owner: ArcadeActor, input: MatchCommand): { x: number; y: number } | null {
  const stick = Math.min(1, len2(input.moveX, input.moveY));
  if (input.sprint && !input.jockey && stick > 0.1) return null;
  // A ball knocked on on purpose, or one that got away at the first touch, is not called back.
  if ((owner.action === 'knock-on' || owner.action === 'receive') && actionIsPlaying(owner.action, owner.actionStartedTick, m.tick)) return null;
  const pace = stick > 0.1 ? m.maxSpeed(owner, false) * (input.jockey ? T.dribble.closeSpeed : 1) : 0;
  return { x: input.moveX * m.currentAttackDirection * pace, y: input.moveY * pace };
}

/**
 * A carrier who slows down out of a sprint takes the last steps up to his ball, which is still running ahead of him, before he stands.
 * What this adds to the stick, as a share of his jogging pace.
 */
export function stepAfterBall(m: ArcadeMatch, owner: ArcadeActor): { x: number; y: number } {
  const dx = m.ball.x - owner.x, dy = m.ball.y - owner.y, gap = len2(dx, dy);
  const share = clamp((gap - T.dribble.gatherFrom) * T.dribble.gatherStep, 0, 1);
  return share > 0 ? { x: dx / gap * share, y: dy / gap * share } : NO_OFFSET;
}

/** In front of goal a player who is not sprinting lays the ball beside his better foot, where it can be hit; a trick to the side is made for that. */
function laysReady(m: ArcadeMatch, owner: ArcadeActor, speed: number): boolean {
  if (owner.skillCooldown <= 0 && speed > T.dribble.readyPace) return false;
  const direction = m.attackDirection(owner.side), depth = direction > 0 ? FIELD_LENGTH - owner.x : owner.x;
  return depth < T.dribble.readyRange * FIELD_LENGTH / 105 && owner.facingX * direction > 0.5 && !shieldFrom(m, owner);
}

/** Returns whether a new touch was made. Ball velocity evolves freely between these contacts. */
export function directDribbleTouch(m: ArcadeMatch, owner: ArcadeActor, speed: number, close: boolean, reach: number, wanted: { x: number; y: number } | null = null): boolean {
  const ball = m.ball;
  if (ball.controlledTouch < 0.085 || ball.z > 0.32) return false;
  const control = m.stat(owner, 'dribbling') / 100;
  const space = clamp((m.closestOpponent(owner) - 1.2) / 4, 0, 1);
  const sprintShare = close ? 0 : clamp((speed - 4.6) / 3, 0, 1);
  const interval = close ? 0.135 - control * 0.015
    : 0.202 - control * 0.04 - (1 - space) * 0.025 + sprintShare * space * T.dribble.sprintInterval;
  const remaining = interval - ball.controlledTouch;
  const dx = ball.x - owner.x, dy = ball.y - owner.y;
  // Slowing down: the ball that was pushed ahead for the sprint is pulled in as soon as the foot gets to it.
  const gap = len2(dx, dy), gather = !!wanted && gap > T.dribble.gatherFrom;
  if (gather && gap > T.dribble.gatherReach) return false;
  const early = remaining > 0 && (gather || len2(dx + (ball.vx - owner.vx) * remaining, dy + (ball.vy - owner.vy) * remaining) > reach - 0.27);
  if (remaining > 0 && !early) return false;

  // The hips begin to turn before the run changes direction. Use both facing and momentum to place the next touch.
  const motion = Math.min(0.42, speed * 0.085);
  const tx = owner.facingX * (1 - motion) + (speed > 0 ? owner.vx / speed * motion : 0);
  const ty = owner.facingY * (1 - motion) + (speed > 0 ? owner.vy / speed * motion : 0);
  const directionLength = len2(tx, ty) || 1;
  const ready = !!wanted && laysReady(m, owner, speed);
  const lead = ready ? T.dribble.readyLead : close ? 0.29 : early ? 0.42 : 0.40 + space * 0.13 + sprintShare * (0.16 + space * T.dribble.sprintLead);
  const foot = ready && owner.player.foot !== 'Both' ? owner.player.foot === 'Left' ? 'left' : 'right' : controlFoot(m, owner);
  const side = (foot === 'right' ? 1 : -1) * (ready ? T.dribble.readySide : 0.095);
  const cover = shieldOffset(m, owner);
  const targetX = tx / directionLength * lead - owner.facingY * side + cover.x;
  const targetY = ty / directionLength * lead + owner.facingX * side + cover.y;
  // Where he will be at the next touch: half of what he brakes until then is already counted.
  const slower = gather ? accelerateTowards(owner.vx, owner.vy, wanted.x, wanted.y, ARCADE_MATCH_TUNING.braking * interval) : { x: owner.vx, y: owner.vy };
  const runX = (owner.vx + slower.x) / 2, runY = (owner.vy + slower.y) / 2;
  const correction = accelerateTowards(ball.vx, ball.vy,
    runX + (targetX - dx) / interval, runY + (targetY - dy) / interval, gather ? T.dribble.gatherForce : close ? 5.8 : 7 + control * 2);
  ball.vx = correction.x;
  ball.vy = correction.y;
  ball.vz = speed > 1 ? 0.08 + sprintShare * 0.16 : 0;
  owner.contact = { tick: m.tick, x: ball.x, y: ball.y, z: ball.z, kind: 'foot', foot, dribble: true };
  return true;
}
