import * as THREE from 'three';
import type { PlayerRuntimeSnapshot } from '../../../models/match.model';
import { ACTION_CONTACT_TICKS, ACTION_DURATION_TICKS, isLocomotionAction } from '../../../core/football/action-timing';
import type { ProceduralFootballer } from '../three-player.factory';
import { footOnBallSide, kickingFoot, poseBall, poseOverhead, settleBall } from './ball-pose';
import { clipSet } from './clip-store';
import { poseContact, settleContact } from './contact-pose';
import { celebratesWithOpenHands, poseEmotion, poseExpression, settleEmotion } from './emotion-pose';
import { aimFoot, ANKLE_HEIGHT } from './keyed-clip';
import { poseKeeper, settleKeeper } from './keeper-pose';
import { blendSecondsFor } from './kick-phase';
import { advanceGait, newGait, strideFor, turnStepAmount } from './locomotion';
import { poseJockey, poseLocomotion, settleLocomotion } from './locomotion-pose';
import { steadyBody } from './steady-body';
import { CONTEXT, jointList, liftBuriedFoot, PoseContext, poseMemory, PoseMood, TAU } from './pose-context';
import { FOOT_OF, hypot, SHIN_OF, THIGH_OF } from './pose-math';

const BLEND_SECONDS = 0.14;

/**
 * Continuous, distance-driven locomotion and simulation-timed action poses. The order matters:
 *
 * 1. `pose...` of every area on top of the gait: these are cross-faded when the action changes.
 * 2. The look at the ball, then the cross-fade.
 * 3. `settle...` of every area and the contact of the foot: solved afresh every frame, never faded.
 * 4. `steadyBody`: no limb faster than a body can move it. What is shown in the end is remembered as the start of the next fade.
 *
 * `limp` is a render-only 0 to 1 flag (the renderer reads it from the match, the simulation and its hashes never see it):
 * the hurt leg drags, the body drops and leans onto the other leg. `mood` is render-only as well.
 */
export function poseFootballer(model: ProceduralFootballer, state: PlayerRuntimeSnapshot, tick: number, time: number, reducedMotion = false, chargePower = 0, lookAt?: { x: number; y: number; z?: number }, limp = 0, mood?: PoseMood): void {
  const ctx = readContext(model, state, tick, time, reducedMotion, chargePower, lookAt, limp, mood);
  poseExpression(ctx);
  // What a limit has held back would arrive with the second drawing of the same tick, although no time has passed.
  if (ctx.still) { recall(ctx); finish(ctx); return; }
  for (const joint of jointList(model)) joint.rotation.set(0, 0, 0);

  poseLocomotion(ctx);
  poseBall(ctx);
  poseJockey(ctx);
  poseContact(ctx);
  poseOverhead(ctx);
  poseKeeper(ctx);
  poseEmotion(ctx);

  lookAtBall(ctx);
  crossFade(ctx);

  settleLocomotion(ctx);
  settleKeeper(ctx);
  settleBall(ctx);
  settleContact(ctx);
  meetBall(ctx);
  settleEmotion(ctx);
  steadyBody(ctx);
  finish(ctx);
}

/** Everything the modules read, and the clocks of the figure's memory. */
function readContext(model: ProceduralFootballer, state: PlayerRuntimeSnapshot, tick: number, time: number, reducedMotion: boolean, chargePower: number, lookAt: PoseContext['lookAt'], limp: number, mood: PoseMood | undefined): PoseContext {
  const ctx = CONTEXT, memory = poseMemory(model);
  const speed = hypot(state.vx, state.vy);
  // Facing change per second drives a lean into turns.
  const facing = Math.atan2(state.facingX, state.facingY);
  const elapsed = time - memory.time;
  let turnAngle = 0;
  if (memory.initialised && elapsed > 0 && elapsed < 0.25) {
    turnAngle = Math.atan2(Math.sin(facing - memory.facing), Math.cos(facing - memory.facing));
    memory.yawRate += (turnAngle / elapsed - memory.yawRate) * Math.min(1, elapsed * 10);
  } else if (!memory.initialised || elapsed < 0) memory.yawRate = 0;
  // Start a cross-fade from the last shown pose whenever the action changes, or when the same one starts afresh: a pass after a
  // pass, a kick given up and tried again. A first touch follows the ball by itself, whatever the clock of the action says.
  const again = memory.started !== state.actionStartedTick && tick > memory.tick && state.action !== 'receive' && !isLocomotionAction(state.action);
  const tickStep = tick - memory.tick;
  ctx.fresh = !memory.initialised || elapsed < 0 || elapsed >= 0.25 || tickStep < 0 || tickStep > 15;
  // Further than he can have run: he has been put somewhere else, for a corner or a kick-off. A few steps away only the boots start
  // anew, body and arms still fade.
  const way = hypot(state.x - memory.x, state.y - memory.y), placed = !ctx.fresh && way > Math.min(3, 0.35 + 1.5 * Math.max(speed, memory.speed) * Math.max(tickStep / 60, elapsed));
  if (placed) ctx.fresh = true;
  const contactTick = state.contact?.tick ?? -1;
  ctx.still = !ctx.fresh && elapsed === 0 && tickStep === 0 && memory.action === state.action && memory.started === state.actionStartedTick && memory.contact === contactTick
    && memory.x === state.x && memory.y === state.y && memory.facing === facing && memory.speed === speed
    && memory.distance === (state.animationDistance ?? 0) && memory.calm === reducedMotion && memory.limp === limp && memory.mood === (mood?.kind ?? '');
  // Somewhere else or at another time there is nothing to come from.
  if (ctx.fresh && !(placed && way <= 3)) memory.blendStart = -1;
  else if (placed || memory.action !== state.action || again) {
    for (let i = 0; i < memory.from.length; i++) memory.from[i].copy(memory.previous[i]);
    memory.fromHips.copy(memory.previousHips);
    memory.blendStart = time;
  }
  memory.action = state.action; memory.started = state.actionStartedTick;

  ctx.model = model; ctx.j = model.joints; ctx.state = state; ctx.action = state.action; ctx.memory = memory;
  ctx.tick = tick; ctx.time = time; ctx.elapsed = elapsed;
  ctx.ticks = Math.max(0, tick - state.actionStartedTick);
  ctx.age = ctx.ticks / 60;
  ctx.duration = ACTION_DURATION_TICKS[state.action] ?? 12;
  ctx.contactTicks = ACTION_CONTACT_TICKS[state.action] ?? 0;
  ctx.speed = speed;
  ctx.run = THREE.MathUtils.clamp(speed / 7.8, 0, 1);
  ctx.forwardVelocity = speed > 0.01 ? (state.vx * state.facingX + state.vy * state.facingY) / speed : 1;
  ctx.sideVelocity = speed > 0.01 ? (state.vx * state.facingY - state.vy * state.facingX) / speed : 0;
  ctx.facing = facing; ctx.yawRate = memory.yawRate;
  // Taller players take longer strides, and every player a longer one the faster he runs.
  ctx.stride = strideFor(speed, model.recipe.height);
  // A slow player who turns steps on the spot instead of rotating with his feet nailed to the turf.
  ctx.cycle = advanceGait(memory.gait, state.animationDistance ?? 0, speed, model.recipe.height, speed < 1 ? Math.abs(turnAngle) * 0.28 : 0);
  ctx.phase = ctx.cycle * TAU;
  ctx.moving = Math.max(Math.min(1, speed / 0.8), turnStepAmount(memory.yawRate, speed));
  ctx.clips = model.goalkeeper ? null : clipSet();
  // With the ball in his hands, or waiting for a shot, a keeper draws back no leg for the button.
  ctx.reducedMotion = reducedMotion; ctx.chargePower = state.action.startsWith('keeper-') ? 0 : chargePower; ctx.lookAt = lookAt; ctx.limp = limp; ctx.mood = mood;
  ctx.kickSide = kickingFoot(model, state, lookAt);
  ctx.ballSide = footOnBallSide(model, state, lookAt);
  ctx.ballOther = ctx.ballSide === 'right' ? 'left' : 'right';
  // Kicks with a wind-up cross-fade quickly; a long blend would smear the swing out before the foot reaches the ball.
  ctx.blendSeconds = blendSecondsFor(ctx.contactTicks, BLEND_SECONDS);
  ctx.gazeWeight = 1; ctx.contactWeight = 1;
  return ctx;
}

/** Look at the ball: head first, chest partially; a carrier looks down at the ball. */
function lookAtBall(ctx: PoseContext): void {
  const { j, state, lookAt, gazeWeight } = ctx;
  if (!lookAt || gazeWeight <= 0 || state.action === 'celebrate' || state.action.startsWith('keeper-')) return;
  const dx = lookAt.x - state.x, dy = lookAt.y - state.y;
  const forward = dx * state.facingX + dy * state.facingY, lateral = dx * state.facingY - dy * state.facingX;
  const distance = hypot(forward, lateral);
  if (distance > 0.6) {
    const yaw = THREE.MathUtils.clamp(Math.atan2(lateral, forward), -1.1, 1.1);
    j.head.rotation.y = gazeWeight < 1 ? THREE.MathUtils.lerp(j.head.rotation.y, yaw * 0.7, gazeWeight) : yaw * 0.7;
    j.chest.rotation.y += yaw * 0.25 * gazeWeight;
    j.head.rotation.x += THREE.MathUtils.clamp(0.5 / distance, 0, 0.25) * gazeWeight;
  } else j.head.rotation.x += 0.25 * gazeWeight;
}

const BLEND_TARGET = new THREE.Quaternion();
/** The pose of this moment as the start of the next fade. */
function remember({ model, j, memory }: PoseContext): void {
  const joints = jointList(model);
  for (let i = 0; i < joints.length; i++) memory.previous[i].copy(joints[i].quaternion);
  memory.previousHips.copy(j.hips.position);
}

/** The last pose shown, back on the joints. */
function recall({ model, j, memory }: PoseContext): void {
  const joints = jointList(model);
  for (let i = 0; i < joints.length; i++) joints[i].quaternion.copy(memory.previous[i]);
  j.hips.position.copy(memory.previousHips);
}

/** Fade into the new action; contact and keeper solvers after it stay exact. */
function crossFade(ctx: PoseContext): void {
  const { model, j, memory } = ctx, joints = jointList(model);
  const blend = memory.blendStart >= 0 ? THREE.MathUtils.smoothstep(ctx.time - memory.blendStart, 0, ctx.blendSeconds) : 1;
  if (blend < 1) {
    // slerpQuaternions would alias its target with the second argument; blend through a temporary.
    for (let i = 0; i < joints.length; i++) {
      BLEND_TARGET.copy(joints[i].quaternion);
      joints[i].quaternion.copy(memory.from[i]).slerp(BLEND_TARGET, blend);
    }
    j.hips.position.lerpVectors(memory.fromHips, j.hips.position, blend);
  } else memory.blendStart = -1;
  // A celebration goes back to this after the feet and hands have been solved.
  if (ctx.action === 'celebrate') remember(ctx);
}

const CONTACT_OLD = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];
/** The foot that touches the ball is on it at the contact tick and lets go over the next nine. */
function meetBall(ctx: PoseContext): void {
  const { model, j, state, tick } = ctx, contact = state.contact;
  // Circling or turning over the ball the feet follow the move, not the small touches in between.
  if (contact?.kind !== 'foot' || ctx.contactWeight <= 0 || tick < contact.tick || tick - contact.tick >= 9 || state.action === 'step-over' || state.action === 'roulette') return;
  const maximumReach = model.thighLength + model.shinLength - 0.014;
  const dx = contact.x - state.x, dy = contact.y - state.y;
  const forward = dx * state.facingX + dy * state.facingY - 0.31;
  const lateral = dx * state.facingY - dy * state.facingX;
  const distance = hypot(forward, lateral);
  // A ball in the air (volley) is met with a raised ankle; on the ground it is the old ankle height of 11 cm.
  const ankle = Math.min(maximumReach * 0.7, Math.max(0.11, contact.z - 0.08));
  const raised = ankle > 0.2;
  const reachable = raised ? hypot(forward, lateral, Math.max(0, j.hips.position.y - ankle)) < maximumReach * 0.97 : distance < maximumReach * 0.85;
  if (state.action === 'bicycle-kick' || !reachable) return;
  const weight = Math.max(0, 1 - (tick - contact.tick) / 9) * ctx.contactWeight;
  const targetDrop = Math.sqrt(Math.max(0.2, maximumReach * maximumReach - distance * distance));
  // The hips come back up with the leg; held down they would push the standing boot into the turf.
  if (!raised) j.hips.position.y = THREE.MathUtils.lerp(j.hips.position.y, Math.min(j.hips.position.y, 0.11 + targetDrop), weight);
  const thigh = j[THIGH_OF[contact.foot]], shin = j[SHIN_OF[contact.foot]], foot = j[FOOT_OF[contact.foot]];
  CONTACT_OLD[0].copy(thigh.quaternion); CONTACT_OLD[1].copy(shin.quaternion); CONTACT_OLD[2].copy(foot.quaternion);
  // The hips may be turned into the run or lean into a curve.
  aimFoot(model, contact.foot, lateral, ankle - ANKLE_HEIGHT, forward);
  thigh.quaternion.copy(CONTACT_OLD[0].slerp(thigh.quaternion, weight));
  shin.quaternion.copy(CONTACT_OLD[1].slerp(shin.quaternion, weight));
  foot.quaternion.copy(CONTACT_OLD[2].slerp(foot.quaternion, weight));
  if (!raised && state.action !== 'slide') liftBuriedFoot(model, contact.foot === 'right' ? 'left' : 'right');
}

const GAZE = { x: 0, y: 0, z: 0 };
/** Bones that follow from the finished pose, and the memory for the next frame. */
function finish(ctx: PoseContext): void {
  const { model, state, lookAt, memory } = ctx;
  if (model.finishPose) {
    if (lookAt) {
      const dx = lookAt.x - state.x, dy = lookAt.y - state.y;
      GAZE.x = dx * state.facingY - dy * state.facingX; GAZE.y = (lookAt.z ?? 0) + 0.11; GAZE.z = dx * state.facingX + dy * state.facingY;
    }
    model.finishPose(state.action, ctx.speed, lookAt && state.action !== 'celebrate' ? GAZE : undefined, state.action === 'celebrate' && celebratesWithOpenHands(model) ? 0.15 : undefined);
  }
  remember(ctx);
  memory.facing = ctx.facing;
  memory.time = ctx.time;
  memory.tick = ctx.tick; memory.x = state.x; memory.y = state.y;
  memory.speed = ctx.speed; memory.distance = state.animationDistance ?? 0; memory.calm = ctx.reducedMotion; memory.limp = ctx.limp; memory.mood = ctx.mood?.kind ?? ''; memory.contact = state.contact?.tick ?? -1;
  memory.initialised = true;
}

/**
 * Largest drift of a planted foot against the ground, in metres per `step` of travel (0 = perfectly planted).
 * The figure runs straight along +Z at `speed`; a foot counts as planted while it is in the stance part of its
 * cycle in both of two consecutive poses. The Player Studio and the tests use it to catch foot sliding.
 */
export function measureFootSlide(model: ProceduralFootballer, base: PlayerRuntimeSnapshot, speed: number, step = 0.05, samples = 120, limp = 0): number {
  const memory = poseMemory(model);
  memory.gait = newGait();
  const world = new THREE.Vector3();
  const feet = [model.joints.leftFoot, model.joints.rightFoot];
  let previous: { z: number; stance: boolean }[] | null = null;
  let worst = 0;
  for (let i = 0; i < samples; i++) {
    const distance = i * step;
    model.mesh.position.set(0, 0, distance);
    model.mesh.updateMatrixWorld(true);
    poseFootballer(model, { ...base, vx: 0, vy: speed, facingX: 0, facingY: 1, animationDistance: distance, action: 'jog' }, 60, 1 + distance / Math.max(speed, 0.1), true, 0, undefined, limp);
    model.mesh.updateMatrixWorld(true);
    const cycle = memory.gait.cycle;
    const current = feet.map((foot, index) => {
      const t = (((cycle + (index === 0 ? 0 : 0.5)) % 1) + 1) % 1;
      foot.getWorldPosition(world);
      return { z: world.z, stance: t < 0.22 };
    });
    if (previous) current.forEach((now, index) => { if (now.stance && previous![index].stance) worst = Math.max(worst, Math.abs(now.z - previous![index].z)); });
    previous = current;
  }
  model.mesh.position.set(0, 0, 0);
  return worst;
}
