/**
 * How a man stands when nobody asks anything of him: ten calm postures, dealt by mood and nature (`StanceId`). Hands and feet are
 * set by where they shall be, so a hand on a hip really lies there, whatever the build.
 */
import * as THREE from 'three';
import type { Joint, ProceduralFootballer } from '../three-player.factory';
import type { ComicMan, StanceId } from '../footballer/men';
import { lineUp } from '../footballer/casting';
import { jointList } from './pose-context';

type V3 = [number, number, number];
interface HandAt {
  /** Wrist, in the man's own space for a height of 1.82 m, or as an offset (metres, his own axes) from a joint. */
  at: V3; joint?: Joint;
  /** Where the elbow points, where the fingers point, where the palm looks. */
  elbow: V3; fingers?: V3; palm?: V3;
  /** 0 is open, 1 a fist. */
  grip?: number;
  /** The palm is pushed against, or taken back to, whatever it lies on. */
  touch?: boolean;
}
interface FootAt { at: [x: number, z: number]; yaw?: number; lift?: number; pitch?: number; roll?: number; knee?: V3 }
interface Stance {
  /** Shift of the hips against standing upright, then their turn. */
  hips?: V3; hipTurn?: V3; spine?: V3; chest?: V3; head?: V3;
  left: FootAt; right: FootAt; leftHand: HandAt; rightHand: HandAt;
}
/** What a posture has to know of the man. */
type Body = Pick<ComicMan, 'stance' | 'carry' | 'build'>;

const v = (p: V3) => new THREE.Vector3(...p);
const both = (left: HandAt): { leftHand: HandAt; rightHand: HandAt } => {
  const turn = (p?: V3): V3 | undefined => p && [-p[0], p[1], p[2]];
  return { leftHand: left, rightHand: { ...left, at: turn(left.at)!, elbow: turn(left.elbow)!, fingers: turn(left.fingers), palm: turn(left.palm) } };
};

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
  const far = THREE.MathUtils.clamp(line.length(), Math.abs(a - b) + 0.01, a + b - 0.0015); line.normalize();
  const along = (a * a - b * b + far * far) / (2 * far), off = Math.sqrt(Math.max(0, a * a - along * along));
  const side = way.clone().addScaledVector(line, -way.dot(line)).normalize(), middle = from.clone().addScaledVector(line, along).addScaledVector(side, off), tip = from.clone().addScaledVector(line, far);
  const one = middle.clone().sub(from), two = tip.sub(middle), hinge = new THREE.Vector3().crossVectors(one, two).multiplyScalar(bends);
  if (hinge.lengthSq() < 1e-10) hinge.crossVectors(one, side).multiplyScalar(-bends);
  const rest = new THREE.Vector3(1, 0, 0);
  setWorldTurn(upper, frame(one, hinge).multiply(frame(lower.position, rest).invert()));
  setWorldTurn(lower, frame(two, hinge).multiply(frame(end.position, rest).invert()));
}

const PALM = { down: 0.0735, thick: 0.023, wide: 0.034 };
/** How far a palm has to go along its own direction until it lies on the surface under it, or 0 when there is nothing. */
function gapUnder(hand: THREE.Object3D, side: 'left' | 'right', on: ProceduralFootballer, step: number): { way: THREE.Vector3; far: number } {
  const turn = worldTurn(hand), way = new THREE.Vector3(side === 'left' ? -1 : 1, 0, 0).applyQuaternion(turn), middle = hand.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, -PALM.down, 0).applyQuaternion(turn));
  const mesh = on.mesh, count = mesh.geometry.getAttribute('position').count, joints = mesh.geometry.getAttribute('skinIndex'), weights = mesh.geometry.getAttribute('skinWeight'), at = new THREE.Vector3(), names = mesh.skeleton.bones.map((bone) => bone.name);
  mesh.updateMatrixWorld(true); mesh.skeleton.update();
  let near = Infinity;
  for (let i = 0; i < count; i += step) {
    const name = names[joints.getX(i)];
    // Not against his own arm.
    if (weights.getX(i) < 0.3 || /Arm|Forearm|Hand|Finger|Thumb|Clavicle/.test(name) || /Hand|Finger|Thumb|Head|Neck|Eye|Jaw/i.test(name)) continue;
    mesh.getVertexPosition(i, at); mesh.localToWorld(at).sub(middle);
    const along = at.dot(way); if (along < -0.14 || along > 0.16) continue;
    if (at.lengthSq() - along * along < PALM.wide * PALM.wide && along < near) near = along;
  }
  return { way, far: near === Infinity ? 0 : near - PALM.thick };
}

const HIP_HAND: HandAt = { at: [0.226, 1.022, -0.030], elbow: [1, 0, -0.50], fingers: [-0.28, -0.42, 0.86], palm: [-1, 0, -0.25], grip: 0.5, touch: true };
const mirror = (hand: HandAt): HandAt => both(hand).rightHand;
/**
 * Ten calm postures for everybody else; the casting deals them by mood and nature (`StanceId`). All stand on one leg and a free
 * one, and the shoulders answer the hip: where the hip is high the shoulder is low.
 */
const STANCES: Record<StanceId, Stance> = {
  'hands-on-hips': { hips: [-0.038, -0.014, 0], hipTurn: [0, 0, -0.060], spine: [-0.02, 0, 0.045], chest: [-0.06, 0, 0.045], head: [0.05, 0.05, -0.02], left: { at: [0.185, 0.050], yaw: 0.42 }, right: { at: [-0.110, 0], yaw: -0.20 }, ...both(HIP_HAND) },
  // Shoulders back, chin up: first you have to get past me.
  'arms-crossed': { hips: [0.018, -0.016, -0.005], hipTurn: [0, 0, 0.022], spine: [-0.03, 0, -0.012], chest: [-0.05, 0, -0.012], head: [0.00, -0.05, 0.03], left: { at: [0.165, 0], yaw: 0.28 }, right: { at: [-0.180, 0.035], yaw: -0.36 },
    leftHand: { at: [-0.055, 1.262, 0.205], elbow: [1, -0.75, -0.15], fingers: [-1, 0.16, -0.38], palm: [-0.2, 0, -1], grip: 0.35 }, rightHand: { at: [0.055, 1.196, 0.172], elbow: [-1, -0.75, -0.10], fingers: [1, 0.20, -0.30], palm: [0.1, 0, -1], grip: 0.5 } },
  'one-hip': { hips: [0.042, -0.016, 0.005], hipTurn: [0, 0.04, 0.078], spine: [-0.03, -0.02, -0.060], chest: [-0.06, -0.04, -0.055], head: [0.02, 0.10, 0.06], left: { at: [0.100, 0], yaw: 0.18 }, right: { at: [-0.185, 0.085], yaw: -0.48 },
    leftHand: HIP_HAND, rightHand: { at: [-0.335, 0.955, 0.050], elbow: [-0.6, 0, -1], grip: 0.5 } },
  // Thumbs in the waistband, elbows out: nobody has to hurry here.
  thumbs: { hips: [-0.040, -0.016, 0.022], hipTurn: [-0.03, 0, -0.064], spine: [0.00, 0, 0.050], chest: [0.02, 0, 0.040], head: [-0.03, -0.06, -0.05], left: { at: [0.180, 0.060], yaw: 0.50 }, right: { at: [-0.100, 0], yaw: -0.16 },
    ...both({ at: [0.185, 1.050, 0.105], elbow: [1, 0.05, -0.45], fingers: [-0.34, -0.88, 0.10], palm: [-0.35, 0.1, -1], grip: 0.55, touch: true }) },
  // One arm across, the other elbow on it, a hand at the chin.
  chin: { hips: [0.036, -0.014, 0], hipTurn: [0, 0, 0.060], spine: [0.00, 0, -0.045], chest: [0.00, -0.04, -0.035], head: [0.04, 0.06, 0.07], left: { at: [0.105, 0], yaw: 0.22 }, right: { at: [-0.165, 0.065], yaw: -0.42 },
    leftHand: { at: [-0.080, 1.185, 0.195], elbow: [1, -0.7, -0.1], fingers: [-1, 0.10, -0.28], palm: [0, 0.3, -1], grip: 0.45 }, rightHand: { joint: 'head', at: [-0.050, -0.172, 0.125], elbow: [-0.45, -1, 0.15], fingers: [0.30, 0.90, -0.02], palm: [0.5, 0, -1], grip: 0.95 } },
  'leg-out': { hips: [-0.046, -0.022, -0.012], hipTurn: [0, -0.08, -0.080], spine: [0.00, 0.03, 0.060], chest: [-0.02, 0.05, 0.055], head: [0.03, -0.10, -0.06], left: { at: [0.215, 0.130], yaw: 0.55 }, right: { at: [-0.095, -0.015], yaw: -0.10 },
    leftHand: { at: [0.325, 0.960, 0.070], elbow: [0.6, 0, -1], grip: 0.45 }, rightHand: { at: [-0.300, 0.950, 0.020], elbow: [-0.6, 0, -1], grip: 0.55 } },
  // Chest out, fists beside him, feet as if the turf belonged to him.
  fist: { hips: [0.014, -0.024, 0], hipTurn: [0, 0, 0.016], spine: [-0.03, 0, -0.010], chest: [-0.10, 0, -0.008], head: [0.09, 0.04, 0.00], left: { at: [0.205, 0.015], yaw: 0.32 }, right: { at: [-0.205, 0], yaw: -0.32 },
    leftHand: { at: [0.345, 0.975, 0.060], elbow: [0.8, 0, -0.7], grip: 0.95 }, rightHand: { at: [-0.345, 0.975, 0.075], elbow: [-0.8, 0, -0.7], grip: 0.95 } },
  // The palms say: who, me?
  open: { hips: [0.034, -0.014, 0.008], hipTurn: [0, 0, 0.056], spine: [-0.03, 0, -0.040], chest: [-0.02, 0.03, -0.035], head: [0.02, 0.06, 0.09], left: { at: [0.110, 0], yaw: 0.24 }, right: { at: [-0.175, 0.055], yaw: -0.45 },
    leftHand: { at: [0.360, 1.060, 0.215], elbow: [0.5, -0.4, -1], fingers: [0.62, -0.18, 0.74], palm: [-0.15, 1, 0.25], grip: 0.16 }, rightHand: { at: [-0.318, 0.955, 0.050], elbow: [-0.6, 0, -1], grip: 0.45 } },
  // One step ahead of the others, as if the whistle had just gone.
  stride: { hips: [-0.022, -0.026, 0.045], hipTurn: [0.02, 0.10, -0.030], spine: [-0.01, -0.07, 0.022], chest: [-0.05, -0.08, 0.020], head: [0.04, 0.04, 0.01], left: { at: [0.105, 0.255], yaw: 0.14 }, right: { at: [-0.130, -0.120], yaw: -0.38, pitch: 0.30, lift: 0.035 },
    leftHand: { at: [0.318, 0.965, -0.040], elbow: [0.6, 0, -1], grip: 0.65 }, rightHand: { at: [-0.315, 1.000, 0.150], elbow: [-0.6, 0, -1], grip: 0.65 } },
  // One leg crossed in front of the other, on the tip of the toe: he leans on a goalpost that is not there.
  'crossed-legs': { hips: [0.060, -0.010, 0], hipTurn: [0, 0.02, 0.070], spine: [-0.01, 0, -0.050], chest: [-0.02, -0.03, -0.050], head: [0.02, 0.02, 0.05], left: { at: [0.095, -0.020], yaw: 0.22 }, right: { at: [0.222, 0.205], yaw: 0.05, pitch: 0.78, lift: 0.080, knee: [-0.10, 0, 1] },
    leftHand: { at: [0.322, 0.950, 0.050], elbow: [0.6, 0, -1], grip: 0.5 }, rightHand: mirror(HIP_HAND) },
};
/** His own way to carry the head on top of any posture. */
const carried = (head: V3 | undefined, man: Body): V3 => { const [nod, turn, tilt] = man.carry ?? [0, 0, 0], [x, y, z] = head ?? [0, 0, 0]; return [x + nod, y + turn, z + tilt]; };
/** The same on the other leg for every second man; in front of a round belly the arms lie further out. */
function stanceOf(man: Body, mirrored: boolean, id: StanceId = man.stance ?? 'one-hip'): Stance {
  const plain = STANCES[id], b = man.build, out = (b.depth - 1) * 0.14 + Math.max(0, b.belly) * 0.075 + Math.max(0, b.chest) * 0.02, wide = (b.shoulder - 1) * 0.20;
  const roomy = (hand: HandAt): HandAt => hand.joint ? hand : { ...hand, at: [hand.at[0] + (Math.abs(hand.at[0]) > 0.15 ? Math.sign(hand.at[0]) * (wide + Math.max(0, b.waist) * (hand.touch ? 0.10 : 0.03)) : 0), hand.at[1], hand.at[2] + (hand.at[2] > 0.09 ? out : 0)] };
  const s = { ...plain, head: plain.head, leftHand: roomy(plain.leftHand), rightHand: roomy(plain.rightHand) };
  if (!mirrored) return { ...s, head: carried(s.head, man) };
  const turn = (p?: V3): V3 | undefined => p && [p[0], -p[1], -p[2]], foot = (f: FootAt): FootAt => ({ ...f, at: [-f.at[0], f.at[1]], yaw: -(f.yaw ?? 0), knee: f.knee && [-f.knee[0], f.knee[1], f.knee[2]] });
  return { ...s, hips: s.hips && [-s.hips[0], s.hips[1], s.hips[2]], hipTurn: turn(s.hipTurn), spine: turn(s.spine), chest: turn(s.chest), head: carried(turn(s.head), man), left: foot(s.right), right: foot(s.left), leftHand: mirror(s.rightHand), rightHand: mirror(s.leftHand) };
}

/** Trunk first, then legs, then arms; afterwards the helper bones follow. `step` skips corners of the skin when he is seen from far away. */
function take(model: ProceduralFootballer, stance: Stance, step: number): void {
  const { joints, mesh } = model, scale = model.recipe.height / 1.82, set = (joint: Joint, turn?: V3) => joints[joint].rotation.set(...(turn ?? [0, 0, 0] as V3));
  const [x, y, z] = stance.hips ?? [0, 0, 0];
  joints.hips.position.set(x * scale, model.hipHeight + y * scale, z * scale);
  set('hips', stance.hipTurn); set('spine', stance.spine); set('chest', stance.chest); set('head', stance.head);
  mesh.updateMatrixWorld(true);
  const mine = worldTurn(mesh);
  for (const side of ['left', 'right'] as const) {
    const foot = stance[side], yaw = foot.yaw ?? 0, goal = mesh.localToWorld(new THREE.Vector3(foot.at[0] * scale, 0.11 + (foot.lift ?? 0) * scale, foot.at[1] * scale));
    reach(joints[`${side}Thigh`], joints[`${side}Shin`], joints[`${side}Foot`], goal, v(foot.knee ?? [Math.sin(yaw), 0, Math.cos(yaw)]).applyQuaternion(mine), 1);
    setWorldTurn(joints[`${side}Foot`], mine.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(foot.pitch ?? 0, yaw, foot.roll ?? 0, 'YXZ'))));
  }
  for (const side of ['left', 'right'] as const) {
    const hand = stance[`${side}Hand`], held = joints[`${side}Hand`];
    const goal = hand.joint ? joints[hand.joint].getWorldPosition(new THREE.Vector3()).add(v(hand.at).applyQuaternion(mine)) : mesh.localToWorld(v(hand.at).multiplyScalar(scale));
    for (let round = 0; round < (hand.touch ? 4 : 1); round++) {
      if (round) { const { way, far } = gapUnder(held, side, model, step); goal.addScaledVector(way, far); }
      reach(joints[`${side}Arm`], joints[`${side}Forearm`], held, goal, v(hand.elbow).applyQuaternion(mine), -1);
      held.rotation.set(0, 0, 0);
      if (!hand.fingers) continue;
      // Fingers hang along -y, the palm looks inwards: -x on the left, x on the right.
      const up = v(hand.fingers).normalize().negate(), palm = v(hand.palm ?? [side === 'left' ? -1 : 1, 0, 0]).multiplyScalar(side === 'left' ? -1 : 1), across = palm.addScaledVector(up, -palm.dot(up)).normalize();
      setWorldTurn(held, mine.clone().multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, up, new THREE.Vector3().crossVectors(across, up)))));
    }
  }
}

/** The posture of a figure, solved once: one turn for every joint, the place of the hips and how far the hands are closed. */
interface Standing { id: StanceId | undefined; turns: THREE.Quaternion[]; hips: THREE.Vector3; grips: { left: number; right: number } }
const STANDING = new WeakMap<ProceduralFootballer, Standing>();

/** Works out how a man stands and leaves him as he was. A few milliseconds: call it before he is looked at. */
export function prepareStance(model: ProceduralFootballer, step = 1, id = model.man?.stance): Standing | undefined {
  if (!model.man) return undefined;
  const known = STANDING.get(model);
  if (known?.id === id && known) return known;
  const list = jointList(model), before = list.map((joint) => joint.quaternion.clone()), hips = model.joints.hips.position.clone();
  const stance = stanceOf(model.man, (model.recipe.seed & 1) === 1, id);
  take(model, stance, step);
  const made: Standing = { id, turns: list.map((joint) => joint.quaternion.clone()), hips: model.joints.hips.position.clone(), grips: { left: stance.leftHand.grip ?? 0.5, right: stance.rightHand.grip ?? 0.5 } };
  list.forEach((joint, i) => joint.quaternion.copy(before[i])); model.joints.hips.position.copy(hips);
  STANDING.set(model, made);
  return made;
}

/** Lays his own posture over the pose he has; `share` 1 is the posture alone, `time` lets him breathe. Classic figures keep what they have. */
export function standAtEase(model: ProceduralFootballer, share = 1, step = 1, time = 0): void {
  const own = STANDING.get(model) ?? prepareStance(model, step);
  if (!own || share <= 0) return;
  jointList(model).forEach((joint, i) => joint.quaternion.slerp(own.turns[i], share));
  model.joints.hips.position.lerp(own.hips, share);
  if (time) {
    const beat = time + model.recipe.seed % 97;
    model.joints.chest.rotateX(Math.sin(beat * 1.7) * 0.014 * share);
    model.joints.head.rotateY(Math.sin(beat * 0.6) * 0.07 * share);
  }
  model.finishPose!('idle', 0, undefined, undefined, own.grips);
}

/** Where every man of a team stands in the row, so that no posture and, where it can be avoided, no head stands beside its like. */
export function standInRow(row: readonly (ProceduralFootballer | undefined)[]): { slot: number; stance: StanceId | undefined }[] {
  const places: { slot: number; stance: StanceId | undefined }[] = row.map((_, slot) => ({ slot, stance: undefined }));
  const men = row.map((model) => model?.man);
  if (!men.every((man) => !!man)) return places;
  const { order, stances } = lineUp(men as ComicMan[], row.length);
  order.forEach((who, slot) => { places[who] = { slot, stance: stances[slot] }; });
  return places;
}
