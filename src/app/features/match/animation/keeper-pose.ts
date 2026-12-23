import * as THREE from 'three';
import { ACTION_DURATION_TICKS } from '../../../core/football/action-timing';
import { poseKeeperPunch, poseKeeperSmother } from './action-poses';
import { isThrowIn } from './ball-pose';
import { placeFoot, pointHand, PoseContext } from './pose-context';

/** Area S2: the goalkeeper. His kick is a kick like any other (ball-pose), his run out the ordinary gait. */

const KEEPER_TARGET = new THREE.Vector3();
const CATCH_POINT = new THREE.Vector3(0, 1.10, .35);
const SMOTHER_POINT = new THREE.Vector3(0, 0.30, .42);

/** Before the cross-fade: poses that may be faded. Nothing yet, today's keeper is posed after it. */
export function poseKeeper(_ctx: PoseContext): void { /* Reserved for area S2. */ }

/** After the cross-fade, solved afresh every frame so that the hands are at the ball. */
export function settleKeeper(ctx: PoseContext): void {
  const { model, j, state, action, ticks, age } = ctx;
  if (!action.startsWith('keeper-') || isThrowIn(ctx) || action === 'keeper-kick' || action === 'keeper-rush') return;
  j.hips.position.y -= .12;
  j.spine.rotation.x = .16;
  j.leftArm.rotation.z = .27; j.rightArm.rotation.z = -.27;
  j.leftArm.rotation.x = j.rightArm.rotation.x = -.55;
  j.leftForearm.rotation.x = j.rightForearm.rotation.x = -.95;
  if (ctx.speed < .5) {
    placeFoot(model, 'left', .19, .11, .03);
    placeFoot(model, 'right', -.19, .11, .03);
  }
  const source = state.actionTarget ?? (state.contact?.kind === 'hand' ? state.contact : undefined);
  const dx = (source?.x ?? state.x) - state.x, dy = (source?.y ?? state.y + .35) - state.y;
  const target = KEEPER_TARGET.set(dx * state.facingY - dy * state.facingX, source?.z ?? 1.1, dx * state.facingX + dy * state.facingY);
  if (action === 'keeper-dive') {
    const extent = THREE.MathUtils.smoothstep(age, 0, .20) * (1 - THREE.MathUtils.smoothstep(age, .52, 1.10));
    const sign = Math.sign(target.x) || 1;
    j.hips.position.x = target.x * .35 * extent;
    j.hips.position.y = THREE.MathUtils.lerp(j.hips.position.y, Math.max(.36, target.y * .55), extent);
    j.hips.rotation.z = -sign * 1.22 * extent;
    j.spine.rotation.x = THREE.MathUtils.lerp(j.spine.rotation.x, .10, extent);
    j.leftThigh.rotation.x = THREE.MathUtils.lerp(j.leftThigh.rotation.x, -.20, extent);
    j.rightThigh.rotation.x = THREE.MathUtils.lerp(j.rightThigh.rotation.x, -.35, extent);
    j.leftShin.rotation.x = THREE.MathUtils.lerp(j.leftShin.rotation.x, .45, extent);
    j.rightShin.rotation.x = THREE.MathUtils.lerp(j.rightShin.rotation.x, .60, extent);
    pointHand(model, 'left', target, extent, .07);
    pointHand(model, 'right', target, extent, -.07);
  } else if (action === 'keeper-catch') {
    const gather = THREE.MathUtils.smoothstep(age, 0, .22);
    target.lerp(CATCH_POINT, gather);
    pointHand(model, 'left', target, 1, .08, -.025);
    pointHand(model, 'right', target, 1, -.08, -.025);
  } else if (action === 'keeper-parry') {
    const weight = 1 - THREE.MathUtils.smoothstep(age, .12, .65);
    pointHand(model, 'left', target, weight, .08);
    pointHand(model, 'right', target, weight, -.08);
  } else if (action === 'keeper-throw') {
    const weight = 1 - THREE.MathUtils.smoothstep(age, .15, .45);
    j.rightArm.rotation.x = -1.3 * weight; j.rightForearm.rotation.x = -.25 * weight;
    j.chest.rotation.y = -.32 * weight;
  } else if (action === 'keeper-punch') {
    // Two fists: the simulation's hand contact says when the ball is hit, without one the punch lands after a spring.
    const hit = state.contact?.kind === 'hand' ? Math.max(0, state.contact.tick - state.actionStartedTick) : 7;
    const reach = poseKeeperPunch(model, ticks, ACTION_DURATION_TICKS['keeper-punch'] ?? 34, hit);
    pointHand(model, 'left', target, reach, .08);
    pointHand(model, 'right', target, reach, -.08);
  } else if (action === 'keeper-smother') {
    const gather = poseKeeperSmother(model, ticks, ACTION_DURATION_TICKS['keeper-smother'] ?? 40);
    // Reach down to the ball first, then fold the arms round it in front of the chest.
    target.lerp(SMOTHER_POINT, gather);
    pointHand(model, 'left', target, 1, .10);
    pointHand(model, 'right', target, 1, -.10);
  }
}
