import * as THREE from 'three';
import type { ProceduralFootballer } from '../three-player.factory';

/**
 * The 17 bones the modelled footballer has on top of the 16 the poses drive. They hang on the known bones as leaves and
 * are derived from the finished pose, so feet, hands and head stay exactly where poses, clips and IK have put them.
 */
export const HELPER_BONES = [
  'upperSpine', 'neck', 'jaw', 'leftEye', 'rightEye', 'leftClavicle', 'rightClavicle', 'leftForearmTwist', 'rightForearmTwist',
  'leftFingers', 'rightFingers', 'leftFingertips', 'rightFingertips', 'leftThumb', 'rightThumb', 'leftToes', 'rightToes',
] as const;
export type HelperBone = (typeof HELPER_BONES)[number];
export type HelperBones = Record<HelperBone, THREE.Bone>;

export interface HelperCues {
  /** 0 is an open, spread hand, 1 a fist. */
  leftGrip: number;
  rightGrip: number;
  /** How far the mouth is open, 0 to 1. */
  mouth: number;
  /** What the eyes follow, in the space of the figure (x to his left, y up, z forward). */
  gaze?: { x: number; y: number; z: number };
}

type Joints = ProceduralFootballer['joints'];
/** Names by side, written out: put together every frame they would be 22 new strings for each figure. */
const SIDES = [
  { sign: 1, foot: 'leftFoot', arm: 'leftArm', hand: 'leftHand', eye: 'leftEye', clavicle: 'leftClavicle', twist: 'leftForearmTwist', fingers: 'leftFingers', tips: 'leftFingertips', thumb: 'leftThumb', toes: 'leftToes' },
  { sign: -1, foot: 'rightFoot', arm: 'rightArm', hand: 'rightHand', eye: 'rightEye', clavicle: 'rightClavicle', twist: 'rightForearmTwist', fingers: 'rightFingers', tips: 'rightFingertips', thumb: 'rightThumb', toes: 'rightToes' },
] as const;
const IDENTITY = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const TURN = new THREE.Quaternion(), VECTOR = new THREE.Vector3(), POINT = new THREE.Vector3();
const EYE_YAW = 0.42, EYE_PITCH = 0.24, TOE_BEND = 0.75;
/** The hand of the model rests half closed. */
const REST_GRIP = 0.5;

/** Rotation of a bone in the space of the figure, from the joints alone (world matrices may be a frame old). */
function modelRotation(bone: THREE.Object3D, hips: THREE.Object3D, out: THREE.Quaternion): THREE.Quaternion {
  out.copy(bone.quaternion);
  for (let node = bone; node !== hips && node.parent; node = node.parent) out.premultiply(node.parent.quaternion);
  return out;
}

function modelPosition(bone: THREE.Object3D, hips: THREE.Object3D, out: THREE.Vector3): THREE.Vector3 {
  out.copy(bone.position);
  for (let node = bone; node !== hips && node.parent; node = node.parent) out.applyQuaternion(node.parent.quaternion).add(node.parent.position);
  return out;
}

export function poseHelperBones(joints: Joints, helpers: HelperBones, cues: HelperCues): void {
  const clamp = THREE.MathUtils.clamp;
  // Half of the turn of chest and head: trunk and neck bend in a curve instead of at one point.
  helpers.upperSpine.quaternion.slerpQuaternions(IDENTITY, joints.chest.quaternion, 0.5);
  helpers.neck.quaternion.slerpQuaternions(IDENTITY, joints.head.quaternion, 0.5);
  helpers.jaw.rotation.set(clamp(cues.mouth, 0, 1) * 0.22, 0, 0);

  modelRotation(joints.head, joints.hips, TURN).invert();
  for (const side of SIDES) {
    const sign = side.sign;
    const eye = helpers[side.eye];
    if (cues.gaze) {
      modelPosition(eye, joints.hips, POINT);
      VECTOR.set(cues.gaze.x, cues.gaze.y, cues.gaze.z).sub(POINT).applyQuaternion(TURN);
      // What lies behind him he cannot look at.
      const yaw = VECTOR.z > 0 ? Math.atan2(VECTOR.x, VECTOR.z) : 0;
      const pitch = VECTOR.z > 0 ? -Math.atan2(VECTOR.y, Math.sqrt(VECTOR.x * VECTOR.x + VECTOR.z * VECTOR.z)) : 0;
      eye.rotation.set(clamp(pitch, -EYE_PITCH, EYE_PITCH), clamp(yaw, -EYE_YAW, EYE_YAW), 0);
    } else eye.rotation.set(0, 0, 0);

    // The shoulder rises with a lifted arm and follows it forwards and back.
    VECTOR.set(0, -1, 0).applyQuaternion(joints[side.arm].quaternion);
    const lift = Math.acos(clamp(-VECTOR.y, -1, 1));
    helpers[side.clavicle].rotation.set(0, -sign * 0.16 * VECTOR.z, sign * Math.min(0.45, 0.22 * Math.max(0, lift - 0.35)));

    // Half of the hand's turn about the forearm sits in the forearm: the wrist does not wring like a cloth.
    const hand = joints[side.hand].quaternion;
    helpers[side.twist].quaternion.setFromAxisAngle(UP, Math.atan2(hand.y, Math.abs(hand.w)) * Math.sign(hand.w || 1));

    const grip = clamp(sign > 0 ? cues.leftGrip : cues.rightGrip, 0, 1) - REST_GRIP;
    helpers[side.fingers].rotation.set(0, 0, -sign * grip * (grip > 0 ? 1.9 : 0.8));
    helpers[side.tips].rotation.set(0, 0, -sign * grip * (grip > 0 ? 2.5 : 2.2));
    // In a fist it lies across the fingers.
    helpers[side.thumb].rotation.set(grip * (grip > 0 ? 1.7 : 0.9), 0, -sign * grip * (grip > 0 ? 1.3 : 0.6));
  }
  for (const side of SIDES) {
    // On tiptoe the toes stay flat on the turf; in the air they are straight.
    const toes = helpers[side.toes];
    modelRotation(joints[side.foot], joints.hips, TURN);
    VECTOR.set(0, 0, 1).applyQuaternion(TURN);
    const heelUp = Math.asin(clamp(-VECTOR.y, -1, 1));
    const height = modelPosition(toes, joints.hips, POINT).y;
    toes.rotation.set(-clamp(heelUp, 0, TOE_BEND) * (1 - THREE.MathUtils.smoothstep(height, 0.05, 0.12)), 0, 0);
  }
}
