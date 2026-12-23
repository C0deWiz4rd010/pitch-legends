import * as THREE from 'three';
import { createPracticeTeams } from '../../../core/football/practice';
import { ArcadeMatch } from '../../../core/services/arcade-match';
import { createClubVisualIdentity, createPlayerVisualIdentity } from '../../../core/visual-identity';
import type { PlayerRuntimeSnapshot } from '../../../models/match.model';
import { createProceduralFootballer, hurtLeg, poseFootballer, ProceduralFootballer } from '../three-player.factory';
import { footPlan } from './foot-planner';
import { jointList } from './pose-context';

const kit = createClubVisualIdentity('Test', 'TST', '#18bb99', '#102844', 3).kits.home;
const base = (() => {
  const { home, away } = createPracticeTeams();
  return { ...new ArcadeMatch(home, away, home.id).snapshot().players[0], x: 0, y: 0, vx: 0, vy: 0, facingX: 0, facingY: 1, fitness: 100, animationDistance: 0, actionStartedTick: 0, contact: undefined } as PlayerRuntimeSnapshot;
})();
const SIDES = ['left', 'right'] as const;
const figure = (seed = 'gait') => createProceduralFootballer(createPlayerVisualIdentity(seed), kit, 7, false);

/** How he wants to move from `tick` on: metres per second, course and look in degrees (0 along +y, 90 to +x). */
interface Leg { tick: number; speed: number; course: number; look: number }
interface Options { ticks?: number; action?: PlayerRuntimeSnapshot['action']; still?: boolean; limp?: number; ball?: number; more?: (tick: number, x: number, y: number) => Partial<PlayerRuntimeSnapshot>; step?: number }
/** One pose a tick for a body that speeds up and turns as fast as those of the match. */
function move(model: ProceduralFootballer, legs: Leg[], look: (tick: number, state: PlayerRuntimeSnapshot) => void, options: Options = {}): void {
  const first = legs[0], turn = Math.PI / 180, step = options.step ?? 1;
  let x = 0, y = 0, distance = 0, vx = Math.sin(first.course * turn) * first.speed, vy = Math.cos(first.course * turn) * first.speed, facing = first.look * turn;
  for (let tick = 0; tick < (options.ticks ?? 150); tick += step) {
    const leg = legs.filter((candidate) => candidate.tick <= tick).pop()!;
    const dx = Math.sin(leg.course * turn) * leg.speed - vx, dy = Math.cos(leg.course * turn) * leg.speed - vy, share = Math.min(1, 15 * step / 60 / Math.max(1e-9, Math.hypot(dx, dy)));
    vx += dx * share; vy += dy * share;
    const off = Math.atan2(Math.sin(leg.look * turn - facing), Math.cos(leg.look * turn - facing));
    facing += THREE.MathUtils.clamp(off, -0.18 * step, 0.18 * step);
    x += vx * step / 60; y += vy * step / 60; distance += Math.hypot(vx, vy) * step / 60;
    const state: PlayerRuntimeSnapshot = { ...base, x, y, vx, vy, facingX: Math.sin(facing), facingY: Math.cos(facing), animationDistance: distance, action: options.action ?? 'jog', ...options.more?.(tick, x, y) };
    poseFootballer(model, state, 1000 + tick, 10 + tick / 60, options.still ?? false, 0, options.ball ? { x: x + Math.sin(facing) * options.ball, y: y + Math.cos(facing) * options.ball, z: 0 } : undefined, options.limp ?? 0);
    model.mesh.position.set(x, 0, y); model.mesh.rotation.y = facing; model.mesh.updateMatrixWorld(true);
    look(tick, state);
  }
}

const POINT = new THREE.Vector3();
/** Toes and heel of a boot on the pitch. */
function sole(model: ProceduralFootballer, side: 'left' | 'right', ahead: number, out = new THREE.Vector3()): THREE.Vector3 {
  return model.joints[`${side}Foot`].localToWorld(out.set(0, -0.11, ahead));
}
/** Largest way in one tick of the part of a planted boot that carries the weight, in metres. */
function slide(model: ProceduralFootballer, legs: Leg[], options: Options = {}, from = 20): number {
  const last = SIDES.map(() => ({ toe: new THREE.Vector3(), heel: new THREE.Vector3(), planted: false }));
  let worst = 0;
  move(model, legs, (tick) => SIDES.forEach((side, i) => {
    const planted = footPlan(model).feet[i].planted, toe = sole(model, side, 0.17, new THREE.Vector3()), heel = sole(model, side, -0.07, new THREE.Vector3());
    // Rolling, one end of the sole leaves the turf; the other one has to stay.
    if (tick > from && planted && last[i].planted) worst = Math.max(worst, Math.min(Math.hypot(toe.x - last[i].toe.x, toe.z - last[i].toe.z), Math.hypot(heel.x - last[i].heel.x, heel.z - last[i].heel.z)));
    last[i] = { toe, heel, planted };
  }), options);
  return worst;
}

const WAYS: [string, Leg[]][] = [
  ['a walk', [{ tick: 0, speed: 1.4, course: 0, look: 0 }]],
  ['a run', [{ tick: 0, speed: 4, course: 0, look: 0 }]],
  ['a sprint', [{ tick: 0, speed: 8, course: 0, look: 0 }]],
  ['a sidestep', [{ tick: 0, speed: 2, course: 90, look: 0 }]],
  ['a backpedal', [{ tick: 0, speed: 2.5, course: 180, look: 0 }]],
  ['a start', [{ tick: 0, speed: 0, course: 0, look: 0 }, { tick: 40, speed: 7, course: 0, look: 0 }]],
  ['braking', [{ tick: 0, speed: 7, course: 0, look: 0 }, { tick: 60, speed: 0, course: 0, look: 0 }]],
  ['a cut by 45 degrees', [{ tick: 0, speed: 7, course: 0, look: 0 }, { tick: 60, speed: 7, course: 45, look: 45 }]],
  ['a cut by 90 degrees', [{ tick: 0, speed: 6, course: 0, look: 0 }, { tick: 60, speed: 6, course: 90, look: 90 }]],
  ['turning back', [{ tick: 0, speed: 6, course: 0, look: 0 }, { tick: 60, speed: 6, course: 180, look: 180 }]],
];

describe('Locomotion', () => {
  it.each(WAYS)('keeps planted boots on their place during %s', (_, legs) => {
    const model = figure();
    expect(slide(model, legs)).toBeLessThan(0.03);
    model.destroy();
  });

  it.each(WAYS)('moves without a jump, with both boots over the turf, during %s', (_, legs) => {
    const model = figure(), joints = jointList(model), before = joints.map(() => new THREE.Quaternion());
    let turned = 0, deepest = 0, hips = 0, height = 0;
    move(model, legs, (tick) => {
      if (tick > 0) joints.forEach((joint, i) => { turned = Math.max(turned, joint.quaternion.angleTo(before[i])); });
      if (tick > 0) hips = Math.max(hips, Math.abs(model.joints.hips.position.y - height));
      joints.forEach((joint, i) => before[i].copy(joint.quaternion)); height = model.joints.hips.position.y;
      for (const side of SIDES) for (const end of [0.17, -0.07]) deepest = Math.min(deepest, sole(model, side, end, POINT).y);
    });
    expect(THREE.MathUtils.radToDeg(turned)).toBeLessThan(50);
    expect(hips).toBeLessThan(0.06);
    expect(deepest).toBeGreaterThan(-0.02);
    model.destroy();
  });

  it('puts the feet down one after the other, and leaves the turf only when he runs', () => {
    const airborne = (speed: number) => {
      const model = figure(); let flying = 0, steps = 0; const planted = [true, true];
      move(model, [{ tick: 0, speed, course: 0, look: 0 }], () => {
        const feet = footPlan(model).feet;
        if (!feet[0].planted && !feet[1].planted) flying++;
        feet.forEach((foot, i) => { if (foot.planted && !planted[i]) steps++; planted[i] = foot.planted; });
      }, { ticks: 240 });
      model.destroy();
      return { flying, steps };
    };
    const walk = airborne(1.4), run = airborne(7.5);
    expect(walk.flying).toBe(0); expect(run.flying).toBeGreaterThan(40);
    // Four seconds: about two steps a second walking, about four in a sprint.
    expect(walk.steps).toBeGreaterThanOrEqual(5); expect(walk.steps).toBeLessThanOrEqual(10);
    expect(run.steps).toBeGreaterThanOrEqual(13); expect(run.steps).toBeLessThanOrEqual(20);
  });

  it('sidesteps to the right as the mirror image of those to the left', () => {
    const widths = [90, -90].map((course) => {
      const model = figure(); let widest = 0, narrowest = 9;
      move(model, [{ tick: 0, speed: 2, course, look: 0 }], (tick) => {
        if (tick < 30) return;
        const [left, right] = footPlan(model).feet, wide = left.outX - right.outX;
        widest = Math.max(widest, wide); narrowest = Math.min(narrowest, wide);
      }, { ticks: 240 });
      model.destroy();
      return [widest, narrowest];
    });
    expect(widths[0][0]).toBeCloseTo(widths[1][0], 1); expect(widths[0][1]).toBeCloseTo(widths[1][1], 1);
    // He opens and closes, and never crosses his legs.
    expect(widths[0][0]).toBeGreaterThan(0.45); expect(widths[0][1]).toBeGreaterThan(0.02);
  });

  it('leans against the brake, into the start and into the curve', () => {
    const lean = (legs: Leg[], at: number) => {
      const model = figure(); let ahead = 0, side = 0;
      move(model, legs, (tick, state) => {
        if (tick !== at) return;
        const head = model.joints.head.getWorldPosition(new THREE.Vector3()).sub(model.joints.hips.getWorldPosition(POINT));
        ahead = head.x * state.facingX + head.z * state.facingY; side = head.x * state.facingY - head.z * state.facingX;
      });
      model.destroy();
      return { ahead, side };
    };
    const steady = lean([{ tick: 0, speed: 4, course: 0, look: 0 }], 70);
    expect(lean([{ tick: 0, speed: 0, course: 0, look: 0 }, { tick: 60, speed: 8, course: 0, look: 0 }], 75).ahead).toBeGreaterThan(steady.ahead + 0.05);
    expect(lean([{ tick: 0, speed: 8, course: 0, look: 0 }, { tick: 60, speed: 0, course: 0, look: 0 }], 75).ahead).toBeLessThan(steady.ahead - 0.05);
    // To his left is where x grows while he looks along +y.
    expect(lean([{ tick: 0, speed: 7, course: 0, look: 0 }, { tick: 60, speed: 7, course: 60, look: 60 }], 84).side).toBeGreaterThan(steady.side + 0.06);
    expect(lean([{ tick: 0, speed: 7, course: 0, look: 0 }, { tick: 60, speed: 7, course: -60, look: -60 }], 84).side).toBeLessThan(steady.side - 0.06);
  });

  it('brings a swinging boot to the ball at every touch of a dribble', () => {
    const model = figure(); const gaps: number[] = [];
    move(model, [{ tick: 0, speed: 6.6, course: 0, look: 0 }], (tick, state) => {
      if (tick < 100 || tick % 16) return;
      const contact = state.contact!, feet = footPlan(model).feet;
      gaps.push(Math.min(...SIDES.map((side, i) => { const toe = sole(model, side, 0.17, new THREE.Vector3()); return feet[i].planted ? 9 : Math.hypot(toe.x - contact.x, toe.z - contact.y); })));
    }, {
      ticks: 260, action: 'carry', ball: 0.89,
      more: (tick, x, y) => { const last = tick - tick % 16; return { contact: tick < 16 ? undefined : { tick: 1000 + last, x, y: y + 0.89 - (tick - last) * 0.11, z: 0.11, kind: 'foot', foot: last % 48 ? 'right' : 'left', dribble: true } }; },
    });
    expect(gaps.length).toBeGreaterThan(8);
    for (const gap of gaps) expect(gap).toBeLessThan(0.25);
    model.destroy();
  });

  it('starts anew after a jump in the match or in time, and steps on the spot while the place stands still', () => {
    const model = figure();
    move(model, WAYS[1][1], () => undefined, { ticks: 60 });
    const state = { ...base, x: 30, y: 12, vx: 0, vy: 4, animationDistance: 90, action: 'jog' as const };
    poseFootballer(model, state, 5000, 90, false);
    for (const foot of footPlan(model).feet) expect(Math.hypot(foot.x - 30, foot.y - 12)).toBeLessThan(1.6);
    const world = { ...base, vx: 0, vy: 4, action: 'jog' as const }; let steps = 0, planted = true;
    for (let tick = 0; tick < 120; tick++) {
      poseFootballer(model, { ...world, animationDistance: tick * 4 / 60 }, 9000 + tick, 200 + tick / 60, false);
      const foot = footPlan(model).feet[0]; if (foot.planted && !planted) steps++; planted = foot.planted;
      expect(Math.abs(foot.outZ)).toBeLessThan(1);
    }
    expect(steps).toBeGreaterThan(2);
    model.destroy();
  });

  it('hardly depends on how often he is drawn', () => {
    const cycles = [1, 0.25, 2].map((step) => { const model = figure(); move(model, WAYS[1][1], () => undefined, { ticks: 120, step }); const { cycle } = footPlan(model); model.destroy(); return cycle; });
    expect(cycles[1]).toBeCloseTo(cycles[0], 0); expect(cycles[2]).toBeCloseTo(cycles[0], 0);
  });

  it('limps: the hurt foot is hardly lifted and planted boots still hold', () => {
    const lifted = (limp: number) => {
      const model = figure(), hurt = hurtLeg(model); let up = 0;
      move(model, [{ tick: 0, speed: 2, course: 0, look: 0 }], () => { up = Math.max(up, model.joints[`${hurt}Foot`].getWorldPosition(POINT).y); }, { limp });
      model.destroy();
      return up - 0.11;
    };
    expect(lifted(1)).toBeLessThan(lifted(0) * 0.75);
    const model = figure();
    expect(slide(model, [{ tick: 0, speed: 2, course: 0, look: 0 }], { limp: 1 })).toBeLessThan(0.03);
    model.destroy();
  });

  it('does something with the hands now and then while he stands, always the same for the same player, and nothing with reduced motion', () => {
    const watch = (still: boolean, seed = 'gait') => {
      const model = figure(seed), poses: number[] = []; let restless = 0, last: THREE.Quaternion | null = null;
      move(model, [{ tick: 0, speed: 0, course: 0, look: 0 }], (tick) => {
        if (tick % 12 === 0) poses.push(Math.round(model.joints.leftForearm.quaternion.x * 1e4));
        if (last) restless = Math.max(restless, last.angleTo(model.joints.leftArm.quaternion));
        last = model.joints.leftArm.quaternion.clone();
      }, { ticks: 1500, action: 'idle', still });
      model.destroy();
      return { poses, restless, range: Math.max(...poses) - Math.min(...poses) };
    };
    const once = watch(false);
    expect(once.poses).toEqual(watch(false).poses);
    expect(once.range).toBeGreaterThan(2000); expect(once.restless).toBeLessThan(0.2);
    expect(watch(true).range).toBeLessThan(400);
  });
});
