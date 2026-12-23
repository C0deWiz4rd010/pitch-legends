import * as THREE from 'three';
import type { PlayerRuntimeSnapshot } from '../../../models/match.model';
import { ACTION_DURATION_TICKS } from '../../../core/football/action-timing';
import type { ProceduralFootballer } from '../three-player.factory';
import { poseBicycleKick, poseFakeShot, poseFlyingHeader, poseKick, poseRoulette, poseStepOver, poseWallJump } from './action-poses';
import type { PoseContext, Side } from './pose-context';

/** Area R: everything done with the ball by an outfield player, and the kicks of a keeper. */

const KICK_ACTIONS: ReadonlySet<string> = new Set(['pass', 'through-pass', 'lob', 'shot', 'low-shot', 'finesse-shot', 'chip-shot', 'keeper-kick', 'knock-on', 'nutmeg', 'flick-up', 'volley', 'side-volley']);

/**
 * Which foot kicks: the one that touches the ball when the simulation says so, otherwise the foot on the side the ball is on
 * when it clearly lies to one side, otherwise the strong foot.
 */
export function kickingFoot(model: ProceduralFootballer, state: PlayerRuntimeSnapshot, lookAt?: { x: number; y: number }): Side {
  const contact = state.contact;
  if (contact && contact.kind === 'foot' && contact.tick >= state.actionStartedTick) return contact.foot;
  if (lookAt) {
    const lateral = (lookAt.x - state.x) * state.facingY - (lookAt.y - state.y) * state.facingX;
    if (Math.abs(lateral) > 0.35 && Math.hypot(lookAt.x - state.x, lookAt.y - state.y) < 1.6) return lateral > 0 ? 'left' : 'right';
  }
  return model.footedness > 0 ? 'right' : 'left';
}

/** The foot on the side the ball is on does the work of a touch or tackle; without a ball position it is the strong foot. */
export function footOnBallSide(model: ProceduralFootballer, state: PlayerRuntimeSnapshot, lookAt?: { x: number; y: number }): Side {
  let side: Side = model.footedness > 0 ? 'right' : 'left';
  if (lookAt) {
    const lateral = (lookAt.x - state.x) * state.facingY - (lookAt.y - state.y) * state.facingX;
    if (Math.abs(lateral) > 0.12 && Math.hypot(lookAt.x - state.x, lookAt.y - state.y) < 3) side = lateral > 0 ? 'left' : 'right';
  }
  // Once the tackling foot has met the ball that foot stays the working one, wherever the ball flies.
  if ((state.action === 'standing-tackle' || state.action === 'slide') && state.contact?.kind === 'foot' && state.contact.foot && state.contact.tick >= state.actionStartedTick) side = state.contact.foot;
  return side;
}

/** Runs after the gait: kicks, the charged swing, touches and skills. */
export function poseBall(ctx: PoseContext): void {
  poseKicks(ctx);
  poseTouch(ctx);
  poseSkill(ctx);
}

/** Runs after the contact poses: headers and throw-ins, which set the arms whatever the body did before. */
export function poseOverhead(ctx: PoseContext): void {
  poseHeader(ctx);
  poseThrowIn(ctx);
}

/** After the cross-fade: solvers that have to stay exact. Nothing yet (the kicking foot is solved in pose-footballer). */
export function settleBall(_ctx: PoseContext): void { /* Reserved for area R. */ }

/** An outfield player shares the action name of the keeper's throw for a throw-in. */
export function isThrowIn(ctx: PoseContext): boolean { return ctx.action === 'keeper-throw' && !ctx.model.goalkeeper; }

function poseKicks(ctx: PoseContext): void {
  const { model, j, state, action, ticks, age, contactTicks, duration, chargePower, kickSide } = ctx;
  const kick = KICK_ACTIONS.has(action);
  const kickEnd = Math.min(.50, duration / 60);
  if (kick && contactTicks > 0 && ticks < duration) {
    // Wind-up, strike at the simulated contact tick, follow-through.
    poseKick(model, action, kickSide, ticks, contactTicks, duration);
  } else if (action === 'fake-shot') {
    poseFakeShot(model, kickSide, ticks, ACTION_DURATION_TICKS['fake-shot'] ?? 22);
  } else if (action === 'bicycle-kick') {
    poseBicycleKick(model, kickSide, ticks, contactTicks || 10, ACTION_DURATION_TICKS['bicycle-kick'] ?? 44);
  } else if (action === 'flying-header') {
    poseFlyingHeader(model, ticks, contactTicks || 12, ACTION_DURATION_TICKS['flying-header'] ?? 36, state.contact?.kind === 'head' ? state.contact.z : state.actionTarget?.z ?? 1.0);
  } else if (action === 'wall-jump') {
    poseWallJump(model, ticks, ACTION_DURATION_TICKS['wall-jump'] ?? 24);
  } else if (kick && age < kickEnd) {
    const passLike = action === 'pass' || action === 'through-pass' || action === 'knock-on' || action === 'nutmeg' || action === 'flick-up';
    const strike = action === 'shot' || action === 'low-shot' || action === 'keeper-kick';
    const strength = action === 'knock-on' || action === 'nutmeg' ? 0.45 : passLike ? 0.75 : 1;
    const weight = 1 - THREE.MathUtils.smoothstep(age, Math.min(.17, kickEnd * .4), kickEnd);
    const extension = Math.sin(Math.min(1, age / .36) * Math.PI) * strength;
    const side = kickSide, other = side === 'right' ? 'left' : 'right';
    const thigh = j[`${side}Thigh`], shin = j[`${side}Shin`], foot = j[`${side}Foot`];
    // Follow-through height: strikes swing high, chips stab short, crosses wrap round.
    const follow = strike ? 1.05 : action === 'chip-shot' ? 0.35 : action === 'lob' ? 0.85 : 0.66;
    thigh.rotation.x = THREE.MathUtils.lerp(thigh.rotation.x, -.62 - extension * follow, weight);
    shin.rotation.x = THREE.MathUtils.lerp(shin.rotation.x, (action === 'chip-shot' ? .55 : .24) * (1 - extension), weight);
    foot.rotation.x = THREE.MathUtils.lerp(foot.rotation.x, .22, weight);
    // Inside-foot passes and finesse shots open the foot; driven strikes keep the laces down.
    const footSign = side === 'right' ? 1 : -1;
    if (passLike || action === 'finesse-shot') foot.rotation.y = -footSign * 0.55 * extension * weight;
    // Standing leg bends and plants; the opposite arm swings through for balance.
    j[`${other}Shin`].rotation.x += (strike ? .28 : .16) * weight;
    j.spine.rotation.x += (action === 'chip-shot' ? -.12 : strike ? .24 : .18) * extension * weight;
    j.chest.rotation.y -= footSign * extension * (action === 'lob' ? .45 : .32) * weight;
    j.leftArm.rotation.z += .55 * weight; j.rightArm.rotation.z -= .55 * weight;
    j[`${other}Arm`].rotation.x += (strike ? -.7 : -.35) * extension * weight;
  } else if (chargePower > .01) {
    const power = Math.min(1, chargePower), side = model.footedness > 0 ? 'right' : 'left';
    j[`${side}Thigh`].rotation.x += power * .50;
    j[`${side}Shin`].rotation.x += power * .65;
    j.chest.rotation.y += model.footedness * power * .28;
    j.spine.rotation.x -= power * .09;
    j.leftArm.rotation.z += power * .35; j.rightArm.rotation.z -= power * .35;
  }
}

function poseTouch(ctx: PoseContext): void {
  const { j, state, action } = ctx;
  if (action !== 'receive' && action !== 'close-control' && action !== 'ball-roll' && action !== 'drag-back') return;
  const envelope = Math.sin(Math.min(ctx.age / (ctx.duration / 60), 1) * Math.PI) ** 2;
  const contact = action === 'receive' && state.contact && state.contact.tick >= state.actionStartedTick ? state.contact : undefined;
  const side = contact?.foot ?? ctx.ballSide;
  if (contact?.kind === 'chest') {
    j.chest.rotation.x -= envelope * 0.24;
    j.leftArm.rotation.z += envelope * 0.34;
    j.rightArm.rotation.z -= envelope * 0.34;
  } else {
    j[`${side}Thigh`].rotation.x -= envelope * (contact?.kind === 'thigh' ? 0.68 : 0.38);
    j[`${side}Foot`].rotation.y = -0.42 * envelope * (side === 'right' ? 1 : -1);
    j.spine.rotation.x += 0.12 * envelope;
  }
}

function poseSkill(ctx: PoseContext): void {
  const { model, j, state, action, ticks } = ctx;
  if (action === 'step-over' || action === 'roulette') {
    const goal = state.actionTarget;
    const right = goal ? (state.facingX * (goal.y - state.y) - state.facingY * (goal.x - state.x)) >= 0 : model.recipe.seed % 2 > 0;
    if (action === 'step-over') poseStepOver(model, right ? 'right' : 'left', ticks, ACTION_DURATION_TICKS['step-over'] ?? 24);
    else poseRoulette(model, right ? 1 : -1, ticks, ACTION_DURATION_TICKS.roulette ?? 30);
  }
  if (action === 'body-feint' || action === 'skill-failed') {
    const envelope = Math.sin(Math.min(ctx.age / (ctx.duration / 60), 1) * Math.PI);
    const sway = (model.recipe.seed % 2 ? 1 : -1) * envelope;
    j.hips.rotation.y += sway * 0.45;
    j.spine.rotation.z += sway * 0.22;
    j.chest.rotation.y -= sway * 0.3;
    j[`${sway > 0 ? 'left' : 'right'}Thigh`].rotation.z += Math.abs(sway) * 0.35;
  }
}

function poseHeader(ctx: PoseContext): void {
  if (ctx.action !== 'header') return;
  const { model, j, state, age } = ctx;
  const jump = Math.sin(Math.min(age / (ctx.duration / 60), 1) * Math.PI) ** 2;
  // Leap as high as the header is struck (a ball at 2.8 m takes a real jump), arch back and thrust through the ball.
  const lift = state.contact?.kind === 'head' ? THREE.MathUtils.clamp(state.contact.z - (model.hipHeight + 0.78), 0.1, 1.15) : 0.45;
  const thrust = THREE.MathUtils.smoothstep(age, 0.05, 0.16);
  j.hips.position.y += jump * lift;
  j.spine.rotation.x += (thrust * 0.42 - 0.22 * (1 - thrust)) * jump;
  j.head.rotation.x += jump * 0.30;
  j.leftArm.rotation.z = THREE.MathUtils.lerp(j.leftArm.rotation.z, 0.68, jump);
  j.rightArm.rotation.z = THREE.MathUtils.lerp(j.rightArm.rotation.z, -0.68, jump);
}

/** The ball goes back over the head with both hands, then forward. */
function poseThrowIn(ctx: PoseContext): void {
  if (!isThrowIn(ctx)) return;
  const { j } = ctx;
  const t = Math.min(ctx.age / (ctx.duration / 60), 1);
  const arms = Math.sin(t * Math.PI);
  const release = THREE.MathUtils.smoothstep(t, 0.35, 0.6);
  j.leftArm.rotation.x = j.rightArm.rotation.x = -2.8 * arms;
  j.leftArm.rotation.z = 0.12; j.rightArm.rotation.z = -0.12;
  j.leftForearm.rotation.x = j.rightForearm.rotation.x = -0.35 * arms - 0.45 * release * arms;
  j.spine.rotation.x += (-0.3 * (1 - release) + 0.26 * release) * arms;
  j.head.rotation.x -= 0.2 * arms;
}
