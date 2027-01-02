import * as THREE from 'three';
import type { Joint, ProceduralFootballer } from '../three-player.factory';
import { aimFoot, ANKLE_HEIGHT, soleBelow } from './keyed-clip';
import type { Side } from './pose-context';

/**
 * Bodies on the turf, shared by the falls (contact-pose) and the goalkeeper (keeper-pose): where every joint of the present
 * pose is in figure space, how deep the body lies in the ground, and tipping a body over in any direction.
 * Works from the joints alone, no world matrices are touched, nothing is allocated.
 */

const ORDER: readonly Joint[] = ['hips', 'spine', 'chest', 'head', 'leftThigh', 'leftShin', 'leftFoot', 'rightThigh', 'rightShin', 'rightFoot', 'leftArm', 'leftForearm', 'leftHand', 'rightArm', 'rightForearm', 'rightHand'];
const PARENT = [-1, 0, 1, 2, 0, 4, 5, 0, 7, 8, 2, 10, 11, 2, 13, 14] as const;
export const HIPS = 0, CHEST = 2, HEAD = 3, LEFT_THIGH = 4, LEFT_SHIN = 5, LEFT_FOOT = 6, RIGHT_THIGH = 7, RIGHT_SHIN = 8, RIGHT_FOOT = 9, LEFT_ARM = 10, RIGHT_ARM = 13;

/** Joints of the figure measured last, in figure space. */
export const POINTS: readonly THREE.Vector3[] = ORDER.map(() => new THREE.Vector3());
export const TURNS: readonly THREE.Quaternion[] = ORDER.map(() => new THREE.Quaternion());

export function measureBody(model: ProceduralFootballer): void {
  for (let i = 0; i < ORDER.length; i++) {
    const joint = model.joints[ORDER[i]], parent = PARENT[i];
    if (parent < 0) { POINTS[i].copy(joint.position); TURNS[i].copy(joint.quaternion); continue; }
    POINTS[i].copy(joint.position).applyQuaternion(TURNS[parent]).add(POINTS[parent]);
    TURNS[i].multiplyQuaternions(TURNS[parent], joint.quaternion);
  }
}

/** Balls that stand for the skin: joint, place in its space, radius. Measured on the modelled figure. */
const FLESH: readonly (readonly [joint: number, x: number, y: number, z: number, radius: number])[] = [
  [HIPS, 0.06, -0.03, 0, 0.115], [HIPS, -0.06, -0.03, 0, 0.115], [1, 0, 0.05, 0.01, 0.12], [CHEST, 0.05, 0.12, 0, 0.125], [CHEST, -0.05, 0.12, 0, 0.125], [HEAD, 0, 0.13, 0, 0.12],
  [LEFT_SHIN, 0, 0, 0, 0.06], [RIGHT_SHIN, 0, 0, 0, 0.06], [LEFT_ARM, 0, 0, 0, 0.06], [RIGHT_ARM, 0, 0, 0, 0.06], [11, 0, 0, 0, 0.045], [14, 0, 0, 0, 0.045],
  [12, 0, -0.02, 0, 0.03], [15, 0, -0.02, 0, 0.03], [12, 0, -0.14, 0.02, 0.035], [15, 0, -0.14, 0.02, 0.035],
  [LEFT_FOOT, 0, -0.05, 0.12, 0.05], [RIGHT_FOOT, 0, -0.05, 0.12, 0.05],
];
/** The heads of the modelled men are bigger and reach further back. */
const COMIC_SKULL = [HEAD, 0, 0.14, -0.02, 0.155] as const, SKULL = FLESH.findIndex(([joint]) => joint === HEAD);
const SPOT = new THREE.Vector3();

/** Height of the lowest part of the body over the turf, in metres, below zero when it is in it. Measures the body itself. */
export function bodyClearance(model: ProceduralFootballer, arms = true): number {
  measureBody(model);
  let lowest = Infinity;
  for (let i = 0; i < FLESH.length; i++) {
    const flesh = i === SKULL && model.headForm ? COMIC_SKULL : FLESH[i], joint = flesh[0];
    if (arms || joint < 11) lowest = Math.min(lowest, SPOT.set(flesh[1], flesh[2], flesh[3]).applyQuaternion(TURNS[joint]).y + POINTS[joint].y - flesh[4]);
  }
  return Math.min(lowest, bootClearance(LEFT_FOOT), bootClearance(RIGHT_FOOT));
}

function bootClearance(foot: number): number {
  return soleBelow(TURNS[foot]) + POINTS[foot].y;
}

/**
 * Whatever is lowest carries him: a body in the turf is lifted out of it, and one that floats is let down by the share `down`.
 */
export function restOnTurf(model: ProceduralFootballer, down = 0): void {
  const clearance = bodyClearance(model);
  model.joints.hips.position.y -= clearance > 0 ? clearance * down : clearance;
}

/** Hands under a lying body are laid beside it: the body rests on its trunk and legs first, an arm does not prop it up. What is left in it is up to restOnTurf. */
export function layOnTurf(model: ProceduralFootballer, down: number, weight: number): void {
  const clearance = bodyClearance(model, false);
  model.joints.hips.position.y -= clearance > 0 ? clearance * down : clearance;
  if (weight > 0) {
    measureBody(model);
    raiseArm(model, LEFT_ARM, model.joints.leftArm, weight); raiseArm(model, RIGHT_ARM, model.joints.rightArm, weight);
  }
}

const LEVER = new THREE.Vector3(), HINGE = new THREE.Vector3();
/** Turns a whole arm up about the shoulder until elbow, wrist and fingers are out of the turf. */
function raiseArm(model: ProceduralFootballer, arm: number, joint: THREE.Object3D, weight: number): void {
  let angle = 0;
  for (let part = 1; part < 4; part++) {
    if (part < 3) LEVER.copy(POINTS[arm + part]); else LEVER.set(0, -0.14, 0.02).applyQuaternion(TURNS[arm + 2]).add(POINTS[arm + 2]);
    const missing = 0.045 - LEVER.y;
    if (missing <= 0) continue;
    LEVER.sub(POINTS[arm]);
    const length = LEVER.length(), now = Math.asin(THREE.MathUtils.clamp(LEVER.y / length, -1, 1));
    const wanted = Math.asin(THREE.MathUtils.clamp((LEVER.y + missing) / length, -1, 1)) - now;
    if (wanted > angle) { angle = wanted; HINGE.set(-LEVER.z, 0, LEVER.x); }
  }
  if (angle <= 0 || HINGE.lengthSq() < 1e-5) return;
  // About a level axis in figure space, taken into the space of the chest.
  HINGE.normalize().applyQuaternion(STEP.copy(TURNS[CHEST]).invert());
  joint.quaternion.premultiply(STEP.setFromAxisAngle(HINGE, angle * weight));
}

const ANGLES = new THREE.Euler();
/** A boot a cross-fade has pushed into the turf is put back on it with its own angles; hips stay where they are. */
export function clearBoots(model: ProceduralFootballer): void {
  measureBody(model);
  for (const side of ['left', 'right'] as const) {
    const foot = side === 'left' ? LEFT_FOOT : RIGHT_FOOT;
    if (bootClearance(foot) >= -0.002) continue;
    ANGLES.setFromQuaternion(TURNS[foot], 'YXZ');
    const at = POINTS[foot];
    // aimFoot keeps the sole out of the turf by itself.
    aimFoot(model, side, at.x, Math.max(0, at.y - ANKLE_HEIGHT), at.z, ANGLES.x, ANGLES.y, ANGLES.z);
  }
}

const UP = new THREE.Vector3(0, 1, 0), ACROSS = new THREE.Vector3(1, 0, 0), STEP = new THREE.Quaternion();
/**
 * The hips of a body that goes over: `towards` is the direction seen from the figure (0 ahead, positive to his left),
 * `tip` how far (0 upright, 90 degrees lying), `roll` how far he is turned about his own length (0 belly down at 90 degrees,
 * 180 on the back). Upright with roll = -towards is standing. Radians.
 */
export function tipHips(model: ProceduralFootballer, towards: number, tip: number, roll: number, weight = 1): void {
  const turn = TIPPED.setFromAxisAngle(UP, towards).multiply(STEP.setFromAxisAngle(ACROSS, tip)).multiply(STEP.setFromAxisAngle(UP, roll));
  const hips = model.joints.hips;
  if (weight < 1) hips.quaternion.slerp(turn, weight); else hips.quaternion.copy(turn);
}
const TIPPED = new THREE.Quaternion();

/** Turns the whole figure about its own standing place. */
export function swingBody(model: ProceduralFootballer, angle: number): void {
  const hips = model.joints.hips;
  STEP.setFromAxisAngle(UP, angle);
  hips.quaternion.premultiply(STEP); hips.position.applyQuaternion(STEP);
}

/** A curve through [tick, value] points, smooth and without overshoot; the ends stand still. */
export interface Curve { readonly t: Float64Array; readonly v: Float64Array; readonly m: Float64Array }
export function curve(...points: readonly (readonly [tick: number, value: number])[]): Curve {
  const n = points.length, t = new Float64Array(n), v = new Float64Array(n), m = new Float64Array(n);
  points.forEach(([tick, value], i) => {
    t[i] = tick; v[i] = value;
    if (i && tick <= t[i - 1]) throw new Error(`Curve: point ${i} is out of order`);
  });
  for (let i = 1; i < n - 1; i++) {
    const h0 = t[i] - t[i - 1], h1 = t[i + 1] - t[i], d0 = (v[i] - v[i - 1]) / h0, d1 = (v[i + 1] - v[i]) / h1;
    if (d0 * d1 > 0) { const a = 2 * h1 + h0, b = h1 + 2 * h0; m[i] = (a + b) / (a / d0 + b / d1); }
  }
  return { t, v, m };
}
export function along({ t, v, m }: Curve, tick: number): number {
  const last = t.length - 1;
  if (tick <= t[0]) return v[0];
  if (tick >= t[last]) return v[last];
  let i = 0;
  while (tick >= t[i + 1]) i++;
  const h = t[i + 1] - t[i], u = (tick - t[i]) / h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * v[i] + (u3 - 2 * u2 + u) * h * m[i] + (3 * u2 - 2 * u3) * v[i + 1] + (u3 - u2) * h * m[i + 1];
}

/** Largest share of the difference between two angles, wrapped to the short way round. */
export function wrapAngle(angle: number): number { return Math.atan2(Math.sin(angle), Math.cos(angle)); }
export const other = (side: Side): Side => side === 'left' ? 'right' : 'left';

const FOOT_AT = [new THREE.Vector3(), new THREE.Vector3()], FOOT_TURN = [new THREE.Euler(0, 0, 0, 'YXZ'), new THREE.Euler(0, 0, 0, 'YXZ')];
/** Moves the hips and leaves both boots where they are (they are only kept out of the turf); `wide` moves them apart by so much each. */
export function moveOverBoots(model: ProceduralFootballer, x: number, y: number, z: number, wide = 0): void {
  measureBody(model);
  for (let i = 0; i < 2; i++) { FOOT_AT[i].copy(POINTS[i ? RIGHT_FOOT : LEFT_FOOT]); FOOT_TURN[i].setFromQuaternion(TURNS[i ? RIGHT_FOOT : LEFT_FOOT], 'YXZ'); }
  const hips = model.joints.hips.position;
  hips.set(hips.x + x, hips.y + y, hips.z + z);
  for (let i = 0; i < 2; i++) aimFoot(model, i ? 'right' : 'left', FOOT_AT[i].x + (i ? -wide : wide), Math.max(0, FOOT_AT[i].y - ANKLE_HEIGHT), FOOT_AT[i].z, FOOT_TURN[i].x, FOOT_TURN[i].y, FOOT_TURN[i].z);
}
