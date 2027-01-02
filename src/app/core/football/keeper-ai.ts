import type { PlayerActionState } from '../../models/match.model';
import { clamp } from '../util';
import { MATCH_TUNING as T } from './tuning';
import { ArcadeActor, ArcadeBall, FIELD_LENGTH, FIELD_WIDTH, GOAL_WIDTH, PITCH, distance } from './match-types';
import { ballAtX } from './ball-physics';

export interface KeeperIntent { action: PlayerActionState; x: number; y: number; }

/**
 * How far he comes out to a man who is through (m). Whoever runs at goal or is near is met far out, the ball will be there in a moment. A man who
 * stands or strolls further away can shoot at any time: against him he stays where he sees the ball long enough. `closing` is the pace of the
 * carrier towards goal (m/s).
 */
export function oneOnOneDepth(ballDepth: number, closing: number): number {
  const k = T.keeper, away = ballDepth / (FIELD_LENGTH / 105), full = PITCH.id === 'small' ? clamp(ballDepth * T.cage.meet, T.cage.meetLeast, 9) : clamp(ballDepth * k.oneOnOneDepth, 2.5, 9);
  const near = clamp((k.waitFrom - away) / (k.waitFrom - k.meetFrom), 0, 1), running = clamp((closing - k.strollPace) / (k.runPace - k.strollPace), 0, 1);
  const depth = full + (Math.min(full, k.waitDepth) - full) * (1 - near) * (1 - running);
  // A man who comes along the goal line would otherwise walk in behind his back.
  return Math.min(depth, Math.max(0.6, ballDepth - 0.4));
}

/** Angle play between the posts, or sweeping a loose ball close to goal. `closing`: the pace towards goal of a carrier he is alone against. */
export function keeperPositionIntent(keeper: ArcadeActor, ball: ArcadeBall, ballOwned: boolean, direction: 1 | -1, oneOnOne = false, wet = false, closing = Infinity): KeeperIntent {
  const goalX = direction > 0 ? 0 : FIELD_LENGTH;
  const ballDepth = Math.abs(ball.x - goalX);
  const sweeper = !ballOwned && ballDepth < 15 && distance(keeper, ball) < 9 && ball.z < 1.3;
  if (sweeper) return { action: 'keeper-rush', x: ball.x + ball.vx * 0.15, y: ball.y + ball.vy * 0.15 };
  // Alone against the carrier he comes well off his line to narrow the angle, but never past the ball.
  const depth = oneOnOne ? oneOnOneDepth(ballDepth, closing) : clamp(ballDepth * 0.11, 1.1, 5);
  const x = goalX + direction * depth;
  // A carrier who runs at the goal is no shot: for him the angle counts, not where his next touches go.
  const incoming = !ballOwned && ball.vx * direction < -3;
  const crossing = incoming && Math.abs(ball.spin) > 0.25 ? ballAtX(ball, x, wet, 0.75) : null;
  const centre = FIELD_WIDTH / 2, reach = GOAL_WIDTH / 2 + 1.04;
  const angleY = centre + (ball.y - centre) * depth / Math.max(depth, ballDepth);
  const flight = incoming ? clamp((x - ball.x) / ball.vx, 0, 0.75) : 0;
  const projectedY = ball.y + ball.vy * flight;
  const correction = crossing ? clamp(crossing.y - projectedY, -0.5, 0.5) : 0;
  return { action: 'keeper-ready', x, y: clamp(incoming ? projectedY + correction : angleY, centre - reach, centre + reach) };
}

/** Pace of his dive, how far his hands get standing, and what the body covers within `seconds` of the push. */
export function divePace(skill: number): number { return T.keeper.divePace + skill * T.keeper.divePacePerSkill; }
function handSpan(skill: number): number { return T.keeper.reach + skill * T.keeper.reachPerSkill; }
function diveWay(skill: number, seconds: number, height: number): number {
  const push = T.keeper.pushTicks / 60;
  return divePace(skill) * clamp(seconds - push / 2, 0, airTicks(height) / 60);
}

/** The upper corner is further away than the lower one: part of the stretch goes upwards. */
export function diveHighCost(height: number): number { return Math.max(0, height - 1.3) * T.keeper.diveHigh; }

/** Ticks he hangs in the air: the higher he has to go, the longer. */
export function airTicks(height: number): number {
  return Math.round(T.keeper.airTicks + T.keeper.airPerMetre * clamp(height - 0.3, 0, 1.7));
}

export interface KeeperDive { x: number; y: number; z: number; /** Seconds until the ball is there. */ flight: number; /** Whether his hands can get to it at all. */ reachable: boolean }

/**
 * The dive a shot asks for right now, or null as long as standing, leaning over or waiting is better. What he covers is the push in the time
 * that is left. `wait` is how long he still needs to react (s). The hardest dive goes off at once, an easier one when the ball asks for it.
 */
export function keeperDive(keeper: ArcadeActor, ball: ArcadeBall, skill: number, wet: boolean, wait = 0): KeeperDive | null {
  if (Math.abs(ball.vx) <= 8) return null;
  const crossing = ballAtX(ball, keeper.x, wet, T.keeper.diveHorizon);
  if (!crossing || crossing.time <= 0.02 || crossing.z > 2.6) return null;
  const lateral = Math.abs(crossing.y - keeper.y), z = clamp(crossing.z, 0.15, 2.3);
  if (lateral <= T.keeper.diveFrom) return null;
  const beyond = lateral - handSpan(skill) - T.keeper.stretch * 0.7 + diveHighCost(z);
  const needed = Math.max(0, beyond) / divePace(skill) + T.keeper.pushTicks / 60;
  if (crossing.time - wait > needed + 0.07) return null;
  const reachable = beyond <= diveWay(skill, crossing.time - wait, z);
  return { x: keeper.x, y: crossing.y, z, flight: crossing.time, reachable };
}
