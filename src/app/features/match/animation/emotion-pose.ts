import * as THREE from 'three';
import { actionIsPlaying, isLocomotionAction } from '../../../core/football/action-timing';
import type { Joint, ProceduralFootballer } from '../three-player.factory';
import { AEROPLANE_LANDED, CELEBRATION_CLIPS, Emotion, emotionTime, MOOD_CLIPS, MoodKind, ON_THE_SPOT, Reach, RUN_UP } from './clips-emotion';
import { aimHand, applyClip, LOWER_BODY, UPPER_BODY } from './keyed-clip';
import { jointList, PoseContext, PoseMood, Side } from './pose-context';
import { ARM_OF, FOREARM_OF, hypot } from './pose-math';

/** Area S3: faces, celebrations and moods. */

/** The celebration of this player: the one the Legends Path chose for him (1 to 5), otherwise one of twelve by his seed. */
export function celebrationVariant(model: ProceduralFootballer): number { return model.cheer ?? model.recipe.seed % CELEBRATION_CLIPS.length; }

/** Wide arms, a hand at the ear, a cradle, a salute: no fists. */
const OPEN_HANDED: ReadonlySet<number> = new Set([2, 4, 7, 9, 11]);
export function celebratesWithOpenHands(model: ProceduralFootballer): boolean { return OPEN_HANDED.has(celebrationVariant(model)); }

/** Cross-fade into a celebration: he comes out of a shot or a run, not out of a cut. */
const CELEBRATION_BLEND = 0.24;
/** Seconds a mood takes to come, and to go once play is on again. */
const MOOD_IN = 0.3, MOOD_OUT = 0.24;
/** Whoever walks faster than this has something else in mind (m/s). */
const MOOD_SPEED = 1.5;

interface MoodMemory {
  kind: MoodKind | null; since: number; weight: number; x: number | undefined; y: number | undefined;
  /** Hips and legs as the mood wants them, and how much of that shows: the gait plants its own feet after the fade. */
  lower: THREE.Quaternion[]; hipsAt: THREE.Vector3; legs: number;
  /** Start of the celebration under way and whether he stood still then. */
  cheerFrom: number; standing: boolean;
}
const LOWER_JOINTS: readonly Joint[] = ['hips', 'leftThigh', 'leftShin', 'leftFoot', 'rightThigh', 'rightShin', 'rightFoot'];
const MOODS = new WeakMap<ProceduralFootballer, MoodMemory>();

function moodMemory(model: ProceduralFootballer): MoodMemory {
  let memory = MOODS.get(model);
  if (!memory) MOODS.set(model, memory = { kind: null, since: 0, weight: 0, x: undefined, y: undefined, lower: LOWER_JOINTS.map(() => new THREE.Quaternion()), hipsAt: new THREE.Vector3(), legs: 0, cheerFrom: NaN, standing: false });
  return memory;
}

/** What the last `poseFootballer` showed of his mood, 0 to 1. */
export function moodWeight(model: ProceduralFootballer): number { return MOODS.get(model)?.weight ?? 0; }

/** Left-footed players celebrate the other way round, where that makes sense. */
export function mirrored(model: ProceduralFootballer, emotion: Emotion): boolean { return !emotion.oneSided && model.footedness < 0; }

function moodOf(mood: PoseMood | undefined): MoodKind | null {
  return mood && Object.prototype.hasOwnProperty.call(MOOD_CLIPS, mood.kind) ? mood.kind as MoodKind : null;
}

/** Jaw and brows of the built-in heads and the mouth of the modelled one; runs before anything else. */
export function poseExpression(ctx: PoseContext): void {
  const { action, age, reducedMotion, model } = ctx;
  const effort = action === 'shot' || action === 'keeper-dive' || action === 'stumble' || action === 'fall';
  let jaw = effort ? .003 * (1 - THREE.MathUtils.smoothstep(age, .14, .48)) : 0;
  const mood = moodOf(ctx.mood);
  const emotion = action === 'celebrate' && !mood ? CELEBRATION_CLIPS[celebrationVariant(model)] : mood ? MOOD_CLIPS[mood] : undefined;
  if (emotion) {
    // A long roar that never quite stops: the voice swells and falls.
    const swell = .62 + .38 * Math.sin(age * 5.3 + model.recipe.seed % 7);
    jaw = Math.max(jaw, .008 * emotion.roar * swell * (action === 'celebrate' ? THREE.MathUtils.smoothstep(age, .05, .35) : moodWeight(model)));
  }
  ctx.model.setExpression(reducedMotion ? 0 : jaw, reducedMotion ? 0 : effort ? jaw * .65 : ctx.run * .0015);
}

/** Before the look at the ball and the cross-fade, over the gait and every action. */
export function poseEmotion(ctx: PoseContext): void {
  const { model, action, elapsed, tick, mood } = ctx, memory = moodMemory(model);
  const wanted = moodOf(mood);
  const free = action === 'celebrate' || (isLocomotionAction(action) ? action !== 'carry' && action !== 'close-control' && action !== 'jockey' && !action.startsWith('keeper-') : !actionIsPlaying(action, ctx.state.actionStartedTick, tick));
  // Raised arms go with any pace, everything else needs a man who stands or walks.
  const calm = wanted === 'join' ? 1 : 1 - THREE.MathUtils.smoothstep(ctx.speed, MOOD_SPEED * 0.6, MOOD_SPEED);
  const target = wanted && free && (wanted === memory.kind || memory.weight <= 0 || ctx.fresh) ? calm : 0;
  if (ctx.fresh) memory.weight = wanted && tick - mood!.since > MOOD_IN * 60 ? target : 0;
  if (wanted && (memory.weight <= 0 || ctx.fresh || memory.kind === wanted)) { memory.kind = wanted; memory.since = mood!.since; memory.x = mood!.x; memory.y = mood!.y; }
  if (!ctx.fresh && elapsed > 0) {
    const step = elapsed / (target > memory.weight ? MOOD_IN : MOOD_OUT);
    memory.weight += THREE.MathUtils.clamp(target - memory.weight, -step, step);
  }
  if (memory.weight <= 0) memory.kind = null;
  memory.legs = 0;

  if (action === 'celebrate') {
    ctx.blendSeconds = CELEBRATION_BLEND;
    // The ball he has just struck is no longer his business.
    ctx.contactWeight = 0;
    if (!wanted) poseCelebration(ctx, 1 - memory.weight);
  }
  if (memory.kind && memory.weight > 0) poseMood(ctx, memory);
}

/**
 * After the cross-fade and all solvers. A celebration rules the whole body, a mood the legs of a man who stands: whatever the
 * settling of planted feet made of them is taken back.
 */
export function settleEmotion(ctx: PoseContext): void {
  const { model, j } = ctx;
  if (ctx.action === 'celebrate') {
    const joints = jointList(model), { previous, previousHips } = ctx.memory;
    for (let i = 0; i < joints.length; i++) joints[i].quaternion.copy(previous[i]);
    j.hips.position.copy(previousHips);
    keepOverTurf(model);
    return;
  }
  const memory = MOODS.get(model);
  if (!memory || memory.legs <= 0) return;
  for (let i = 0; i < LOWER_JOINTS.length; i++) j[LOWER_JOINTS[i]].quaternion.slerp(memory.lower[i], memory.legs);
  j.hips.position.lerp(memory.hipsAt, memory.legs);
  keepOverTurf(model);
}

/** Half way between two poses a boot or a knee can dip into the turf: the whole man is lifted by as much. */
function keepOverTurf(model: ProceduralFootballer): void {
  let lowest = 0;
  for (const [joint, y, z] of TOUCHING) lowest = Math.min(lowest, bodyPoint(model, joint, 0, y, z, PLACE).y);
  model.joints.hips.position.y -= lowest;
}
const TOUCHING: readonly (readonly [Joint, number, number])[] = (['left', 'right'] as const).flatMap((side) => [
  [`${side}Foot`, -0.105, 0.15], [`${side}Foot`, -0.105, -0.06], [`${side}Foot`, -0.05, 0.19], [`${side}Shin`, 0, 0.055], [`${side}Shin`, -0.04, 0.05],
] as const);

function poseCelebration(ctx: PoseContext, weight: number): void {
  const { model, state } = ctx, memory = moodMemory(model);
  if (memory.cheerFrom !== state.actionStartedTick || ctx.fresh) { memory.cheerFrom = state.actionStartedTick; memory.standing = ctx.speed < 0.2 && ctx.ticks < 20; }
  const wanted = celebrationVariant(model), variant = memory.standing ? ON_THE_SPOT[wanted] ?? wanted : wanted, emotion = CELEBRATION_CLIPS[variant] ?? CELEBRATION_CLIPS[0];
  play(ctx, emotion, ctx.ticks + (memory.standing ? RUN_UP[variant] ?? 0 : 0), weight, weight);
  if (emotion === CELEBRATION_CLIPS[2]) {
    const time = ctx.reducedMotion ? emotion.still : emotionTime(AEROPLANE_LANDED, ctx.ticks);
    // The aeroplane needs its own legs only when it no longer runs.
    applyClip(model, AEROPLANE_LANDED.clip, time, weight * (1 - THREE.MathUtils.smoothstep(ctx.speed, 0.4, 2)) * THREE.MathUtils.smoothstep(ctx.ticks, 0, 20));
  }
}

function poseMood(ctx: PoseContext, memory: MoodMemory): void {
  const { model, j, state } = ctx, kind = memory.kind!, emotion = MOOD_CLIPS[kind], weight = THREE.MathUtils.smoothstep(memory.weight, 0, 1);
  // Walking he keeps the legs of the gait.
  const legs = weight * (1 - THREE.MathUtils.smoothstep(ctx.speed, 0.15, 0.7));
  // No two players do the same thing at the same moment.
  const ticks = Math.max(0, ctx.tick - memory.since + (kind === 'cheer' || kind === 'applaud' || kind === 'join' ? model.recipe.seed % 23 : 0));
  play(ctx, emotion, ticks, weight, legs);
  if (emotion.legs) {
    memory.legs = legs;
    for (let i = 0; i < LOWER_JOINTS.length; i++) memory.lower[i].copy(j[LOWER_JOINTS[i]].quaternion);
    memory.hipsAt.copy(j.hips.position);
  }
  ctx.gazeWeight = Math.min(ctx.gazeWeight, 1 - weight * (1 - emotion.gaze));
  if (memory.x === undefined || memory.y === undefined) return;
  const dx = memory.x - state.x, dy = memory.y - state.y;
  const ahead = dx * state.facingX + dy * state.facingY, left = dx * state.facingY - dy * state.facingX;
  if (kind === 'embrace') embrace(ctx.model, ahead, left, ticks, weight, ctx.reducedMotion);
  else if (hypot(ahead, left) > 0.6) {
    // Towards the one he means: a part of the turn in every joint of the trunk, most of it in the neck.
    const yaw = THREE.MathUtils.clamp(Math.atan2(left, ahead), -1.35, 1.35) * weight;
    if (kind === 'protest' || kind === 'thumb' || kind === 'applaud') {
      j.spine.quaternion.premultiply(TURN.setFromAxisAngle(UP, yaw * 0.22));
      j.chest.quaternion.premultiply(TURN.setFromAxisAngle(UP, yaw * 0.3));
      j.head.quaternion.premultiply(TURN.setFromAxisAngle(UP, yaw * 0.4));
    }
  }
}

/** The nearer hand lies on the shoulder on his side, the other one pats him on the back. */
export function embrace(model: ProceduralFootballer, ahead: number, left: number, ticks: number, weight: number, still: boolean): void {
  const distance = hypot(ahead, left);
  if (distance > 1.15 || ahead < 0.1) return;
  const share = weight * THREE.MathUtils.smoothstep(ticks, 4, 22) * (1 - THREE.MathUtils.smoothstep(distance, 0.95, 1.15));
  const scale = model.recipe.height / 1.82, pat = still ? 0 : Math.max(0, Math.sin(ticks * 0.3)) * 0.07;
  const ux = left / distance, uz = ahead / distance;
  // Both hands end short of his middle, one on each side of the line between the two.
  const reach = distance - 0.1;
  reachFor(model, 'left', ux * reach + uz * 0.2, 1.43 * scale, uz * reach - ux * 0.2, share);
  reachFor(model, 'right', ux * (reach - pat) - uz * 0.17, 1.33 * scale + pat * 0.4, uz * (reach - pat) + ux * 0.17, share);
}

const TURN = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), PLACE = new THREE.Vector3();

/**
 * aimHand, with the upper arm turned about its own length until the elbow bends like a hinge, as it does in the clips. Without
 * it the two rotations can be half a turn apart, and the blend between them jumps from one way round to the other.
 */
export function reachFor(model: ProceduralFootballer, side: Side, x: number, y: number, z: number, weight: number, elbow?: number): void {
  const arm = model.joints[ARM_OF[side]].quaternion, forearm = model.joints[FOREARM_OF[side]].quaternion;
  ARM.copy(arm); FOREARM.copy(forearm);
  aimHand(model, side, x, y, z, 1, elbow);
  const down = REST.set(0, -1, 0).applyQuaternion(forearm), bend = hypot(down.x, down.z);
  // A straight arm has no such direction; the turn fades out before that.
  const turn = Math.atan2(down.x, down.z) * THREE.MathUtils.smoothstep(bend, 0.05, 0.35);
  arm.multiply(TURN.setFromAxisAngle(UP, turn));
  forearm.premultiply(TURN.invert()).multiply(TURN.invert());
  arm.copy(ARM.slerp(arm, weight)); forearm.copy(FOREARM.slerp(forearm, weight));
  // The forearm rolls back by as much, so that the hand arrives the way it was aimed.
  forearm.multiply(TURN.setFromAxisAngle(UP, -turn * weight));
}
const ARM = new THREE.Quaternion(), FOREARM = new THREE.Quaternion(), REST = new THREE.Vector3();

function play(ctx: PoseContext, emotion: Emotion, ticks: number, weight: number, legs: number): void {
  playEmotion(ctx.model, emotion, ticks, weight, legs, ctx.reducedMotion, mirrored(ctx.model, emotion));
}

/** The clip of an emotion with its hands on the body; `legs` is the weight of hips and legs, `still` shows its one telling moment. */
export function playEmotion(model: ProceduralFootballer, emotion: Emotion, ticks: number, weight: number, legs: number, still: boolean, mirror: boolean): void {
  const time = still ? emotion.still : emotionTime(emotion, ticks);
  // One pass for hips and legs, one for the rest: between them the gait may keep the legs.
  if (legs === weight) applyClip(model, emotion.clip, time, weight, mirror);
  else {
    applyClip(model, emotion.clip, time, legs, mirror, false, LOWER_BODY);
    applyClip(model, emotion.clip, time, weight, mirror, false, UPPER_BODY);
  }
  for (const reach of emotion.reaches) {
    const share = holdAt(reach.hold, time) * weight;
    if (share <= 0) continue;
    const side = mirror ? OTHER[reach.side] : reach.side, scale = model.recipe.height / 1.82;
    if (reach.joint === 'head' && model.headForm) { const on = model.headForm.on(reach.at[0] * (mirror ? -1 : 1), reach.at[1], reach.at[2], PLACE); bodyPoint(model, 'head', on.x, on.y, on.z, PLACE); }
    else bodyPoint(model, mirror ? otherJoint(reach.joint) : reach.joint, reach.at[0] * scale * (mirror ? -1 : 1), reach.at[1] * scale, reach.at[2] * scale, PLACE);
    reachFor(model, side, PLACE.x, PLACE.y, PLACE.z, share);
  }
}

const OTHER: Record<Side, Side> = { left: 'right', right: 'left' };
const OTHER_JOINT: Partial<Record<Joint, Joint>> = { leftThigh: 'rightThigh', rightThigh: 'leftThigh', leftShin: 'rightShin', rightShin: 'leftShin' };
function otherJoint(joint: Joint): Joint { return OTHER_JOINT[joint] ?? joint; }

function holdAt(hold: Reach['hold'], time: number): number {
  let i = 0;
  while (i + 2 < hold.length && time >= hold[i + 2]) i += 2;
  if (i + 2 >= hold.length || time <= hold[i]) return hold[i + 1];
  return THREE.MathUtils.lerp(hold[i + 1], hold[i + 3], THREE.MathUtils.smoothstep(time, hold[i], hold[i + 2]));
}

/** A point given in the axes of a joint, in figure space, from the joints alone. */
export function bodyPoint(model: ProceduralFootballer, joint: Joint, x: number, y: number, z: number, out: THREE.Vector3): THREE.Vector3 {
  out.set(x, y, z);
  const hips = model.joints.hips;
  for (let bone: THREE.Object3D = model.joints[joint]; ; bone = bone.parent!) {
    out.applyQuaternion(bone.quaternion).add(bone.position);
    if (bone === hips || !bone.parent) return out;
  }
}
