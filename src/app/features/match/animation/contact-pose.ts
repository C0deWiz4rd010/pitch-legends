import * as THREE from 'three';
import { ACTION_DURATION_TICKS } from '../../../core/football/action-timing';
import { poseFall } from './action-poses';
import { smooth, tackleReach } from './kick-phase';
import { PoseContext, solveLeg } from './pose-context';

/** Area S1: tackles, staggers, falls, shoulder duels and injuries. Runs after the ball actions. */
export function poseContact(ctx: PoseContext): void {
  poseStagger(ctx);
  poseStandingTackle(ctx);
  poseSlide(ctx);
  poseFallen(ctx);
  poseShoulderLean(ctx);
  poseInjured(ctx);
}

/** After the cross-fade: solvers that have to stay exact, such as keeping bodies out of the turf. Nothing yet. */
export function settleContact(_ctx: PoseContext): void { /* Reserved for area S1. */ }

function poseStagger(ctx: PoseContext): void {
  const { model, j, action } = ctx;
  if (action !== 'stumble' && action !== 'heavy-touch') return;
  // A stumble throws the arms out and buckles a knee; a heavy touch is the same, only slighter.
  const strong = action === 'stumble' ? 1 : 0.45;
  const envelope = Math.sin(Math.min(ctx.age / (ctx.duration / 60), 1) * Math.PI) ** 1.5;
  const trailing = model.recipe.seed % 2 ? 'left' : 'right';
  j.hips.rotation.x += envelope * 0.30 * strong;
  j.hips.position.y -= envelope * 0.10 * strong;
  j.spine.rotation.x += envelope * 0.32 * strong;
  j.leftArm.rotation.z += envelope * 0.8 * strong; j.rightArm.rotation.z -= envelope * 0.8 * strong;
  j.leftArm.rotation.x -= envelope * 0.4 * strong; j.rightArm.rotation.x -= envelope * 0.4 * strong;
  j[`${trailing}Thigh`].rotation.x -= envelope * 0.55 * strong;
  j[`${trailing}Shin`].rotation.x += envelope * 0.7 * strong;
}

function poseStandingTackle(ctx: PoseContext): void {
  const { model, j, ticks, contactTicks, ballSide, ballOther } = ctx;
  if (ctx.action !== 'standing-tackle' || ctx.age >= ctx.duration / 60) return;
  // Lift, stab at the ball on the contact tick, and back: the standing leg gives, the arms go out for balance.
  const reach = tackleReach(ticks, contactTicks, ACTION_DURATION_TICKS['standing-tackle'] ?? 20, 4);
  const extend = Math.max(0, reach), lift = Math.max(0, -reach) / 0.3, turn = ballSide === 'right' ? 1 : -1;
  const thigh = j[`${ballSide}Thigh`], shin = j[`${ballSide}Shin`];
  thigh.rotation.x = THREE.MathUtils.lerp(thigh.rotation.x, -0.95, extend) + 0.3 * lift;
  shin.rotation.x = THREE.MathUtils.lerp(shin.rotation.x, 0.12, extend) + 0.75 * lift;
  j[`${ballSide}Foot`].rotation.y -= turn * 0.5 * extend;
  j.hips.position.y -= 0.09 * extend;
  // The standing boot stays flat on the turf while the knee gives.
  const stand = solveLeg(model.thighLength, model.shinLength, 0.02, j.hips.position.y - 0.11);
  j[`${ballOther}Thigh`].rotation.x = THREE.MathUtils.lerp(j[`${ballOther}Thigh`].rotation.x, stand.hip, extend);
  j[`${ballOther}Shin`].rotation.x = THREE.MathUtils.lerp(j[`${ballOther}Shin`].rotation.x, stand.knee, extend);
  j[`${ballOther}Foot`].rotation.x = THREE.MathUtils.lerp(j[`${ballOther}Foot`].rotation.x, stand.ankle, extend);
  j.spine.rotation.x += 0.26 * extend;
  j.chest.rotation.y += turn * 0.22 * extend;
  j.leftArm.rotation.z += 0.7 * extend; j.rightArm.rotation.z -= 0.7 * extend;
}

function poseSlide(ctx: PoseContext): void {
  const { j, ticks, contactTicks, ballSide, ballOther } = ctx;
  if (ctx.action !== 'slide' || ctx.age >= ctx.duration / 60) return;
  // Down on the hip of the folded leg by the time the foot arrives, along the ground, and up again at the end.
  const duration = ACTION_DURATION_TICKS.slide ?? 38, turn = ballSide === 'right' ? 1 : -1;
  const down = smooth(0, contactTicks, ticks) * (1 - smooth(duration - 13, duration, ticks));
  const extend = Math.max(0, tackleReach(ticks, contactTicks, duration, duration - contactTicks - 14));
  j.hips.position.y -= down * 0.68;
  j.hips.rotation.x = -down * 0.92;
  j.hips.rotation.z = turn * 0.3 * down;
  j[`${ballSide}Thigh`].rotation.x = THREE.MathUtils.lerp(j[`${ballSide}Thigh`].rotation.x, -0.72, extend);
  j[`${ballSide}Shin`].rotation.x = THREE.MathUtils.lerp(j[`${ballSide}Shin`].rotation.x, 0.06, extend);
  j[`${ballOther}Thigh`].rotation.x = THREE.MathUtils.lerp(j[`${ballOther}Thigh`].rotation.x, -0.95, down);
  j[`${ballOther}Shin`].rotation.x = THREE.MathUtils.lerp(j[`${ballOther}Shin`].rotation.x, 1.75, down);
  j.spine.rotation.x += 0.38 * down;
  j.head.rotation.x += 0.3 * down;
  // One hand behind him on the turf, the other in the air.
  j[`${ballOther}Arm`].rotation.x = THREE.MathUtils.lerp(j[`${ballOther}Arm`].rotation.x, 0.85, down);
  j[`${ballOther}Arm`].rotation.z += turn * 0.55 * down;
  j[`${ballSide}Arm`].rotation.z -= turn * 1.05 * down;
}

function poseFallen(ctx: PoseContext): void {
  if (ctx.action !== 'fall') return;
  // The way he goes over, seen from his own body: forwards and to his right.
  const { state } = ctx, goal = state.actionTarget;
  const fx = goal ? goal.x - state.x : state.facingX, fy = goal ? goal.y - state.y : state.facingY;
  const length = Math.hypot(fx, fy) || 1;
  poseFall(ctx.model, ctx.ticks, ACTION_DURATION_TICKS.fall ?? 66,
    (fx * state.facingX + fy * state.facingY) / length, (state.facingX * fy - state.facingY * fx) / length);
}

function poseShoulderLean(ctx: PoseContext): void {
  const { j, state } = ctx;
  if (!state.lean) return;
  // Shoulder to shoulder: the whole body leans against the man beside him, the near arm held in, the far one out.
  const lean = THREE.MathUtils.clamp(state.lean, -1, 1), near = lean > 0 ? 'right' : 'left', far = lean > 0 ? 'left' : 'right';
  const sign = Math.sign(lean), amount = Math.abs(lean);
  j.spine.rotation.z += lean * 0.24;
  j.chest.rotation.z += lean * 0.08;
  j.head.rotation.z -= lean * 0.16;
  j[`${near}Arm`].rotation.z += sign * 0.14 * amount;
  j[`${far}Arm`].rotation.z += sign * 0.45 * amount;
}

function poseInjured(ctx: PoseContext): void {
  const { j, ballSide, ballOther } = ctx;
  if (ctx.action !== 'injured') return;
  // Injured players go down, stay down and get up again before limping on.
  const envelope = Math.min(1, ctx.age / .35, Math.max(0, ctx.duration / 60 - ctx.age) / .6);
  j.hips.position.y -= envelope * 0.62;
  j.hips.rotation.x = -envelope * 0.8;
  // The leg on the ball's side leads the slide, the other folds underneath.
  j[`${ballSide}Thigh`].rotation.x = THREE.MathUtils.lerp(j[`${ballSide}Thigh`].rotation.x, -1.0, envelope);
  j[`${ballOther}Thigh`].rotation.x = THREE.MathUtils.lerp(j[`${ballOther}Thigh`].rotation.x, -0.6, envelope);
  j[`${ballOther}Shin`].rotation.x = THREE.MathUtils.lerp(j[`${ballOther}Shin`].rotation.x, 1.4, envelope);
}
