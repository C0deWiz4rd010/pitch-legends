import * as THREE from 'three';
import type { ProceduralFootballer } from '../three-player.factory';
import { bodyPoint, reachFor } from './emotion-pose';
import type { Side } from './pose-context';
import { ARM_OF, FOREARM_OF, HAND_OF } from './pose-math';

/** The hands of two who meet at the line. Every hand is led to the body of the other one, so it fits whatever their heights are. */

/** Somebody at a place, turned to a side, both in scene space. */
export interface Person { x: number; z: number; yaw: number; model: ProceduralFootballer }

/** How far an embracing pair stands apart, and how far each of them turns to his left: the heads pass beside each other. */
export const HUG_APART = 0.39, HUG_TURN = 0.36;

const AT = new THREE.Vector3(), FINGERS = new THREE.Vector3(), PALM = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
const BASIS = new THREE.Matrix4(), CHAIN = new THREE.Quaternion(), WANTED = new THREE.Quaternion(), STRAIGHT = new THREE.Quaternion();
/** No wrist bends further (radians). */
const WRIST = 1.35;

/** A point or direction of the partner's figure space in the one of `self`. */
function toSelf(self: Person, partner: Person, v: THREE.Vector3, direction: boolean): THREE.Vector3 {
  const turn = partner.yaw - self.yaw, sin = Math.sin(turn), cos = Math.cos(turn), x = v.x * cos + v.z * sin, z = v.z * cos - v.x * sin;
  v.x = x; v.z = z;
  if (direction) return v;
  const dx = partner.x - self.x, dz = partner.z - self.z, s = Math.sin(self.yaw), c = Math.cos(self.yaw);
  v.x += dx * c - dz * s; v.z += dx * s + dz * c;
  return v;
}

/** Turns a hand whose arm is in place: the fingers along FINGERS, the palm towards PALM (both in figure space). */
function layHand(model: ProceduralFootballer, side: Side, weight: number): void {
  const j = model.joints, sign = side === 'left' ? 1 : -1;
  // At rest the fingers point down and the palm looks at the thigh.
  Y.copy(FINGERS).normalize().negate();
  X.copy(PALM).addScaledVector(Y, -PALM.dot(Y)).normalize().multiplyScalar(-sign);
  Z.crossVectors(X, Y);
  WANTED.setFromRotationMatrix(BASIS.makeBasis(X, Y, Z));
  CHAIN.copy(j.hips.quaternion).multiply(j.spine.quaternion).multiply(j.chest.quaternion).multiply(j[ARM_OF[side]].quaternion).multiply(j[FOREARM_OF[side]].quaternion);
  WANTED.premultiply(CHAIN.invert());
  const angle = STRAIGHT.identity().angleTo(WANTED);
  if (angle > WRIST) WANTED.slerp(STRAIGHT, 1 - WRIST / angle);
  j[HAND_OF[side]].quaternion.slerp(WANTED, weight);
}

/** The right arm goes over the partner's shoulder, the left one under his arm; both palms lie on his back, the left one pats. */
export function hug(self: Person, partner: Person, share: number, pat: number): void {
  if (share <= 0) return;
  const size = partner.model.recipe.height / 1.82;
  // Behind his left shoulder, the fingers down over the blade.
  toSelf(self, partner, bodyPoint(partner.model, 'chest', 0.105 * size, 0.18 * size, -0.106 * size * size, AT), false);
  reachFor(self.model, 'right', AT.x, AT.y, AT.z, share, 0.1);
  toSelf(self, partner, FINGERS.set(-0.4, -1, -0.03), true); toSelf(self, partner, PALM.set(0, -0.15, 1), true);
  layHand(self.model, 'right', share);
  // Round his right side to the middle of the back.
  toSelf(self, partner, bodyPoint(partner.model, 'chest', -0.165 * size, -0.11 * size, (-0.09 - pat) * size * size, AT), false);
  reachFor(self.model, 'left', AT.x, AT.y, AT.z, share);
  toSelf(self, partner, FINGERS.set(1, 0.16, -0.32), true); toSelf(self, partner, PALM.set(0.32, 0, 1), true);
  layHand(self.model, 'left', share);
}

/** The right hands meet halfway between the two, the left one takes the partner's upper arm from outside. */
export function shakeHands(self: Person, partner: Person, share: number, touch: number, shake: number): void {
  if (share <= 0) return;
  toSelf(self, partner, AT.set(0, 0, 0), false);
  if (AT.z < 0.2) return;
  // The clip ends at the wrist; the hands themselves reach the last eight centimetres.
  reachFor(self.model, 'right', AT.x / 2 + 0.01, 1.14 + shake, AT.z / 2 - 0.085, share);
  if (touch <= 0) return;
  const size = partner.model.recipe.height / 1.82;
  toSelf(self, partner, bodyPoint(partner.model, 'rightArm', -0.085 * size, -0.11 * size, 0.06 * size, AT), false);
  reachFor(self.model, 'left', AT.x, AT.y, AT.z, share * touch);
  toSelf(self, partner, bodyPoint(partner.model, 'rightArm', -0.06 * size, -0.12 * size, -0.12 * size, FINGERS), false).sub(AT);
  toSelf(self, partner, PALM.set(1, 0, 0), true);
  layHand(self.model, 'left', share * touch);
}
