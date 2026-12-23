import * as THREE from 'three';
import { createClubVisualIdentity, createPlayerVisualIdentity } from '../../../core/visual-identity';
import { ACTION_CONTACT_TICKS, ACTION_DURATION_TICKS } from '../../../core/football/action-timing';
import type { PlayerRuntimeSnapshot } from '../../../models/match.model';
import { createProceduralFootballer, Joint, poseFootballer, ProceduralFootballer } from '../three-player.factory';
import { aimFoot, aimHand, ANKLE_HEIGHT, Angles, applyClip, clipFade, ClipKey, clipTimeAt, compileClip, JOINTS, jointMask, KeyedClip, pickVariant, UPPER_BODY } from './keyed-clip';
import { CONTEXT } from './pose-context';

const kit = createClubVisualIdentity('Test', 'TST', '#18bb99', '#102844', 3).kits.home;
let model: ProceduralFootballer;
beforeEach(() => { model = createProceduralFootballer(createPlayerVisualIdentity('keyed'), kit, 7); });
afterEach(() => model.destroy());

function rest(): void {
  for (const joint of Object.values(model.joints)) joint.rotation.set(0, 0, 0);
  model.joints.hips.position.set(0, model.hipHeight, 0);
}
const at = (joint: Joint) => { model.mesh.updateMatrixWorld(true); return model.joints[joint].getWorldPosition(new THREE.Vector3()); };
/** How far `watched` moves when one joint is turned, compared with standing. */
function moved(joint: Joint, angles: Angles, watched: Joint): THREE.Vector3 {
  rest();
  const before = at(watched);
  applyClip(model, compileClip({ length: 1, keys: [{ t: 0, [joint]: angles }] }), 0);
  return at(watched).sub(before);
}
const hold = (key: Omit<ClipKey, 't'>) => compileClip({ length: 1, keys: [{ t: 0, ...key }] });

describe('Keyed clips – axes of the rig', () => {
  it('swings legs and arms the same way left and right about x', () => {
    for (const side of ['left', 'right'] as const) {
      expect(moved(`${side}Thigh`, -40, `${side}Foot`).z).toBeGreaterThan(0.2);
      expect(moved(`${side}Shin`, 60, `${side}Foot`).z).toBeLessThan(-0.2);
      expect(moved(`${side}Arm`, -60, `${side}Hand`).z).toBeGreaterThan(0.2);
      expect(moved(`${side}Arm`, -170, `${side}Hand`).y).toBeGreaterThan(0.7);
      expect(moved(`${side}Forearm`, -80, `${side}Hand`).z).toBeGreaterThan(0.15);
    }
  });

  it('spreads the left limbs with plus z and the right ones with minus z', () => {
    expect(moved('leftThigh', [0, 0, 30], 'leftFoot').x).toBeGreaterThan(0.2);
    expect(moved('rightThigh', [0, 0, -30], 'rightFoot').x).toBeLessThan(-0.2);
    const left = moved('leftArm', [0, 0, 80], 'leftHand'), right = moved('rightArm', [0, 0, -80], 'rightHand');
    expect(left.x).toBeGreaterThan(0.2); expect(left.y).toBeGreaterThan(0.2);
    expect(right.x).toBeCloseTo(-left.x, 6); expect(right.y).toBeCloseTo(left.y, 6);
  });

  it('leans the trunk forward with x, to his right with z and turns to his left with y', () => {
    for (const joint of ['hips', 'spine', 'chest'] as const) {
      expect(moved(joint, 30, 'head').z).toBeGreaterThan(0.05);
      expect(moved(joint, [0, 0, 30], 'head').x).toBeLessThan(-0.05);
      // Turned to his left the left shoulder goes back.
      expect(moved(joint, [0, 40, 0], 'leftArm').z).toBeLessThan(-0.05);
    }
    // Hips turn on the spot last: bent forward and turned to the left he leans to where he looks.
    const turned = moved('hips', [40, 90, 0], 'head');
    expect(turned.x).toBeGreaterThan(0.2); expect(Math.abs(turned.z)).toBeLessThan(1e-6);
  });

  it('points toes down with x and to his left with y, and nods the head down with x', () => {
    const toes = (joint: Joint, angles: Angles) => { moved(joint, angles, joint); return new THREE.Vector3(0, 0, 1).applyQuaternion(model.joints[joint].getWorldQuaternion(new THREE.Quaternion())); };
    expect(toes('rightFoot', 30).y).toBeLessThan(-0.4);
    expect(toes('rightFoot', [0, 30]).x).toBeGreaterThan(0.4);
    expect(toes('head', 30).y).toBeLessThan(-0.4);
    expect(toes('head', [0, 30]).x).toBeGreaterThan(0.4);
  });
});

describe('Keyed clips – sampling', () => {
  it('passes through its keys and never leaves the range of two neighbours', () => {
    const clip = compileClip({ contact: 5, length: 30, keys: [{ t: 0, rightShin: 10 }, { t: 3, rightShin: 90 }, { windup: 1, rightShin: 8 }, { t: 12, rightShin: 8 }, { follow: 1, rightShin: 40 }] });
    const knee = (time: number) => { rest(); applyClip(model, clip, time); return THREE.MathUtils.radToDeg(2 * Math.asin(model.joints.rightShin.quaternion.x)); };
    expect(knee(3)).toBeCloseTo(90, 6); expect(knee(5)).toBeCloseTo(8, 6); expect(knee(30)).toBeCloseTo(40, 6); expect(knee(99)).toBeCloseTo(40, 6);
    for (let time = 0; time <= 30; time += 0.1) {
      const value = knee(time);
      const [low, high] = time <= 3 ? [10, 90] : time <= 5 ? [8, 90] : time <= 12 ? [8, 8] : [8, 40];
      expect(value).toBeGreaterThanOrEqual(low - 1e-6); expect(value).toBeLessThanOrEqual(high + 1e-6);
    }
  });

  it('leaves joints alone that it does not name and lets go of joints that are released', () => {
    const clip = compileClip({ length: 10, keys: [{ t: 0, leftArm: [0, 0, 90] }, { t: 4, leftArm: [0, 0, 90] }, { t: 10, leftArm: null }] });
    rest(); model.joints.head.rotation.x = 0.3; model.joints.leftArm.rotation.z = 0.2;
    applyClip(model, clip, 0);
    expect(model.joints.head.rotation.x).toBeCloseTo(0.3, 9); expect(model.joints.leftArm.rotation.z).toBeCloseTo(Math.PI / 2, 6);
    model.joints.leftArm.rotation.set(0, 0, 0.2);
    applyClip(model, clip, 7);
    expect(model.joints.leftArm.rotation.z).toBeCloseTo((0.2 + Math.PI / 2) / 2, 6);
    model.joints.leftArm.rotation.set(0, 0, 0.2);
    applyClip(model, clip, 10);
    expect(model.joints.leftArm.rotation.z).toBeCloseTo(0.2, 9);
  });

  it('is smooth across the end of a loop', () => {
    const clip = compileClip({ length: 20, loop: true, keys: [{ t: 0, spine: 0 }, { t: 5, spine: 12 }, { t: 15, spine: -12 }] });
    const pitch = (time: number) => { rest(); applyClip(model, clip, time); return model.joints.spine.rotation.x; };
    expect(pitch(20.001)).toBeCloseTo(pitch(0.001), 9); expect(pitch(-3)).toBeCloseTo(pitch(17), 9);
    const before = pitch(20) - pitch(19.9), after = pitch(20.1) - pitch(20);
    expect(before).toBeGreaterThan(0.001); expect(after / before).toBeCloseTo(1, 1);
  });

  it('blends, adds, masks and moves the hips', () => {
    const clip = hold({ spine: 40, leftThigh: -60, hipsAt: [0.1, -0.2, 0.05] });
    rest(); applyClip(model, clip, 0, 0.5);
    expect(model.joints.spine.rotation.x).toBeCloseTo(THREE.MathUtils.degToRad(20), 6);
    rest(); model.joints.spine.rotation.x = 0.1; applyClip(model, clip, 0, 1, false, true);
    expect(model.joints.spine.rotation.x).toBeCloseTo(0.1 + THREE.MathUtils.degToRad(40), 6);
    rest(); applyClip(model, clip, 0, 1, false, false, UPPER_BODY);
    expect(model.joints.leftThigh.rotation.x).toBe(0); expect(model.joints.hips.position.y).toBe(model.hipHeight); expect(model.joints.spine.rotation.x).toBeGreaterThan(0.6);
    rest(); applyClip(model, clip, 0, 1, false, false, jointMask({ hips: 1 }));
    const scale = (model.thighLength + model.shinLength) / 0.83;
    expect(model.joints.hips.position.y).toBeCloseTo(model.hipHeight - 0.2 * scale, 9); expect(model.joints.spine.rotation.x).toBe(0);
  });

  it('mirrors to an exact mirror image', () => {
    const clip = hold({ hips: [10, 25, 8], spine: [5, 20, 10], chest: [3, -15, 6], head: [4, 12, -9], rightThigh: [-50, -20, -15], rightShin: 40, rightFoot: [20, -30, 5], leftArm: [-40, 10, 70], leftForearm: [-60, 20], hipsAt: [0.06, -0.1, 0.1], leftFootAt: [0.15, 0, 0.1, 0, 20], rightHandAt: [-0.4, 1.2, 0.3] });
    const poses = [false, true].map((mirror) => { rest(); applyClip(model, clip, 0, 1, mirror); return new Map(JOINTS.map((joint) => [joint, at(joint)])); });
    for (const joint of JOINTS) {
      const other = joint.replace(/^(left|right)/, (side) => side === 'left' ? 'right' : 'left') as Joint;
      const one = poses[0].get(joint)!, two = poses[1].get(other)!;
      expect(Math.hypot(one.x + two.x, one.y - two.y, one.z - two.z), joint).toBeLessThan(1e-6);
    }
  });

  it('mirrors a half blended long step as well: neither foot is the first to lower the hips', () => {
    const clip = hold({ leftFootAt: [0.1, 0, 0.6], rightFootAt: [-0.1, 0, -0.45] });
    const heights = [false, true].map((mirror) => { rest(); applyClip(model, clip, 0, 0.5, mirror); return model.joints.hips.position.y; });
    expect(heights[0]).toBeLessThan(model.hipHeight - 0.02);
    expect(heights[1]).toBeCloseTo(heights[0], 9);
  });

  it('refuses keys that cannot be meant', () => {
    expect(() => compileClip({ length: 10, keys: [{ t: 5 }, { t: 5 }] })).toThrow();
    expect(() => compileClip({ length: 10, keys: [{ spine: 5 }] })).toThrow();
    expect(() => compileClip({ length: 10, keys: [{ t: 12, spine: 5 }] })).toThrow();
    expect(() => compileClip({ length: 10, keys: [{ t: 0, leftFootAt: [0, -0.1, 0] }] })).toThrow();
  });
});

describe('Keyed clips – timing', () => {
  const clip: KeyedClip = compileClip({ contact: 8, length: 30, keys: [{ t: 0, spine: 0 }, { windup: 1, spine: 10 }, { follow: 1, spine: 0 }] });

  it('puts the contact on the contact tick and the end on the duration of every action, without going back or jumping', () => {
    for (const [action, duration] of Object.entries(ACTION_DURATION_TICKS)) {
      const contact = ACTION_CONTACT_TICKS[action as keyof typeof ACTION_CONTACT_TICKS] ?? 0;
      expect(clipTimeAt(clip, contact, contact, duration!), action).toBeCloseTo(8, 9);
      expect(clipTimeAt(clip, duration!, contact, duration!), action).toBe(30);
      if (contact) expect(clipTimeAt(clip, 0, contact, duration!), action).toBe(0);
      let last = -1;
      for (let tick = 0; tick <= duration!; tick += 0.25) { const time = clipTimeAt(clip, tick, contact, duration!); expect(time).toBeGreaterThan(last); last = time; }
      // The speed of the clip does not jump at the ball.
      if (contact) expect(clipTimeAt(clip, contact + 1e-4, contact, duration!) - 8).toBeCloseTo(8 - clipTimeAt(clip, contact - 1e-4, contact, duration!), 6);
    }
  });

  it('plays unchanged when the simulation keeps the authored times', () => {
    for (let tick = 0; tick <= 30; tick += 0.5) expect(clipTimeAt(clip, tick, 8, 30)).toBeCloseTo(tick, 9);
  });

  it('fades in and out and picks the same variant for the same action', () => {
    expect(clipFade(0, 30, 5, 5)).toBe(0); expect(clipFade(15, 30, 5, 5)).toBe(1); expect(clipFade(30, 30, 5, 5)).toBe(0); expect(clipFade(0, 30, 0, 0)).toBe(1);
    const variants = ['a', 'b', 'c'], count: Record<string, number> = { a: 0, b: 0, c: 0 };
    for (let tick = 0; tick < 3000; tick++) { const pick = pickVariant(variants, model.recipe.seed, tick); count[pick]++; expect(pickVariant(variants, model.recipe.seed, tick)).toBe(pick); }
    for (const name of variants) { expect(count[name]).toBeGreaterThan(850); expect(count[name]).toBeLessThan(1150); }
  });
});

describe('Keyed clips – hands and feet on places', () => {
  const tilts: [number, number, number][] = [[0, 0, 0], [0.4, 0.8, 0], [-0.6, -0.5, 0.3]];

  it.each(tilts)('reaches a place for the boot with the hips turned by %s %s %s', (x, y, z) => {
    rest(); model.joints.hips.rotation.set(x, y, z); model.joints.hips.position.y -= 0.15;
    for (const [side, sign] of [['left', 1], ['right', -1]] as const) {
      aimFoot(model, side, sign * 0.15, 0.05, 0.12, 0, sign * 0.4);
      const ankle = at(`${side}Foot`);
      expect(ankle.distanceTo(new THREE.Vector3(sign * 0.15, ANKLE_HEIGHT + 0.05, 0.12))).toBeLessThan(1e-6);
      const boot = model.joints[`${side}Foot`].getWorldQuaternion(new THREE.Quaternion());
      expect(boot.angleTo(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, sign * 0.4, 0)))).toBeLessThan(1e-6);
      expect(model.joints[`${side}Shin`].rotation.x).toBeGreaterThan(0);
    }
  });

  it.each(tilts)('reaches a place for the hand with the trunk turned by %s %s %s', (x, y, z) => {
    rest(); model.joints.hips.rotation.set(x, y, z); model.joints.spine.rotation.set(y, z, x);
    const shoulder = at('leftArm');
    aimHand(model, 'left', shoulder.x + 0.1, shoulder.y - 0.1, shoulder.z + 0.3);
    expect(at('leftHand').distanceTo(shoulder.clone().add(new THREE.Vector3(0.1, -0.1, 0.3)))).toBeLessThan(1e-6);
  });

  it('keeps every corner of the boot out of the turf and lets the hips sink for a long step', () => {
    rest(); applyClip(model, hold({ rightFootAt: [-0.1, 0, -0.45, 55, -10], leftFootAt: [0.1, 0, 0.45, -20] }), 0);
    expect(model.joints.hips.position.y).toBeLessThan(model.hipHeight - 0.05);
    model.mesh.updateMatrixWorld(true);
    const scale = (model.thighLength + model.shinLength) / 0.83;
    for (const side of ['left', 'right'] as const) {
      for (const [x, z] of [[0.04, 0.16], [-0.04, 0.16], [0.03, -0.06], [-0.03, -0.06]]) expect(model.joints[`${side}Foot`].localToWorld(new THREE.Vector3(x, -ANKLE_HEIGHT, z)).y).toBeGreaterThan(-0.005);
      expect(at(`${side}Foot`).z).toBeCloseTo((side === 'left' ? 0.45 : -0.45) * scale, 2);
    }
  });

  it('allocates and forgets nothing: the same call gives the same pose', () => {
    const clip = hold({ spine: 12, rightFootAt: [-0.12, 0.2, 0.3], leftHandAt: [0.4, 1.3, 0.2] });
    const pose = () => { rest(); applyClip(model, clip, 0); return JOINTS.map((joint) => model.joints[joint].quaternion.clone()); };
    const first = pose(); applyClip(model, hold({ head: 50, leftFootAt: [0.1, 0.4, 0.2] }), 0, 1, true);
    pose().forEach((quaternion, i) => expect(quaternion.angleTo(first[i])).toBeLessThan(1e-7));
  });
});

describe('Pose context � a pose that does not follow from the last one', () => {
  it('is marked fresh after a seek of the replay, although the presentation clock only stands still then', () => {
    const state = (x: number) => ({ action: 'jog', actionStartedTick: 0, x, y: 0, vx: 4, vy: 0, facingX: 1, facingY: 0, animationDistance: x }) as unknown as PlayerRuntimeSnapshot;
    const fresh = (tick: number, time: number, x: number) => { poseFootballer(model, state(x), tick, time); return CONTEXT.fresh; };
    expect(fresh(100, 5, 10)).toBe(true);
    expect(fresh(101, 5 + 1 / 60, 10.07)).toBe(false);
    expect(fresh(101.5, 5 + 1.5 / 60, 10.1)).toBe(false);
    expect(fresh(101.5, 5 + 1.5 / 60, 10.1)).toBe(false);
    expect(fresh(60, 5 + 1.5 / 60, 7.4)).toBe(true);
    expect(fresh(61, 5 + 2.5 / 60, 7.47)).toBe(false);
    expect(fresh(62, 5 + 3.5 / 60, -7.5)).toBe(true);
    expect(fresh(63, 6, -7.4)).toBe(true);
  });
});
