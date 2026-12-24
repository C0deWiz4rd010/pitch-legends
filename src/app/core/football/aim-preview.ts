import { BALL_RADIUS, ballAtX, integrateBall } from './ball-physics';
import { CURL_DEADZONE, choosePass, crossLaunch, overrun, passKind, passLaunch } from './actions/pass';
import { shotFor } from './actions/kick';
import { holdsBall } from './actions/release';
import { shotLaunch, shotPlan } from './actions/shot';
import { ArcadeActor, FIELD_WIDTH, GOAL_HEIGHT, GOAL_WIDTH, MATCH_TICK, len2 } from './match-types';
import { MATCH_TUNING as T } from './tuning';
import { HK } from '../rpg/effects';
import type { ArcadeMatch } from '../services/arcade-match';

/** Pitch coordinates (x, y, height) of a predicted flight, three numbers per point. */
export interface FlightPath { points: Float32Array; count: number; /** The last point is where the ball comes down. */ landing: boolean }
/** The receiver of the pass that would leave now. `over` is how many metres it would run past him. */
export interface PassPreview { actor: ArcadeActor; charging: boolean; over: number }
/** The ground between the ball and two points of the goal line, which about four in five of these shots pass. */
export interface ShotCone {
  x: number; y: number;
  goalX: number; left: number; right: number;
  /** How much of the way to the goal is shown, by the assist level. */
  share: number;
  /** Chance that a shot from this stance is on target, 0 to 1. */
  onTarget: number;
  /** Width of the stance alone: 1 is the ideal strike. */
  stance: number;
}
export interface FlightLanding { x: number; y: number; seconds: number }

const MAX_POINTS = 72;
const TICKS_PER_POINT = 2;
/** How much of the flight each assist level shows: all of it with the landing spot, half, or only the launch. */
const SHARE = { assisted: 1, balanced: 0.5, manual: 0.2 } as const;

const path: FlightPath = { points: new Float32Array(MAX_POINTS * 3), count: 0, landing: false };
const scratch = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, topspin: 0 };
const landing: FlightLanding = { x: 0, y: 0, seconds: 0 };
let landingTick = -1, landingMatch: ArcadeMatch | null = null, landingValid = false;

/** One tick of the predicted flight; true when the ball touches the grass in it, also when it is already on its way up again. */
function flyTick(wet: boolean): boolean {
  let touched = false;
  for (let half = 0; half < 2; half++) {
    const falling = scratch.vz < 0;
    integrateBall(scratch, MATCH_TICK / 2, wet);
    touched ||= scratch.z <= BALL_RADIUS + 0.02 || (falling && scratch.vz > 0);
  }
  return touched;
}

/** The man on the ball under the player's control, while the game is running and nothing has been struck yet. */
function aimingActor(m: ArcadeMatch): ArcadeActor | null {
  if (m.config.controllerMode !== 'human' || m.football.pendingKick) return null;
  if (m.rule.phase !== 'playing' && m.rule.phase !== 'advantage') return null;
  return m.actors.find((candidate) => candidate.player.id === m.selectedPlayerId && candidate.active) ?? null;
}

/** The receiver the engine keeps for this pass: the very same choice the kick will use. */
export function passPreview(m: ArcadeMatch): PassPreview | null {
  const shown = m.football.passTarget, passer = shown ? aimingActor(m) : null;
  if (!shown || !passer || m.config.assist === 'manual') return null;
  const actor = m.actors.find((mate) => mate.active && mate.player.id === shown.id);
  if (!actor) return null;
  let over = 0;
  if (shown.charging) {
    const waiting = m.football.queuedAction, power = waiting?.targetId === shown.id && !m.actionHeld[shown.kind] ? waiting.power : m.charge(m.actionHeld[shown.kind], 0.8);
    const { cross, through, lob, sharp, plan, release } = choosePass(m, passer, shown.kind, power, shown.aimX, shown.aimY, shown.sharp, shown.chip);
    if (release) over = release.over;
    else if (!cross && plan) over = overrun(m, passer, passKind(through, lob, sharp), plan.length, power);
  }
  return { actor, charging: shown.charging, over };
}

/** Share of the way to the goal the cone is drawn; nothing in manual, where the player reads his stance himself. */
const CONE_SHARE = { assisted: 1, balanced: 0.5, manual: 0 } as const;
/** Four in five values of a normal distribution lie within this many standard deviations. */
const FOUR_IN_FIVE = 1.28;

/** Share of a normal distribution below a value. */
function below(value: number, mean: number, sigma: number): number {
  const x = (value - mean) / Math.max(1e-6, sigma) * 0.7071, t = 1 / (1 + 0.47047 * Math.abs(x));
  const tail = (0.3480242 * t - 0.0958798 * t * t + 0.7478556 * t * t * t) * Math.exp(-x * x) / 2;
  return x < 0 ? tail : 1 - tail;
}

/** The scatter of the shot being charged, from the plan the shot itself uses. */
export function shotCone(m: ArcadeMatch): ShotCone | null {
  if (m.actionHeld.shoot <= 0) return null;
  const share = CONE_SHARE[m.config.assist], actor = share ? aimingActor(m) : null;
  if (!actor || m.ball.ownerId !== actor.player.id) return null;
  const input = m.previousInput;
  const { kick } = shotFor({ power: m.charge(m.actionHeld.shoot, 0.9), aimX: m.attackDirection(actor.side), aimY: input.aimY, chip: input.lob, finesse: input.skill, low: m.actionHeld.shoot < 0.14 });
  const plan = shotPlan(m, actor, kick);
  const { vx, vy, vz, spin } = shotLaunch(m, plan, kick, plan.targetY, plan.lift);
  Object.assign(scratch, { x: m.ball.x, y: m.ball.y, z: Math.max(BALL_RADIUS, m.ball.z), vx, vy, vz, spin, topspin: plan.topspin });
  const mean = ballAtX(scratch, plan.goalX, m.config.weather !== 'clear', 3);
  const centre = mean?.y ?? plan.targetY, spread = plan.sigma * FOUR_IN_FIVE, post = GOAL_WIDTH / 2 - BALL_RADIUS;
  const wide = below(FIELD_WIDTH / 2 + post, centre, plan.sigma) - below(FIELD_WIDTH / 2 - post, centre, plan.sigma);
  const high = below(GOAL_HEIGHT - BALL_RADIUS, mean?.z ?? 0, plan.heightSigma);
  return { x: m.ball.x, y: m.ball.y, goalX: plan.goalX, left: centre - spread, right: centre + spread, share, onTarget: wide * high, stance: plan.setup?.total ?? 1 };
}

/**
 * The flight a lob or cross would take if the button were released now, without the execution error. It reads the state
 * and never writes it or draws a random number, so showing it cannot change the match.
 */
export function aimPreview(m: ArcadeMatch): FlightPath | null {
  const actor = aimingActor(m), hands = !!actor && holdsBall(m, actor), held = m.actionHeld;
  if (held.lob <= 0 && !(hands && (held.pass > 0 || held.through > 0))) return null;
  if (!actor || m.ball.ownerId !== actor.player.id) return null;
  const input = m.previousInput;
  const direction = m.currentAttackDirection;
  const aimX = (Math.abs(input.aimX) + Math.abs(input.aimY) > 0.1 ? input.aimX : 1) * direction;
  const aimY = input.aimY;
  // With the through button held as well it becomes a lofted through ball.
  const button = held.through > 0 ? 'through' : held.lob > 0 ? 'lob' : 'pass';
  const power = m.charge(m.actionHeld[button], 0.8);
  const curl = Math.abs(input.curl) > CURL_DEADZONE ? Math.max(-1, Math.min(1, input.curl)) * direction : 0;
  let dx: number, dy: number, length: number, speed: number, vz: number, spin: number, topspin: number;
  const { cross, through, target, plan, release } = choosePass(m, actor, button, power, aimX, aimY, false, true);
  let from = { x: m.ball.x, y: m.ball.y, z: m.ball.z };
  if (release) {
    // He turns to his man first: the ball leaves in front of him, at the height of the hand or the boot.
    ({ dx, dy, length, speed, vz } = release);
    from = { x: actor.x + dx / length * 0.35, y: actor.y + dy / length * 0.35, z: release.height };
    spin = 0;
    topspin = release.kind === 'punt' ? -1 : 0;
  } else if (cross && target) {
    ({ dx, dy, length, speed, vz } = crossLaunch(m.ball, target, through, power));
    const inward = Math.sign(m.attackDirection(actor.side) * (m.pitch.width / 2 - actor.y)) || 1;
    spin = m.hook(actor, HK.curve, 3 * (curl || inward));
    topspin = 0;
  } else {
    ({ dx, dy, length } = plan!);
    ({ speed, vz } = passLaunch(m, actor, plan!, through, true, power, false));
    spin = curl * T.pass.curlLob;
    topspin = -2;
  }
  scratch.x = from.x; scratch.y = from.y; scratch.z = Math.max(BALL_RADIUS, from.z);
  scratch.vx = dx / length * speed; scratch.vy = dy / length * speed; scratch.vz = vz;
  scratch.spin = spin; scratch.topspin = topspin;
  const wet = m.config.weather !== 'clear';
  let count = 0, landed = false;
  const points = path.points;
  points[0] = scratch.x; points[1] = scratch.y; points[2] = scratch.z; count = 1;
  for (let tick = 1; count < MAX_POINTS && !landed; tick++) {
    const touched = flyTick(wet) && tick > 6;
    // Rolled out it is on the grass all the way: the line ends where it is meant to go.
    landed = release?.kind === 'roll' ? len2(scratch.x - from.x, scratch.y - from.y) >= length || len2(scratch.vx, scratch.vy) < 1 : touched;
    if (tick % TICKS_PER_POINT === 0 || landed) {
      points[count * 3] = scratch.x; points[count * 3 + 1] = scratch.y; points[count * 3 + 2] = scratch.z;
      count++;
    }
  }
  const share = SHARE[m.config.assist];
  path.count = Math.max(2, Math.ceil(count * share));
  path.landing = landed && share === 1;
  return path;
}

/** Where a ball in the air comes down, worked out once per tick. */
export function flightLanding(m: ArcadeMatch): FlightLanding | null {
  if (landingMatch === m && landingTick === m.tick) return landingValid ? landing : null;
  landingMatch = m; landingTick = m.tick; landingValid = false;
  const ball = m.ball;
  if (ball.ownerId || (ball.z < 1 && ball.vz < 3)) return null;
  scratch.x = ball.x; scratch.y = ball.y; scratch.z = ball.z;
  scratch.vx = ball.vx; scratch.vy = ball.vy; scratch.vz = ball.vz;
  scratch.spin = ball.spin; scratch.topspin = ball.topspin;
  const wet = m.config.weather !== 'clear';
  for (let tick = 1; tick <= 240; tick++) {
    if (flyTick(wet)) {
      landing.x = scratch.x; landing.y = scratch.y; landing.seconds = tick * MATCH_TICK;
      landingValid = true;
      return landing;
    }
  }
  return null;
}
