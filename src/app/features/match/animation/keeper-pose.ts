import * as THREE from 'three';
import type { ProceduralFootballer } from '../three-player.factory';
import { isThrowIn } from './ball-pose';
import { along, clearBoots, curve, layOnTurf, LEFT_ARM, measureBody, moveOverBoots, POINTS, restOnTurf, RIGHT_ARM, swingBody, tipHips, TURNS, CHEST, wrapAngle } from './body-ground';
import { BLOCK, COIL, DIVE, DIVE_FORWARD, DIVE_TICKS, GATHER, LEAP, PUNT, REACH, SHOW_TICKS, SMOTHER, THROW_OVERARM, THROW_UNDERARM, WIDE_TICKS } from './clips-keeper';
import { aimHand, applyActionClip, applyClip } from './keyed-clip';
import { smooth } from './kick-phase';
import type { PoseContext, Side } from './pose-context';
import { ARM_OF, FOREARM_OF, HAND_OF, hypot, THIGH_OF } from './pose-math';

/**
 * Area S2: the goalkeeper. The simulation gives him the ball on the very tick a catch, a parry or a punch begins, so his body
 * goes to meet a ball that comes while he still stands ready or runs out; every action then starts from that reach.
 */

interface KeeperMemory {
  /** Ball in the space of the state at the last tick, and its way per tick. */
  tick: number;
  ballX: number;
  ballY: number;
  ballZ: number;
  wayX: number;
  wayY: number;
  wayZ: number;
  tracked: boolean;
  /** 0 to 1: how far he reaches for a ball that is about to arrive, and where to (figure space). */
  brace: number;
  aim: THREE.Vector3;
  /** 0 a ball at arm's length, 1 one that comes right to his body. */
  close: number;
  /** 0 to 1: how awake he stands, how much his hands are on the ball. */
  alert: number;
  grip: number;
  hop: number;
  /** One on one: 0 to 1, how much of it he shows, whether he makes himself wide, and the clock of that clip. */
  shows: number;
  wide: boolean;
  showTick: number;
  /** Height of the hips at the last tick of a dive. */
  hipsY: number;
  /** The save under way. */
  action: string;
  started: number;
  towards: number;
  height: number;
  /** How far away the ball was. */
  distance: number;
  forwards: boolean;
  /** Tick of the dive at which he caught the ball in the air, below zero when he stands. */
  divedTo: number;
  diveTick: number;
  offset: THREE.Vector3;
  limbs: THREE.Quaternion[];
  shown: boolean;
}
const MEMORY = new WeakMap<ProceduralFootballer, KeeperMemory>();
const DEGREES = Math.PI / 180, SIDES: readonly Side[] = ['left', 'right'], lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
/** How far from him the simulation lets him touch a ball, and for how many ticks before that he goes for it. */
const TOUCH_RANGE = 1.62, DIVE_RANGE = 1.9, BRACE_TICKS = 9;
const BALL_RADIUS = 0.11;

/** A point seen from the figure; heights of the ball are those of its middle. */
const BALL = new THREE.Vector3(), PLACE = new THREE.Vector3();
function seen(ctx: PoseContext, x: number, y: number, z: number, out: THREE.Vector3): THREE.Vector3 {
  const { state } = ctx, dx = x - state.x, dy = y - state.y;
  return out.set(dx * state.facingY - dy * state.facingX, Math.max(BALL_RADIUS, z), dx * state.facingX + dy * state.facingY);
}

function isKeeping(ctx: PoseContext): boolean { return ctx.action.startsWith('keeper-') && !isThrowIn(ctx); }

function remember(ctx: PoseContext): KeeperMemory {
  const { model, state, lookAt, tick } = ctx;
  let memory = MEMORY.get(model);
  if (!memory) MEMORY.set(model, memory = {
    tick, ballX: 0, ballY: 0, ballZ: 0, wayX: 0, wayY: 0, wayZ: 0, tracked: false, brace: 0, aim: new THREE.Vector3(0, 1.1, 0.5), close: 0, alert: 0, grip: 0, hop: 0, shows: 0, wide: false, showTick: 0, hipsY: 0,
    action: '', started: NaN, towards: 0, height: 0.6, distance: 1.5, forwards: false, divedTo: -1, diveTick: -1, offset: new THREE.Vector3(),
    limbs: LIMBS.map(() => new THREE.Quaternion()), shown: false,
  });
  const steps = tick - memory.tick, fresh = ctx.fresh || steps < 0;
  if (fresh) { memory.tracked = false; memory.brace = memory.hop = memory.shows = 0; memory.grip = holding(ctx) ? 1 : 0; memory.alert = alertness(ctx); memory.divedTo = memory.diveTick = -1; memory.shown = false; memory.action = ''; }
  if (lookAt) {
    const z = (lookAt.z ?? 0);
    if (memory.tracked && steps > 0) {
      const wayX = (lookAt.x - memory.ballX) / steps, wayY = (lookAt.y - memory.ballY) / steps, wayZ = (z - memory.ballZ) / steps;
      memory.wayX = wayX; memory.wayY = wayY; memory.wayZ = wayZ;
    } else if (!memory.tracked) memory.wayX = memory.wayY = memory.wayZ = 0;
    memory.ballX = lookAt.x; memory.ballY = lookAt.y; memory.ballZ = z; memory.tracked = true;
  } else memory.tracked = false;
  if (memory.action !== ctx.action || memory.started !== state.actionStartedTick) beginSave(ctx, memory, fresh);
  if (fresh) memory.close = closeness(memory.distance);
  memory.tick = tick;
  return memory;
}

/** Direction and height of a save are fixed when it begins: the target comes closer while the simulation carries him to it. */
function beginSave(ctx: PoseContext, memory: KeeperMemory, fresh: boolean): void {
  const { state, action } = ctx, before = memory.action;
  memory.started = state.actionStartedTick; memory.action = action;
  const goal = state.actionTarget ?? (state.contact?.kind === 'hand' && state.contact.tick >= state.actionStartedTick ? state.contact : undefined);
  if (action === 'keeper-dive') {
    const target = goal ? seen(ctx, goal.x, goal.y, goal.z, PLACE) : PLACE.set(state.vx * state.facingY - state.vy * state.facingX || 1, 0.6, 0);
    // Joined in the middle of a dive his way tells the side; the target may already lie under him.
    const lateral = fresh && ctx.ticks > 3 && Math.abs(target.x) < 0.6 ? Math.sign(state.vx * state.facingY - state.vy * state.facingX || target.x || 1) * 1.5 : target.x;
    memory.forwards = ctx.ticks < 20 && target.z > 0.5 && Math.abs(lateral) < target.z * 0.75 && target.y < 0.9;
    memory.towards = memory.forwards ? Math.atan2(lateral, target.z) : Math.sign(lateral || 1) * clamp(Math.atan2(Math.abs(lateral), Math.max(0, target.z)), 58 * DEGREES, 96 * DEGREES);
    memory.height = target.y; memory.divedTo = -1; memory.offset.set(0, 0, 0);
  } else {
    // A ball held in the air is brought down with him: the dive goes on under the catch.
    memory.divedTo = before === 'keeper-dive' && !fresh && memory.diveTick >= 0 && memory.diveTick < 50 ? memory.diveTick : -1;
    const target = goal ? seen(ctx, goal.x, goal.y, goal.z, PLACE) : PLACE.set(0, 1.1, 0.4);
    memory.towards = hypot(target.x, target.z) > 0.25 ? Math.atan2(target.x, target.z) : 0;
    memory.height = target.y;
    // To smother one he throws himself over it, however near it is.
    memory.distance = action === 'keeper-smother' ? 1.5 : hypot(target.x, target.z);
  }
}
function closeness(distance: number): number { return 1 - smooth(0.6, 1.3, distance); }

/** The ball is in his hands: close before the chest and off the turf. */
function holding(ctx: PoseContext): boolean {
  const { lookAt, state, action } = ctx;
  if (state.keeper?.release && action === 'keeper-ready') return true;
  // Nobody has said where the ball is: a catch has it.
  if (!lookAt) return action === 'keeper-catch';
  if (action === 'keeper-dive' || action === 'keeper-parry' || action === 'keeper-punch' || action === 'keeper-rush' || action === 'keeper-throw' || action === 'keeper-roll' || action === 'keeper-kick') return false;
  const height = lookAt.z ?? 0;
  if (action === 'keeper-catch' || action === 'keeper-smother') return hypot(lookAt.x - state.x, lookAt.y - state.y) < 2.2 && (ctx.ticks < 12 || height > 0.2);
  return hypot(lookAt.x - state.x, lookAt.y - state.y) < 0.65 && height > 0.35 && height < 1.4;
}
function alertness({ lookAt, state }: PoseContext): number {
  return lookAt ? 1 - smooth(18, 36, hypot(lookAt.x - state.x, lookAt.y - state.y)) : 0.8;
}
const ease = (value: number, goal: number, up: number, down = up) => value + clamp(goal - value, -down, up);

/** The dive of the clip at this moment: the match says when he lands and when he stands again. */
function diveClock({ state, tick, ticks }: PoseContext): number {
  const dive = state.keeper?.dive;
  if (!dive) return ticks;
  const age = tick - dive.tick, land = Math.max(1, dive.land - dive.tick);
  return age <= land ? age / land * LANDED : LANDED + (age - land) / Math.max(1, dive.up - dive.land) * (DIVE_TICKS - LANDED);
}
const LANDED = 20;
/** 0 to 1: how far he has come in making ready to give the ball away. */
function readiness({ state, tick, action }: PoseContext): number {
  const release = action === 'keeper-ready' ? state.keeper?.release : undefined;
  return release ? smooth(release.since, release.at, tick) : 0;
}

/** Before the cross-fade: the whole body of everything he does. */
export function poseKeeper(ctx: PoseContext): void {
  if (!isKeeping(ctx)) { MEMORY.get(ctx.model) && forget(ctx); return; }
  const memory = remember(ctx), steps = clamp(ctx.elapsed * 60, 0, 6), { action, model, ticks, duration } = ctx;
  if (ctx.lookAt) seen(ctx, ctx.lookAt.x, ctx.lookAt.y, ctx.lookAt.z ?? 0, BALL); else if (ctx.state.actionTarget && action === 'keeper-catch') seen(ctx, ctx.state.actionTarget.x, ctx.state.actionTarget.y, ctx.state.actionTarget.z ?? 1.1, BALL); else BALL.set(0, 1.1, 0.4);
  memory.alert = ease(memory.alert, alertness(ctx), 0.03 * steps);
  watchDuel(ctx, memory, steps);
  watchForBall(ctx, memory, steps);
  memory.grip = ease(memory.grip, holding(ctx) ? 1 : 0, 0.25 * steps, 0.12 * steps);

  memory.close = ease(memory.close, closeness(memory.distance), 0.3 * steps);
  if (action !== 'keeper-rush') poseReady(ctx, memory);
  else {
    // Out of his goal he runs for all he is worth: over his knees, with both arms.
    const run = smooth(2.5, 6, ctx.speed), { j } = ctx;
    j.hips.rotation.x += 0.06 * run; j.spine.rotation.x += 0.10 * run; j.head.rotation.x -= 0.08 * run;
    for (const side of SIDES) { j[ARM_OF[side]].rotation.x *= 1 + 0.7 * run; j[FOREARM_OF[side]].rotation.x -= 0.4 * run; }
  }
  if (action === 'keeper-dive') { memory.diveTick = diveClock(ctx); poseDive(ctx, memory, memory.diveTick); }
  else if (memory.divedTo >= 0 && action === 'keeper-catch') {
    const dive = ctx.state.keeper?.dive ? diveClock(ctx) : memory.divedTo + (DIVE_TICKS - memory.divedTo) * Math.min(1, ticks / duration);
    memory.diveTick = dive; poseDive(ctx, memory, dive);
  } else {
    memory.diveTick = -1;
    if (action === 'keeper-catch') { ctx.blendSeconds = 0.08; poseReach(ctx, memory.towards, memory.height, 1 - smooth(0, 11, ticks)); }
    else if (action === 'keeper-parry') poseReach(ctx, memory.towards, memory.height, 1 - smooth(6, 26, ticks));
    else if (action === 'keeper-punch') posePunch(ctx, memory);
    else if (action === 'keeper-smother') {
      poseReach(ctx, memory.towards, memory.height, 1 - smooth(1, 7, ticks));
      if (ticks < duration) { applyClip(model, SMOTHER, ticks, 1, model.recipe.seed % 2 > 0); swingBody(model, clamp(memory.towards, -1.25, 1.25) * (1 - smooth(1, 9, ticks))); }
    } else if (action === 'keeper-throw' || action === 'keeper-roll') {
      ctx.contactWeight = 0;
      if (ticks < duration) applyActionClip(ctx, action === 'keeper-roll' ? THROW_UNDERARM : THROW_OVERARM, throwingSide(ctx));
    } else if (action === 'keeper-kick') {
      ctx.contactWeight = 0; ctx.blendSeconds = 0.04;
      if (ticks < duration) applyActionClip(ctx, PUNT, ctx.kickSide);
    } else if (ctx.state.keeper?.release) {
      // The arm goes back, or the ball down towards the boot: where the throw or the kick begins.
      const { kind } = ctx.state.keeper.release, side = kind === 'punt' ? ctx.kickSide : throwingSide(ctx);
      applyClip(model, kind === 'roll' ? THROW_UNDERARM : kind === 'throw' ? THROW_OVERARM : PUNT, 0, readiness(ctx), side === 'left');
    } else if (memory.shows > 0) applyClip(model, memory.wide ? BLOCK.limbs : COIL.limbs, memory.showTick, smoothShare(memory.shows), model.recipe.seed % 2 > 0);
    else if (memory.brace > 0) poseReach(ctx, Math.atan2(memory.aim.x, memory.aim.z), memory.aim.y, smoothShare(memory.brace));
  }
  if (action !== 'keeper-dive' && memory.divedTo < 0) lookAt(ctx, memory);
}

/** He plays on as anybody else (a pass, a run): the ball is watched again from scratch when he keeps goal once more. */
function forget({ model }: PoseContext): void {
  const memory = MEMORY.get(model)!;
  memory.tracked = false; memory.shown = false; memory.brace = memory.grip = memory.hop = memory.shows = 0; memory.action = ''; memory.diveTick = memory.divedTo = -1;
}
const smoothShare = (share: number) => share * share * (3 - 2 * share);
const throwingSide = (ctx: PoseContext): Side => ctx.model.footedness > 0 ? 'right' : 'left';

/** One on one he shows what he will do: the simulation says what, since when and when he goes. */
function watchDuel({ state, tick, action }: PoseContext, memory: KeeperMemory, steps: number): void {
  const duel = action === 'keeper-ready' && state.keeper?.duel?.kind !== 'stay' ? state.keeper?.duel : undefined;
  if (duel) {
    const lead = duel.kind === 'spread' ? WIDE_TICKS : SHOW_TICKS, age = tick - duel.since, wait = Math.max(1, duel.at - duel.since);
    memory.wide = duel.kind === 'spread';
    memory.showTick = age < wait ? age / wait * lead : lead + age - wait;
  }
  memory.shows = action === 'keeper-ready' ? ease(memory.shows, duel ? 1 : 0, 0.13 * steps, 0.09 * steps) : 0;
}

/** Reads the flight of a ball that comes at him and says how far he already goes to meet it. */
function watchForBall(ctx: PoseContext, memory: KeeperMemory, steps: number): void {
  const { state, action } = ctx;
  let goal = 0;
  if (memory.tracked && (action === 'keeper-ready' || action === 'keeper-rush') && memory.grip < 0.5 && !memory.shows) {
    const wayX = memory.wayX - state.vx / 60, wayY = memory.wayY - state.vy / 60, dx = memory.ballX - state.x, dy = memory.ballY - state.y;
    const distance = hypot(dx, dy) || 1, closing = -(dx * wayX + dy * wayY) / distance;
    const wait = closing > 0.02 ? Math.max(0, (distance - TOUCH_RANGE) / closing) : distance < TOUCH_RANGE + 0.1 && closing > -0.05 ? 0 : 99;
    // A loose ball he only creeps up to never gets a clear moment: near it he goes down as well.
    const near = closing > -0.03 ? 1 - smooth(TOUCH_RANGE + 0.12, TOUCH_RANGE + 0.42, distance) : 0;
    if (wait < BRACE_TICKS || near > 0) {
      const then = Math.min(wait, BRACE_TICKS), x = memory.ballX + memory.wayX * then, y = memory.ballY + memory.wayY * then, z = Math.max(0, memory.ballZ + memory.wayZ * then);
      seen(ctx, x, y, z, PLACE);
      const away = hypot(PLACE.x, PLACE.z);
      if (away < 2.1 && PLACE.y < 3 && PLACE.z > -0.6) {
        goal = Math.max(near, wait < BRACE_TICKS ? 1 - 0.75 * smooth(2, BRACE_TICKS, wait) : 0);
        if (memory.brace < 0.02) memory.aim.copy(PLACE); else memory.aim.lerp(PLACE, Math.min(1, (wait > 0 ? 0.45 : 0.6) * steps));
        memory.distance = distance;
      }
    }
  }
  memory.brace = ease(memory.brace, goal, 0.17 * steps, 0.09 * steps);
  // A ball over his head takes a jump, and that has to begin before it is there.
  const lift = goal > 0 || memory.brace > 0.3 ? clamp(memory.aim.y - 2.15, 0, 0.45) * memory.brace : 0;
  memory.hop = ease(memory.hop, lift, 0.07 * steps, 0.05 * steps);
}

/** Set: hips low over boots wide apart, hands open before him, bouncing on his toes. Far from the ball he stands easier. */
function poseReady(ctx: PoseContext, memory: KeeperMemory): void {
  const { model, j, moving, reducedMotion, time } = ctx, still = 1 - moving, keeper = ctx.state.keeper;
  // A leg swings: he sinks onto his toes and stops bouncing.
  const set = keeper?.phase === 'set' ? smooth(0, 6, ctx.tick - keeper.since) : 0;
  const low = (memory.alert + 0.35 * set) * (1 - 0.8 * memory.grip);
  const bounce = reducedMotion ? 0 : (1 - set) * Math.sin(time * 9.5 + model.recipe.seed % 7) * low * (0.4 + 0.6 * still);
  moveOverBoots(model, 0, -0.045 - 0.10 * low + 0.016 * bounce, 0.02 * low, 0.09 * (0.35 + 0.65 * still) * (0.5 + 0.5 * low));
  j.hips.rotation.x += 0.10 * low; j.spine.rotation.x = 0.10 + 0.17 * low; j.chest.rotation.x = 0.04 + 0.05 * low;
  // The thighs hang from the hips that have just been tipped forward.
  for (const side of SIDES) {
    const sign = side === 'left' ? 1 : -1;
    j[THIGH_OF[side]].rotation.x -= 0.10 * low;
    j[ARM_OF[side]].rotation.set(-0.30 - 0.22 * low + 0.05 * bounce, 0, sign * (0.20 + 0.24 * low));
    j[FOREARM_OF[side]].rotation.set(-0.62 - 0.46 * low - 0.05 * bounce, 0, 0);
    j[HAND_OF[side]].rotation.set(-0.15 * low, 0, 0);
  }
}

/** The lunge, step or stretch to a ball at arm's length in the direction `towards`, `height` over the turf. */
function poseReach(ctx: PoseContext, towards: number, height: number, weight: number): void {
  if (weight <= 0) return;
  const { model } = ctx, turn = clamp(towards, -1.25, 1.25) * weight, mirror = towards > 0.02 || (towards > -0.02 && model.recipe.seed % 2 > 0), { close } = MEMORY.get(model)!;
  if (close < 1) applyClip(model, REACH, height * 100, weight, mirror);
  // Leaning into a ball that is there already he would have it at his back.
  if (close > 0) applyClip(model, GATHER, height * 100, weight * close, mirror);
  swingBody(model, turn);
  model.joints.hips.position.y += MEMORY.get(model)!.hop * weight;
}

function posePunch(ctx: PoseContext, memory: KeeperMemory): void {
  const { model, state, ticks, duration } = ctx;
  const hit = state.contact?.kind === 'hand' && state.contact.tick >= state.actionStartedTick ? state.contact.tick - state.actionStartedTick : 7;
  poseReach(ctx, memory.towards, Math.max(1.9, memory.height), 1 - smooth(hit + 7, hit + 22, ticks));
  // The top of the leap is just after the ball.
  const flight = clamp((ticks - hit + 8) / 21, 0, 1), leap = Math.sin(flight * Math.PI) * clamp(memory.height - 1.75, 0.18, 0.46);
  model.joints.hips.position.y += leap;
  applyClip(model, LEAP, flight * 24, Math.sin(flight * Math.PI));
  if (ticks >= duration) memory.hop = 0;
}

const HANDS_AT = new THREE.Vector3();
const FLIGHT_LOW = curve([0, 0.84], [4, 0.72], [9, 0.40], [13, 0.18], [44, 0.17]);
/** Through the air, along the turf, over onto the knees and up. `tick` is that of the dive, which a catch in mid-air takes over. */
function poseDive(ctx: PoseContext, memory: KeeperMemory, tick: number): void {
  if (tick >= DIVE_TICKS) return;
  const { model, j } = ctx, dive = memory.forwards ? DIVE_FORWARD : DIVE, { towards, height } = memory, mirror = towards > 0;
  const show = 1 - smooth(58, DIVE_TICKS, tick), heading = towards * (memory.forwards ? 1 - smooth(27, 44, tick) : along(DIVE.swing, tick));
  const turn = memory.forwards ? 1 - smooth(0, 6, tick) : along(DIVE.turn, tick);
  // Half upright for a high ball as long as he is in the air.
  const upright = memory.forwards ? 0 : smooth(0.7, 1.9, height) * 30 * smooth(5, 12, tick) * (1 - smooth(20, 31, tick));
  const spot = HANDS_AT.copy(j.hips.position);
  tipHips(model, heading, (along(dive.tip, tick) - upright) * DEGREES, -towards * turn, show);
  if (memory.forwards) {
    const shift = along(DIVE_FORWARD.shift, tick);
    j.hips.position.set(lerp(spot.x, Math.sin(heading) * shift, show), lerp(spot.y, along(DIVE_FORWARD.height, tick), show), lerp(spot.z, Math.cos(heading) * shift, show));
  } else {
    handsGoal(ctx, memory, tick, PLACE);
    // The hips go only as far as the arms need them to: the shoulders lead the way he dives, the arms point at the ball from there.
    const tip = (along(DIVE.tip, 18) - 30 * smooth(0.7, 1.9, height)) * DEGREES, trunk = 0.5 * Math.sin(tip);
    const go = along(DIVE.go, tick), peak = clamp(height - 0.98 * Math.cos(tip) - 0.04, 0.17, 1.15);
    const dx = PLACE.x - Math.sin(towards) * trunk, dz = PLACE.z - Math.cos(towards) * trunk, over = PLACE.y - peak - 0.5 * Math.cos(tip), far = hypot(dx, dz) || 1;
    const x = dx, z = dz, scale = clamp(far - Math.sqrt(Math.max(0.02, 0.6 * 0.6 - over * over)), 0, 1.25) / far;
    const steps = clamp(ctx.elapsed * 60, 0, 6), rate = memory.offset.lengthSq() ? Math.min(1, 0.2 * steps) : 1;
    memory.offset.x += (x * scale - memory.offset.x) * rate; memory.offset.z += (z * scale - memory.offset.z) * rate;
    // The higher he flies the later he lands.
    const down = 18 + 14 * smooth(0.2, 1.1, peak), high = peak * (1 - 0.10 * ((tick - 14) / 8) ** 2 * smooth(0.3, 1, peak));
    let y = lerp(along(FLIGHT_LOW, tick), Math.max(0.17, high), smooth(3, 12, tick) * (1 - smooth(down - 12, down, tick)));
    // He pushes himself off the turf before he turns onto his knees.
    if (tick > 30) y = Math.max(y, lerp(0.17, 0.46, smooth(30, 37, tick)));
    if (tick > 36) y = Math.max(y, lerp(0.17, along(DIVE.up, Math.max(45, tick)), smooth(36, 45, tick)));
    j.hips.position.set(lerp(spot.x, memory.offset.x * go, show), lerp(spot.y, y, show), lerp(spot.z, memory.offset.z * go, show));
  }
  applyClip(model, dive.limbs, tick, 1, mirror);
}

/** Where the hands of a dive have to be: the ball as soon as it can be read, its place when it was touched, the target before. */
function handsGoal(ctx: PoseContext, memory: KeeperMemory, tick: number, out: THREE.Vector3): void {
  const { state } = ctx, contact = state.contact?.kind === 'hand' && state.contact.tick >= state.actionStartedTick ? state.contact : undefined;
  if (contact && ctx.action === 'keeper-dive') { seen(ctx, contact.x, contact.y, contact.z, out); return; }
  if (memory.divedTo >= 0) { out.copy(BALL); return; }
  const goal = state.actionTarget;
  if (goal) seen(ctx, goal.x, goal.y, goal.z, out); else out.set(Math.sin(memory.towards) * 1.1, memory.height, Math.cos(memory.towards) * 1.1);
  if (!memory.tracked) return;
  // The ball is met on its way to the target, about two arms before him.
  const dx = memory.ballX - state.x, dy = memory.ballY - state.y, distance = hypot(dx, dy) || 1, closing = -(dx * memory.wayX + dy * memory.wayY) / distance;
  if (closing < 0.05 || distance > 12) return;
  const wait = Math.max(0, (distance - DIVE_RANGE) / closing);
  seen(ctx, memory.ballX + memory.wayX * wait, memory.ballY + memory.wayY * wait, memory.ballZ + memory.wayZ * wait, BALL_THEN);
  if (Math.abs(BALL_THEN.x) < 2.4) out.lerp(BALL_THEN, smooth(0, 8, tick));
}
const BALL_THEN = new THREE.Vector3();

/** Eyes on the ball, over the lean of the trunk. */
function lookAt(ctx: PoseContext, memory: KeeperMemory): void {
  if (!ctx.lookAt) return;
  const { j } = ctx, distance = hypot(BALL.x, BALL.z), held = memory.grip;
  if (distance < 0.3 && BALL.y < 1.3) return;
  const lean = j.hips.rotation.x + j.spine.rotation.x + j.chest.rotation.x;
  const down = Math.atan2(1.62 + j.hips.position.y - ctx.model.hipHeight - BALL.y, Math.max(0.35, distance));
  const yaw = clamp(wrapAngle(Math.atan2(BALL.x, BALL.z)) - j.hips.rotation.y - j.spine.rotation.y - j.chest.rotation.y, -1.15, 1.15);
  // With the ball held he looks up for a man to give it to.
  const ahead = 1 - smooth(1.9, 2.6, Math.abs(Math.atan2(BALL.x, BALL.z)));
  j.head.rotation.set(clamp((down - lean) * (1 - 0.8 * held) - lean * 0.7 * held, -0.95, 0.6), yaw * (1 - held) * ahead, 0);
}

/** After the cross-fade: hands on the ball, boots and body on the turf, and no jolt in the limbs. */
export function settleKeeper(ctx: PoseContext): void {
  if (!isKeeping(ctx)) return;
  const memory = MEMORY.get(ctx.model);
  if (!memory) return;
  const { model, state, action, ticks } = ctx, contact = state.contact?.kind === 'hand' && state.contact.tick >= state.actionStartedTick ? state.contact : undefined;
  let weight = 0, spread = 0.11, free = 0;
  if (action === 'keeper-ready' || action === 'keeper-rush') {
    HANDS_AT.copy(BALL).lerp(memory.aim, 1 - memory.grip);
    weight = Math.max(memory.grip, smoothShare(memory.brace));
    // The throwing hand takes it alone.
    if (state.keeper?.release && state.keeper.release.kind !== 'punt') free = readiness(ctx);
  } else if (action === 'keeper-catch' || action === 'keeper-smother') {
    HANDS_AT.copy(BALL); weight = Math.max(memory.grip, 1 - smooth(2, 8, ticks));
    // A ball pushed away at his feet is let go.
    if (memory.grip <= 0 && contact) seen(ctx, contact.x, contact.y, contact.z, HANDS_AT);
  } else if (action === 'keeper-dive') {
    handsGoal(ctx, memory, ticks, HANDS_AT);
    const since = contact ? ticks - (contact.tick - state.actionStartedTick) : -1;
    weight = smooth(3, 10, contact && since === ticks ? 10 : ticks) * (1 - (contact ? smooth(2, 11, since) : smooth(26, 36, ticks)));
    spread = 0.09;
  } else if (action === 'keeper-parry' || action === 'keeper-punch') {
    const hit = contact ? contact.tick - state.actionStartedTick : action === 'keeper-punch' ? 7 : 0, from = contact ?? state.actionTarget;
    if (from) {
      seen(ctx, from.x, from.y, from.z, HANDS_AT);
      // The hands go through the ball.
      const push = smooth(hit, hit + 5, ticks) * 0.14, length = hypot(HANDS_AT.x, HANDS_AT.z) || 1;
      HANDS_AT.x += HANDS_AT.x / length * push; HANDS_AT.z += HANDS_AT.z / length * push;
      weight = (hit > 0 ? smooth(hit - 6, hit, ticks) : 1) * (1 - smooth(hit + 4, hit + 14, ticks));
    }
    spread = action === 'keeper-punch' ? 0.055 : 0.09;
  } else if (action === 'keeper-throw' || action === 'keeper-roll') { free = 1; HANDS_AT.copy(BALL); if (contact) seen(ctx, contact.x, contact.y, contact.z, HANDS_AT); weight = 1 - smooth(0, 4, ticks); }

  if (weight > 0) {
    // A dive carries the shoulders there itself, except for the first moment of one that starts out of the lunge.
    const bring = action === 'keeper-dive' || memory.divedTo >= 0 ? memory.forwards && memory.divedTo < 0 ? 1 - smooth(2, 9, ticks) : 0 : 1 - free;
    if (bring > 0) bringShouldersTo(model, HANDS_AT, weight * bring);
    handsOnBall(model, HANDS_AT, weight, spread, throwingSide(ctx), 1 - free);
  }
  if (action === 'keeper-dive' || memory.divedTo >= 0) {
    const tick = memory.diveTick, steps = ctx.elapsed * 60;
    // The boot that comes forward under him goes over the turf instead of lifting him.
    if (tick > 40) clearBoots(model);
    if (tick < DIVE_TICKS) layOnTurf(model, along(memory.forwards ? DIVE_FORWARD.rest : DIVE.rest, tick), smooth(8, 13, tick) * (1 - smooth(50, 58, tick)));
    steadyLimbs(ctx, memory);
    restOnTurf(model);
    // The arms that push him over do it in more than one tick; a finger may be in the grass meanwhile.
    const hips = model.joints.hips.position;
    if (!memory.forwards && tick > 30 && tick < 43 && steps > 0 && hips.y > memory.hipsY) hips.y = Math.min(hips.y, memory.hipsY + 0.05 * steps);
    memory.hipsY = hips.y;
    return;
  }
  if (memory.shows > 0) {
    applyClip(model, memory.wide ? BLOCK.boots : COIL.boots, memory.showTick, smoothShare(memory.shows), model.recipe.seed % 2 > 0);
    steadyLimbs(ctx, memory);
    clearBoots(model); restOnTurf(model);
    return;
  }
  steadyLimbs(ctx, memory);
  if (action === 'keeper-smother' && ticks < ctx.duration) restOnTurf(model, smooth(4, 10, ticks) * (1 - smooth(25, 32, ticks)));
  else {
    clearBoots(model);
    // A knee on the turf carries him.
    if (memory.brace > 0 || ticks < 12) restOnTurf(model);
  }
}

/** Out of arm's reach the hips go on towards the ball, over boots that stay where they are. */
function bringShouldersTo(model: ProceduralFootballer, ball: THREE.Vector3, weight: number): void {
  measureBody(model);
  PLACE.copy(POINTS[LEFT_ARM]).add(POINTS[RIGHT_ARM]).multiplyScalar(0.5);
  const reach = model.joints.leftForearm.position.length() + model.joints.leftHand.position.length() + 0.15;
  PLACE.subVectors(ball, PLACE);
  const missing = PLACE.length() - reach;
  if (missing <= 0) return;
  PLACE.setLength(Math.min(0.45, missing) * weight);
  moveOverBoots(model, PLACE.x, clamp(PLACE.y, Math.min(0, Math.max(-0.2, 0.5 - model.joints.hips.position.y)), 0.08), PLACE.z);
}

const ACROSS = new THREE.Vector3(), OUT = new THREE.Vector3(), MIDDLE = new THREE.Vector3();
/** Both palms on the ball, one from each side and a little behind it. */
function handsOnBall(model: ProceduralFootballer, ball: THREE.Vector3, weight: number, spread: number, main: Side, other: number): void {
  measureBody(model);
  MIDDLE.copy(POINTS[LEFT_ARM]).add(POINTS[RIGHT_ARM]).multiplyScalar(0.5);
  OUT.subVectors(ball, MIDDLE);
  const distance = OUT.length() || 1; OUT.divideScalar(distance);
  ACROSS.set(1, 0, 0).applyQuaternion(TURNS[CHEST]); ACROSS.addScaledVector(OUT, -ACROSS.dot(OUT));
  if (ACROSS.lengthSq() < 1e-4) ACROSS.set(1, 0, 0);
  ACROSS.normalize();
  // At full stretch the fingers meet it from behind; close to the chest the arms go round it.
  const behind = lerp(0.05, 0.17, smooth(0.35, 0.62, distance));
  for (const side of SIDES) {
    const sign = side === 'left' ? 1 : -1;
    aimHand(model, side, ball.x - OUT.x * behind + ACROSS.x * sign * spread, Math.max(0.1, ball.y - OUT.y * behind + ACROSS.y * sign * spread), ball.z - OUT.z * behind + ACROSS.z * sign * spread, side === main ? weight : weight * other);
  }
}

/** No limb turns faster than a man can turn it: what the ball asks for in one tick is made up over the next ones. */
function steadyLimbs(ctx: PoseContext, memory: KeeperMemory): void {
  const { j } = ctx, steps = Math.max(0, ctx.elapsed * 60);
  for (let i = 0; i < LIMBS.length; i++) {
    const joint = j[LIMBS[i]].quaternion, before = memory.limbs[i];
    if (memory.shown) {
      const angle = before.angleTo(joint), most = (i < 4 ? 24 : i < 8 ? 30 : 12) * DEGREES * steps;
      if (angle > most) joint.copy(before.slerp(joint, most / angle));
    }
    before.copy(joint);
  }
  memory.shown = true;
}
const LIMBS = ['leftArm', 'leftForearm', 'rightArm', 'rightForearm', 'leftThigh', 'leftShin', 'rightThigh', 'rightShin', 'head'] as const;
