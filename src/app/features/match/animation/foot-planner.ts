import * as THREE from 'three';
import type { ProceduralFootballer } from '../three-player.factory';
import { ANKLE_HEIGHT, aimFoot } from './keyed-clip';
import { contactLengthFor, frac, strideOf } from './locomotion';
import { hurtLeg, PoseContext, Side } from './pose-context';
import { FOOT_OF, hypot, SHIN_OF, THIGH_OF } from './pose-math';

/**
 * Where the boots are on the turf. Each foot is either planted (its place on the pitch does not move, whatever the body does,
 * and the boot only rolls over heel and toes) or on its way from the place it left to the place where the body will need it.
 *
 * Everything is kept in pitch space, so running, sidestepping, cutting and turning on the spot are the same thing: the body
 * moves, and the feet step after it. The rhythm comes from the gait clock; a foot that gets out of reach leaves early.
 */

/** Pivots of the rolling boot, ahead of the ankle: ball of the toes and heel. */
const TOE = 0.17, HEEL = -0.07;
/** Share of the swing at which the boot is highest. */
const PEAK = 0.42;
/** The most a boot may still move in the frame in which it comes down; what is missing it lands beside its place. */
const LANDING_SKID = 0.004;
/** What a limp adds to it: the hurt leg is dragged and comes down flat. */
const LIMPING_SKID = 0.016;
const SWING_SECONDS = 0.48, STEP_SECONDS = 0.3;
const SIDES: readonly Side[] = ['left', 'right'];
export const GAIT_ACTIONS: ReadonlySet<string> = new Set(['jog', 'sprint', 'carry', 'press', 'support-press', 'jockey', 'keeper-rush']);
/** Here the legs are entirely those of the gait, solved after the cross-fade. */
export const LEG_ACTIONS: ReadonlySet<string> = new Set(['idle', 'formation', 'keeper-ready', ...GAIT_ACTIONS]);

export interface Foot {
  planted: boolean;
  /** May leave the turf at the next lift-off of its phase; false while it waits for its first landing after a start. */
  armed: boolean;
  /** On the pitch: place of the ankle (planted: over the flat boot) and direction of the toes. */
  x: number; y: number; yaw: number;
  /** How far the boot has turned on its studs since it landed. */
  twist: number;
  /** Swinging: how far, 0 to 1, over which share of the cycle, and the pose it left the turf in. */
  s: number; span: number; fromHeight: number; fromPitch: number;
  /** A small step on the spot rather than a stride. */
  small: boolean;
  /** On the pitch: where the ankle and the toes were shown last. */
  shownX: number; shownY: number; shownYaw: number;
  /** Share of the ball in where the boot is just now. */
  touching: number;
  /** The longest the swing may take, in seconds. */
  time: number;
  /** Taken over exactly as another action has left it: its leg need not fade over. */
  adopted: boolean;
  /** Result in figure space: ankle (height above a flat boot), pitch toes down, yaw toes to his left. */
  outX: number; outHeight: number; outZ: number; outPitch: number; outYaw: number;
}

export interface Plan {
  feet: [Foot, Foot];
  tick: number; stateX: number; stateY: number; distance: number;
  /** Way run on the spot (the studio, menus): there the place in the state stands still. */
  shiftX: number; shiftY: number;
  facing: number; turnRate: number;
  vx: number; vy: number;
  /** Eased velocity and acceleration on the pitch. */
  flowX: number; flowY: number; pushX: number; pushY: number;
  /** Direction of travel against the look, positive to his left; kept while he stands. */
  course: number;
  /** Hips turned into the run, positive to his left. */
  hipTurn: number;
  cycle: number; stride: number; duty: number; offset: number;
  moving: boolean; still: number;
  /** 0 standing with the feet side by side, 1 in his stride; eased. */
  gait: number;
  /** Eased speed, and as a share of a sprint: a whistle stops the player in one tick, but not his arms and legs. */
  pace: number; run: number;
  /** Cycles the clock still has to catch up (or to wait) until it agrees with the feet again. */
  slip: number;
  /** Acceleration in figure space, eased, as a share of the hardest one: ahead and to his left. */
  ahead: number; left: number;
  /** 0 to 1: running through a tight curve, with short low steps and a boot on the turf most of the time. */
  tight: number;
  sink: number;
  /** Way of the body on the pitch since the last pose. */
  movedX: number; movedY: number;
  /** Match ticks since the last pose, below 0 for a fresh start. */
  ticks: number;
  /** 0 to 1: legs taken over from an action that posed them itself. */
  hold: number; lastAction: string;
  /** Shares of the kinds of movement, for the body above. */
  side: number; back: number; tired: number;
  /** Touches on a dribbled ball: tick of the last one, ticks between two, the foot whose turn it is, and how far it is on its way to the ball. */
  touch: number; interval: number; toucher: number; reach: number;
  /** Running from touch to touch: the steps keep the rhythm of the ball. */
  onBall: boolean;
  /** Tick of the last touch that the swinging boot has met by itself. */
  met: number;
}

const newFoot = (): Foot => ({ planted: true, armed: true, x: 0, y: 0, yaw: 0, twist: 0, s: 0, span: 0.6, fromHeight: 0, fromPitch: 0, small: false, shownX: 0, shownY: 0, shownYaw: 0, touching: 0, time: SWING_SECONDS, adopted: false, outX: 0, outHeight: 0, outZ: 0, outPitch: 0, outYaw: 0 });
const PLANS = new WeakMap<ProceduralFootballer, Plan>();
export function footPlan(model: ProceduralFootballer): Plan {
  let plan = PLANS.get(model);
  if (!plan) PLANS.set(model, plan = { feet: [newFoot(), newFoot()], tick: 0, stateX: 0, stateY: 0, distance: 0, shiftX: 0, shiftY: 0, facing: 0, turnRate: 0, vx: 0, vy: 0, flowX: 0, flowY: 0, pushX: 0, pushY: 0,
    course: 0, hipTurn: 0, cycle: 0, stride: 1.5, duty: 0.5, offset: 0.5, moving: false, still: 0, gait: 0, pace: 0, run: 0, slip: 0, ahead: 0, left: 0, tight: 0, sink: 0, movedX: 0, movedY: 0, ticks: -1, hold: 1, lastAction: '', side: 0, back: 0, tired: 0, touch: -999, interval: 16, toucher: -1, reach: 0, onBall: false, met: -999 });
  return plan;
}

const { clamp, lerp } = THREE.MathUtils;
const wrap = (angle: number) => angle > -Math.PI && angle <= Math.PI ? angle : Math.atan2(Math.sin(angle), Math.cos(angle));
const ease = (t: number) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
const between = (value: number, from: number, to: number) => ease((value - from) / (to - from));

/** Way of a swinging boot: speeds up over the first fifth, flies on evenly and slows down over the last, so that the knee need not whip. */
function glide(s: number): number {
  const u = clamp(s, 0, 1), end = Math.min(u, 1 - u), part = end < 0.2 ? end * end * 3.125 : (end - 0.1) * 1.25;
  return u < 0.5 ? part : 1 - part;
}

/** Pitch of a planted boot by where it is under the body: toes up while it is ahead, flat below him, heel up when he has passed. */
function rollFor(ahead: number, run: number): number {
  if (ahead > 0.12) return -0.3 * between(ahead, 0.12, 0.45) * (1 - 0.55 * run);
  return 0.95 * between(-ahead, 0.05, 0.66);
}

/** The ankle over a boot that rolls on its toes (pitch > 0) or its heel: how far it goes ahead and up. */
const ROLL = { ahead: 0, up: 0 };
function roll(pitch: number): typeof ROLL {
  const pivot = pitch > 0 ? TOE : HEEL, cos = Math.cos(pitch), sin = Math.sin(pitch);
  ROLL.ahead = pivot - pivot * cos + ANKLE_HEIGHT * sin;
  ROLL.up = ANKLE_HEIGHT * cos + pivot * sin - ANKLE_HEIGHT;
  return ROLL;
}

/** Place of a landing from the body at that moment, in the space of the hips (left, ahead along the course). */
const SPOT = { x: 0, y: 0, yaw: 0, ahead: 0 };

function landing(ctx: PoseContext, plan: Plan, index: number, seconds: number, bodyX: number, bodyY: number): typeof SPOT {
  const sign = index ? -1 : 1, scale = ctx.model.hipHeight / 0.95;
  // The hips will have turned on by the time he lands.
  const yaw = plan.facing + plan.hipTurn + clamp(plan.turnRate * seconds * 0.7, -0.9, 0.9);
  const jockey = ctx.action === 'jockey' ? 1 : 0;
  const gait = plan.gait, width = lerp(jockey ? 0.2 : 0.125, lerp(lerp(0.112, 0.07, plan.run), 0.2, Math.max(plan.side, jockey * 0.75)), gait) * scale;
  const toes = sign * lerp(0.17, lerp(0.06, 0.2, plan.side), gait);
  // Less than half of the stance lies ahead of the body, and against every push the foot goes out the other way.
  const reach = gait * plan.duty * plan.stride * lerp(0.44, 0.38, plan.run) / Math.max(0.3, plan.pace), against = gait * 0.3 / 15;
  // In a curve the outer foot goes out wide and carries him round, the inner one comes down under him.
  const aside = plan.left * (plan.left * sign > 0 ? 0.4 : 1);
  const pushX = (plan.ahead * ctx.state.facingX + aside * ctx.state.facingY) * 15, pushY = (plan.ahead * ctx.state.facingY - aside * ctx.state.facingX) * 15;
  // By then the curve has turned his way and taken the body along: straight on he would land beside it.
  const curve = gait * plan.tight * plan.left * 15 * seconds, turned = Math.min(1.2, Math.abs(curve) / Math.max(plan.pace, 1)) * Math.sign(curve), cos = Math.cos(turned), sin = Math.sin(turned);
  let outX = (plan.flowX * cos + plan.flowY * sin) * reach - pushX * against, outY = (plan.flowY * cos - plan.flowX * sin) * reach - pushY * against;
  const out = hypot(outX, outY), far = 0.5 * scale;
  if (out > far) { outX *= far / out; outY *= far / out; }
  bodyX += curve * seconds * 0.5 * ctx.state.facingY; bodyY -= curve * seconds * 0.5 * ctx.state.facingX;
  // Nobody stands with his feet in line; which one is ahead is his own habit.
  const stagger = (1 - gait) * ((ctx.model.recipe.seed % 3 - 1) * 0.045 * sign + (jockey ? sign * 0.07 : 0));
  const x = bodyX + plan.flowX * seconds + Math.cos(yaw) * sign * width + outX + Math.sin(yaw) * stagger;
  const y = bodyY + plan.flowY * seconds - Math.sin(yaw) * sign * width + outY + Math.cos(yaw) * stagger;
  SPOT.x = x; SPOT.y = y; SPOT.yaw = yaw + toes;
  SPOT.ahead = (x - bodyX - plan.flowX * seconds) * Math.sin(yaw) + (y - bodyY - plan.flowY * seconds) * Math.cos(yaw);
  return SPOT;
}

/** Seconds until a swinging foot lands (a little below 0 when it did so within this frame). */
function untilLanding(plan: Plan, foot: Foot): number {
  return (1 - foot.s) * Math.min(foot.span * plan.stride / Math.max(plan.pace, 0.01), foot.time);
}

function lift(foot: Foot, small: boolean, phase: number): void {
  // From exactly the place it was shown at; the body has moved on since.
  foot.planted = false; foot.armed = false; foot.s = 0; foot.small = small; foot.twist = 0; foot.time = small ? STEP_SECONDS : SWING_SECONDS; foot.adopted = false;
  foot.span = clamp(1 - phase, 0.34, 0.86);
  foot.x = foot.shownX; foot.y = foot.shownY; foot.yaw = foot.shownYaw;
  foot.fromHeight = foot.outHeight; foot.fromPitch = foot.outPitch;
}

function plant(foot: Foot, x: number, y: number, yaw: number): void {
  foot.planted = true; foot.x = x; foot.y = y; foot.yaw = yaw; foot.twist = 0; foot.s = 0;
}

/** From nothing: the feet as they are in the middle of a steady run at this phase, or side by side. */
function restart(ctx: PoseContext, plan: Plan): void {
  const { state } = ctx;
  plan.shiftX = plan.shiftY = 0;
  plan.vx = plan.flowX = state.vx; plan.vy = plan.flowY = state.vy;
  plan.pushX = plan.pushY = plan.ahead = plan.left = 0; plan.turnRate = 0; plan.tight = 0; plan.sink = 0; plan.movedX = plan.movedY = 0; plan.ticks = -1; plan.hold = 1; plan.still = 0; plan.touch = -999; plan.toucher = -1; plan.reach = 0; plan.onBall = false; plan.met = -999;
  plan.facing = ctx.facing; plan.moving = ctx.speed > 0.35; plan.gait = plan.moving ? 1 : 0; plan.pace = ctx.speed; plan.run = ctx.run; plan.slip = 0; plan.cycle = ctx.cycle; plan.lastAction = ctx.action;
  plan.course = Math.atan2(ctx.sideVelocity, ctx.forwardVelocity); plan.hipTurn = hipTurnFor(ctx, plan.course);
  shape(ctx, plan, 1);
  for (let i = 0; i < 2; i++) {
    const foot = plan.feet[i], t = frac(plan.cycle + (i ? plan.offset : 0));
    foot.armed = true; foot.small = false; foot.time = SWING_SECONDS; foot.adopted = false; foot.twist = 0;
    const spot = landing(ctx, plan, i, 0, state.x, state.y);
    if (!plan.moving) { plant(foot, spot.x, spot.y, spot.yaw); continue; }
    const back = t * plan.stride / ctx.speed;
    if (t < plan.duty) { plant(foot, spot.x - state.vx * back, spot.y - state.vy * back, spot.yaw); continue; }
    // In the air: where it left the turf, rolled over the toes.
    const pitch = rollFor(spot.ahead - plan.duty * plan.stride * Math.cos(plan.course - plan.hipTurn), plan.run), rolled = roll(pitch);
    foot.planted = false; foot.span = 1 - plan.duty; foot.s = (t - plan.duty) / foot.span;
    const fromX = spot.x - state.vx * back + Math.sin(spot.yaw) * rolled.ahead, fromY = spot.y - state.vy * back + Math.cos(spot.yaw) * rolled.ahead;
    foot.fromHeight = rolled.up; foot.fromPitch = pitch; foot.yaw = spot.yaw;
    const next = landing(ctx, plan, i, untilLanding(plan, foot), state.x, state.y), ahead = roll(rollFor(next.ahead, plan.run)).ahead, go = glide(foot.s);
    foot.x = lerp(fromX, next.x + Math.sin(next.yaw) * ahead, go); foot.y = lerp(fromY, next.y + Math.cos(next.yaw) * ahead, go);
  }
}

/** Running sideways or backwards at speed the hips go with the run and only the shoulders keep looking. */
function hipTurnFor(ctx: PoseContext, course: number): number {
  const off = Math.abs(course), into = off < 1.85 ? clamp(course, -1.15, 1.15) : clamp(wrap(course + Math.PI), -0.7, 0.7);
  const share = off < 1.85 ? between(ctx.speed, 1.6, 3.6) : 0.6 * between(ctx.speed, 1.6, 3.6);
  return into * share * (ctx.action === 'jockey' ? 0.6 : 1);
}

/** Stride, stance and rhythm for the way he moves now. */
function shape(ctx: PoseContext, plan: Plan, follow: number): void {
  const angle = plan.course - plan.hipTurn;
  plan.side += (Math.abs(Math.sin(angle)) * Math.min(1, ctx.speed / 0.6) - plan.side) * follow;
  plan.back += (Math.max(0, -Math.cos(angle)) - plan.back) * follow;
  const scale = ctx.model.recipe.height / 1.82, close = ctx.action === 'carry' ? 0.9 : ctx.action === 'jockey' ? 0.8 : 1;
  plan.tight = between(Math.abs(plan.left), 0.35, 1) * between(plan.pace, 2.5, 5) * (1 - Math.max(plan.side, plan.back));
  plan.stride = strideOf(plan.pace, plan.side, plan.back) * scale * close * (1 - 0.07 * plan.tired) * (1 - 0.24 * plan.tight);
  // With the ball the steps are as long as the way from touch to touch, so that every step brings a boot to it.
  if (plan.onBall) plan.stride *= clamp(plan.interval / 30 * plan.pace / Math.max(plan.stride, 0.1), 0.62, 1.35);
  plan.duty = Math.min(0.62, contactLengthFor(plan.pace, plan.side, plan.back) * scale / plan.stride);
  // Sidesteps are not even: the leading foot reaches out, the other one closes up right behind it.
  const uneven = 0.5 + 0.19 * plan.side * Math.sign(Math.sin(angle)) * (1 - between(ctx.speed, 2.6, 4))
    // Limping he hurries off the bad leg: the good one lands early.
    + (hurtLeg(ctx.model) === 'left' ? 0.08 : -0.08) * ctx.limp;
  plan.offset += (uneven - plan.offset) * (follow < 1 ? follow * 0.5 : 1);
}

/** Moves the plan on to this frame. Runs once for every pose of the figure, whatever he does. */
export function advancePlan(ctx: PoseContext): Plan {
  const { state, speed, model } = ctx, plan = footPlan(model);
  plan.tired = between(82 - state.fitness, 0, 50);
  if (ctx.fresh || Math.abs(wrap(ctx.facing - plan.facing)) > 0.9 && ctx.elapsed > 0) {
    // A look that jumps by more than fifty degrees in one frame is a new situation, not a turn.
    restart(ctx, plan);
    remember(ctx, plan);
    place(ctx, plan);
    return plan;
  }
  plan.movedX = state.x - plan.stateX; plan.movedY = state.y - plan.stateY;
  const covered = Math.max(0, (state.animationDistance ?? 0) - plan.distance), moved = hypot(plan.movedX, plan.movedY);
  // Replays run slowly: what counts is the time in the match. In the studio the tick stands still, and in still pictures the clock as well.
  const ticks = ctx.tick - plan.tick, seconds = Math.min(0.12, ticks > 0 ? ticks / 60 : ctx.elapsed > 0 ? ctx.elapsed : speed > 0.3 && covered < 3 ? covered / speed : 0);
  if (covered > 1e-4 && covered < 3 && moved < covered * 0.2 && speed > 0.05) { plan.shiftX += state.vx / speed * covered; plan.shiftY += state.vy / speed * covered; }
  // Pushed by an opponent the counter runs double; only on the spot it is the only one.
  const way = moved > covered * 0.2 ? moved : covered < 3 ? covered : 0;
  plan.ticks = seconds * 60;
  if (seconds > 0) {
    const quick = 1 - Math.exp(-seconds / 0.045), calm = 1 - Math.exp(-seconds / 0.085);
    let ax = (state.vx - plan.vx) / seconds, ay = (state.vy - plan.vy) / seconds;
    const hard = hypot(ax, ay);
    if (hard > 18) { ax *= 18 / hard; ay *= 18 / hard; }
    plan.pushX += (ax - plan.pushX) * quick; plan.pushY += (ay - plan.pushY) * quick;
    plan.flowX += (state.vx - plan.flowX) * quick; plan.flowY += (state.vy - plan.flowY) * quick;
    plan.pace = hypot(plan.flowX, plan.flowY); plan.run = clamp(plan.pace / 7.8, 0, 1);
    const turn = wrap(ctx.facing - plan.facing) / seconds;
    plan.turnRate += (clamp(turn, -14, 14) - plan.turnRate) * quick;
    plan.ahead += ((plan.pushX * state.facingX + plan.pushY * state.facingY) / 15 - plan.ahead) * calm;
    plan.left += ((plan.pushX * state.facingY - plan.pushY * state.facingX) / 15 - plan.left) * calm;
    plan.facing = ctx.facing;
    if (speed > 0.25) plan.course = Math.atan2(ctx.sideVelocity, ctx.forwardVelocity);
    plan.hipTurn += (hipTurnFor(ctx, plan.course) - plan.hipTurn) * calm;
    shape(ctx, plan, calm);
    plan.gait += ((plan.moving ? 1 : 0) - plan.gait) * calm;
    step(ctx, plan, seconds, way);
    followBall(ctx, plan, way / Math.max(0.01, seconds * 60), seconds * 60);
  }
  remember(ctx, plan);
  place(ctx, plan);
  return plan;
}

function remember(ctx: PoseContext, plan: Plan): void {
  plan.tick = ctx.tick; plan.stateX = ctx.state.x; plan.stateY = ctx.state.y; plan.distance = ctx.state.animationDistance ?? 0;
  plan.vx = ctx.state.vx; plan.vy = ctx.state.vy;
}

function step(ctx: PoseContext, plan: Plan, seconds: number, way: number): void {
  const { state, speed, model } = ctx, bodyX = state.x + plan.shiftX, bodyY = state.y + plan.shiftY;
  if (!plan.moving && speed > 0.35) {
    plan.moving = true;
    // The first step belongs to the foot that lies behind, to a side to the one on that side.
    const course = plan.facing + plan.course, sideways = Math.abs(Math.sin(plan.course)) > 0.75 ? -1 : 1;
    const along = (foot: Foot) => (foot.x * Math.sin(course) + foot.y * Math.cos(course)) * sideways;
    const first = !plan.feet[0].planted ? 1 : !plan.feet[1].planted ? 0 : along(plan.feet[0]) < along(plan.feet[1]) - 1e-6 ? 0 : 1;
    plan.cycle = Math.floor(plan.cycle) + plan.duty + 0.001 + (first ? 1 - plan.offset : 0);
    plan.feet[first].armed = true; plan.feet[1 - first].armed = false;
  } else if (plan.moving && speed < 0.28) plan.moving = false;
  plan.still = speed < 0.3 ? plan.still + seconds : 0;

  // A foot in the air comes down even when the body stops under it.
  const inAir = !plan.feet[0].planted || !plan.feet[1].planted;
  const pace = Math.max(way / plan.stride, plan.moving && inAir ? seconds * 0.62 / SWING_SECONDS : 0);
  const quick = pace * (state.action === 'carry' ? 0.4 : 0.3), catching = plan.moving ? clamp(plan.slip, -quick, quick) : 0, turned = pace + catching;
  if (plan.moving) { plan.cycle += turned; plan.slip -= catching; }

  const reach = (model.thighLength + model.shinLength) / 0.835;
  for (let i = 0; i < 2; i++) {
    const foot = plan.feet[i], other = plan.feet[1 - i], t = frac(plan.cycle + (i ? plan.offset : 0));
    if (foot.planted) {
      const dx = foot.x - bodyX, dy = foot.y - bodyY, yaw = plan.facing + plan.hipTurn;
      const ahead = dx * Math.sin(yaw) + dy * Math.cos(yaw), left = (dx * Math.cos(yaw) - dy * Math.sin(yaw)) * (i ? -1 : 1);
      if (t < plan.duty) foot.armed = true;
      // The studs hold; only when the hip cannot turn any further the boot pivots on its toes.
      const off = wrap(foot.yaw - yaw - (i ? -1 : 1) * 0.12), over = off - clamp(off, -0.72, 0.72);
      if (over) {
        const toeX = foot.x + Math.sin(foot.yaw) * TOE, toeY = foot.y + Math.cos(foot.yaw) * TOE;
        foot.yaw -= over; foot.twist += Math.abs(over);
        foot.x = toeX - Math.sin(foot.yaw) * TOE; foot.y = toeY - Math.cos(foot.yaw) * TOE;
      }
      // Half a frame beforehand rather than half a frame late: at a sprint that is a hand's breadth.
      const early = way * 0.5, far = hypot(ahead > 0 ? ahead / 0.66 : (early - ahead) / 0.74, left > 0 ? left / 0.66 : left / lerp(0.3, 0.46, plan.tight)) / reach;
      const free = other.planted || speed > 1.6;
      if (plan.moving) {
        if ((foot.armed && t + turned * 0.5 >= plan.duty && t < 0.93 && free) || (far > 1 && (free || far > 1.25)) || (foot.twist > 0.75 && other.planted)) lift(foot, false, t);
      } else if (other.planted) {
        const spot = landing(ctx, plan, i, 0, bodyX, bodyY), gap = hypot(spot.x - foot.x, spot.y - foot.y), twisted = Math.abs(wrap(spot.yaw - foot.yaw));
        // The foot that lies worse goes first; once he is stepping he puts the other one right as well.
        const need = Math.max(gap / 0.15, twisted / 0.42, foot.twist / 0.3), limit = other.small && plan.still < 1.5 ? 0.4 : 1;
        if (need > limit) lift(foot, true, 0.5);
      }
    }
    if (!foot.planted) {
      const by = Math.min(seconds / 0.15, Math.max(seconds / foot.time, (plan.moving ? turned : way / plan.stride) / foot.span)), gone = glide(foot.s);
      foot.s += by;
      // It came down somewhere within this frame, where the body was then.
      const spot = landing(ctx, plan, i, untilLanding(plan, foot), bodyX, bodyY), down = rollFor(spot.ahead, plan.run), ahead = roll(down).ahead;
      foot.yaw += wrap(spot.yaw - foot.yaw) * Math.min(1, by / Math.max(by, 1 - foot.s + by) * 1.5);
      // Always the same share of the way that is left: when the body turns off, the foot bends its way instead of jumping to a new one.
      const share = foot.s >= 1 ? 1 : (glide(foot.s) - gone) / (1 - gone);
      let dx = (spot.x + Math.sin(foot.yaw) * ahead - foot.x) * share, dy = (spot.y + Math.cos(foot.yaw) * ahead - foot.y) * share;
      const jump = hypot(dx, dy), most = LANDING_SKID + LIMPING_SKID * ctx.limp + Math.max(0, 1 - foot.s) * 0.45;
      if (foot.s > 0.85 && jump > most) { dx *= most / jump; dy *= most / jump; }
      foot.x += dx; foot.y += dy;
      if (foot.s >= 1) {
        plant(foot, foot.x - Math.sin(foot.yaw) * ahead, foot.y - Math.cos(foot.yaw) * ahead, foot.yaw);
        foot.armed = t < plan.duty || foot.small;
        const late = t < 0.5 ? -t : 1 - t;
        if (Math.abs(late) > (plan.onBall ? 0.25 : 0.07)) plan.slip = clamp(late, -0.2, 0.2) * plan.gait;
      }
    }
  }
}

/** A touch in the middle of running, for which the gait has to find the foot: dribbling, or a ball he runs into. */
function legsTouch(ctx: PoseContext): boolean {
  const contact = ctx.state.contact;
  return !!contact && (!!contact.dribble || contact.kind === 'foot' && LEG_ACTIONS.has(ctx.action));
}

/** Share of the swing at which the instep passes the ball. */
const TOUCH_AT = 0.78;

/**
 * Running with the ball. The match says when it is touched, about every quarter of a second; the rhythm of the steps is eased so
 * that a leg is swinging through just then, and that boot goes to the ball beforehand instead of being pulled there by the contact.
 */
function followBall(ctx: PoseContext, plan: Plan, perTick: number, ticks: number): void {
  const { state, tick } = ctx, contact = state.contact;

  if (contact && legsTouch(ctx) && contact.tick !== plan.touch && tick >= contact.tick) {
    const gap = contact.tick - plan.touch;
    if (contact.dribble && gap > 6 && gap < 40) plan.interval = gap;
    plan.touch = contact.tick;
    const a = phaseLeft(plan, 0, 0), b = phaseLeft(plan, 1, 0), error = Math.abs(a) < Math.abs(b) ? a : b;
    if (plan.toucher < 0 || plan.feet[plan.toucher].planted) plan.toucher = error === a ? 0 : 1;
    if (plan.moving) plan.slip = clamp(plan.slip + error * 0.9, -0.25, 0.25);
  }
  const since = tick - plan.touch, until = plan.interval - since;
  plan.onBall = state.action === 'carry' && plan.moving && plan.pace > 2 && since < plan.interval + 5;
  let wanted = 0;
  if ((state.action === 'carry' || since < 9) && plan.moving && since < plan.interval + 5) {
    // Just touched: the foot lets go. Later on the one whose turn it is by then goes out to it.
    if (since > 6 && until < 8 && plan.reach < 0.02) plan.toucher = Math.abs(phaseLeft(plan, 0, Math.max(0, until) * perTick / plan.stride)) < Math.abs(phaseLeft(plan, 1, Math.max(0, until) * perTick / plan.stride)) ? 0 : 1;
    wanted = since < 9 ? 1 - ease((since - 1) / 7) : ease(1 - until / 7);
  }
  plan.reach += clamp(wanted - plan.reach, -0.3 * ticks, 0.3 * ticks);
}

/** Share of a cycle until this foot swings past the ball, seen `later` cycles from now; below 0 when it has just done so. */
function phaseLeft(plan: Plan, index: number, later: number): number {
  return frac(plan.duty + TOUCH_AT * (1 - plan.duty) - plan.cycle - later - (index ? plan.offset : 0) + 0.5) - 0.5;
}

/** The boot on its way to the ball: where the instep meets it, faded out before it has to be down again. */
function reachForBall(ctx: PoseContext, plan: Plan): boolean {
  const foot = plan.feet[plan.toucher], { state, lookAt } = ctx;
  if (!foot || foot.planted || plan.reach <= 0 || !lookAt || (lookAt.z ?? 0) > 0.35) return false;
  const dx = lookAt.x - state.x, dy = lookAt.y - state.y;
  let z = dx * state.facingX + dy * state.facingY - 0.31, x = dx * state.facingY - dy * state.facingX;
  const far = hypot(x, z);
  if (z < 0.05 || far > 1.1) return false;
  // In full stride the leg goes all the way out; pottering along he only nudges it.
  const long = lerp(0.46, 0.58, between(plan.pace, 2, 5));
  if (far > long) { x *= long / far; z *= long / far; }
  const weight = plan.reach * ease((foot.s - 0.2) / 0.52) * (1 - ease((foot.s - TOUCH_AT - 0.06) / 0.16));
  foot.touching = weight; foot.outX = lerp(foot.outX, x, weight); foot.outZ = lerp(foot.outZ, z, weight); foot.outHeight = lerp(foot.outHeight, 0.035, weight); foot.outPitch = lerp(foot.outPitch, 0, weight);
  return weight > 0.5;
}

/** The feet of the plan as places in the space of the figure. */
export function place(ctx: PoseContext, plan: Plan): void {
  const { state } = ctx, { pace, run } = plan, bodyX = state.x + plan.shiftX, bodyY = state.y + plan.shiftY, scale = ctx.model.hipHeight / 0.95;
  for (let i = 0; i < 2; i++) {
    const foot = plan.feet[i];
    let x: number, y: number, height: number, pitch: number, yaw: number;
    const hips = plan.facing + plan.hipTurn;
    if (foot.planted) {
      const ahead = (foot.x - bodyX) * Math.sin(hips) + (foot.y - bodyY) * Math.cos(hips);
      yaw = foot.yaw; pitch = Math.max(rollFor(ahead, run), Math.min(0.3, foot.twist * 0.6));
      const rolled = roll(pitch);
      x = foot.x + Math.sin(yaw) * rolled.ahead; y = foot.y + Math.cos(yaw) * rolled.ahead; height = rolled.up;
    } else {
      const s = foot.s, spot = landing(ctx, plan, i, untilLanding(plan, foot), bodyX, bodyY), down = rollFor(spot.ahead, run), rolled = roll(down);
      const forward = Math.max(0, 1 - plan.side - plan.back);
      const top = foot.small ? 0.055 : (0.055 + forward * (0.025 + 0.35 * between(pace, 1.2, 8.5)) + 0.05 * plan.back + 0.02 * plan.side) * (1 - 0.3 * plan.tired) * (1 - 0.35 * plan.tight) * scale;
      x = foot.x; y = foot.y;
      const arch = s < PEAK ? Math.pow(Math.sin(Math.PI / 2 * s / PEAK), 1.1) : Math.cos(Math.PI / 2 * (s - PEAK) / (1 - PEAK));

      // The heel follows the shin up behind him, then the toes come up for the landing.
      const flick = foot.small ? 0.2 : forward * (0.35 + 0.45 * between(pace, 0.6, 2.2) + 0.55 * between(pace, 2, 7.5)) + (1 - forward) * 0.25;
      pitch = s < 0.3 ? lerp(foot.fromPitch, flick, ease((s - 0.05) / 0.25)) : lerp(flick, down, ease((s - 0.3) / 0.45));
      yaw = foot.yaw;
      // Whatever the angle of the boot, its toes and studs clear the turf.
      height = Math.max(lerp(foot.fromHeight, rolled.up, ease(s)), roll(pitch).up) + top * arch;
    }
    const dx = x - bodyX, dy = y - bodyY;
    foot.touching = 0; foot.shownX = x; foot.shownY = y; foot.shownYaw = yaw;
    foot.outX = dx * state.facingY - dy * state.facingX; foot.outZ = dx * state.facingX + dy * state.facingY;
    foot.outHeight = Math.max(0, height); foot.outPitch = pitch; foot.outYaw = wrap(yaw - plan.facing);
  }
  if (!legsTouch(ctx)) return;
  const there = reachForBall(ctx, plan);
  // On the run the boot that swings through has the ball. The general solver would put the hips down once more for it, or, when
  // the match names the other foot, tear that one off the turf although it carries the weight.
  if (plan.touch === state.contact?.tick && ctx.tick - plan.touch < 1 && (there || plan.pace > 1.5)) plan.met = plan.touch;
  if (plan.met === plan.touch && ctx.tick - plan.touch < 9) ctx.contactWeight = 0;
}

const HIP = new THREE.Vector3(), MATRIX = new THREE.Matrix4();

/**
 * Hips and swinging boots of this frame are fitted to each other: the hips sink as low as the feet on the turf need, at the pace of
 * a body and not of a spring, and a leg in the air neither folds up completely nor snaps straight.
 */
export function fitLegs(ctx: PoseContext, plan: Plan): void {
  const { model, j } = ctx, reach = model.thighLength + model.shinLength - 0.016;
  let need = 0;
  for (let i = 0; i < 2; i++) {
    const foot = plan.feet[i], bears = foot.planted ? 1 : ease((foot.s - 0.72) / 0.28);
    if (bears <= 0) continue;
    HIP.copy(j[THIGH_OF[SIDES[i]]].position).applyQuaternion(j.hips.quaternion).add(j.hips.position);
    const dx = foot.outX - HIP.x, dz = foot.outZ - HIP.z;
    need = Math.max(need, (HIP.y - ANKLE_HEIGHT - foot.outHeight - Math.sqrt(Math.max(0.09, reach * reach - dx * dx - dz * dz))) * bears);
  }
  const least = reach * 0.5, soft = reach * 0.87, rest = reach * 0.09;
  for (let i = 0; i < 2; i++) {
    const foot = plan.feet[i];
    if (foot.planted) continue;
    HIP.copy(j[THIGH_OF[SIDES[i]]].position).applyQuaternion(j.hips.quaternion).add(j.hips.position);
    const flat = hypot(foot.outX - HIP.x, foot.outZ - HIP.z);
    if (flat < least) foot.outHeight = Math.max(0, Math.min(foot.outHeight, HIP.y - ANKLE_HEIGHT - Math.sqrt(least * least - flat * flat)));
    const drop = HIP.y - ANKLE_HEIGHT - foot.outHeight, length = hypot(flat, drop);
    if (length > soft) {
      // The boot that goes out to the ball stretches the leg.
      const share = 1 + (1 - foot.touching) * (((soft + rest * (1 - Math.exp((soft - length) / rest))) / length) - 1) * ease(foot.s / 0.25) * (1 - ease((foot.s - 0.8) / 0.2));
      foot.outX = HIP.x + (foot.outX - HIP.x) * share; foot.outZ = HIP.z + (foot.outZ - HIP.z) * share; foot.outHeight = Math.max(foot.outHeight, HIP.y - ANKLE_HEIGHT - drop * share);
    }
  }
  const wanted = clamp(need, 0, 0.2);
  plan.sink = plan.ticks < 0 ? wanted : plan.sink + clamp(wanted - plan.sink, -0.012 * plan.ticks, 0.022 * plan.ticks);
  j.hips.position.y -= plan.sink;
}

/** Legs onto the places of the plan, for hips in any position. */
export function solveLegs(ctx: PoseContext, plan: Plan, weight = 1): void {
  const { model } = ctx;
  for (let i = 0; i < 2; i++) { const foot = plan.feet[i]; aimFoot(model, SIDES[i], foot.outX, foot.outHeight, foot.outZ, foot.outPitch, foot.outYaw, 0, foot.adopted ? 1 : weight); }
}

/**
 * A kick has put one boot down beside the ball and swings the other: the plan goes on from there. On the run its clock is set to
 * the moment of the stride in which the feet stand like this, so the leg that struck lands next, whatever the rhythm was before.
 * Standing, the leg that struck comes down after `seconds`, and only then the standing boot steps back.
 */
export function strideFromKick(ctx: PoseContext, support: Side, x: number, y: number, yaw: number, kicking: ArrayLike<number>, seconds: number): void {
  const plan = footPlan(ctx.model), { state } = ctx, s = support === 'left' ? 0 : 1, foot = plan.feet[s], free = plan.feet[1 - s];
  const bodyX = state.x + plan.shiftX, bodyY = state.y + plan.shiftY, hips = plan.facing + plan.hipTurn;
  plant(foot, x + plan.shiftX, y + plan.shiftY, yaw); foot.armed = true; foot.small = false;
  free.shownX = bodyX + kicking[0] * state.facingY + kicking[2] * state.facingX; free.shownY = bodyY - kicking[0] * state.facingX + kicking[2] * state.facingY;
  free.shownYaw = plan.facing + kicking[4]; free.outHeight = Math.max(0, kicking[1]); free.outPitch = clamp(kicking[3], -0.5, 0.8);
  if (plan.moving) {
    const spot = landing(ctx, plan, s, 0, bodyX, bodyY), ahead = (foot.x - bodyX) * Math.sin(hips) + (foot.y - bodyY) * Math.cos(hips);
    const t = clamp((spot.ahead - ahead) / plan.stride, 0, plan.duty * 0.8), offset = s ? plan.offset : 0;
    plan.cycle = Math.floor(plan.cycle) + 1 + t - offset; plan.slip = 0;
    const swung = frac(plan.cycle + (s ? 0 : plan.offset));
    lift(free, false, plan.duty); free.s = clamp((swung - plan.duty) / (1 - plan.duty), 0.1, 0.75);
  } else { lift(free, true, 0.5); free.time = Math.max(0.08, seconds); }
  place(ctx, plan);
}

/**
 * Takes over from an action that posed the legs itself: a boot that stands on the turf stays where it is, a leg that is still up
 * when it should carry him comes down quickly from where it is. One that swings anyway fades over to the rhythm underneath.
 */
export function adoptFeet(ctx: PoseContext, plan: Plan): void {
  const { j, state } = ctx;
  // The fade keeps him in the pose of the last frame but his body has moved on: the boots are where they were then.
  const bodyX = state.x + plan.shiftX - plan.movedX, bodyY = state.y + plan.shiftY - plan.movedY;
  j.hips.updateMatrix();
  for (let i = 0; i < 2; i++) {
    const side = SIDES[i], foot = plan.feet[i], thigh = j[THIGH_OF[side]], shin = j[SHIN_OF[side]], boot = j[FOOT_OF[side]];
    foot.adopted = false;
    // Getting up from the turf there is no stance to keep; the legs fade over.
    if (j.hips.position.y < ctx.model.hipHeight * 0.7) continue;
    thigh.updateMatrix(); shin.updateMatrix(); boot.updateMatrix();
    const e = MATRIX.copy(j.hips.matrix).multiply(thigh.matrix).multiply(shin.matrix).multiply(boot.matrix).elements;
    // The action has left this leg to the plan before it ended: it is in its stride already, as far as a leg gets in this time.
    if (hypot(e[12] - foot.outX, e[13] - ANKLE_HEIGHT - foot.outHeight, e[14] - foot.outZ) < 0.015 + Math.min(1, ctx.elapsed * 60) * (0.045 + 0.02 * ctx.speed)) { foot.adopted = true; continue; }
    if (!foot.planted) continue;
    foot.adopted = true;
    const x = bodyX + e[12] * state.facingY + e[14] * state.facingX, y = bodyY - e[12] * state.facingX + e[14] * state.facingY;
    const yaw = plan.facing + Math.atan2(e[8], e[10]);
    if (Math.abs(e[13] - ANKLE_HEIGHT) > 0.015 || Math.abs(e[9]) > 0.08) {
      foot.touching = 0; foot.shownX = x; foot.shownY = y; foot.shownYaw = yaw;
      foot.outHeight = e[13] - ANKLE_HEIGHT; foot.outPitch = Math.asin(clamp(-e[9], -1, 1));
      lift(foot, true, 0.5); foot.time = 0.2; foot.adopted = true;
      continue;
    }
    plant(foot, x, y, yaw);
  }
  place(ctx, plan);
}
