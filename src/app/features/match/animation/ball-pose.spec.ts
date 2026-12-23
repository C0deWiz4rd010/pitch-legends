import * as THREE from 'three';
import { ACTION_CONTACT_TICKS, ACTION_DURATION_TICKS } from '../../../core/football/action-timing';
import { createPracticeTeams } from '../../../core/football/practice';
import { ArcadeMatch } from '../../../core/services/arcade-match';
import { createClubVisualIdentity, createPlayerVisualIdentity } from '../../../core/visual-identity';
import type { PlayerActionState, PlayerRuntimeSnapshot } from '../../../models/match.model';
import { createProceduralFootballer, poseFootballer, ProceduralFootballer } from '../three-player.factory';
import { KICKS } from './clips-ball';
import type { Side } from './pose-context';

const kit = createClubVisualIdentity('Test', 'TST', '#18bb99', '#102844', 3).kits.home;
const JOINTS = ['hips', 'spine', 'chest', 'head', 'leftThigh', 'leftShin', 'leftFoot', 'rightThigh', 'rightShin', 'rightFoot', 'leftArm', 'leftForearm', 'rightArm', 'rightForearm'] as const;
const base = (() => {
  const { home, away } = createPracticeTeams();
  return { ...new ArcadeMatch(home, away, home.id).snapshot().players[0], x: 0, y: 0, vx: 0, vy: 0, facingX: 0, facingY: 1, animationDistance: 0, contact: undefined } as PlayerRuntimeSnapshot;
})();

interface Ball { side?: number; ahead?: number; z?: number; kind?: 'foot' | 'head' | 'thigh' | 'chest' }
interface Shown { tick: number; model: ProceduralFootballer }
/** Runs in, does `action` from tick 100 on and runs on, one pose a tick, with a ball that is where the contact says. */
function play(action: PlayerActionState, foot: Side, speed: number, look: (shown: Shown) => void, ball: Ball = {}, seed = 'ball-pose', started = 100): void {
  const identity = createPlayerVisualIdentity(seed), model = createProceduralFootballer({ ...identity, seed: identity.seed }, kit, 7, false);
  model.footedness = foot === 'right' ? 1 : -1;
  const contact = ACTION_CONTACT_TICKS[action] ?? 0, duration = ACTION_DURATION_TICKS[action] ?? 12, free: PlayerActionState = speed > 0.5 ? 'jog' : 'idle';
  const hitY = (contact - 0) * speed / 60, side = ball.side ?? 0, ahead = ball.ahead ?? 0.5, z = ball.z ?? 0.11;
  for (let tick = -24; tick <= duration + 20; tick++) {
    const acting = tick >= 0 && tick < duration, y = tick * speed / 60, struck = tick >= contact;
    const state: PlayerRuntimeSnapshot = {
      ...base, y, vy: speed, animationDistance: (tick + 200) * speed / 60, action: acting ? action : free, actionStartedTick: acting ? started : tick < 0 ? 0 : started + duration,
      contact: struck ? { tick: started + contact, x: side, y: hitY + ahead, z, kind: ball.kind ?? 'foot', foot } : undefined,
    };
    const flown = struck ? (tick - contact) / 60 * 18 : 0;
    poseFootballer(model, state, started + tick, 10 + tick / 60, false, 0, { x: side, y: hitY + ahead + flown, z });
    look({ tick, model });
  }
}

const place = new THREE.Vector3();
function boneAt(model: ProceduralFootballer, joint: (typeof JOINTS)[number]): THREE.Vector3 {
  model.mesh.updateMatrixWorld(true);
  return model.joints[joint].getWorldPosition(place).clone();
}

const GROUND_KICKS = Object.keys(KICKS).filter((action) => action !== 'keeper-kick') as PlayerActionState[];

describe('Ball actions', () => {
  it.each(GROUND_KICKS)('%s: the boot is at the ball on the contact tick, with either foot, standing and running', (action) => {
    const contact = ACTION_CONTACT_TICKS[action] ?? 0;
    for (const foot of ['left', 'right'] as const) for (const speed of [0, 4]) {
      play(action, foot, speed, ({ tick, model }) => {
        if (tick !== contact) return;
        const boot = boneAt(model, `${foot}Foot`), gap = Math.hypot(boot.x, boot.y - 0.11, boot.z - 0.5);
        // From the ankle to the middle of the ball: 17 cm over the inside, 26 to 30 cm over the laces.
        expect(gap, `${action} ${foot} ${speed}`).toBeGreaterThan(0.12);
        expect(gap, `${action} ${foot} ${speed}`).toBeLessThan(0.33);
      });
    }
  });

  it('plays the same kick with the other foot as a mirror image', () => {
    const shown: Record<Side, number[]> = { left: [], right: [] };
    for (const foot of ['left', 'right'] as const) play('shot', foot, 0, ({ tick, model }) => {
      if (tick < 0 || tick > 14) return;
      const kicking = boneAt(model, `${foot}Foot`), standing = boneAt(model, foot === 'left' ? 'rightFoot' : 'leftFoot'), sign = foot === 'left' ? 1 : -1;
      shown[foot].push(kicking.x * sign, kicking.y, kicking.z, standing.x * sign, standing.y, standing.z);
    });
    // The breathing and the weight on one leg are not mirrored, the kick is.
    shown.left.forEach((value, i) => expect(Math.abs(value - shown.right[i])).toBeLessThan(0.09));
  });

  it('presses no boot and no knee into the turf', () => {
    for (const [action, ball] of [['pass', {}], ['shot', { side: 0.3 }], ['receive', {}], ['volley', { z: 0.7 }], ['step-over', {}], ['roulette', {}], ['drag-back', {}], ['flying-header', { z: 1.1, ahead: 0.8, kind: 'head' }], ['bicycle-kick', { z: 1.8, ahead: 0.1 }], ['header', { z: 2.3, ahead: 0.2, kind: 'head' }]] as [PlayerActionState, Ball][]) {
      for (const speed of [0, 4]) play(action, 'right', speed, ({ tick, model }) => {
        for (const side of ['left', 'right'] as const) {
          expect(boneAt(model, `${side}Shin`).y, `${action} knee ${tick}`).toBeGreaterThan(0.02);
          expect(boneAt(model, `${side}Foot`).y, `${action} ankle ${tick}`).toBeGreaterThan(0.03);
        }
      }, ball);
    }
  }, 30000);

  it('moves every joint at the speed of a body: fast at the strike, never a jump', () => {
    for (const [action, ball, most] of [['pass', {}, 75], ['through-pass', {}, 80], ['shot', {}, 85], ['finesse-shot', {}, 75], ['volley', { z: 0.7 }, 85], ['receive', {}, 60], ['header', { z: 2.2, ahead: 0.2, kind: 'head' }, 60], ['step-over', {}, 60], ['flying-header', { z: 1.1, ahead: 0.8, kind: 'head' }, 60]] as [PlayerActionState, Ball, number][]) {
      for (const speed of [0, 4]) {
        const last = new Map<string, THREE.Quaternion>();
        let worst = 0, where = '';
        play(action, 'right', speed, ({ tick, model }) => {
          for (const joint of JOINTS) {
            const now = model.joints[joint].quaternion, before = last.get(joint);
            if (before && tick > -10) { const angle = THREE.MathUtils.radToDeg(before.angleTo(now)); if (angle > worst) { worst = angle; where = `${action} at ${speed} m/s, ${joint}, tick ${tick}`; } }
            last.set(joint, now.clone());
          }
        }, ball);
        expect(worst, where).toBeLessThan(most);
      }
    }
  }, 30000);

  it('shows the same variant every time, and more than one of them', () => {
    const pose = (seed: string, started: number) => { let text = ''; play('pass', 'right', 0, ({ tick, model }) => { if (tick === 7) text = JOINTS.map((joint) => model.joints[joint].quaternion.toArray().map((v) => v.toFixed(3)).join()).join(); }, {}, seed, started); return text; };
    expect(pose('one', 100)).toBe(pose('one', 100));
    expect(new Set([100, 260, 420, 777, 901, 1303].map((started) => pose('one', started))).size).toBeGreaterThan(1);
  });

  it('jumps for a cross before the simulation reports the contact, and as high as the ball', () => {
    const top = (z: number) => { let height = 0; play('header', 'right', 0, ({ tick, model }) => { if (tick === 3) height = boneAt(model, 'head').y; }, { z, ahead: 0.2, kind: 'head' }); return height; };
    expect(top(2.4)).toBeGreaterThan(top(1.8) + 0.25);
  });
});
