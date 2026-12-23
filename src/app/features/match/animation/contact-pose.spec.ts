import * as THREE from 'three';
import { createPracticeTeams } from '../../../core/football/practice';
import { createPlayerVisualIdentity } from '../../../core/visual-identity';
import { PlayerRuntimeSnapshot } from '../../../models/match.model';
import { createProceduralFootballer, poseFootballer, ProceduralFootballer } from '../three-player.factory';
import { bodyClearance } from './body-ground';
import { FALLS } from './clips-contact';

const kit = createPracticeTeams().home.visuals.kits.home;
const figure = (seed = 'contact') => createProceduralFootballer(createPlayerVisualIdentity(seed), kit, 5, false, false, true);
const START = 100;
type Over = Partial<PlayerRuntimeSnapshot>;
const player = (over: Over): PlayerRuntimeSnapshot => ({
  id: 'p', side: 'home', x: 50, y: 34, homeX: 0, homeY: 0, vx: 0, vy: 0, facingX: 0, facingY: 1, fitness: 90, active: true, card: 'none', action: 'idle', actionStartedTick: 0,
  decisionCooldown: 0, skillCooldown: 0, tackleCooldown: 0, intentX: 0, intentY: 0, animationDistance: 0, ...over,
});

/** Plays `action` from standing and on into the stand after it; `look` sees every tick. Returns the largest turn of a joint in one tick, in degrees. */
function play(model: ProceduralFootballer, action: PlayerRuntimeSnapshot['action'], ticks: number, over: Over, look?: (tick: number) => void, ball?: { x: number; y: number; z: number }): number {
  const joints = Object.values(model.joints), before = joints.map(() => new THREE.Quaternion());
  let most = 0;
  for (let t = -12; t < ticks + 15; t++) {
    const doing = t >= 0 && t < ticks;
    poseFootballer(model, player(doing ? { ...over, action, actionStartedTick: START } : { actionStartedTick: t < 0 ? 0 : START + ticks }), START + t, (START + t) / 60, false, 0, ball);
    joints.forEach((joint, i) => { if (t > -12) most = Math.max(most, before[i].angleTo(joint.quaternion)); before[i].copy(joint.quaternion); });
    if (doing) look?.(t);
  }
  return THREE.MathUtils.radToDeg(most);
}
const at = (model: ProceduralFootballer, joint: 'leftFoot' | 'rightFoot' | 'hips' | 'head') => { model.mesh.updateMatrixWorld(true); return model.joints[joint].getWorldPosition(new THREE.Vector3()); };
const GOALS = { ahead: { x: 50, y: 36 }, left: { x: 52, y: 34 }, right: { x: 48, y: 34 }, back: { x: 50, y: 32 } };

describe('Falls', () => {
  it('goes down the way the knock sends him and lies on the turf, not in it', () => {
    for (const [way, goal] of Object.entries(GOALS)) {
      const model = figure(way);
      let deepest = 0, lowestHead = 9;
      const turn = play(model, 'fall', 66, { actionTarget: { ...goal, z: 0 } }, (tick) => {
        deepest = Math.min(deepest, bodyClearance(model));
        lowestHead = Math.min(lowestHead, at(model, 'head').y);
        if (tick !== 20) return;
        const hips = at(model, 'hips'), head = at(model, 'head');
        expect(head.y, way).toBeLessThan(0.75);
        if (way === 'left') expect(head.x - hips.x).toBeGreaterThan(0.2);
        if (way === 'right') expect(head.x - hips.x).toBeLessThan(-0.2);
        if (way === 'ahead') expect(head.z - hips.z).toBeGreaterThan(0.2);
        if (way === 'back') expect(head.z - hips.z).toBeLessThan(-0.2);
      });
      expect(deepest, way).toBeGreaterThan(-0.01);
      expect(lowestHead, way).toBeLessThan(0.6);
      expect(turn, way).toBeLessThan(34);
    }
  });

  it('keeps one variant for one fall', () => {
    expect(FALLS.forward.length).toBe(2); expect(FALLS.sideways.length).toBe(2);
    const poses = [0, 1].map(() => { const model = figure('same'); let shown = ''; play(model, 'fall', 66, { actionTarget: { ...GOALS.ahead, z: 0 } }, (tick) => { if (tick === 25) shown = JSON.stringify(Object.values(model.joints).map((joint) => joint.quaternion.toArray())); }); return shown; });
    expect(poses[0]).toBe(poses[1]);
  });

  it('mirrors a fall to the other side', () => {
    const [left, right] = (['left', 'right'] as const).map((way) => { const model = figure('mirror'), way3 = new THREE.Vector3(); play(model, 'fall', 66, { actionTarget: { ...GOALS[way], z: 0 } }, (tick) => { if (tick === 18) way3.copy(at(model, 'head')); }); return way3; });
    expect(left.x).toBeCloseTo(-right.x, 1); expect(left.y).toBeCloseTo(right.y, 1);
  });
});

describe('Tackles, staggers and injuries', () => {
  it('has the boot at the ball on the tick of the contact', () => {
    for (const [action, contact, ticks] of [['slide', 7, 43], ['standing-tackle', 4, 24]] as const) for (const side of [-0.25, 0.25]) {
      const model = figure(), ball = { x: 50 + side, y: 34.95, z: 0.11 };
      let gap = 9, deepest = 0;
      play(model, action, ticks, {}, (tick) => {
        deepest = Math.min(deepest, bodyClearance(model));
        if (tick === contact) gap = Math.min(...(['leftFoot', 'rightFoot'] as const).map((foot) => at(model, foot).distanceTo(new THREE.Vector3(side, 0.11, 0.95))));
      }, ball);
      // From the ankle to the middle of the ball is a boot and a half ball.
      expect(gap, `${action} ${side}`).toBeLessThan(0.32);
      expect(deepest, `${action} ${side}`).toBeGreaterThan(-0.03);
    }
  });

  it('catches a stagger and gets up from an injury without a jolt', () => {
    const model = figure();
    let deepest = 0;
    expect(play(model, 'stumble', 30, { vx: 1, vy: 2 }, () => { deepest = Math.min(deepest, bodyClearance(model)); })).toBeLessThan(45);
    expect(play(model, 'injured', 150, {}, () => { deepest = Math.min(deepest, bodyClearance(model)); })).toBeLessThan(34);
    expect(deepest).toBeGreaterThan(-0.02);
  });
});
