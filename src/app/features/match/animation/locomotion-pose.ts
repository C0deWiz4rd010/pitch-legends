import * as THREE from 'three';
import type { ProceduralFootballer } from '../three-player.factory';
import { boneSlot, ClipSet, sampleLocomotion } from './clip-store';
import { limpLoad } from './kick-phase';
import { hurtLeg, placeFoot, PoseContext } from './pose-context';

/** Area Q: standing, walking, running, turning, sidesteps, backpedalling, jockeying, the dribbling gait and limping. */

/** Actions whose pose covers the whole body; the baked locomotion must not be laid under them. */
const NO_CLIP_ACTIONS: ReadonlySet<string> = new Set(['slide', 'fall', 'injured', 'celebrate', 'bicycle-kick', 'flying-header']);
const GAIT_ACTIONS: ReadonlySet<string> = new Set(['jog', 'sprint', 'carry', 'press', 'support-press', 'jockey']);
const LIMP_ACTIONS: ReadonlySet<string> = new Set(['idle', 'formation', ...GAIT_ACTIONS]);
const SIDES = ['left', 'right'] as const;

/** Runs first, for every action: the gait of the legs and the body over them, on joints that are at rest. */
export function poseLocomotion(ctx: PoseContext): void {
  const { model, j, state, memory, speed, run, stride, cycle, phase, time, clips, reducedMotion, moving, forwardVelocity, sideVelocity, limp } = ctx;
  const limping = limp > 0 && LIMP_ACTIONS.has(state.action);
  const hurt = hurtLeg(model);
  const breath = reducedMotion ? 0 : Math.sin(time * 2.2 + model.recipe.seed % 11) * 0.005;
  const maximumReach = model.thighLength + model.shinLength - 0.014;
  const stanceHalf = stride * 0.25 / 2;
  const hipDrop = model.hipHeight - (0.11 + Math.sqrt(maximumReach * maximumReach - stanceHalf * stanceHalf));
  const crouch = state.action === 'jockey' ? 0.09 : 0;
  j.hips.position.set(0, model.hipHeight - hipDrop * moving - crouch + breath, 0);
  j.spine.rotation.x = 0.13 * run;
  j.spine.rotation.y = Math.sin(phase) * 0.08 * run;
  j.chest.rotation.y = -Math.sin(phase) * 0.12 * run;
  j.head.rotation.x = -0.08 * run;
  j.spine.rotation.z = -sideVelocity * run * .18;
  const lean = reducedMotion ? 0 : THREE.MathUtils.clamp(-memory.yawRate * run * 0.06, -0.22, 0.22);
  j.spine.rotation.z += lean;
  j.hips.rotation.z = lean * 0.5;
  if (!clips && speed < 0.3 && !reducedMotion && (state.action === 'idle' || state.action === 'formation')) {
    // Idle life: weight shifts and a look around, different for every player.
    const seed = model.recipe.seed % 97;
    j.hips.position.x = Math.sin(time * 0.8 + seed) * 0.025;
    j.head.rotation.y = Math.sin(time * 0.55 + seed * 0.7) * 0.32;
  }
  for (const side of SIDES) {
    const t = ((cycle + (side === 'left' ? 0 : 0.5)) % 1 + 1) % 1;
    const sign = side === 'left' ? 1 : -1;
    // During stance, d(forward)/d(distance) = -1: the foot stays on the turf.
    const swing = Math.max(0, (t - 0.25) / 0.75);
    const travel = t < 0.25 ? stanceHalf - t * stride : -stanceHalf * Math.cos(swing * Math.PI);
    // A hurt leg barely leaves the ground: the stance is kept (no sliding), the swing is cut short.
    const lift = (t < 0.25 ? 0 : Math.sin(swing * Math.PI) * (0.07 + run * 0.19)) * (limping && side === hurt ? 1 - 0.8 * limp : 1);
    placeFoot(model, side, sign * 0.108 + travel * sideVelocity * moving,
      0.11 + lift * moving, travel * forwardVelocity * moving);
    j[`${side}Arm`].rotation.x = Math.sin(phase + (side === 'left' ? 0 : Math.PI)) * 0.58 * run;
    j[`${side}Arm`].rotation.z = sign * (0.10 + run * 0.04);
    j[`${side}Forearm`].rotation.x = -0.22 - run * 0.78;
  }
  if (clips && !NO_CLIP_ACTIONS.has(state.action)) applyClipLocomotion(ctx, clips, j.spine.rotation.z);
  if (!reducedMotion && speed > 0.8 && GAIT_ACTIONS.has(state.action)) {
    const motion = model.recipe.look.motion.run;
    const spread = motion === 'wide' ? .12 : motion === 'tight' ? -.065 : .025;
    for (const side of SIDES) {
      const sign = side === 'left' ? 1 : -1;
      j[`${side}Arm`].rotation.z += sign * spread * run;
      j[`${side}Arm`].rotation.x *= motion === 'wide' ? 1.12 : motion === 'tight' ? .88 : 1;
    }
    j.spine.rotation.x += (motion === 'tight' ? .045 : motion === 'wide' ? -.025 : .015) * run;
    j.head.rotation.x -= .015 * run;
  }
  if (limping) {
    // The body drops onto the hurt leg while it carries the weight and leans away from it; the head hangs a little.
    const load = limpLoad(cycle, hurt === 'left' ? 0 : 0.5) * Math.max(moving, 0.35);
    const hurtSign = hurt === 'left' ? 1 : -1;
    j.hips.position.y -= 0.05 * limp * load;
    j.hips.rotation.z += hurtSign * 0.07 * limp * load;
    j.spine.rotation.z += -hurtSign * 0.12 * limp * (0.4 + 0.6 * load);
    j.spine.rotation.x += 0.07 * limp;
    j.head.rotation.x += 0.12 * limp;
  }
}

/** Stance of a player who shadows or shields; runs after the ball actions. */
export function poseJockey(ctx: PoseContext): void {
  if (ctx.action !== 'jockey') return;
  const { j } = ctx;
  j.spine.rotation.x += 0.26;
  j.leftArm.rotation.z += 0.32; j.rightArm.rotation.z -= 0.32;
  j.head.rotation.x -= 0.12;
}

/** After the cross-fade, which the feet do not survive exactly: the place to put planted feet back on their spot. Nothing yet. */
export function settleLocomotion(_ctx: PoseContext): void { /* Reserved for area Q. */ }

const CLIP_UPPER_BODY = ['spine', 'chest', 'head', 'leftArm', 'leftForearm', 'rightArm', 'rightForearm'] as const;
const CLIP_FRAME: { data: Float32Array | null } = { data: null };
const CLIP_QUATERNION = new THREE.Quaternion(), CLIP_LEAN = new THREE.Quaternion(), AXIS_Z = new THREE.Vector3(0, 0, 1);

/** Shared buffer for one frame of the baked clips. */
export function clipFrame(set: ClipSet): Float32Array {
  return CLIP_FRAME.data && CLIP_FRAME.data.length === set.frameSize ? CLIP_FRAME.data : (CLIP_FRAME.data = new Float32Array(set.frameSize));
}

/** Hips offset of a clip frame scaled from the baked character to this one's proportions. */
export function clipHipsScale(model: ProceduralFootballer, set: ClipSet): number {
  return model.hipHeight / (set.hipHeight + 0.1);
}

/**
 * Baked locomotion for arms, torso and head, and the bob of the hips, in place of the procedural swing. The legs stay as the
 * foot-locked procedural gait. The weight follows how the player moves: forward and standing use the clip, sidesteps and
 * backpedalling (which the clips do not have) fade back to the procedural pose.
 */
function applyClipLocomotion(ctx: PoseContext, set: ClipSet, leanZ: number): void {
  const { model, j, memory, speed, cycle } = ctx;
  const frame = clipFrame(set);
  const idleSeconds = set.clips['idle']?.duration ?? 2.5;
  // Every player idles on his own clock.
  sampleLocomotion(set, speed, cycle - Math.floor(cycle), (ctx.time + (model.recipe.seed % 97) * 0.37) / idleSeconds, frame);
  const target = speed < 0.3 || ctx.forwardVelocity > 0.45 ? 1 : 0;
  if (memory.clipWeight < 0) memory.clipWeight = target;
  else memory.clipWeight += (target - memory.clipWeight) * Math.min(1, Math.max(0, ctx.elapsed) * 6);
  const weight = memory.clipWeight;
  if (weight < 0.001) return;
  for (const bone of CLIP_UPPER_BODY) {
    const slot = boneSlot(set, bone) * 4;
    j[bone].quaternion.slerp(CLIP_QUATERNION.set(frame[slot], frame[slot + 1], frame[slot + 2], frame[slot + 3]), weight);
  }
  // Leaning into a sidestep or a turn is not in the clips; it stays on top.
  if (Math.abs(leanZ) > 1e-4) j.spine.quaternion.multiply(CLIP_LEAN.setFromAxisAngle(AXIS_Z, leanZ * weight));
  const hips = set.bones.length * 4, scale = clipHipsScale(model, set) * weight;
  j.hips.position.x += frame[hips] * scale;
  j.hips.position.y += frame[hips + 1] * scale;
}
