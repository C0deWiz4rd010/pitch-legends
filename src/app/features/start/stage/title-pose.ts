import * as THREE from 'three';
import type { TitleBody } from './title-body';
import type { TitleFigure } from './title-figure';

export type V3 = [number, number, number];
export interface Hand {
  /** Where the wrist shall be, in his own space for a height of 1.82 m. */
  at: V3;
  /** Where the elbow points, where the fingers point, where the palm looks. */
  elbow: V3; fingers: V3; palm: V3;
  /** 0 is open, 1 a fist. */
  grip: number;
  /** The hand rests on him: so many metres are left between wrist and shirt, whatever his belly says. */
  against?: number;
}
export interface Foot {
  /** Where the ankle shall be on the ground; for a foot on the ball, where the ball lies. */
  at: [x: number, z: number];
  yaw?: number; pitch?: number; roll?: number; knee?: V3;
  /** Metres between sole and ground. */
  lift?: number; on?: 'ball';
}
export interface Stance {
  /** Shift of the hips against standing upright, then their turn. */
  hips?: V3; hipTurn?: V3; spine?: V3; chest?: V3; head?: V3;
  left: Foot; right: Foot; leftHand: Hand; rightHand: Hand;
}
type Whole = Required<Omit<Stance, 'left' | 'right'>> & { left: Required<Omit<Foot, 'on'>>; right: Required<Omit<Foot, 'on'>> };
export type Posture = Whole;

export const BALL = .11;
const SIDES = ['left', 'right'] as const, ZERO: V3 = [0, 0, 0];
const v = (p: V3) => new THREE.Vector3(...p);
const euler = new THREE.Euler(), one = new THREE.Vector3();
const turnOf = (foot: { pitch?: number; yaw?: number; roll?: number }): THREE.Quaternion => new THREE.Quaternion().setFromEuler(euler.set(foot.pitch ?? 0, foot.yaw ?? 0, foot.roll ?? 0, 'YXZ'));

/** Every number of a posture, so that two postures can be mixed. */
function whole(s: Stance): Whole {
  const foot = ({ on: _, ...f }: Foot) => ({ yaw: 0, lift: 0, pitch: 0, roll: 0, knee: [Math.sin(f.yaw ?? 0), 0, Math.cos(f.yaw ?? 0)] as V3, ...f });
  return { hips: ZERO, hipTurn: ZERO, spine: ZERO, chest: ZERO, head: ZERO, ...s, left: foot(s.left), right: foot(s.right) };
}

export function between<T>(a: T, b: T, k: number): T {
  if (typeof a === 'number') return a + ((b as number) - a) * k as T;
  if (Array.isArray(a)) return a.map((value, i) => between(value, (b as unknown[])[i], k)) as T;
  if (!a || typeof a !== 'object') return a;
  const other = b as Record<string, unknown>;
  return Object.fromEntries(Object.entries(a).map(([key, value]) => [key, other[key] === undefined ? value : between(value, other[key], k)])) as T;
}

/** Frame whose first axis runs along a bone and whose third is the hinge. */
function frame(along: THREE.Vector3, hinge: THREE.Vector3): THREE.Quaternion {
  const x = along.clone().normalize(), z = hinge.clone().addScaledVector(x, -hinge.dot(x)).normalize(), y = new THREE.Vector3().crossVectors(z, x);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}
const worldTurn = (node: THREE.Object3D) => node.getWorldQuaternion(new THREE.Quaternion());
function setWorldTurn(node: THREE.Object3D, turn: THREE.Quaternion): void {
  node.quaternion.copy(worldTurn(node.parent!).invert().multiply(turn));
  node.updateWorldMatrix(false, true);
}

/** Two bones reach for a point; `way` says to which side the joint between them gives. `bends` is the sign of its hinge (knee 1, elbow -1). */
function reach(upper: THREE.Object3D, lower: THREE.Object3D, end: THREE.Object3D, goal: THREE.Vector3, way: THREE.Vector3, bends: 1 | -1): void {
  const from = upper.getWorldPosition(new THREE.Vector3()), a = lower.position.length(), b = end.position.length(), line = goal.clone().sub(from);
  const far = THREE.MathUtils.clamp(line.length(), Math.abs(a - b) + .01, a + b - .0015); line.normalize();
  const along = (a * a - b * b + far * far) / (2 * far), off = Math.sqrt(Math.max(0, a * a - along * along));
  const side = way.clone().addScaledVector(line, -way.dot(line)).normalize(), joint = from.clone().addScaledVector(line, along).addScaledVector(side, off), tip = from.clone().addScaledVector(line, far);
  const first = joint.clone().sub(from), second = tip.sub(joint), hinge = new THREE.Vector3().crossVectors(first, second).multiplyScalar(bends);
  if (hinge.lengthSq() < 1e-10) hinge.crossVectors(first, side).multiplyScalar(-bends);
  const rest = new THREE.Vector3(1, 0, 0);
  setWorldTurn(upper, frame(first, hinge).multiply(frame(lower.position, rest).invert()));
  setWorldTurn(lower, frame(second, hinge).multiply(frame(end.position, rest).invert()));
}

/** Trunk, legs, head, arms, in this order: whoever holds on to himself finds himself where he stands. `look` in his own space, in metres. */
export function takePosture(figure: TitleFigure, body: TitleBody, s: Posture, look?: THREE.Vector3, share = .55): void {
  const { joints, mesh } = figure, scale = figure.height / 1.82;
  joints.hips.position.set(s.hips[0] * scale, figure.hipHeight + s.hips[1] * scale, s.hips[2] * scale);
  joints.hips.rotation.set(...s.hipTurn); joints.spine.rotation.set(...s.spine); joints.chest.rotation.set(...s.chest); joints.head.rotation.set(...s.head);
  mesh.updateMatrixWorld(true);
  const mine = worldTurn(mesh);
  for (const side of SIDES) {
    const foot = s[side], turn = turnOf(foot), goal = mesh.localToWorld(new THREE.Vector3(foot.at[0] * scale, body.ankle(side, turn) + foot.lift, foot.at[1] * scale));
    reach(joints[`${side}Thigh`], joints[`${side}Shin`], joints[`${side}Foot`], goal, v(foot.knee).applyQuaternion(mine), 1);
    setWorldTurn(joints[`${side}Foot`], mine.clone().multiply(turn));
  }
  if (look) {
    const to = joints.head.parent!.worldToLocal(mesh.localToWorld(look.clone())).sub(joints.head.position).add(new THREE.Vector3(0, -.13 * scale, 0)), { clamp } = THREE.MathUtils;
    joints.head.rotation.set(clamp(-Math.atan2(to.y, Math.hypot(to.x, to.z)) * share, -.45, .45) + s.head[0], clamp(Math.atan2(to.x, to.z) * share, -1, 1) + s.head[1], s.head[2], 'YXZ'); joints.head.updateWorldMatrix(false, true);
  }
  for (const side of SIDES) {
    const hand = s[`${side}Hand`], sign = side === 'left' ? 1 : -1;
    reach(joints[`${side}Arm`], joints[`${side}Forearm`], joints[`${side}Hand`], mesh.localToWorld(v(hand.at).multiplyScalar(scale)), v(hand.elbow).applyQuaternion(mine), -1);
    // Fingers hang along -y, the palm looks inwards: -x on the left, x on the right.
    const y = v(hand.fingers).normalize().negate(), palm = v(hand.palm).multiplyScalar(-sign), x = palm.addScaledVector(y, -palm.dot(y)).normalize(), z = new THREE.Vector3().crossVectors(x, y);
    setWorldTurn(joints[`${side}Hand`], mine.clone().multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))));
  }
  if (look) figure.finish(look, s.leftHand.grip, s.rightHand.grip);
}

/**
 * Turns what is wanted ("boot on the ball", "hand on the hip", "sits on the bench") into numbers for this man: everything is
 * measured on his own skin, so another man can take the same place without anybody typing heights.
 */
export function settle(figure: TitleFigure, body: TitleBody, wanted: Stance, seat?: number): Posture {
  const s = structuredClone(whole(wanted)), scale = figure.height / 1.82;
  for (const side of SIDES) {
    if (wanted[side].on !== 'ball') continue;
    // The ball stays where it is; the ankle goes where the sole touches it.
    const turn = turnOf(s[side]), rest = body[side].below(BALL).applyQuaternion(turn), ankle = one.set(s[side].at[0] * scale, BALL, s[side].at[1] * scale).sub(rest);
    s[side].at = [ankle.x / scale, ankle.z / scale]; s[side].lift = ankle.y - body.ankle(side, turn) - .004;
  }
  if (seat !== undefined) for (let i = 0; i < 3; i++) {
    takePosture(figure, body, s);
    const hips = figure.joints.hips.position, under = body.trunk().filter((p) => Math.abs(p.z - hips.z) < .10 && Math.abs(p.x - hips.x) < .16);
    s.hips = [s.hips[0], s.hips[1] + (seat - Math.min(...under.map((p) => p.y))) / scale, s.hips[2]];
  }
  const resting = SIDES.filter((side) => s[`${side}Hand`].against !== undefined);
  if (resting.length) {
    takePosture(figure, body, s);
    const skin = body.trunk();
    for (const side of resting) {
      const hand = s[`${side}Hand`], at = v(hand.at).multiplyScalar(scale), level = skin.filter((p) => Math.abs(p.y - at.y) < .05);
      if (!level.length) continue;
      const box = new THREE.Box3().setFromPoints(level), cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2, out = Math.hypot(at.x - cx, at.z - cz), ux = (at.x - cx) / out, uz = (at.z - cz) / out;
      const near = level.filter((p) => { const d = Math.hypot(p.x - cx, p.z - cz); return ((p.x - cx) * ux + (p.z - cz) * uz) / (d || 1) > .94; });
      if (!near.length) continue;
      const surface = Math.max(...near.map((p) => (p.x - cx) * ux + (p.z - cz) * uz)), to = surface + hand.against!;
      s[`${side}Hand`] = { ...hand, at: [(cx + ux * to) / scale, hand.at[1], (cz + uz * to) / scale] };
    }
  }
  return s;
}
