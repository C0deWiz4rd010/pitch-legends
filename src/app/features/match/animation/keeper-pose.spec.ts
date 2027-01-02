import * as THREE from 'three';
import { createPracticeTeams } from '../../../core/football/practice';
import { createPlayerVisualIdentity } from '../../../core/visual-identity';
import { PlayerRuntimeSnapshot } from '../../../models/match.model';
import { createProceduralFootballer, poseFootballer, ProceduralFootballer } from '../three-player.factory';
import { bodyClearance } from './body-ground';

const kit = createPracticeTeams().home.visuals.kits.home;
const keeper = (seed = 'keeper') => createProceduralFootballer(createPlayerVisualIdentity(seed), kit, 1, true, false, true);
const START = 100;
type Spot = { x: number; y: number; z: number };
const state = (over: Partial<PlayerRuntimeSnapshot>): PlayerRuntimeSnapshot => ({
  id: 'k', side: 'home', x: 50, y: 34, homeX: 0, homeY: 0, vx: 0, vy: 0, facingX: 0, facingY: 1, fitness: 90, active: true, card: 'none', action: 'keeper-ready', actionStartedTick: 0,
  decisionCooldown: 0, skillCooldown: 0, tackleCooldown: 0, intentX: 0, intentY: 0, animationDistance: 0, ...over,
});

interface Seen { tick: number; hands: number; hips: THREE.Vector3; clearance: number }
/** Ready before, `action` for `ticks`, ready after. The ball flies to `meet` (seen from him: left, up, ahead) and is there at `contact`; caught, it goes to his chest. */
function play(model: ProceduralFootballer, action: PlayerRuntimeSnapshot['action'], ticks: number, contact: number, meet: Spot, caught: boolean, reducedMotion = false): { seen: Seen[]; most: number } {
  const joints = Object.values(model.joints), before = joints.map(() => new THREE.Quaternion()), seen: Seen[] = [], ball = new THREE.Vector3(), hand = new THREE.Vector3();
  const target = { x: 50 + meet.x, y: 34 + meet.z, z: meet.y };
  let most = 0;
  for (let t = -40; t < ticks + 12; t++) {
    const since = t - contact;
    ball.set(meet.x, meet.y, meet.z);
    if (since < 0) ball.z -= since * 0.25;
    else if (caught) ball.lerp(HELD, 1 - Math.exp(-since * 0.27)); else ball.z += since * 0.2;
    const doing = t >= 0 && t < ticks;
    poseFootballer(model, state(doing ? { action, actionStartedTick: START, actionTarget: target, ...(since >= 0 ? { contact: { tick: START + contact, kind: 'hand', ...target } as PlayerRuntimeSnapshot['contact'] } : {}) } : { actionStartedTick: t < 0 ? 0 : START + ticks }),
      START + t, (START + t) / 60, reducedMotion, 0, { x: 50 + ball.x, y: 34 + ball.z, z: ball.y });
    joints.forEach((joint, i) => { if (t > -40) most = Math.max(most, before[i].angleTo(joint.quaternion)); before[i].copy(joint.quaternion); });
    model.mesh.updateMatrixWorld(true);
    const hands = Math.min(...(['leftHand', 'rightHand'] as const).map((name) => model.joints[name].getWorldPosition(hand).distanceTo(ball)));
    if (t >= 0) seen.push({ tick: t, hands, hips: model.joints.hips.position.clone(), clearance: bodyClearance(model) });
  }
  return { seen, most: THREE.MathUtils.radToDeg(most) };
}
const HELD = new THREE.Vector3(0, 1.1, 0.35);
const deepest = (seen: Seen[]) => Math.min(...seen.map(({ clearance }) => clearance));
/** Degrees in one tick: the limit of a limb is 30, a boot kept out of the turf bends the leg on top. It was 175 once. */
const MOST = 52;

describe('Goalkeeper', () => {
  it('stands ready on the turf and bounces, quietly with reduced motion', () => {
    const sway = [false, true].map((reduced) => {
      const model = keeper(), heights: number[] = [];
      for (let t = 0; t < 120; t++) {
        poseFootballer(model, state({}), t, t / 60, reduced, 0, { x: 50, y: 44, z: 0.11 });
        if (t < 30) continue;
        heights.push(model.joints.hips.position.y);
        expect(Math.abs(bodyClearance(model))).toBeLessThan(0.02);
      }
      expect(Math.max(...heights)).toBeLessThan(model.hipHeight - 0.08);
      return Math.max(...heights) - Math.min(...heights);
    });
    expect(sway[0]).toBeGreaterThan(0.015);
    expect(sway[1]).toBeLessThan(0.01);
  });

  it('has his hands at the ball on the tick he catches it, low, at the chest and overhead, and holds it', () => {
    for (const [height, ahead] of [[0.11, 1.3], [1.2, 1.2], [2.3, 0.7]]) {
      const { seen, most } = play(keeper(), 'keeper-catch', 42, 0, { x: 0.1, y: height, z: ahead }, true);
      expect(seen[0].hands, `catch at ${height}`).toBeLessThan(0.42);
      for (const { tick, hands } of seen) if (tick > 12) expect(hands, `held at ${tick}`).toBeLessThan(0.2);
      expect(deepest(seen)).toBeGreaterThan(-0.02);
      expect(most, `turn at ${height}`).toBeLessThan(MOST);
    }
  });

  it('dives low, at mid height and high to both sides and meets the ball at full stretch', () => {
    for (const height of [0.2, 0.9, 1.8]) {
      const [left, right] = [1, -1].map((side) => {
        const { seen, most } = play(keeper(), 'keeper-dive', 66, 16, { x: side * 1.7, y: height, z: 0.6 }, false), name = `${side > 0 ? 'left' : 'right'} at ${height}`;
        expect(seen[16].hands, name).toBeLessThan(0.36);
        expect(Math.sign(seen[16].hips.x), name).toBe(side);
        // In the air for a high ball, on the turf afterwards.
        if (height > 1.5) expect(seen[14].clearance, name).toBeGreaterThan(0.15);
        expect(Math.min(...seen.slice(28, 40).map(({ hips }) => hips.y)), name).toBeLessThan(0.35);
        // A finger may brush through the grass for a tick while the arms push him over.
        expect(deepest(seen), name).toBeGreaterThan(-0.05);
        expect(most, name).toBeLessThan(MOST);
        return seen[16].hips;
      });
      expect(left.x).toBeCloseTo(-right.x, 1); expect(left.y).toBeCloseTo(right.y, 1);
    }
  });

  it('smothers, parries and punches with the hands at the ball', () => {
    for (const [action, ticks, contact, spot] of [
      ['keeper-smother', 40, 0, { x: 0, y: 0.11, z: 1.2 }], ['keeper-parry', 38, 0, { x: -0.4, y: 1.4, z: 1.2 }], ['keeper-punch', 34, 7, { x: 0, y: 2.3, z: 0.6 }],
    ] as const) {
      const { seen, most } = play(keeper(), action, ticks, contact, spot, action === 'keeper-smother');
      expect(seen[contact].hands, action).toBeLessThan(0.42);
      expect(deepest(seen), action).toBeGreaterThan(-0.02);
      expect(most, action).toBeLessThan(MOST);
    }
  });

  it('sinks with open arms before he goes down at the feet, and stands wide and low to block', () => {
    for (const [kind, shows, lasts] of [['smother', 24, 0], ['spread', 18, 34]] as const) {
      const model = keeper(), joints = Object.values(model.joints), before = joints.map(() => new THREE.Quaternion());
      const hips: number[] = [], arms: number[] = [], feet: number[] = [], spot = (name: 'leftHand' | 'rightHand' | 'leftFoot' | 'rightFoot') => model.joints[name].getWorldPosition(new THREE.Vector3());
      let most = 0;
      for (let t = -40; t < shows + lasts + 40; t++) {
        const at = START + shows, leaps = kind === 'smother' && t >= shows, duel = t >= 0 && t < shows + lasts ? { kind, carrierId: 'c', since: START, at, until: at + Math.max(1, lasts), x: 50, y: 36 } : undefined;
        poseFootballer(model, state({ ...(leaps ? { action: 'keeper-dive' as const, actionStartedTick: at, actionTarget: { x: 50, y: 36, z: 0.25 } } : {}), keeper: { phase: leaps ? 'takeoff' : 'set', since: START, until: 0, duel } }),
          START + t, (START + t) / 60, false, 0, { x: 50, y: Math.max(37, 40 - Math.max(0, t) * 0.07), z: 0.11 });
        joints.forEach((joint, i) => { if (t > -40) most = Math.max(most, before[i].angleTo(joint.quaternion)); before[i].copy(joint.quaternion); });
        model.mesh.updateMatrixWorld(true);
        hips[t + 40] = model.joints.hips.position.y; arms[t + 40] = spot('leftHand').distanceTo(spot('rightHand')); feet[t + 40] = spot('leftFoot').distanceTo(spot('rightFoot'));
        expect(bodyClearance(model), `${kind} at ${t}`).toBeGreaterThan(-0.05);
      }
      // Half of the time he shows it is left when it can be read: lower and with the arms further apart than any keeper who just waits.
      const ready = { hips: Math.min(...hips.slice(10, 40)), arms: Math.max(...arms.slice(10, 40)) };
      expect(hips[40 + shows / 2], kind).toBeLessThan(ready.hips - 0.08);
      expect(arms[40 + shows / 2], kind).toBeGreaterThan(ready.arms + 0.2);
      if (kind === 'spread') {
        expect(arms[40 + shows + 10]).toBeGreaterThan(1.1);
        expect(feet[40 + shows + 10]).toBeGreaterThan(0.75);
        expect(hips[40 + shows + 10]).toBeLessThan(ready.hips - 0.2);
        // And up again.
        expect(hips.at(-1)).toBeGreaterThan(ready.hips - 0.05);
      }
      expect(THREE.MathUtils.radToDeg(most), kind).toBeLessThan(MOST);
    }
  });

  it('throws and kicks the ball away without a jolt and the same way every time', () => {
    for (const action of ['keeper-throw', 'keeper-roll', 'keeper-kick'] as const) {
      const runs = [0, 1].map(() => { const model = keeper('again'), run = play(model, action, 27, 0, { x: 0, y: 1.1, z: 0.35 }, false); return { ...run, last: run.seen.map(({ hips }) => hips.toArray()) }; });
      expect(runs[0].last).toEqual(runs[1].last);
      expect(deepest(runs[0].seen), action).toBeGreaterThan(-0.02);
      // The kicking leg whips through.
      expect(runs[0].most, action).toBeLessThan(action === 'keeper-kick' ? 60 : MOST);
    }
  });
});
