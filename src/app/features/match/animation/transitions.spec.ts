import * as THREE from 'three';
import { ACTION_CONTACT_TICKS, ACTION_DURATION_TICKS } from '../../../core/football/action-timing';
import { createClubVisualIdentity, createPlayerVisualIdentity } from '../../../core/visual-identity';
import type { PlayerActionState, PlayerRuntimeSnapshot } from '../../../models/match.model';
import { playerInCameraSpace } from '../three-render-state';
import { createProceduralFootballer, Joint, poseFootballer, ProceduralFootballer } from '../three-player.factory';

const kit = createClubVisualIdentity('Test', 'TST', '#18bb99', '#102844', 3).kits.home;
const figure = (left = false, keeper = false) => createProceduralFootballer(createPlayerVisualIdentity('transitions'), kit, 9, keeper, left);
const player = (patch: Partial<PlayerRuntimeSnapshot>): PlayerRuntimeSnapshot => ({
  id: 'p', side: 'home', x: 0, y: 0, homeX: 0, homeY: 0, vx: 0, vy: 0, facingX: 0, facingY: 1, fitness: 90, active: true, card: 'none', action: 'idle', actionStartedTick: 0, intentX: 0, intentY: 0, animationDistance: 0, ...patch,
} as PlayerRuntimeSnapshot);

interface Step { action: PlayerActionState; ticks: number; speed: number }
const step = (action: PlayerActionState, speed: number, ticks = ACTION_DURATION_TICKS[action] ?? 24): Step => ({ action, ticks, speed });

/** Plays the steps one after the other with a ball that lies ready for every kick; returns the largest change within a tick. */
function play(steps: Step[], keeper = false): { angle: number; joint: string; hips: number } {
  const model = figure(false, keeper), names = Object.keys(model.joints) as Joint[], before = names.map(() => new THREE.Quaternion()), hips = new THREE.Vector3();
  let tick = 100, y = 0, distance = 0, worst = { angle: 0, joint: '', hips: 0 }, contact: PlayerRuntimeSnapshot['contact'], shown = false;
  for (const { action, ticks, speed } of steps) {
    const started = tick, hit = ACTION_CONTACT_TICKS[action];
    for (let t = 0; t < ticks; t++, tick++) {
      const ball = { x: -0.12, y: y + 0.45, z: 0.11 };
      if (t === hit) contact = { tick, ...ball, kind: 'foot', foot: 'right' };
      poseFootballer(model, player({ action, actionStartedTick: started, y, vy: speed, animationDistance: distance, contact, actionTarget: action === 'fall' ? { x: 0.4, y: y + 1, z: 0 } : undefined }), tick, tick / 60, false, 0, ball);
      names.forEach((name, i) => {
        const angle = shown ? THREE.MathUtils.radToDeg(before[i].angleTo(model.joints[name].quaternion)) : 0;
        if (angle > worst.angle && name !== 'hips') worst = { ...worst, angle, joint: `${name} in ${action} at ${t}` };
        before[i].copy(model.joints[name].quaternion);
      });
      if (shown) worst.hips = Math.max(worst.hips, hips.distanceTo(model.joints.hips.position));
      hips.copy(model.joints.hips.position); shown = true;
      y += speed / 60; distance += speed / 60;
    }
  }
  model.destroy();
  return worst;
}

describe('From one action into the next', () => {
  it.each<[string, Step[]]>([
    ['run, pass, run', [step('jog', 5), step('pass', 4), step('jog', 5)]],
    ['one pass after the other', [step('pass', 1), step('pass', 1), step('pass', 1)]],
    ['a kick given up and tried again', [step('shot', 2, 3), step('shot', 2, 4), step('shot', 2)]],
    ['a kick broken off in its follow-through', [step('jog', 6), step('shot', 6, 8), step('sprint', 7)]],
    ['slide and up', [step('press', 6), step('slide', 5), step('jog', 3)]],
    ['stumble and fall', [step('jog', 4), step('stumble', 3), step('fall', 1), step('jog', 2)]],
    ['a stop from a sprint', [step('sprint', 8), step('idle', 0), step('sprint', 7)]],
    ['a goal', [step('shot', 5), step('celebrate', 4, 80)]],
  ])('keeps joints and hips at the speed of a body: %s', (_, steps) => {
    const { angle, joint, hips } = play(steps);
    expect(angle, joint).toBeLessThan(63);
    expect(hips).toBeLessThan(0.145);
  });

  it('starts the same action again from the pose that was shown', () => {
    const model = figure(), arm = model.joints.leftArm.quaternion;
    const at = (tick: number, started: number) => { poseFootballer(model, player({ action: 'pass', actionStartedTick: started }), tick, tick / 60, false, 0, { x: -0.1, y: 0.4, z: 0.11 }); return arm.clone(); };
    let last = at(100, 100);
    for (let t = 101; t <= 109; t++) last = at(t, 100);
    // Nine ticks into the follow-through he plays the next one.
    expect(THREE.MathUtils.radToDeg(at(110, 110).angleTo(last))).toBeLessThan(6);
    model.destroy();
  });

  it('does not fade when it comes from somewhere else', () => {
    const model = figure(), other = figure();
    poseFootballer(model, player({ action: 'fall' }), 20, 1);
    poseFootballer(model, player({ action: 'idle', x: 30, actionStartedTick: 20 }), 21, 1 + 1 / 60);
    poseFootballer(other, player({ action: 'idle', x: 30, actionStartedTick: 20 }), 21, 1 + 1 / 60);
    expect(model.joints.hips.position.distanceTo(other.joints.hips.position)).toBeLessThan(1e-6);
    model.destroy(); other.destroy();
  });
});

describe('Out of an action and back onto his feet', () => {
  /** Ticks in a row without a boot on the turf, ticks in a row with both boots on one side of the hips, way of a standing boot per tick. */
  function run(action: PlayerActionState, speed: number, lead: number, turn = 0) {
    const model = figure(), hit = ACTION_CONTACT_TICKS[action] ?? 0, end = lead + (ACTION_DURATION_TICKS[action] ?? 0), point = new THREE.Vector3(), last = [new THREE.Vector3(), new THREE.Vector3()], held = [false, false];
    let x = 0, y = 0, facing = 0, flight = 0, astray = 0, slide = 0, flying = 0, aside = 0, contact: PlayerRuntimeSnapshot['contact'];
    for (let t = 0; t < end + 36; t++) {
      facing += turn * Math.PI / 180 / 60;
      const fx = Math.sin(facing), fy = Math.cos(facing), playing = t >= lead && t < end;
      x += fx * speed / 60; y += fy * speed / 60;
      const ball = { x: x - 0.12 * fy + 0.45 * fx, y: y + 0.12 * fx + 0.45 * fy, z: 0.11 };
      if (t === lead + hit && end > lead) contact = { tick: 100 + t, ...ball, kind: 'foot', foot: 'right' };
      poseFootballer(model, player({ action: playing ? action : speed > 0 ? 'jog' : 'idle', actionStartedTick: playing ? 100 + lead : 100, x, y, vx: fx * speed, vy: fy * speed, facingX: fx, facingY: fy, animationDistance: speed * t / 60, contact }), 100 + t, t / 60, false, 0, contact ? { ...ball, x: ball.x + 5 } : ball);
      model.mesh.position.set(x, 0, y); model.mesh.rotation.y = facing; model.mesh.updateMatrixWorld(true);
      const ahead: number[] = [], up: number[] = [];
      (['left', 'right'] as const).forEach((side, i) => {
        const foot = model.joints[`${side}Foot`], low = Math.min(foot.localToWorld(point.set(0, -0.11, -0.07)).y, foot.localToWorld(point.set(0, -0.11, 0.17)).y);
        // The toes: a boot rolls over them before it leaves.
        // Standing only the left boot counts, the other one swings through just over the turf.
        if (t > 20 && held[i] && point.y < 0.01 && (speed > 0 || (i === 0 && t > lead + hit))) slide = Math.max(slide, Math.hypot(point.x - last[i].x, point.z - last[i].z));
        held[i] = point.y < 0.01; last[i].copy(point); up.push(low);
        foot.getWorldPosition(point); ahead.push((point.x - x) * fx + (point.z - y) * fy);
      });
      flying = up[0] > 0.03 && up[1] > 0.03 ? flying + 1 : 0; aside = Math.min(...ahead) > 0.12 || Math.max(...ahead) < -0.12 ? aside + 1 : 0;
      if (t > 20) { flight = Math.max(flight, flying); if (t > lead + hit) astray = Math.max(astray, aside); }
    }
    model.destroy();
    return { flight, astray, slide };
  }

  it.each(['pass', 'shot', 'through-pass', 'lob'] as const)('runs on after a %s with a boot under him, whatever the stride was before', (action) => {
    for (const speed of [4, 7]) for (let phase = 0; phase < 4; phase++) {
      const { flight, astray } = run(action, speed, 24 + phase * 7), name = `${speed} m/s, ${24 + phase * 7} ticks before`;
      expect(flight, name).toBeLessThan(12); expect(astray, name).toBeLessThan(6);
    }
  }, 20_000);

  it('strikes a ball standing without skating on the other boot', () => {
    for (const action of ['pass', 'shot', 'lob'] as const) expect(run(action, 0, 30).slide, action).toBeLessThan(0.02);
  });

  it('runs through a tight curve on his feet', () => {
    for (const speed of [5, 7]) for (const turn of [150, -200]) {
      const { flight, slide } = run('jog', speed, 100, turn), name = `${speed} m/s, ${turn} degrees a second`;
      expect(flight, name).toBeLessThan(12); expect(slide, name).toBeLessThan(0.02);
    }
  }, 20_000);

  it('gets up from a slide on his knees instead of jumping onto his feet', () => {
    const { model, height } = { model: figure(), height: [] as number[] };
    model.cheer = 1;
    for (let t = 0; t < 230; t++) {
      poseFootballer(model, player({ action: t < 170 ? 'celebrate' : 'idle', actionStartedTick: t < 170 ? 100 : 270 }), 100 + t, t / 60);
      model.mesh.updateMatrixWorld(true);
      if (t >= 170) for (const side of ['left', 'right'] as const) expect(model.joints[`${side}Shin`].getWorldPosition(new THREE.Vector3()).y, `knee at ${t - 170}`).toBeGreaterThan(0.045);
      height.push(model.joints.hips.position.y / model.hipHeight);
    }
    expect(height[165]).toBeLessThan(0.6); expect(height[182]).toBeLessThan(0.7); expect(height[225]).toBeGreaterThan(0.9);
    model.destroy();
  });
});

describe('Drawn at other moments than once a tick', () => {
  const ACTIONS: PlayerActionState[] = ['pass', 'shot', 'volley', 'bicycle-kick', 'header', 'flying-header', 'slide', 'standing-tackle', 'fall', 'stumble', 'carry', 'receive', 'celebrate', 'keeper-dive', 'keeper-catch', 'keeper-smother'];
  it.each(ACTIONS)('stands still when the match does: %s', (action) => {
    const model = figure(false, action.startsWith('keeper-')), hit = ACTION_CONTACT_TICKS[action] ?? 0, joints = Object.values(model.joints);
    const spot = { x: 0.2, y: 0.9, z: action.includes('header') || action === 'bicycle-kick' ? 1.8 : 0.4 };
    for (let t = -10; t <= hit + 2; t++) {
      const state = player({ action: t < 0 ? 'idle' : action, actionStartedTick: t < 0 ? 0 : 100, contact: t >= hit ? { tick: 100 + hit, ...spot, kind: action.startsWith('keeper-') ? 'hand' : 'foot', foot: 'right' } : undefined });
      const draw = () => poseFootballer(model, state, 100 + t, t / 60 + 1, false, 0, spot);
      draw();
      const before = joints.map((joint) => joint.quaternion.clone()), hips = model.joints.hips.position.clone();
      draw();
      joints.forEach((joint, i) => expect(THREE.MathUtils.radToDeg(joint.quaternion.angleTo(before[i])), `${joint.name} at ${t}`).toBeLessThan(0.01));
      expect(hips.distanceTo(model.joints.hips.position)).toBeLessThan(1e-6);
    }
    model.destroy();
  });

  it('lets no leg jump at a ball that is touched at the end of its reach, however fast the screen is', () => {
    for (const step of [1, 60 / 144]) for (const reach of [0.9, 1, 1.1]) {
      const model = figure(), before = new THREE.Vector3(), now = new THREE.Vector3();
      let y = 0, worst = 0, touched: number | undefined;
      for (let t = 0; t < 60; t += step) {
        y = 5 * t / 60;
        if (t >= 40) touched ??= 100 + Math.floor(t);
        const contact = touched === undefined ? undefined : { tick: touched, x: 0.15, y: 5 * 40 / 60 + reach, z: 0.11, kind: 'foot' as const, foot: 'right' as const, dribble: true };
        poseFootballer(model, player({ action: 'carry', y, vy: 5, animationDistance: y, contact }), 100 + t, t / 60, false, 0, { x: 0.15, y: y + reach, z: 0.11 });
        model.mesh.updateMatrixWorld(true); model.joints.rightFoot.getWorldPosition(now);
        if (t > 20) worst = Math.max(worst, now.distanceTo(before) / step);
        before.copy(now);
      }
      expect(worst, `${reach} m, ${step} ticks a picture`).toBeLessThan(0.5);
      model.destroy();
    }
  });

  it('stands properly at once when it is placed a step away, and runs on after a stall', () => {
    const model = figure(), other = figure();
    for (let t = 0; t < 20; t++) poseFootballer(model, player({}), 100 + t, t / 60);
    for (const man of [model, other]) poseFootballer(man, player({ x: 1.2 }), 120, 20 / 60);
    expect(model.joints.leftThigh.quaternion.angleTo(other.joints.leftThigh.quaternion)).toBeLessThan(0.02);
    // A quarter of a second lost at a sprint: two metres, and still the same run.
    const stalled = figure(), arm = () => stalled.joints.leftArm.quaternion.clone();
    for (let t = 0; t < 20; t++) poseFootballer(stalled, player({ action: 'sprint', y: 8 * t / 60, vy: 8, animationDistance: 8 * t / 60 }), 100 + t, t / 60);
    const last = arm();
    poseFootballer(stalled, player({ action: 'shot', actionStartedTick: 133, y: 8 * 33 / 60, vy: 8, animationDistance: 8 * 33 / 60 }), 133, 33 / 60);
    // The kick fades in from the pose that was shown.
    expect(last.angleTo(arm())).toBeLessThan(0.05);
    for (const man of [model, other, stalled]) man.destroy();
  });
});

describe('The half in which the picture is mirrored', () => {
  const near = (contact: Partial<NonNullable<PlayerRuntimeSnapshot['contact']>>, action: PlayerActionState) =>
    playerInCameraSpace(player({ action, contact: { tick: 5, x: 0.3, y: 0.4, z: 0.11, kind: 'foot', foot: 'left', ...contact } }), -1).contact!.foot;

  it('leans the other way and takes near-foot touches with the other foot, but shoots with the same one', () => {
    expect(playerInCameraSpace(player({ lean: 0.8 }), -1).lean).toBe(-0.8);
    expect(playerInCameraSpace(player({}), -1, player({ lean: 0.8 })).lean).toBeUndefined();
    expect(near({ dribble: true }, 'carry')).toBe('right');
    expect(near({ directPass: true }, 'pass')).toBe('right');
    expect(near({}, 'slide')).toBe('right');
    for (const action of ['pass', 'shot', 'volley', 'nutmeg', 'knock-on'] as const) expect(near({}, action)).toBe('left');
    // A kick that has just been broken off is still the same kick.
    expect(playerInCameraSpace(player({ action: 'jog', actionStartedTick: 8, contact: { tick: 5, x: 0.3, y: 0.4, z: 0.11, kind: 'foot', foot: 'left' } }), -1).contact!.foot).toBe('left');
  });

  /** Which boot swings and how close it comes to the ball, tick by tick, as the renderer poses it. */
  function kick(model: ProceduralFootballer, direction: 1 | -1, action: PlayerActionState, strong: 'left' | 'right', side: number) {
    const contactTick = ACTION_CONTACT_TICKS[action]!, scratch = player({}), ball = { x: 20 + side, y: 10.45 }, spot = new THREE.Vector3();
    const travel = { left: 0, right: 0 }, last = { left: new THREE.Vector3(), right: new THREE.Vector3() };
    let gap = 9, before = '', after = '';
    for (let t = -10; t <= contactTick + 6; t++) {
      const tick = 200 + t, state = player({ x: 20, y: 10, action: t < 0 ? 'idle' : action, actionStartedTick: t < 0 ? 100 : 200, contact: t >= contactTick ? { tick: 200 + contactTick, ...ball, z: 0.11, kind: 'foot', foot: strong } : undefined });
      const shown = playerInCameraSpace(state, direction, scratch);
      poseFootballer(model, shown, tick, tick / 60, false, 0, { x: ball.x * direction, y: ball.y + Math.max(0, t - contactTick) * 0.3, z: 0.11 });
      model.mesh.position.set(shown.x, 0, shown.y); model.mesh.rotation.y = Math.atan2(shown.facingX, shown.facingY); model.mesh.updateMatrixWorld(true);
      for (const foot of ['left', 'right'] as const) {
        model.joints[`${foot}Foot`].getWorldPosition(spot);
        if (t > 0) travel[foot] += spot.distanceTo(last[foot]);
        last[foot].copy(spot);
      }
      const leg = travel.left > travel.right ? 'left' : 'right';
      if (t === contactTick - 1) before = leg;
      if (t === contactTick) {
        const local = model.joints[`${strong}Foot`].worldToLocal(spot.set(ball.x * direction, 0.11, ball.y));
        gap = Math.hypot(local.x - THREE.MathUtils.clamp(local.x, -0.045, 0.045), local.y - THREE.MathUtils.clamp(local.y, -0.11, 0.02), local.z - THREE.MathUtils.clamp(local.z, -0.07, 0.19)) - 0.11;
        travel.left = travel.right = 0;
      }
      if (t === contactTick + 5) after = leg;
    }
    return { before, after, gap };
  }

  it.each(['left', 'right'] as const)('swings the %s leg of a man of that foot before, at and after the contact in both halves', (strong) => {
    for (const action of ['shot', 'lob'] as const) for (const direction of [1, -1] as const) for (const side of [-0.15, 0.15]) {
      const model = figure(strong === 'left'), { before, after, gap } = kick(model, direction, action, strong, side), name = `${action}, direction ${direction}, ball at ${side}`;
      expect(before, name).toBe(strong); expect(after, name).toBe(strong);
      expect(gap, name).toBeLessThan(0.05);
      model.destroy();
    }
  });
});
