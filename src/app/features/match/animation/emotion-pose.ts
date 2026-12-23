import * as THREE from 'three';
import type { Joint, ProceduralFootballer } from '../three-player.factory';
import { ClipSet, sampleSingle } from './clip-store';
import { clipFrame, clipHipsScale } from './locomotion-pose';
import type { PoseContext } from './pose-context';

/** Area S3: faces, celebrations and moods. */

const CELEBRATIONS = 6;
export function celebrationVariant(model: ProceduralFootballer): number { return model.cheer ?? model.recipe.seed % CELEBRATIONS; }

/** Jaw and brows of the built-in heads and the mouth of the modelled one; runs before anything else. */
export function poseExpression(ctx: PoseContext): void {
  const { action, age, reducedMotion } = ctx;
  const effort = action === 'shot' || action === 'keeper-dive' || action === 'stumble' || action === 'fall';
  const jaw = action === 'celebrate' ? .008 * Math.sin(THREE.MathUtils.clamp(age / .9, 0, 1) * Math.PI)
    : effort ? .003 * (1 - THREE.MathUtils.smoothstep(age, .14, .48)) : 0;
  ctx.model.setExpression(reducedMotion ? 0 : jaw, reducedMotion ? 0 : effort ? jaw * .65 : ctx.run * .0015);
}

/**
 * Before the look at the ball and the cross-fade, over the gait and every action: the place for moods (`ctx.mood`) and for
 * celebrations that fade in. Nothing yet.
 */
export function poseEmotion(_ctx: PoseContext): void { /* Reserved for area S3. */ }

/** After the cross-fade and all solvers: today's celebrations, which are not faded in. */
export function settleEmotion(ctx: PoseContext): void {
  if (ctx.action === 'celebrate') poseCelebration(ctx.model, ctx.age, ctx.reducedMotion, ctx.clips);
}

/** A complete clip frame on all 16 bones, for celebrations that are danced rather than posed. */
function poseFromClip(model: ProceduralFootballer, set: ClipSet, name: string, age: number): void {
  const clip = set.clips[name];
  if (!clip) return;
  const frame = clipFrame(set);
  sampleSingle(set, name, age / clip.duration, frame);
  for (let bone = 0; bone < set.bones.length; bone++) {
    const joint = model.joints[set.bones[bone] as Joint];
    if (joint) joint.quaternion.set(frame[bone * 4], frame[bone * 4 + 1], frame[bone * 4 + 2], frame[bone * 4 + 3]);
  }
  const hips = set.bones.length * 4;
  model.joints.hips.position.y = model.hipHeight + frame[hips + 1] * clipHipsScale(model, set);
  model.joints.hips.position.x = frame[hips] * clipHipsScale(model, set);
}

/** Five seeded celebrations: arms up, knee slide, aeroplane, fist pump, point to the sky. */
function poseCelebration(model: ProceduralFootballer, age: number, reducedMotion: boolean, clips: ClipSet | null): void {
  const j = model.joints;
  const motion = reducedMotion ? 0 : 1;
  switch (celebrationVariant(model)) {
    case 5:
      // The baked dance, whole body; without clips (or with reduced motion) this player simply raises his arms.
      if (clips && !reducedMotion) { poseFromClip(model, clips, 'dance', age); break; }
      j.leftArm.rotation.z = 2.50; j.rightArm.rotation.z = -2.50;
      j.leftForearm.rotation.x = j.rightForearm.rotation.x = -0.2;
      break;
    case 0:
      j.leftArm.rotation.z = 2.50; j.rightArm.rotation.z = -2.50;
      j.leftForearm.rotation.x = j.rightForearm.rotation.x = -0.2;
      j.hips.position.y += Math.abs(Math.sin(age * 6)) * 0.10 * motion;
      break;
    case 1: {
      const slide = THREE.MathUtils.smoothstep(age, 0.2, 0.6);
      j.hips.position.y -= 0.42 * slide;
      j.leftThigh.rotation.x = j.rightThigh.rotation.x = -0.1 * slide;
      j.leftShin.rotation.x = j.rightShin.rotation.x = 2.2 * slide;
      j.spine.rotation.x = -0.35 * slide;
      j.head.rotation.x = -0.4 * slide;
      // Arms spread on the way down, then punched up and held.
      const punch = THREE.MathUtils.smoothstep(age, 0.9, 1.3) * motion;
      j.leftArm.rotation.z = (1.4 + punch * 1.2) * slide; j.rightArm.rotation.z = -(1.4 + punch * 1.2) * slide;
      j.leftForearm.rotation.x = j.rightForearm.rotation.x = -0.5 * punch;
      j.chest.rotation.y = Math.sin(age * 2.4) * 0.12 * punch;
      break;
    }
    case 2:
      j.leftArm.rotation.z = 1.55; j.rightArm.rotation.z = -1.55;
      j.spine.rotation.z = Math.sin(age * 3) * 0.28 * motion;
      j.spine.rotation.x = 0.2;
      break;
    case 3: {
      const pump = Math.max(0, Math.sin(age * 7)) * motion;
      j.rightArm.rotation.z = -1.2 - pump * 0.9;
      j.rightForearm.rotation.x = -1.5 + pump * 0.8;
      j.leftArm.rotation.z = 0.5;
      j.spine.rotation.x = 0.18;
      j.head.rotation.x = -0.25;
      break;
    }
    default: {
      // Both arms to the sky, turning slowly on the spot with small hops.
      const hop = Math.abs(Math.sin(age * 5)) * motion;
      j.leftArm.rotation.z = 2.9 - hop * 0.25; j.rightArm.rotation.z = -2.9 + hop * 0.25;
      j.head.rotation.x = -0.55;
      j.spine.rotation.x = -0.12;
      j.hips.position.y += hop * 0.07;
      j.hips.rotation.y = Math.sin(age * 1.6) * 0.5 * motion;
    }
  }
}
