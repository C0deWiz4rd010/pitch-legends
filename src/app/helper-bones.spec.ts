import * as THREE from 'three';
import { HELPER_BONES, HelperBone, HelperBones, HelperCues, poseHelperBones } from './features/match/footballer/helper-bones';
import type { ProceduralFootballer } from './features/match/three-player.factory';

type Joints = ProceduralFootballer['joints'];
const CUES: HelperCues = { leftGrip: 0.3, rightGrip: 0.3, mouth: 0 };
/** Name, parent and offset from the parent of the left half and the middle, as the Blender script exports them. */
const RIG: [string, string | null, number, number, number][] = [
  ['hips', null, 0, 0.94, 0], ['spine', 'hips', 0, 0.15, 0], ['chest', 'spine', 0, 0.18, 0], ['head', 'chest', 0, 0.305, 0],
  ['leftThigh', 'hips', 0.105, 0, 0], ['leftShin', 'leftThigh', 0.003, -0.425, 0], ['leftFoot', 'leftShin', 0, -0.405, 0],
  ['leftArm', 'chest', 0.185, 0.178, -0.008], ['leftForearm', 'leftArm', 0.063, -0.27, 0], ['leftHand', 'leftForearm', 0.036, -0.238, 0.014],
  ['upperSpine', 'spine', 0, 0.18, 0], ['neck', 'chest', 0, 0.275, -0.008], ['jaw', 'head', 0, 0.08, 0.004], ['leftEye', 'head', 0.034, 0.118, 0.074],
  ['leftClavicle', 'chest', 0.03, 0.18, -0.008], ['leftForearmTwist', 'leftForearm', 0.018, -0.118, 0.007], ['leftFingers', 'leftHand', 0.007, -0.092, 0.004],
  ['leftFingertips', 'leftFingers', -0.003, -0.042, 0], ['leftThumb', 'leftHand', -0.002, -0.035, 0.032], ['leftToes', 'leftFoot', 0.002, -0.088, 0.1],
];

function rig(): { joints: Joints; helpers: HelperBones } {
  const bones: Record<string, THREE.Bone> = {};
  const right = (name: string) => name.replace('left', 'right');
  for (const [name, parent, x, y, z] of RIG) {
    for (const side of name.startsWith('left') ? [1, -1] : [1]) {
      const bone = bones[side > 0 ? name : right(name)] = new THREE.Bone();
      bone.position.set(x * side, y, z);
      if (parent) bones[side > 0 ? parent : right(parent)].add(bone);
    }
  }
  const helpers = Object.fromEntries(HELPER_BONES.map((name: HelperBone) => [name, bones[name]])) as HelperBones;
  for (const name of HELPER_BONES) delete bones[name];
  return { joints: bones as unknown as Joints, helpers };
}
const world = (joints: Joints, bone: THREE.Object3D) => { joints.hips.updateMatrixWorld(true); return bone.getWorldPosition(new THREE.Vector3()); };

describe('Helper bones of the modelled footballer', () => {
  it('leaves every bone of the poses exactly where it was', () => {
    const { joints, helpers } = rig();
    joints.chest.rotation.set(0.3, 0.4, 0.1); joints.leftArm.rotation.set(-2.4, 0, 0.6); joints.leftHand.rotation.y = 0.8;
    const bones = Object.values(joints), before = bones.map((bone) => world(joints, bone));
    poseHelperBones(joints, helpers, { leftGrip: 1, rightGrip: 0, mouth: 1, gaze: { x: 1, y: 0, z: 2 } });
    bones.forEach((bone, i) => expect(world(joints, bone).distanceTo(before[i])).toBe(0));
  });

  it('is the same on both sides', () => {
    const { joints, helpers } = rig();
    joints.leftArm.rotation.z = 1.8; joints.rightArm.rotation.z = -1.8;
    poseHelperBones(joints, helpers, { ...CUES, leftGrip: 1, rightGrip: 1 });
    for (const name of ['Clavicle', 'Fingers', 'Fingertips', 'Thumb'] as const) {
      expect(helpers[`left${name}`].rotation.z).toBeCloseTo(-helpers[`right${name}`].rotation.z, 10);
    }
    expect(helpers.leftClavicle.rotation.z).toBeGreaterThan(0.2);
  });

  it('closes the hand towards the palm', () => {
    const { joints, helpers } = rig();
    poseHelperBones(joints, helpers, { ...CUES, leftGrip: 0 });
    const open = world(joints, helpers.leftFingertips);
    poseHelperBones(joints, helpers, { ...CUES, leftGrip: 1 });
    expect(world(joints, helpers.leftFingertips).x).toBeLessThan(open.x - 0.02);
  });

  it('turns both eyes to the ball but never out of their sockets', () => {
    const { joints, helpers } = rig();
    joints.head.rotation.y = 0.3;
    poseHelperBones(joints, helpers, { ...CUES, gaze: { x: 1.2, y: 1.6, z: 2.5 } });
    expect(helpers.leftEye.rotation.y).toBeGreaterThan(0.05);
    expect(helpers.rightEye.rotation.y).toBeGreaterThan(helpers.leftEye.rotation.y);
    for (const gaze of [{ x: 9, y: 0, z: 0.1 }, { x: 0, y: 0, z: -3 }, { x: 0, y: 9, z: 0.1 }]) {
      poseHelperBones(joints, helpers, { ...CUES, gaze });
      expect(Math.abs(helpers.leftEye.rotation.y)).toBeLessThanOrEqual(0.42);
      expect(Math.abs(helpers.leftEye.rotation.x)).toBeLessThanOrEqual(0.24);
    }
  });

  it('keeps the toes flat on tiptoe and straight in the air', () => {
    const { joints, helpers } = rig();
    joints.leftFoot.rotation.x = 0.5;
    joints.hips.position.y += 0.06;
    poseHelperBones(joints, helpers, CUES);
    expect(helpers.leftToes.rotation.x).toBeCloseTo(-0.5, 1);
    expect(helpers.rightToes.rotation.x).toBeCloseTo(0, 6);
    joints.hips.position.y += 0.4;
    poseHelperBones(joints, helpers, CUES);
    expect(helpers.leftToes.rotation.x).toBeCloseTo(0, 6);
  });
});
