import * as THREE from 'three';
import type { PlayerActionState, PlayerRuntimeSnapshot } from '../../../models/match.model';
import type { Joint, ProceduralFootballer } from '../three-player.factory';
import type { ClipSet } from './clip-store';
import { GaitMemory, newGait } from './locomotion';
import { ARM_OF, FOOT_OF, FOREARM_OF, HAND_OF, hypot, SHIN_OF, THIGH_OF } from './pose-math';

/**
 * What the pose modules share: everything known about one figure in one frame, its memory, and the leg and arm solvers.
 * There is one context object for all figures, refilled for every call (22 figures a frame): never keep a reference to it.
 *
 * Runtime imports only go from the factory to these modules, never back; from the factory they take types.
 */

export const TAU = Math.PI * 2;
export type Side = 'left' | 'right';

/** Render-only state of mind of a player, set by the renderer; the simulation never sees it. */
export interface PoseMood {
  kind: string;
  /** Tick since when he feels like this. */
  since: number;
  /** A place that goes with it (the scorer to run to, the referee to talk to), in the space of the state. */
  x?: number;
  y?: number;
}

/** Presentation-only memory per figure: last pose for cross-fades, gait, and facing for turn lean. */
export interface PoseMemory {
  action: string;
  /** Tick at which that action began. */
  started: number;
  previous: THREE.Quaternion[];
  previousHips: THREE.Vector3;
  from: THREE.Quaternion[];
  fromHips: THREE.Vector3;
  blendStart: number;
  facing: number;
  time: number;
  /** Tick and place of the last pose; the presentation clock runs on when a replay jumps back, these do not. */
  tick: number;
  x: number;
  y: number;
  speed: number;
  /** What else that pose was made from: the way he had run, and the switches of the picture. */
  distance: number;
  calm: boolean;
  limp: number;
  mood: string;
  /** Tick of the contact that pose knew about, -1 for none. */
  contact: number;
  yawRate: number;
  initialised: boolean;
  gait: GaitMemory;
  /** How much of the upper body follows the baked clip (0 for sidesteps and backpedalling); eased, never switched. */
  clipWeight: number;
}

const POSE_MEMORY = new WeakMap<ProceduralFootballer, PoseMemory>();
export function poseMemory(model: ProceduralFootballer): PoseMemory {
  let memory = POSE_MEMORY.get(model);
  if (!memory) {
    const count = jointList(model).length;
    memory = { action: '', started: -1, previous: Array.from({ length: count }, () => new THREE.Quaternion()), previousHips: new THREE.Vector3(),
      from: Array.from({ length: count }, () => new THREE.Quaternion()), fromHips: new THREE.Vector3(), blendStart: -1, facing: 0, time: 0, tick: 0, x: 0, y: 0, speed: 0, distance: 0, calm: false, limp: 0, mood: '', contact: -1, yawRate: 0, initialised: false, gait: newGait(), clipWeight: -1 };
    POSE_MEMORY.set(model, memory);
  }
  return memory;
}

const JOINT_LISTS = new WeakMap<ProceduralFootballer, THREE.Bone[]>();
export function jointList(model: ProceduralFootballer): THREE.Bone[] {
  let list = JOINT_LISTS.get(model);
  if (!list) JOINT_LISTS.set(model, list = Object.values(model.joints));
  return list;
}

export interface PoseContext {
  model: ProceduralFootballer;
  /** The 16 joints; reset to the rest pose before the first module runs. */
  j: Record<Joint, THREE.Bone>;
  state: PlayerRuntimeSnapshot;
  action: PlayerActionState;
  memory: PoseMemory;

  /** Simulation tick of this frame (fractional between ticks) and presentation clock in seconds. */
  tick: number;
  time: number;
  /** Seconds since this figure was posed last. No sign of a seek: in the match this clock only stops when a replay jumps. */
  elapsed: number;
  /** The last pose has nothing to do with this one (first pose, seek, teleport, long out of view): forget planted feet and springs. */
  fresh: boolean;
  /** The very same moment once more (a pause, the freeze after a save): the picture stands still. */
  still: boolean;
  /** Ticks and seconds since the action started. */
  ticks: number;
  age: number;
  /** Length of the action and tick of its ball contact, in ticks since its start (12 and 0 when the tables do not list it). */
  duration: number;
  contactTicks: number;

  speed: number;
  /** Speed as a share of a sprint, 0 to 1. */
  run: number;
  /** Direction of travel seen from the body: 1/0 straight ahead, -1/0 backwards, 0/1 to his left. */
  forwardVelocity: number;
  sideVelocity: number;
  /** Direction he looks (atan2(facingX, facingY)) and how fast it changes, radians per second, positive to his left. */
  facing: number;
  yawRate: number;

  /** Gait cycles so far (left foot lands at whole numbers, right foot at halves), the same as an angle, and metres per cycle. */
  cycle: number;
  phase: number;
  stride: number;
  /** 0 standing to 1 walking or faster: how much of the gait is shown. */
  moving: number;

  /** Baked locomotion clips; null for keepers and while they are switched off. */
  clips: ClipSet | null;
  reducedMotion: boolean;
  chargePower: number;
  /** The ball (or whatever he watches) in the space of the state. */
  lookAt: { x: number; y: number; z?: number } | undefined;
  /** 0 to 1, render-only. */
  limp: number;
  mood: PoseMood | undefined;

  /** The foot that kicks, and the foot on the side of the ball for tackles and touches with its opposite. */
  kickSide: Side;
  ballSide: Side;
  ballOther: Side;

  /** Length of the cross-fade out of the previous action; a pose module may change it before the fade is applied. */
  blendSeconds: number;
  /** 0 to 1: how much the general look at the ball may turn head and chest. */
  gazeWeight: number;
  /** 0 to 1: how much the foot that touches the ball is pulled onto it by the general contact solver. */
  contactWeight: number;
}

export const CONTEXT = {
  tick: 0, time: 0, elapsed: 0, fresh: true, still: false, ticks: 0, age: 0, duration: 12, contactTicks: 0, speed: 0, run: 0, forwardVelocity: 1, sideVelocity: 0, facing: 0, yawRate: 0,
  cycle: 0, phase: 0, stride: 1.5, moving: 0, clips: null, reducedMotion: false, chargePower: 0, lookAt: undefined, limp: 0, mood: undefined,
  kickSide: 'right', ballSide: 'right', ballOther: 'left', blendSeconds: 0.14, gazeWeight: 1, contactWeight: 1,
} as unknown as PoseContext;

/** Which leg of this figure is hurt when he limps (stable per figure). */
export function hurtLeg(model: ProceduralFootballer): Side { return model.recipe.seed % 2 ? 'left' : 'right'; }

/** Solve a two-link leg towards a local-space foot target. Kept pure for contact tests. */
export function solveLeg(upper: number, lower: number, forward: number, drop: number): { hip: number; knee: number; ankle: number } {
  const distance = Math.max(0.01, Math.min(upper + lower - 0.001, hypot(forward, drop)));
  const angle = Math.acos(THREE.MathUtils.clamp((upper * upper + distance * distance - lower * lower) / (2 * upper * distance), -1, 1));
  const knee = Math.PI - Math.acos(THREE.MathUtils.clamp((upper * upper + lower * lower - distance * distance) / (2 * upper * lower), -1, 1));
  const hip = -Math.atan2(forward, drop) - angle;
  return { hip, knee, ankle: -(hip + knee) };
}

/** A lateral hip rotation and two-link sagittal solution place the ankle in 3D. Assumes upright hips; see `aimFoot` in keyed-clip for any pose. */
export function placeFoot(model: ProceduralFootballer, side: Side, x: number, y: number, z: number): void {
  const j = model.joints;
  const hip = j[THIGH_OF[side]];
  const lateral = x - hip.position.x;
  const drop = j.hips.position.y - y;
  const tilt = Math.atan2(lateral, drop);
  const leg = solveLeg(model.thighLength, model.shinLength, z, hypot(drop, lateral));
  hip.rotation.order = 'ZXY';
  hip.rotation.set(leg.hip, 0, tilt);
  j[SHIN_OF[side]].rotation.x = leg.knee;
  j[FOOT_OF[side]].rotation.order = 'XZY';
  j[FOOT_OF[side]].rotation.set(leg.ankle, 0, -tilt);
}

const ANKLE = new THREE.Vector3();
/** Bend the knee until the ankle is back at its height above the turf, after the hips went down; the pitch of the boot stays. */
export function liftBuriedFoot(model: ProceduralFootballer, side: Side): void {
  const j = model.joints, thigh = j[THIGH_OF[side]], shin = j[SHIN_OF[side]], foot = j[FOOT_OF[side]];
  thigh.updateMatrix(); shin.updateMatrix();
  ANKLE.copy(foot.position).applyMatrix4(shin.matrix).applyMatrix4(thigh.matrix);
  if (j.hips.position.y + ANKLE.y >= 0.11) return;
  const pitch = thigh.rotation.x + shin.rotation.x + foot.rotation.x;
  placeFoot(model, side, ANKLE.x, 0.11, ANKLE.z);
  foot.rotation.x += pitch;
}

// Scratch for the arm solver, which runs every frame for several players.
const IK_ORIGIN = new THREE.Vector3(), IK_DESTINATION = new THREE.Vector3(), IK_DELTA = new THREE.Vector3();
const IK_POLE = new THREE.Vector3(), IK_ELBOW = new THREE.Vector3(), IK_LOCAL = new THREE.Vector3(), IK_CHILD = new THREE.Vector3();
const IK_OLD_ARM = new THREE.Quaternion(), IK_OLD_ELBOW = new THREE.Quaternion();

function aimBone(model: ProceduralFootballer, bone: THREE.Bone, child: THREE.Bone, world: THREE.Vector3): void {
  const local = bone.parent!.worldToLocal(IK_LOCAL.copy(world)).sub(bone.position).normalize();
  bone.quaternion.setFromUnitVectors(IK_CHILD.copy(child.position).normalize(), local);
  model.mesh.updateMatrixWorld(true);
}

/**
 * Two-link arm aiming preserves elbow length and solves in the current chest frame. The target is in the space of the figure
 * (x to his left, y up from the turf, z ahead).
 */
export function pointHand(model: ProceduralFootballer, side: Side, target: THREE.Vector3, weight: number, offsetX = 0, offsetZ = 0): void {
  const arm = model.joints[ARM_OF[side]], elbow = model.joints[FOREARM_OF[side]], hand = model.joints[HAND_OF[side]];
  IK_OLD_ARM.copy(arm.quaternion); IK_OLD_ELBOW.copy(elbow.quaternion);
  model.mesh.updateMatrixWorld(true);
  const origin = arm.getWorldPosition(IK_ORIGIN);
  const destination = model.mesh.localToWorld(IK_DESTINATION.copy(target).add(IK_LOCAL.set(offsetX, 0, offsetZ)));
  const delta = IK_DELTA.copy(destination).sub(origin), upper = elbow.position.length(), lower = hand.position.length();
  const distance = THREE.MathUtils.clamp(delta.length(), .001, upper + lower - .001), direction = delta.normalize();
  const pole = IK_POLE.set(side === 'left' ? 1 : -1, -1, -.4).transformDirection(model.mesh.matrixWorld);
  const bend = pole.addScaledVector(direction, -pole.dot(direction)).normalize();
  const cosine = THREE.MathUtils.clamp((upper * upper + distance * distance - lower * lower) / (2 * upper * distance), -1, 1);
  const elbowTarget = IK_ELBOW.copy(origin).addScaledVector(direction, upper * cosine).addScaledVector(bend, upper * Math.sqrt(1 - cosine * cosine));
  aimBone(model, arm, elbow, elbowTarget); aimBone(model, elbow, hand, destination);
  arm.quaternion.copy(IK_OLD_ARM.slerp(arm.quaternion, weight)); elbow.quaternion.copy(IK_OLD_ELBOW.slerp(elbow.quaternion, weight));
}
