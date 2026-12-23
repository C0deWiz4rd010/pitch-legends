import * as THREE from 'three';
import type { ProceduralFootballer } from '../three-player.factory';
import { boneSlot, ClipSet, sampleLocomotion } from './clip-store';
import { ARMS, BACKPEDAL, BRAKE, CUT, HANDS_ON_HIPS, HANDS_ON_KNEES, JOCKEY, LOOSEN, SIDESTEP, STRETCH_BACK, TRUNK } from './clips-locomotion';
import { adoptFeet, advancePlan, fitLegs, footPlan, GAIT_ACTIONS, LEG_ACTIONS, Plan, solveLegs } from './foot-planner';
import { applyClip, clipFade, KeyedClip, pickVariant } from './keyed-clip';
import { limpLoad } from './kick-phase';
import { frac } from './locomotion';
import { hurtLeg, PoseContext } from './pose-context';
import { ARM_OF, FOREARM_OF } from './pose-math';

/**
 * Area Q: standing, walking, running, starting, braking, cutting, turning, sidesteps, backpedalling, jockeying, the dribbling gait
 * and limping. `foot-planner` decides where the boots are; here the body is put over them.
 */

/** Actions whose pose covers the whole body; the baked locomotion must not be laid under them. */
const NO_CLIP_ACTIONS: ReadonlySet<string> = new Set(['slide', 'fall', 'injured', 'celebrate', 'bicycle-kick', 'flying-header']);
const SIDES = ['left', 'right'] as const;
const { clamp, lerp, smoothstep } = THREE.MathUtils;

/** Runs first, for every action: the gait of the legs and the body over them, on joints that are at rest. */
export function poseLocomotion(ctx: PoseContext): void {
  const { model, j, state, memory, time, clips, reducedMotion, sideVelocity, limp } = ctx;
  const plan = advancePlan(ctx), own = LEG_ACTIONS.has(state.action), limping = limp > 0 && own;
  const { pace: speed, run } = plan;
  // Everybody who reads the gait gets the one that is shown.
  ctx.cycle = memory.gait.cycle = plan.cycle; ctx.phase = plan.cycle * Math.PI * 2; ctx.stride = plan.stride;
  const phase = ctx.phase, hurt = hurtLeg(model), calm = reducedMotion ? 0.35 : 1;
  const forward = Math.max(0, 1 - plan.side - plan.back), moving = Math.min(1, speed / 0.8);
  const { ahead, left } = plan, start = Math.max(0, ahead) * calm, brake = Math.max(0, -ahead) * between(speed, 0.2, 2.5) * calm, cut = clamp(Math.abs(left) * 1.4, 0, 1) * calm;
  const jockey = state.action === 'jockey' ? 1 : 0;

  // Height of the hips: he sinks for everything that needs grip, walks over the standing leg and springs from step to step.
  const breath = reducedMotion ? 0 : Math.sin(time * 2.2 + model.recipe.seed % 11) * 0.004 * (1 + plan.tired);
  const spring = Math.cos((plan.cycle - plan.duty / 2) * Math.PI * 4) * lerp(0.012, -0.024, between(speed, 1.6, 3)) * moving * forward;
  const crouch = 0.012 + 0.012 * moving + 0.02 * run + 0.075 * plan.side * moving + 0.05 * plan.back * moving + 0.10 * jockey + 0.05 * start + 0.08 * brake + 0.07 * cut + 0.02 * plan.tired * run;
  j.hips.position.set(0, model.hipHeight - crouch + breath + spring, 0);

  // The body falls into every change of pace: ahead for a start, back against the brake, into the curve.
  const roll = -clamp(left, -1, 1) * 0.3 * calm;
  const swing = Math.cos(phase), lean = -sideVelocity * run * 0.12, baked = clips && !NO_CLIP_ACTIONS.has(state.action) ? clipShare(ctx, speed) : 0;
  // Most of the time the baked clip covers all of this.
  if (baked < 1) {
    j.spine.rotation.set(0.13 * run + 0.1 * plan.back * moving, swing * 0.06 * run, lean);
    j.chest.rotation.y = swing * 0.14 * run;
    j.head.rotation.x = -0.08 * run;
    for (const side of SIDES) {
      const sign = side === 'left' ? 1 : -1;
      j[ARM_OF[side]].rotation.set(swing * sign * 0.62 * run, 0, sign * (0.10 + run * 0.04));
      j[FOREARM_OF[side]].rotation.x = -0.22 - run * 0.78;
    }
  }
  if (clips && baked >= 0.001) applyClipLocomotion(ctx, clips, lean, baked);
  if (own) poseBody(ctx, plan, moving, jockey, start, brake, cut);
  // Added up first: every write to a rotation costs six angle functions.
  let bend = 0.26 * start - 0.2 * brake, twist = 0;
  if (own) {
    // The hips lead: turned into the run and into the curve, the shoulders come after. The hip of the swinging leg goes along
    // with it and drops a little.
    twist = -plan.hipTurn * 0.5; j.chest.rotation.y += twist;
    j.hips.rotation.set(0.12 * start - 0.06 * brake, plan.hipTurn - swing * (0.05 + 0.1 * run) * forward * moving * calm, roll * 0.45 + Math.cos((plan.cycle - plan.duty / 2) * Math.PI * 2) * 0.045 * forward * moving * calm);
    j.hips.position.x += left * 0.05 * calm; j.hips.position.z += (0.05 * start - 0.09 * brake);
    if (plan.tired > 0) {
      bend += 0.1 * plan.tired * moving; j.head.rotation.x += 0.1 * plan.tired;
      for (const side of SIDES) j[FOREARM_OF[side]].rotation.x += 0.22 * plan.tired * run;
    }
  }
  if (!reducedMotion && speed > 0.8 && GAIT_ACTIONS.has(state.action)) {
    const motion = model.recipe.look.motion.run;
    const spread = motion === 'wide' ? .12 : motion === 'tight' ? -.065 : .025;
    for (const side of SIDES) {
      const sign = side === 'left' ? 1 : -1;
      const arm = j[ARM_OF[side]].rotation;
      arm.set(arm.x * (motion === 'wide' ? 1.12 : motion === 'tight' ? .88 : 1), arm.y, arm.z + sign * spread * run);
    }
    bend += (motion === 'tight' ? .045 : motion === 'wide' ? -.025 : .015) * run;
    j.head.rotation.x -= .015 * run;
  }
  const spine = j.spine.rotation;
  spine.set(spine.x + bend, spine.y + twist, spine.z + roll * 0.75);
  if (limping) {
    // The body drops onto the hurt leg while it carries the weight and leans away from it; the head hangs a little.
    const load = limpLoad(plan.cycle, hurt === 'left' ? 0 : plan.offset) * Math.max(moving, 0.35);
    const hurtSign = hurt === 'left' ? 1 : -1;
    j.hips.position.y -= 0.07 * limp * load;
    j.hips.rotation.z += hurtSign * 0.07 * limp * load;
    j.spine.rotation.z += -hurtSign * 0.12 * limp * (0.4 + 0.6 * load);
    j.spine.rotation.x += 0.07 * limp;
    j.head.rotation.x += 0.12 * limp;
    // It barely leaves the ground and is only dragged after him.
    const dragged = plan.feet[hurt === 'left' ? 0 : 1];
    if (!dragged.planted) { dragged.outHeight *= 1 - 0.72 * limp; dragged.outPitch *= 1 - 0.55 * limp; }
  }
  fitLegs(ctx, plan);
  // Running on and on, only the legs of `settleLocomotion` are seen.
  if (!own || plan.hold < 1 || !LEG_ACTIONS.has(plan.lastAction)) solveLegs(ctx, plan);
  if (own && ctx.lookAt) {
    // Nobody looks at a ball right behind him: without this the head jumps from one shoulder to the other as it passes there.
    const dx = ctx.lookAt.x - state.x, dy = ctx.lookAt.y - state.y;
    ctx.gazeWeight = 1 - between(Math.abs(Math.atan2(dx * state.facingY - dy * state.facingX, dx * state.facingX + dy * state.facingY)), 2.1, 2.95);
  }
}

/** What trunk and arms do for sidesteps, backpedalling, braking and cuts, and while he stands about. */
function poseBody(ctx: PoseContext, plan: Plan, moving: number, jockey: number, start: number, brake: number, cut: number): void {
  const { model, j, state } = ctx, speed = plan.pace, loop = frac(plan.cycle) * 24;
  const mirror = plan.course < 0, low = moving * between(speed, 0.5, 1.4);
  applyClip(model, SIDESTEP, loop, plan.side * low * (1 - jockey), mirror, false, TRUNK);
  applyClip(model, BACKPEDAL, loop, plan.back * low * (1 - jockey), false, false, TRUNK);
  if (brake > 0.03) applyClip(model, BRAKE, 0, Math.min(0.9, brake * 1.3), false, false, ARMS);
  if (cut > 0.05) applyClip(model, CUT, 0, Math.min(0.75, cut), plan.left < 0, false, TRUNK);
  if (start > 0.03) {
    // The first steps are pumped out of the arms.
    const pump = Math.cos(ctx.phase) * 0.5 * start;
    j.leftArm.rotation.x += pump; j.rightArm.rotation.x -= pump;
    j.leftForearm.rotation.x -= 0.35 * start; j.rightForearm.rotation.x -= 0.35 * start;
  }
  if (state.action === 'carry') {
    // The ball at his feet: chin down, arms a little wider to feel for opponents.
    j.head.rotation.x += 0.16; j.spine.rotation.x += 0.05;
    j.leftArm.rotation.z += 0.13; j.rightArm.rotation.z -= 0.13;
  }
  if (!ctx.reducedMotion && plan.gait < 0.5) poseStanding(ctx, plan);
}

const HABITS: readonly (KeyedClip | null)[] = [HANDS_ON_HIPS, null, LOOSEN, STRETCH_BACK, HANDS_ON_HIPS, null, LOOSEN];
/** Seconds between two chances of doing something with the hands. */
const HABIT_SECONDS = 7;

/** Weight from one leg to the other, a look around, and now and then something to do with the hands; everybody on his own clock. */
function poseStanding(ctx: PoseContext, plan: Plan): void {
  const { model, j, state, time } = ctx, seed = model.recipe.seed % 97, rest = between(plan.still, 0.2, 1.2);
  if (rest <= 0) return;
  // Held on one leg, then over to the other: flat ends instead of a pendulum.
  const wave = Math.sin(time * 0.62 + seed), shift = clamp(wave * 1.7, -1, 1) * rest;
  j.hips.position.x += shift * 0.045; j.hips.position.y -= Math.abs(shift) * 0.012;
  j.spine.rotation.z += shift * 0.06;
  if (state.action !== 'idle' && state.action !== 'formation' && plan.still < 3) return;
  j.head.rotation.y = Math.sin(time * 0.55 + seed * 0.7) * 0.32 * rest;
  if (model.goalkeeper) return;
  const clock = time + seed * 0.61, turn = Math.floor(clock / HABIT_SECONDS), ticks = (clock - turn * HABIT_SECONDS) * 60;
  const habit = plan.tired > 0.45 ? turn % 2 ? HANDS_ON_KNEES : HANDS_ON_HIPS : pickVariant(HABITS, model.recipe.seed, turn);
  // Only a man who has stood since before it began takes it up, so nobody drops into the middle of it.
  if (!habit || ticks > habit.length) return;
  const weight = clipFade(ticks, habit.length, 14, 14) * between(plan.still, 1.5, 2.6);
  if (weight > 0) applyClip(model, habit, ticks, weight);
}

function between(value: number, from: number, to: number): number { return smoothstep(value, from, to); }

/** Stance of a player who shadows or shields; runs after the ball actions. */
export function poseJockey(ctx: PoseContext): void {
  if (ctx.action !== 'jockey') return;
  applyClip(ctx.model, JOCKEY, frac(ctx.cycle) * 24, 1, false, false, TRUNK);
  const plan = footPlan(ctx.model);
  ctx.j.spine.rotation.y -= plan.hipTurn * 0.5; ctx.j.chest.rotation.y -= plan.hipTurn * 0.5;
  ctx.j.head.rotation.x -= 0.12;
}

/**
 * After the cross-fade: the fade mixes joints, and a planted boot would swim with it. In every action that leaves the legs to the
 * gait they are solved again for the hips as they came out of it; feet coming from another action are taken over where they are.
 */
export function settleLocomotion(ctx: PoseContext): void {
  const plan = footPlan(ctx.model), own = LEG_ACTIONS.has(ctx.action), before = plan.lastAction;
  plan.lastAction = ctx.action;
  if (!own) { plan.hold = 0; return; }
  if (!LEG_ACTIONS.has(before) && !ctx.fresh) { adoptFeet(ctx, plan); plan.hold = 0; }
  else if (plan.hold < 1) plan.hold = Math.min(1, plan.hold + Math.max(0, ctx.elapsed) / 0.13);

  solveLegs(ctx, plan, smoothstep(plan.hold, 0, 1));
}

const CLIP_UPPER_BODY = ['spine', 'chest', 'head', 'leftArm', 'leftForearm', 'rightArm', 'rightForearm'] as const;
const CLIP_FRAME: { data: Float32Array | null } = { data: null };
const CLIP_QUATERNION = new THREE.Quaternion(), CLIP_LEAN = new THREE.Quaternion(), AXIS_Z = new THREE.Vector3(0, 0, 1);

/** How much of the baked clip shows; it eases over between running ahead and sideways. */
function clipShare({ memory, forwardVelocity, elapsed }: PoseContext, speed: number): number {
  const target = speed < 0.3 || forwardVelocity > 0.45 ? 1 : 0;
  if (memory.clipWeight < 0 || Math.abs(target - memory.clipWeight) < 0.002) memory.clipWeight = target;
  else memory.clipWeight += (target - memory.clipWeight) * Math.min(1, Math.max(0, elapsed) * 6);
  return memory.clipWeight;
}

/** Shared buffer for one frame of the baked clips. */
function clipFrame(set: ClipSet): Float32Array {
  return CLIP_FRAME.data && CLIP_FRAME.data.length === set.frameSize ? CLIP_FRAME.data : (CLIP_FRAME.data = new Float32Array(set.frameSize));
}

/** Hips offset of a clip frame scaled from the baked character to this one's proportions. */
function clipHipsScale(model: ProceduralFootballer, set: ClipSet): number {
  return model.hipHeight / (set.hipHeight + 0.1);
}

/**
 * Baked locomotion for arms, torso and head, and the bob of the hips, in place of the procedural swing. The legs stay as the
 * foot-locked procedural gait. The weight follows how the player moves: forward and standing use the clip, sidesteps and
 * backpedalling (which the clips do not have) fade back to the procedural pose.
 */
function applyClipLocomotion(ctx: PoseContext, set: ClipSet, leanZ: number, weight: number): void {
  const { model, j, cycle } = ctx, speed = footPlan(model).pace;
  const frame = clipFrame(set);
  const idleSeconds = set.clips['idle']?.duration ?? 2.5;
  // Every player idles on his own clock.
  sampleLocomotion(set, speed, cycle - Math.floor(cycle), (ctx.time + (model.recipe.seed % 97) * 0.37) / idleSeconds, frame);
  for (const bone of CLIP_UPPER_BODY) {
    const slot = boneSlot(set, bone) * 4;
    j[bone].quaternion.slerp(CLIP_QUATERNION.set(frame[slot], frame[slot + 1], frame[slot + 2], frame[slot + 3]), weight);
  }
  // Leaning into a sidestep or a turn is not in the clips; it stays on top.
  if (Math.abs(leanZ) > 1e-4) j.spine.quaternion.multiply(CLIP_LEAN.setFromAxisAngle(AXIS_Z, leanZ * weight));
  const hips = set.bones.length * 4, scale = clipHipsScale(model, set) * weight;
  j.hips.position.x += frame[hips] * scale;
  // The gait has a spring of its own; both on top of each other shake him. Standing he breathes with the clip.
  j.hips.position.y += frame[hips + 1] * scale * (1 - smoothstep(speed, 0.3, 1.5));
}
