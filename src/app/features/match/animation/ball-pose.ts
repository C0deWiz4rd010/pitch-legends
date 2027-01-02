import * as THREE from 'three';
import type { PlayerActionState, PlayerRuntimeSnapshot } from '../../../models/match.model';
import type { ProceduralFootballer } from '../three-player.factory';
import {
  BALL_ROLL, BICYCLE, BODY_FEINT, BootFace, CHARGE, CHARGE_BODY, CHARGE_LEG, DRAG_BACK, FAKE_SHOT, FLICK_UP, FLYING_HEADER, HEADER_ONE_LEG, HEADER_STANDING, HEADER_TWO_LEGS,
  Kick, KICKING_LEG, KICKS, KNOCK_ON, LEGS_ONLY, NUTMEG, RECEIVE_CALM, RECEIVE_CHEST, RECEIVE_INSIDE, RECEIVE_THIGH, ROULETTE, SIDE_VOLLEY, SKILL_FAILED, STEP_OVER, THROW_IN, UP_FROM_BACK, UP_FROM_CHEST, UP_FROM_KNEES, VOLLEY, WALL_JUMP,
} from './clips-ball';
import { footPlan, strideFromKick } from './foot-planner';
import { aimFoot, ANKLE_HEIGHT, applyActionClip, applyClip, clipTimeAt, KeyedClip, pickVariant } from './keyed-clip';
import { PoseContext, Side } from './pose-context';
import { ARM_OF, FOOT_OF, FOREARM_OF, HAND_OF, hypot, SHIN_OF, THIGH_OF } from './pose-math';

/**
 * Area R: everything done with the ball by an outfield player, and the kicks of a keeper.
 *
 * The clips in clips-ball.ts give the body its expression. What depends on the moment is solved here after the cross-fade: the
 * boot is led to where the ball really is and is there on the contact tick, the standing boot is put down beside it and stays on
 * its spot of the pitch, and a jump is as high as the ball. The ball is watched from frame to frame, so a pass on its way to him
 * or a cross in the air is prepared for before the simulation reports the contact.
 */

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const RAD = Math.PI / 180;
const BALL_RADIUS = 0.11;
/** Ticks in which the boot follows the ball after taking it. */
const CUSHION = 9;
/** Ticks he sees a header or a first touch coming. */
const LEAP_AHEAD = 13, TOUCH_AHEAD = 9;
/** Height of the middle of the forehead of a standing man of 1.82 m. */
const FOREHEAD = 1.68;
const foreheadOf = (model: ProceduralFootballer): number => model.headForm?.foreheadHeight ?? FOREHEAD * model.hipHeight / 0.95;

interface BallMemory {
  action: string; started: number; tick: number;
  /** The leg that works, and which way he looked when he began. */
  side: Side; facing: number;
  /** The ball on the pitch and its speed in metres per second, from two frames. */
  x: number; y: number; z: number; vx: number; vy: number; vz: number; seen: boolean;
  /** Direction the ball is played into, against his look, positive to his left; eased. */
  aim: number;
  /** How far the boot is on its way to the ball of a kick. */
  strike: number;
  /** Direction the boot was set for at the contact, and whether it takes the outside for it. */
  set: number; outside: boolean;
  /** Standing boot: 0 not yet, 1 on its spot, 2 left to the foot plan; the spot on the pitch and the way there. */
  plant: 0 | 1 | 2; plantX: number; plantY: number; plantYaw: number; plantFrom: number; let: number;
  /** Tick of the action at which the leg that struck comes down again when he stands. */
  lands: number;
  /** First touch: clip time shown (-1 none), how much of the leg is with the ball, tick of the last touch, and what touches. */
  touchTime: number; touch: number; touchSide: Side; touched: number; touchKind: 'foot' | 'thigh' | 'chest'; boot: Float64Array;
  /** Header: tick of the contact he jumps for (-1 none), height wanted and height shown. */
  leap: number; leapLift: number; lift: number;
  charge: number;
  /** After a dive (1, on the chest) or an overhead kick (-1, on the back): tick since when he gets up. */
  down: 0 | 1 | 2 | 3; up: number;
  /** 0 to 1: how far the leg that struck is back in the stride. */
  back: number;
}
const MEMORY = new WeakMap<ProceduralFootballer, BallMemory>();
function memoryOf(model: ProceduralFootballer): BallMemory {
  let m = MEMORY.get(model);
  if (!m) MEMORY.set(model, m = { action: '', started: -1, tick: 0, side: 'right', facing: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, seen: false, aim: 0, strike: 0, set: 0, outside: false, plant: 0, plantX: 0, plantY: 0, plantYaw: 0, plantFrom: 0, let: 0, lands: 0,
    touchTime: -1, touch: 0, touchSide: 'right', touched: -99, touchKind: 'foot', boot: new Float64Array(6), leap: -1, leapLift: 0, lift: 0, charge: 0, down: 0, up: 0, back: 0 });
  return m;
}

const KICK_CLIPS: Partial<Record<PlayerActionState, KeyedClip>> = { volley: VOLLEY, 'side-volley': SIDE_VOLLEY };
/** Tricks with the time of their only touch, in ticks; the boot reaches for the ball around it. */
const TRICKS: Partial<Record<PlayerActionState, KeyedClip>> = {
  'fake-shot': FAKE_SHOT, 'step-over': STEP_OVER, 'body-feint': BODY_FEINT, 'ball-roll': BALL_ROLL, 'drag-back': DRAG_BACK, roulette: ROULETTE, 'knock-on': KNOCK_ON, nutmeg: NUTMEG, 'flick-up': FLICK_UP, 'skill-failed': SKILL_FAILED,
};
/** What he gets up from; 0 while he is not down. */
const BACK = 1, CHEST = 2, KNEES = 3, UP_FROM = [UP_FROM_CHEST, UP_FROM_BACK, UP_FROM_CHEST, UP_FROM_KNEES] as const;
/** Here he can be on his way to a header, and the gait has the legs. */
const FREE: ReadonlySet<string> = new Set(['idle', 'formation', 'jog', 'sprint', 'press', 'support-press', 'receive', 'jockey', 'carry']);

/** Here every touch of the ball is his; a man on the run only puts a foot out for a ball that comes to him. */
const TOUCHING: ReadonlySet<string> = new Set(['receive', 'close-control']);

export function strongFoot(model: ProceduralFootballer): Side { return model.footedness > 0 ? 'right' : 'left'; }

/**
 * Which foot kicks: the one that touches the ball when the simulation says so, otherwise the foot on the side the ball is on
 * when it clearly lies to one side, otherwise the strong foot.
 */
export function kickingFoot(model: ProceduralFootballer, state: PlayerRuntimeSnapshot, lookAt?: { x: number; y: number }): Side {
  const contact = state.contact;
  if (contact && contact.kind === 'foot' && contact.tick >= state.actionStartedTick) return contact.foot;
  if (lookAt) {
    const lateral = (lookAt.x - state.x) * state.facingY - (lookAt.y - state.y) * state.facingX;
    if (Math.abs(lateral) > 0.35 && hypot(lookAt.x - state.x, lookAt.y - state.y) < 1.6) return lateral > 0 ? 'left' : 'right';
  }
  return strongFoot(model);
}

/** The foot on the side the ball is on does the work of a touch or tackle; without a ball position it is the strong foot. */
export function footOnBallSide(model: ProceduralFootballer, state: PlayerRuntimeSnapshot, lookAt?: { x: number; y: number }): Side {
  let side: Side = strongFoot(model);
  if (lookAt) {
    const lateral = (lookAt.x - state.x) * state.facingY - (lookAt.y - state.y) * state.facingX;
    if (Math.abs(lateral) > 0.12) side = lateral > 0 ? 'left' : 'right';
  }
  return side;
}

/** An outfield player shares the action name of the keeper's throw for a throw-in. */
export function isThrowIn(ctx: PoseContext): boolean { return ctx.action === 'keeper-throw' && !ctx.model.goalkeeper; }

/** Runs after the gait: kicks, the charged swing, touches and skills. */
export function poseBall(ctx: PoseContext): void {
  const m = watch(ctx);
  if (isKick(ctx)) poseKick(ctx, m);
  else if (ctx.action === 'bicycle-kick') { applyActionClip(ctx, BICYCLE, m.side); ctx.gazeWeight = 0; ctx.blendSeconds = 0.06; }
  else if (ctx.action === 'flying-header') poseDive(ctx);
  else if (ctx.action === 'wall-jump') { applyActionClip(ctx, WALL_JUMP, 'right'); ctx.gazeWeight = 0.5; ctx.blendSeconds = 0.08; }
  else if (TRICKS[ctx.action]) poseTrick(ctx, m, TRICKS[ctx.action]!);
  else {
    poseTouch(ctx, m);
    poseCharge(ctx, m);
  }
}

/** Runs after the contact poses: headers and throw-ins, which set the arms whatever the body did before. */
export function poseOverhead(ctx: PoseContext): void {
  const m = memoryOf(ctx.model);
  poseHeader(ctx, m);
  if (isThrowIn(ctx)) { applyActionClip(ctx, THROW_IN, 'right'); ctx.gazeWeight = 0.3; ctx.blendSeconds = 0.1; }
  if (m.down && FREE.has(ctx.action)) {
    // The dive is over: he gets up over his hands and a knee, whatever he is asked to do next.
    applyClip(ctx.model, UP_FROM[m.down], m.up);
    ctx.gazeWeight *= smoothstep(m.up, 12, 30);
  }
}

/** After the cross-fade: the boots on the ball and on the turf, for hips that are where they belong. */
export function settleBall(ctx: PoseContext): void {
  const m = memoryOf(ctx.model);
  let own = true;
  if (isKick(ctx)) settleKick(ctx, m);
  else if (ctx.action === 'bicycle-kick') settleOverhead(ctx, m);
  else if (TRICKS[ctx.action]) settleTrick(ctx, m);
  else if (TOUCHING.has(ctx.action) || m.touchTime >= 0 || m.touch > 0) settleTouch(ctx, m);
  else if (ctx.action === 'flying-header') settleDive(ctx, m);
  else own = ctx.action === 'wall-jump' || isThrowIn(ctx);
  if (m.lift > 0.02 || ctx.action === 'header') { settleHeader(ctx, m); own = true; }
  if (m.down && FREE.has(ctx.action)) {
    const clip = UP_FROM[m.down], since = m.up;
    applyClip(ctx.model, clip, since, 1, false, false, LEGS_ONLY);
    // He kneels and leans on the turf, not in it.
    const deep = Math.max(0.075 - Math.min(kneeHeight(ctx.model, 'left'), kneeHeight(ctx.model, 'right')), 0.02 - Math.min(palmHeight(ctx.model, 'left'), palmHeight(ctx.model, 'right')));
    if (deep > 0) { ctx.j.hips.position.y += deep; applyClip(ctx.model, clip, since, 1, false, false, LEGS_ONLY); }
    own = true;
  }
  const coiled = own ? 0 : smoothstep(m.charge, 0, 0.9) * (1 - smoothstep(ctx.speed, 0.6, 2.2));
  // The gait has just put both boots down; the leg drawn back for the shot belongs to the charge.
  if (coiled > 0.01) { applyClip(ctx.model, CHARGE, 0, coiled, strongFoot(ctx.model) === 'left', false, KICKING_LEG); own = true; }
  if (!own) return;
  aboveTurf(ctx.model, 'left'); aboveTurf(ctx.model, 'right');
}

function isKick(ctx: PoseContext): boolean { return KICKS[ctx.action] !== undefined || KICK_CLIPS[ctx.action] !== undefined; }

// ---- What he sees -------------------------------------------------------------------------------------------------------

/** Ball and action of this frame against the last one. Runs once for every pose of the figure. */
function watch(ctx: PoseContext): BallMemory {
  const { model, state, tick, lookAt } = ctx, m = memoryOf(model);
  const step = tick - m.tick;
  if (ctx.fresh) { m.seen = false; m.touch = 0; m.touchTime = -1; m.touched = -99; m.leap = -1; m.lift = 0; m.charge = 0; m.down = 0; m.started = -1; }
  if (!lookAt) m.seen = false;
  else if (!m.seen) { m.x = lookAt.x; m.y = lookAt.y; m.z = lookAt.z ?? 0; m.vx = m.vy = m.vz = 0; m.seen = true; }
  else if (step > 1e-4) {
    const dx = lookAt.x - m.x, dy = lookAt.y - m.y, far = Math.abs(dx) + Math.abs(dy) > 3 * Math.max(1, step);
    // Within a tick the way of the ball is straight; a ball that was put somewhere else has no speed.
    m.vx = far ? 0 : dx / step * 60; m.vy = far ? 0 : dy / step * 60; m.vz = far ? 0 : ((lookAt.z ?? 0) - m.z) / step * 60;
    m.x = lookAt.x; m.y = lookAt.y; m.z = lookAt.z ?? 0;
  }
  if (m.action !== state.action || m.started !== state.actionStartedTick) {
    const hips = ctx.fresh ? 1 : ctx.memory.previousHips.y / model.hipHeight;
    if (m.action === 'flying-header' || m.action === 'bicycle-kick') { m.down = m.action === 'flying-header' ? CHEST : BACK; m.up = 0; }
    // Some celebrations end on the turf as well.
    else if (m.action === 'celebrate' && hips < 0.65) { m.down = hips < 0.35 ? CHEST : KNEES; m.up = 0; }
    m.action = state.action; m.started = state.actionStartedTick;
    m.side = workingFoot(ctx, m); m.facing = ctx.facing; m.aim = m.set = 0; m.strike = 0; m.outside = false; m.plant = 0; m.let = 0;
  }
  // Asked to do something else with the ball in the air he gives the header up.
  if (m.leap >= 0 && state.action !== 'header' && !FREE.has(state.action)) { m.leap = -1; m.lift = 0; }
  // Called away at a run he is up in half the time: nobody travels ten metres on his knees.
  if (m.down) m.up += Math.max(0, step) * (1 + 0.95 * smoothstep(ctx.speed, 0.8, 5));
  if (m.down && (m.up > 34 || !FREE.has(ctx.action))) m.down = 0;
  const hit = hitTick(ctx);
  // A kick is always struck with the foot the contact names; for it to change in the middle would tear the legs apart.
  if (hit >= 0 && ctx.ticks - hit < 1.5) m.side = state.contact!.foot;
  m.tick = tick;
  return m;
}

/** Ticks from the start of the action to its real contact with the boot, -1 while there is none. Touches of a dribble do not count. */
function hitTick(ctx: PoseContext): number {
  const contact = ctx.state.contact;
  return contact && contact.kind === 'foot' && !contact.dribble && contact.tick >= ctx.state.actionStartedTick ? contact.tick - ctx.state.actionStartedTick : -1;
}

/** Every kick is played with the strong foot; tricks choose by the side they go to. */
function workingFoot(ctx: PoseContext, m: BallMemory): Side {
  const { model, state, action } = ctx, strong = strongFoot(model);
  const goal = state.actionTarget, left = goal ? (goal.x - state.x) * state.facingY - (goal.y - state.y) * state.facingX > 0 : model.recipe.seed % 2 > 0;
  // Over the ball with the outer foot, then away to the other side.
  if (action === 'step-over') return left ? 'right' : 'left';
  if (action === 'roulette') return left ? 'left' : 'right';
  if (action === 'ball-roll') return Math.abs(ctx.sideVelocity) * ctx.speed > 0.3 ? ctx.sideVelocity > 0 ? 'right' : 'left' : strong;
  if (action === 'drag-back' || action === 'knock-on') return Math.abs(lateralOf(ctx, m.x, m.y)) > 0.12 && m.seen ? ctx.ballSide : strong;
  if (action === 'body-feint') return pickVariant(BOTH, model.recipe.seed, state.actionStartedTick);
  return strong;
}
const BOTH: readonly Side[] = ['left', 'right'];

function lateralOf(ctx: PoseContext, x: number, y: number): number { return (x - ctx.state.x) * ctx.state.facingY - (y - ctx.state.y) * ctx.state.facingX; }
function aheadOf(ctx: PoseContext, x: number, y: number): number { return (x - ctx.state.x) * ctx.state.facingX + (y - ctx.state.y) * ctx.state.facingY; }

/** A place in figure space: to his left, height over the turf, ahead. */
const AT = { x: 0, y: 0, z: 0 };
/** Where the ball was at a contact, seen from where he was then: the figure runs on, the pose does not reach back. */
function contactPlace(ctx: PoseContext): typeof AT {
  const contact = ctx.state.contact!, since = Math.max(0, ctx.tick - contact.tick) / 60;
  const x = contact.x + ctx.state.vx * since, y = contact.y + ctx.state.vy * since;
  AT.x = lateralOf(ctx, x, y); AT.y = Math.max(BALL_RADIUS, contact.z); AT.z = aheadOf(ctx, x, y);
  return AT;
}
/** Where the ball will be from him in so many ticks if both go on like this. */
function ballIn(ctx: PoseContext, m: BallMemory, ticks: number): typeof AT {
  const s = ticks / 60, x = m.x + (m.vx - ctx.state.vx) * s, y = m.y + (m.vy - ctx.state.vy) * s;
  AT.x = lateralOf(ctx, x, y); AT.z = aheadOf(ctx, x, y);
  AT.y = Math.max(BALL_RADIUS, m.z + (m.z > 0.2 ? m.vz * s - 4.9 * s * s : 0));
  return AT;
}

// ---- Boots --------------------------------------------------------------------------------------------------------------

/** Place of a boot like the ones in the clips: x, height over a flat boot, z, toes down, toes to his left, roll. Metres and radians. */
type Boot = Float64Array;
const KICK_BOOT: Boot = new Float64Array(6), BALL_BOOT: Boot = new Float64Array(6), STAND_BOOT: Boot = new Float64Array(6), GAIT_BOOT: Boot = new Float64Array(6), OTHER_BOOT: Boot = new Float64Array(6), SHOWN_BOOT: Boot = new Float64Array(6);
const POINT = new THREE.Vector3(), HIP = new THREE.Vector3(), TURN = new THREE.Quaternion(), ANGLES = new THREE.Euler(), Y_AXIS = new THREE.Vector3(0, 1, 0);

function setBoot(boot: Boot, x: number, height: number, z: number, pitch: number, yaw: number, roll = 0): Boot {
  boot[0] = x; boot[1] = height; boot[2] = z; boot[3] = pitch; boot[4] = yaw; boot[5] = roll;
  return boot;
}
/** The boot as the joints have it. */
function readBoot(model: ProceduralFootballer, side: Side, boot: Boot): Boot {
  const j = model.joints, thigh = j[THIGH_OF[side]], shin = j[SHIN_OF[side]], foot = j[FOOT_OF[side]];
  POINT.copy(foot.position).applyQuaternion(shin.quaternion).add(shin.position).applyQuaternion(thigh.quaternion).add(thigh.position).applyQuaternion(j.hips.quaternion).add(j.hips.position);
  TURN.copy(j.hips.quaternion).multiply(thigh.quaternion).multiply(shin.quaternion).multiply(foot.quaternion);
  ANGLES.setFromQuaternion(TURN, 'YXZ');
  let pitch = ANGLES.x, yaw = ANGLES.y, roll = ANGLES.z;
  // Drawn up behind him the boot is past the vertical. The same boot has two names then; the one that keeps the toes' direction
  // can be mixed with a boot on the ground.
  if (Math.abs(yaw) > Math.PI / 2 && Math.abs(roll) > Math.PI / 2) { pitch = (pitch > 0 ? Math.PI : -Math.PI) - pitch; yaw -= Math.sign(yaw) * Math.PI; roll -= Math.sign(roll) * Math.PI; }
  return setBoot(boot, POINT.x, POINT.y - ANKLE_HEIGHT, POINT.z, pitch, yaw, roll);
}
/** The boot as the gait wants it at this moment. */
function gaitBoot(model: ProceduralFootballer, side: Side): Boot {
  const foot = footPlan(model).feet[side === 'left' ? 0 : 1];
  return setBoot(GAIT_BOOT, foot.outX, foot.outHeight, foot.outZ, foot.outPitch, foot.outYaw);
}
/** The same, but coming out of the last action from the boot that was shown. */
function restBoot(ctx: PoseContext, side: Side): Boot {
  const fade = fadeOf(ctx);
  if (fade >= 1) return gaitBoot(ctx.model, side);
  readBoot(ctx.model, side, SHOWN_BOOT);
  mixBoot(SHOWN_BOOT, gaitBoot(ctx.model, side), fade);
  GAIT_BOOT.set(SHOWN_BOOT);
  return GAIT_BOOT;
}
function fadeOf(ctx: PoseContext): number { return ctx.memory.blendStart < 0 ? 1 : smoothstep(ctx.time - ctx.memory.blendStart, 0, ctx.blendSeconds); }
function mixBoot(boot: Boot, towards: Boot, weight: number, turn = weight): Boot {
  for (let i = 0; i < 3; i++) boot[i] += (towards[i] - boot[i]) * weight;
  for (let i = 3; i < 6; i++) boot[i] += Math.atan2(Math.sin(towards[i] - boot[i]), Math.cos(towards[i] - boot[i])) * turn;
  return boot;
}
function placeBoot(model: ProceduralFootballer, side: Side, boot: Boot): void { aimFoot(model, side, boot[0], boot[1], boot[2], boot[3], boot[4], boot[5]); }

/** The hips go down and then over towards a boot the leg cannot reach: a long step instead of a stretched leg in the air. */
function reach(model: ProceduralFootballer, side: Side, boot: Boot, weight: number, sinkMost: number, shiftMost: number): void {
  const j = model.joints, leg = model.thighLength + model.shinLength - 0.012, p = j.hips.position;
  HIP.copy(j[THIGH_OF[side]].position).applyQuaternion(j.hips.quaternion).add(p);
  const dx = boot[0] - HIP.x, dz = boot[2] - HIP.z, away = hypot(dx, dz), drop = HIP.y - ANKLE_HEIGHT - boot[1];
  const sink = clamp(drop - Math.sqrt(Math.max(0.05, leg * leg - away * away)), 0, sinkMost) * weight;
  p.y -= sink;
  const over = clamp(away - Math.sqrt(Math.max(0, leg * leg - (drop - sink) ** 2)), 0, shiftMost) * weight;
  if (over > 0) { p.x += dx / away * over; p.z += dz / away * over; }
}

/** For a ball in the air close to him the hips go back from it: struck with a long leg instead of a knee in the face. */
function giveRoom(model: ProceduralFootballer, side: Side, boot: Boot, weight: number): void {
  const j = model.joints, p = j.hips.position, wanted = (model.thighLength + model.shinLength) * 0.9;
  HIP.copy(j[THIGH_OF[side]].position).applyQuaternion(j.hips.quaternion).add(p);
  const dx = boot[0] - HIP.x, dz = boot[2] - HIP.z, drop = HIP.y - ANKLE_HEIGHT - boot[1], away = Math.max(0.05, hypot(dx, dz));
  const back = clamp(Math.sqrt(Math.max(0, wanted * wanted - drop * drop)) - away, 0, 0.32) * weight;
  p.x -= dx / away * back; p.z -= Math.max(0.3, dz / away) * back;
}

function kneeHeight(model: ProceduralFootballer, side: Side): number {
  const j = model.joints, thigh = j[THIGH_OF[side]];
  return POINT.copy(j[SHIN_OF[side]].position).applyQuaternion(thigh.quaternion).add(thigh.position).applyQuaternion(j.hips.quaternion).add(j.hips.position).y;
}

function palmHeight({ joints: j }: ProceduralFootballer, side: Side): number {
  const hand = j[HAND_OF[side]], forearm = j[FOREARM_OF[side]], arm = j[ARM_OF[side]];
  POINT.set(0, -0.15, 0).applyQuaternion(hand.quaternion).add(hand.position).applyQuaternion(forearm.quaternion).add(forearm.position).applyQuaternion(arm.quaternion).add(arm.position);
  return POINT.applyQuaternion(j.chest.quaternion).add(j.chest.position).applyQuaternion(j.spine.quaternion).add(j.spine.position).applyQuaternion(j.hips.quaternion).add(j.hips.position).y;
}

const CORNERS = [[0.045, 0.17], [-0.045, 0.17], [0.035, -0.07], [-0.035, -0.07]] as const;
/** The last word: a sole that a blend has pressed into the turf is lifted out of it. */
function aboveTurf(model: ProceduralFootballer, side: Side): void {
  const boot = readBoot(model, side, STAND_BOOT);
  let lowest = 0;
  // TURN still holds the boot.
  for (const [x, z] of CORNERS) lowest = Math.min(lowest, POINT.set(x, -ANKLE_HEIGHT, z).applyQuaternion(TURN).y);
  if (boot[1] + ANKLE_HEIGHT + lowest < -0.004) aimFoot(model, side, boot[0], -lowest - ANKLE_HEIGHT, boot[2], boot[3], boot[4], boot[5]);
}

/**
 * Where the boot has to be to meet a ball at (x, y, z) that is to leave in direction `aim`: beside it with the open inside (or the
 * outside, when the ball goes away over the outer foot), behind it with the laces, half under it for a chip.
 */
function meet(boot: Boot, face: BootFace, side: Side, aim: number, pitch: number, x: number, y: number, z: number, outside = false): Boot {
  const sign = side === 'right' ? 1 : -1;
  if (face === 'inside') {
    // The inside points across the boot: turned out by a right angle it would face straight ahead, a hip opens about 65 degrees.
    const yaw = outside ? clamp(aim + sign * Math.PI / 2, -0.7, 0.7) : aim - sign * Math.PI / 2;
    const open = outside ? yaw : sign > 0 ? clamp(yaw, -1.15, 0.5) : clamp(yaw, -0.5, 1.15), flank = (outside ? -sign : sign) * 0.153;
    const cos = Math.cos(open), sin = Math.sin(open);
    return setBoot(boot, x - (flank * cos + 0.06 * sin), Math.max(0.02, y - BALL_RADIUS), z - (-flank * sin + 0.06 * cos), 0, open, 0);
  }
  const yaw = clamp(aim, sign > 0 ? -0.75 : -1.05, sign > 0 ? 1.05 : 0.75), down = pitch * RAD;
  const back = face === 'scoop' ? 0.285 : lerp(0.315, 0.272, clamp(pitch / 28, 0, 1));
  // A boot with its toes down has its ankle higher; a ball in the air is met from the height of the ball.
  const height = Math.max(0.17 * Math.sin(down) - ANKLE_HEIGHT * (1 - Math.cos(down)), y - 0.045 - ANKLE_HEIGHT);
  return setBoot(boot, x - Math.sin(yaw) * back, Math.max(0, height), z - Math.cos(yaw) * back, down, yaw, 0);
}

// ---- Kicks ---------------------------------------------------------------------------------------------------------------

/** Tick of the contact for the pose (the real one if it came early) and tick after which the gait has the legs again. */
const TIMING = { contact: 0, end: 0 };
function timing(ctx: PoseContext): typeof TIMING {
  const hit = hitTick(ctx), contact = hit >= 0 ? hit : ctx.contactTicks;
  TIMING.contact = contact;
  // On the run there is no time to admire the ball: the follow-through becomes the next stride.
  TIMING.end = lerp(ctx.duration, Math.min(ctx.duration, contact + 14), smoothstep(ctx.speed, 1.5, 6));
  return TIMING;
}

const KICK_DEFAULT = KICKS.shot!;
function poseKick(ctx: PoseContext, m: BallMemory): void {
  const { model, state, ticks } = ctx, kick: Kick | undefined = KICKS[ctx.action], { contact, end } = timing(ctx);
  ctx.kickSide = m.side;
  const clip = kick ? pickVariant(kick.clips, model.recipe.seed, state.actionStartedTick) : KICK_CLIPS[ctx.action]!;
  // The leg is moving before the fade is over; at the ball all of the kick is there.
  ctx.blendSeconds = contact > 0 ? Math.max(2, contact * 0.8) / 60 : 0.08;
  ctx.gazeWeight = 0.35 + 0.65 * smoothstep(ticks, contact + 6, end);
  const time = contact < ctx.contactTicks || clip.contact === 0 ? clip.contact + (clip.length - clip.contact) * clamp((ticks - contact) / Math.max(1, end - contact), 0, 1) : clipTimeAt(clip, ticks, contact, end);
  applyClip(model, clip, time, ctx.reducedMotion && !kick ? 0.85 : 1, m.side === 'left');
  // Direction of the kick: before the contact from the way he is turning, afterwards from the ball itself.
  const hit = hitTick(ctx), gone = hit >= 0 && ticks - hit >= 0.9;
  let aim = clamp(Math.atan2(Math.sin(ctx.facing - m.facing), Math.cos(ctx.facing - m.facing)) * 1.3, -0.7, 0.7);
  if (gone) {
    const contactPoint = state.contact!, dx = m.x - contactPoint.x, dy = m.y - contactPoint.y;
    if (m.seen && hypot(dx, dy) > 0.12) aim = clamp(Math.atan2(dx * state.facingY - dy * state.facingX, dx * state.facingX + dy * state.facingY), -1.3, 1.3);
    else aim = m.aim;
  }
  // The way he turns is only a guess and is taken up at once, the real direction is followed.
  m.aim = ticks < 1 && !gone ? aim : m.aim + clamp(aim - m.aim, -0.3, 0.3);
  const follow = smoothstep(ticks, contact - 0.5, contact + 4) * (1 - smoothstep(ticks, contact + 5, end)), turn = m.aim * (kick ?? KICK_DEFAULT).steer * follow;
  if (Math.abs(turn) > 0.01) {
    ctx.j.hips.quaternion.premultiply(TURN.setFromAxisAngle(Y_AXIS, turn * 0.45));
    ctx.j[THIGH_OF[m.side]].quaternion.premultiply(TURN.setFromAxisAngle(Y_AXIS, turn * 0.55));
  }
}

function settleKick(ctx: PoseContext, m: BallMemory): void {
  const { model, state, ticks, j } = ctx, { contact, end } = timing(ctx), hit = hitTick(ctx), side = m.side, other: Side = side === 'right' ? 'left' : 'right';
  const kick = KICKS[ctx.action], face = kick?.face ?? 'laces', release = kick?.release ?? 4;
  ctx.contactWeight = 0;
  if (ticks >= end && ctx.memory.blendStart < 0) {
    // Over: the last ticks of the action belong to the gait, unless a dribbled ball is touched.
    ctx.contactWeight = 1;
    settleGait(ctx, 1);
    return;
  }
  // How far the boot is with the ball: there on the tick, still moving when it gets there and when it leaves.
  let strike = 0;
  if (hit >= 0) strike = (1 - clamp((ticks - hit) / release, 0, 1)) ** 1.1;
  else if (contact > 0 && m.seen) strike = ticks <= contact ? (ticks / contact) ** lerp(1.35, 0.95, ctx.run) : 1 - clamp((ticks - contact) / release, 0, 1);
  const place = hit >= 0 ? contactPlace(ctx) : ballIn(ctx, m, Math.max(0, contact - ticks));
  const x = place.x, y = place.y, z = place.z;
  // A ball that has got too far away is not chased with a leg that comes off.
  const far = hypot(x, z < 0 ? z * 1.5 : z);
  strike *= 1 - smoothstep(far, 0.95, 1.4);
  // Out of a keeper's hands the ball is gone before the leg is up: the swing goes after it, not back to the hands.
  if (ctx.action === 'keeper-kick' && y > 0.8) strike = 0;
  // A kick without a wind-up (a restart, a first-time ball) still takes the leg a moment.
  strike = m.strike = ctx.fresh ? strike : Math.min(strike, m.strike + 0.55 * clamp(ctx.elapsed * 60, 0, 6));
  if (m.plant > 0 && ctx.speed < 3) {
    // Standing, the body follows the ball over the boot beside it and comes back with the steps.
    const gone = m.plant === 2 ? m.lands : ctx.duration, over = smoothstep(ticks, contact - 2.5, contact + 5) * (1 - smoothstep(ticks, gone - 3, gone + 11)) * (1 - smoothstep(ctx.speed, 0.8, 3));
    j.hips.position.x += lateralOf(ctx, m.plantX, m.plantY) * 0.5 * over; j.hips.position.z += Math.max(0, aheadOf(ctx, m.plantX, m.plantY)) * 0.72 * over;
    // Over the boot he stands on a long leg again; the plan had let the hips down to reach it.
    j.hips.position.y += footPlan(model).sink * over;
  }
  readBoot(model, side, KICK_BOOT);
  if (strike > 0) {
    // Set for the direction he turns into; once the ball has left, only the swing follows it.
    if (hit < 0 || ticks - hit < 0.9) { m.set = m.aim; if (m.strike < 0.4 || ctx.fresh) m.outside = m.aim * (side === 'right' ? 1 : -1) < -0.6; }
    meet(BALL_BOOT, face, side, m.set, kick?.pitch ?? 30, x, y, z, m.outside);
    if (ctx.action === 'side-volley') { BALL_BOOT[5] = (side === 'right' ? 1 : -1) * 0.9; }
    // Between the swing and the ball the boot goes straight, a little above the turf.
    mixBoot(KICK_BOOT, BALL_BOOT, strike, ticks < contact ? Math.sqrt(strike) : strike);
    reach(model, side, BALL_BOOT, strike, y > 0.4 ? 0 : 0.17, 0.26);
    if (y > 0.4) giveRoom(model, side, BALL_BOOT, strike);
  }

  // The standing boot: beside the ball, but no further than one quick step from where that foot is now, then nailed to the pitch.
  const sign = side === 'right' ? 1 : -1, gait = restBoot(ctx, other), from = m.plantFrom;
  if (m.plant === 0) {
    const beside = strike > 0 || m.seen ? clamp(x + sign * 0.27, sign > 0 ? 0.02 : -0.4, sign > 0 ? 0.4 : -0.02) : sign * 0.13;
    let px = beside, pz = clamp((m.seen || hit >= 0 ? z : 0.35) - 0.12, -0.18, 0.34) + ctx.speed * ctx.forwardVelocity * Math.max(0, contact - ticks) / 60;
    const far = hypot(px - gait[0], pz - gait[2]), most = ctx.fresh ? 9 : 0.36;
    if (far > most) { px = gait[0] + (px - gait[0]) * most / far; pz = gait[2] + (pz - gait[2]) * most / far; }
    m.plant = 1; m.plantFrom = ticks; m.let = 0;
    m.plantX = state.x + px * state.facingY + pz * state.facingX; m.plantY = state.y - px * state.facingX + pz * state.facingY;
    m.plantYaw = ctx.facing + sign * 0.12 + clamp(m.aim, -0.5, 0.5) * 0.6;
  }
  const px = lateralOf(ctx, m.plantX, m.plantY), pz = aheadOf(ctx, m.plantX, m.plantY);
  // As far as an ankle and a hip allow; when he turns on, the boot pivots with him.
  const planted = Math.atan2(Math.sin(m.plantYaw - ctx.facing), Math.cos(m.plantYaw - ctx.facing)), standYaw = clamp(planted, -0.6, 0.6);
  m.plantYaw = ctx.facing + standYaw;
  const heel = 0.75 * smoothstep(-pz, 0.06, 0.5), down = ctx.fresh ? 1 : smoothstep(ticks, from - 0.5, from + Math.max(2.2, contact * 0.75));
  // Down within the wind-up. From the ball on both boots go on in the foot plan, which has been set to how they stand.
  if (m.plant === 1 && down >= 1 && ticks >= contact) {
    m.plant = 2; m.let = ticks; m.lands = Math.max(ticks + 6, lerp(contact, ctx.duration, 0.66));
    strideFromKick(ctx, other, m.plantX, m.plantY, m.plantYaw, KICK_BOOT, (m.lands - ticks) / 60);
    gaitBoot(model, other);
  }
  const off = m.plant === 2 ? smoothstep(ticks, m.let, m.let + 5) : 0, hold = down * (1 - off);
  setBoot(STAND_BOOT, px, 0.17 * Math.sin(heel) - ANKLE_HEIGHT * (1 - Math.cos(heel)), pz, heel, standYaw);
  const boot = mixBoot(gait, STAND_BOOT, hold);
  if (down < 1) boot[1] += 0.03 * Math.sin(Math.PI * down);
  const air = Math.max(0, j.hips.position.y - model.hipHeight);
  // In the air of a volley or a shot struck through, the toes of the standing foot leave the turf with him.
  if (air > 0.03) { boot[1] += (air - 0.03) * hold; boot[3] += 0.5 * smoothstep(air, 0.03, 0.12) * hold; }
  reach(model, other, boot, 1, 0.16, 0);
  placeBoot(model, other, boot);
  const standX = boot[0], standHeight = boot[1], standZ = boot[2];
  // The leg that struck is back in the stride before it lands.
  const swing = footPlan(model).feet[side === 'left' ? 0 : 1], running = footPlan(model).moving && ctx.speed > 1.5;
  const home = m.plant < 2 ? 0 : swing.planted && running ? 1 : running ? Math.max(smoothstep(ticks, end - 8, end), smoothstep(swing.s, 0.6, 0.96)) : smoothstep(ticks, m.lands - 8, m.lands - 1);
  // The plan may have it down while it is still as high as his shoulder.
  const back = m.back = m.plant < 2 ? 0 : Math.min(home, m.back + 0.2 * clamp(Math.max(ctx.elapsed * 60, ctx.tick - ctx.memory.tick), 0, 6));
  if (strike > 0 || back > 0) {
    if (back > 0) mixBoot(KICK_BOOT, gaitBoot(model, side), back);
    // Past the standing boot, not through it.
    const beside = 0.17 - sign * (standX - KICK_BOOT[0]);
    if (beside > 0 && ticks > contact + 1) KICK_BOOT[0] -= sign * beside * (1 - smoothstep(Math.abs(KICK_BOOT[2] - standZ), 0.22, 0.38)) * (1 - smoothstep(KICK_BOOT[1] - standHeight, 0.12, 0.26));
    placeBoot(model, side, KICK_BOOT);
  }
}

/** Both boots where the gait has them, for hips that the pose has moved. */
function settleGait(ctx: PoseContext, weight: number): void {
  for (const side of BOTH) {
    const boot = gaitBoot(ctx.model, side);
    reach(ctx.model, side, boot, boot[1] < 0.05 ? weight : 0, 0.2, 0);
  }
  for (const side of BOTH) {
    const boot = gaitBoot(ctx.model, side);
    aimFoot(ctx.model, side, boot[0], boot[1], boot[2], boot[3], boot[4], 0, weight);
  }
}

/** The boot of the overhead kick meets the ball by moving the whole body: in the air nothing else holds it. */
function settleOverhead(ctx: PoseContext, m: BallMemory): void {
  const { ticks, j, contactTicks: contact } = ctx, hit = hitTick(ctx);
  ctx.contactWeight = 0;
  const near = ticks <= contact ? smoothstep(ticks, contact - 7, contact - 1) : 1 - smoothstep(ticks, contact, contact + 7);
  if (near <= 0 || (hit < 0 && !m.seen)) return;
  const place = hit >= 0 && ticks >= hit ? contactPlace(ctx) : ballIn(ctx, m, Math.max(0, contact - ticks));
  if (hypot(place.x, place.z) > 1.5 || place.y < 1) return;
  // He jumps as high as the ball asks for: with the boot still on its way up its distance to the ball would say nothing.
  j.hips.position.y += clamp(place.y - OVERHEAD, -0.75, 0.35) * near;
  const last = near * smoothstep(ticks, contact - 3, contact);
  if (last <= 0) return;
  const boot = readBoot(ctx.model, m.side, KICK_BOOT);
  // The laces are ahead of the ankle, and over his head that is up.
  POINT.set(0, -0.06, 0.16).applyQuaternion(TURN);
  j.hips.position.x += clamp(place.x - boot[0] - POINT.x, -0.3, 0.3) * last;
  j.hips.position.y += clamp(place.y - 0.1 - boot[1] - ANKLE_HEIGHT - POINT.y, -0.25, 0.25) * last;
  j.hips.position.z += clamp(place.z - boot[2] - POINT.z, -0.35, 0.35) * last;
}
/** Height of the ball the overhead kick is drawn for. */
const OVERHEAD = 2.3;

// ---- Tricks ---------------------------------------------------------------------------------------------------------------

function poseTrick(ctx: PoseContext, m: BallMemory, clip: KeyedClip): void {
  ctx.kickSide = m.side;
  ctx.gazeWeight = ctx.action === 'roulette' || ctx.action === 'flick-up' ? 0 : 0.4;
  ctx.blendSeconds = hitTick(ctx) === 0 ? 0.06 : 0.09;
  applyActionClip(ctx, clip, m.side);
}

function settleTrick(ctx: PoseContext, m: BallMemory): void {
  const { model, action, ticks, duration } = ctx, side = m.side, other: Side = side === 'right' ? 'left' : 'right', sign = side === 'right' ? 1 : -1;
  ctx.contactWeight = ticks >= duration ? 1 : 0;
  const over = smoothstep(ticks, duration - 6, duration);
  readBoot(model, side, KICK_BOOT);
  const second = readBoot(model, other, OTHER_BOOT);
  let worksA = 1, worksB = 0;
  const seen = m.seen && hypot(m.x - ctx.state.x, m.y - ctx.state.y) < 1.25;
  const place = ballIn(ctx, m, 0), bx = place.x, by = place.y, bz = place.z;
  if (action === 'ball-roll' || action === 'drag-back') {
    // The sole lies on top of the ball and goes where it goes.
    const on = smoothstep(ticks, 0, 4) * (1 - smoothstep(ticks, 13, 18));
    gaitInto(model, side, KICK_BOOT);
    if (seen) { setBoot(BALL_BOOT, bx, by + BALL_RADIUS - 0.005, bz - 0.05, -0.28 + 0.3 * smoothstep(ticks, 6, 13), sign * -0.15); KICK_BOOT[1] = lerp(KICK_BOOT[1], BALL_BOOT[1], Math.min(1, on * (1 - on) * 4)); mixBoot(KICK_BOOT, BALL_BOOT, on); reach(model, side, BALL_BOOT, on, 0.12, 0.2); }
    worksA = 1;
  } else if (action === 'roulette') {
    // First the one sole, then with the back round the other one takes the ball along.
    const first = smoothstep(ticks, 0, 3) * (1 - smoothstep(ticks, 9, 13)), next = smoothstep(ticks, 11, 15) * (1 - smoothstep(ticks, 21, 26));
    const turned = rouletteTurn(ctx);
    gaitTurned(ctx, side, KICK_BOOT, turned); gaitTurned(ctx, other, second, turned);
    if (seen) {
      setBoot(BALL_BOOT, bx, by + BALL_RADIUS - 0.005, bz - 0.05, -0.2, turned); mixBoot(KICK_BOOT, BALL_BOOT, first); mixBoot(second, BALL_BOOT, next);
      reach(model, first > next ? side : other, BALL_BOOT, Math.max(first, next), 0.12, 0.2);
    } else { KICK_BOOT[1] += 0.18 * first; second[1] += 0.18 * next; }
    worksB = 1;
  } else if (action === 'nutmeg' || action === 'flick-up' || action === 'knock-on') {
    const hit = hitTick(ctx), touch = hit >= 0 ? 1 - smoothstep(ticks, hit, hit + 5) : action === 'knock-on' ? 1 - smoothstep(ticks, 0, 5) : 0;
    if (touch > 0 && (hit >= 0 || seen)) {
      const at = hit >= 0 ? contactPlace(ctx) : place;
      meet(BALL_BOOT, action === 'flick-up' ? 'scoop' : 'laces', side, action === 'knock-on' ? sign * 0.2 : 0, action === 'knock-on' ? 14 : 0, at.x, at.y, at.z);
      mixBoot(KICK_BOOT, BALL_BOOT, touch); reach(model, side, BALL_BOOT, touch, 0.12, 0.18);
    }
  } else if (action === 'skill-failed') worksA = 0;
  else if (action === 'step-over' && seen) {
    // Round the ball, not through it: over its middle the boot is at least a hand above it.
    const near = 1 - smoothstep(hypot(KICK_BOOT[0] - bx, KICK_BOOT[2] + 0.08 - bz), 0.12, 0.3);
    KICK_BOOT[1] = Math.max(KICK_BOOT[1], (by + BALL_RADIUS + 0.03) * near * smoothstep(ticks, 0, 5));
  }
  if (over > 0 && worksA) mixBoot(KICK_BOOT, gaitBoot(model, side), over);
  // The standing leg first: the hips give way for it.
  if (worksB) { if (over > 0) mixBoot(second, gaitBoot(model, other), over); reach(model, other, second, 1, 0.14, 0); placeBoot(model, other, second); }
  else { const gait = restBoot(ctx, other); reach(model, other, gait, 1, 0.16, 0); placeBoot(model, other, gait); }
  if (!worksA) gaitInto(model, side, KICK_BOOT);
  placeBoot(model, side, KICK_BOOT);
}
function gaitInto(model: ProceduralFootballer, side: Side, boot: Boot): void { boot.set(gaitBoot(model, side)); }
/** The turn of the hips in the roulette, read back from the pose so that boots and body never disagree. */
function rouletteTurn(ctx: PoseContext): number { return ANGLES.setFromQuaternion(ctx.j.hips.quaternion, 'YXZ').y; }
/** Feet under a body that turns on the spot: beside the axis, and lifted for each quarter turn. */
function gaitTurned(ctx: PoseContext, side: Side, boot: Boot, turn: number): void {
  const x = side === 'left' ? 0.13 : -0.13, lift = 0.05 * Math.max(0, Math.sin(turn * 2 + (side === 'left' ? 0 : Math.PI)));
  setBoot(boot, x * Math.cos(turn), lift, -x * Math.sin(turn), lift * 4, turn);
  mixBoot(boot, gaitBoot(ctx.model, side), 1 - smoothstep(ctx.ticks, 0, 5));
}

// ---- The first touch -------------------------------------------------------------------------------------------------------

/** What is about to happen: ticks until the ball is there (-1 nothing), and where it is then. */
const COMING = { ticks: -1, x: 0, y: 0, z: 0, owned: false };
function coming(ctx: PoseContext, m: BallMemory): typeof COMING {
  COMING.ticks = -1; COMING.owned = false;
  if (!m.seen) return COMING;
  const { state } = ctx, px = m.x - state.x, py = m.y - state.y, away = hypot(px, py), rx = m.vx - state.vx, ry = m.vy - state.vy, speed = hypot(rx, ry);
  if (speed < 2.6) {
    // It lies or runs along with him: the next touch comes in the rhythm of the last ones.
    if (away > 1.5 || m.z > 0.5) return COMING;
    const last = Math.max(m.touched, state.contact?.kind === 'foot' ? state.contact.tick : -99);
    COMING.owned = true; COMING.ticks = clamp(last + 11 - ctx.tick, 0, 11);
    if (ctx.tick - last > 14) COMING.ticks = 2 + 6 * smoothstep(away, 0.7, 1.5);
  } else {
    const closest = -(px * rx + py * ry) / (speed * speed), miss = Math.abs(px * ry - py * rx) / speed;
    if (closest < -0.03 || miss > 1.1) return COMING;
    // He takes it as soon as it is within the reach of a leg, not when it is under him.
    const seconds = Math.max(0, closest - Math.sqrt(Math.max(0, 0.62 * 0.62 - miss * miss)) / speed);
    if (seconds * 60 > TOUCH_AHEAD + 4) return COMING;
    COMING.ticks = seconds * 60;
  }
  const place = ballIn(ctx, m, COMING.ticks);
  COMING.x = place.x; COMING.y = place.y; COMING.z = place.z;
  return COMING;
}

function poseTouch(ctx: PoseContext, m: BallMemory): void {
  const { model, state, tick } = ctx, contact = state.contact, next = coming(ctx, m);
  if (!TOUCHING.has(ctx.action)) {
    if (next.owned || !FREE.has(ctx.action) || model.goalkeeper) next.ticks = -1;
    if ((next.ticks < 0 && m.touchTime < 0 && m.touch <= 0) || m.down || m.lift > 0.05 || !FREE.has(ctx.action) || model.goalkeeper) { m.touchTime = -1; m.touch = 0; return; }
  }
  const fresh = ctx.fresh, elapsed = fresh ? 99 : clamp(ctx.elapsed * 60, 0, 6);
  const real = contact && contact.tick >= state.actionStartedTick && (contact.kind === 'foot' || contact.kind === 'thigh' || contact.kind === 'chest') ? contact : undefined;
  let target = -1, quick = 2.6;
  if (real && tick - real.tick < 13 && !real.dribble) {
    if (m.touched !== real.tick) { m.touched = real.tick; m.touchKind = real.kind as BallMemory['touchKind']; if (m.touch < 0.4 || real.kind !== 'foot') m.touchSide = real.foot; }
    target = 9 + tick - real.tick; quick = 5;
  } else if (tick - m.touched < 13) target = 9 + tick - m.touched;
  else if (next.ticks >= 0 && !next.owned && next.y < 1.75) {
    // The side is chosen once, when the leg starts to move.
    if (m.touch < 0.05) {
      m.touchSide = Math.abs(next.x) > 0.14 ? next.x > 0 ? 'left' : 'right' : strongFoot(model);
      m.touchKind = next.y >= 0.98 ? 'chest' : next.y > 0.62 ? 'thigh' : 'foot';
    }
    target = clamp(9 - next.ticks, 0, 9);
    if (next.ticks < 1) m.touched = tick + next.ticks;
  } else if (next.ticks >= 0 && next.owned && m.touch < 0.05) {
    m.touchKind = 'foot';
    m.touchSide = real?.dribble && tick - real.tick < 3 ? real.foot : Math.abs(next.x) > 0.12 ? next.x > 0 ? 'left' : 'right' : strongFoot(model);
  }
  // The clip follows what he sees without jumps; when nothing comes any more it runs out.
  if (target >= 0) m.touchTime = m.touchTime < 0 ? (fresh ? target : quick > 3 ? Math.min(target, 6) : Math.min(target, 1)) : m.touchTime + clamp(target - m.touchTime, -1.5 * elapsed, quick * elapsed);
  else if (m.touchTime >= 0) { m.touchTime = m.touchTime < 9 ? m.touchTime - 1.5 * elapsed : m.touchTime + elapsed; if (m.touchTime > 26) m.touchTime = -1; }
  // Eyes that are to follow a ball round behind him would snap from one shoulder to the other.
  if (m.seen) ctx.gazeWeight = 1 - smoothstep(Math.abs(Math.atan2(lateralOf(ctx, m.x, m.y), aheadOf(ctx, m.x, m.y))), 1.5, 2.5);
  if (m.touchTime < 0) return;
  const clip = m.touchKind === 'chest' ? RECEIVE_CHEST : m.touchKind === 'thigh' ? RECEIVE_THIGH : pickVariant(RECEIVE_FEET, model.recipe.seed, state.actionStartedTick >> 4);
  // At a run the trunk only hints at it, the arms keep the balance of the stride.
  applyClip(model, clip, Math.min(clip.length, m.touchTime), (m.touchKind === 'foot' ? lerp(1, 0.55, ctx.run) : lerp(1, 0.8, ctx.run)) * (ctx.reducedMotion ? 0.7 : 1), m.touchSide === 'left');
  if (m.touchKind !== 'foot') ctx.gazeWeight *= 0.25;
}
const RECEIVE_FEET: readonly KeyedClip[] = [RECEIVE_INSIDE, RECEIVE_CALM];

function pitchOf(joint: THREE.Object3D): number { return 2 * Math.atan2(joint.quaternion.x, joint.quaternion.w); }
function settleTouch(ctx: PoseContext, m: BallMemory): void {
  const { model, state, tick, j } = ctx, contact = state.contact, next = coming(ctx, m);
  if (!TOUCHING.has(ctx.action) && next.owned) next.ticks = -1;
  if (state.contact?.dribble && !TOUCHING.has(ctx.action) && tick - state.contact.tick < 9) return;
  ctx.contactWeight = 0;
  const faded = fadeOf(ctx), elapsed = ctx.fresh ? 99 : clamp(ctx.elapsed * 60, 0, 6);
  if (m.touchKind === 'thigh' && m.touchTime >= 0 && m.touchTime < 24) {
    // The knee under the ball belongs to the clip; the hips go down or up to it a little.
    const other: Side = m.touchSide === 'left' ? 'right' : 'left', near = 1 - smoothstep(Math.abs(m.touchTime - 9), 1, 8);
    const thigh = j[THIGH_OF[m.touchSide]], at = m.touchTime >= 9 ? ballIn(ctx, m, 0) : next;
    if (near > 0 && (m.touchTime >= 9 || next.ticks >= 0)) {
      const p = j.hips.position;
      // The ball lands in the middle of the thigh: he goes under it, and the knee is as high as it takes.
      p.z += clamp(at.z - 0.34 - p.z, -0.2, 0.2) * near;
      p.y -= clamp(p.y + thigh.position.y - at.y, 0, 0.1) * near;
      const up = at.y - (p.y + thigh.position.y), far = Math.max(0.22, at.z - p.z), long = hypot(up, far);
      // Never lower than half way up: then it is the knee that takes it, and the shin hangs from it.
      const raised = clamp(Math.PI / 2 + Math.atan2(up, far) - Math.asin(Math.min(0.8, 0.19 / Math.max(0.2, long))), 0.95, 1.6);
      thigh.quaternion.slerp(TURN.setFromEuler(ANGLES.set(-raised - pitchOf(j.hips), 0, 0, 'XYZ')), near);
      j[SHIN_OF[m.touchSide]].quaternion.slerp(TURN.setFromEuler(ANGLES.set(raised * 1.05, 0, 0, 'XYZ')), near);
    }
    const gait = restBoot(ctx, other);
    reach(model, other, gait, 1, 0.2, 0); placeBoot(model, other, gait);
    return;
  }
  settleGait(ctx, faded);
  if (m.touchKind === 'chest' && m.touchTime >= 0) {
    // The chest goes to meet the ball, over boots that stay where they are.
    const near = 1 - smoothstep(Math.abs(m.touchTime - 9), 1, 8), p = j.hips.position;
    if (near > 0 && (m.touchTime >= 9 || next.ticks >= 0)) {
      const at = m.touchTime >= 9 ? ballIn(ctx, m, 0) : next;
      POINT.copy(j.chest.position).applyQuaternion(j.spine.quaternion).add(j.spine.position).applyQuaternion(j.hips.quaternion).add(p);
      p.z += clamp(at.z - 0.27 - POINT.z, -0.12, 0.17) * near; p.x += clamp(at.x - POINT.x, -0.12, 0.12) * near;
      settleGait(ctx, faded);
    }
  }
  if (m.touchKind !== 'foot') { m.touch = 0; return; }
  const kicked = contact && contact.kind === 'foot' && contact.tick >= state.actionStartedTick ? tick - contact.tick : 99, taken = Math.min(kicked, tick - m.touched);
  let want = 0, x = next.x, y = next.y, z = next.z, face: 'take' | 'push' = next.owned ? 'push' : 'take', sudden = false;
  if (taken >= 0 && taken < CUSHION) {
    want = 1 - smoothstep(taken, 1, CUSHION);
    if (contact && taken === kicked) {
      const at = contactPlace(ctx); x = at.x; y = at.y; z = at.z; sudden = taken < 1;
      if (contact.dribble) face = 'push';
      if (contact.foot !== m.touchSide && taken < 1.5 && m.touch < 0.3) m.touchSide = contact.foot;
    } else { const at = ballIn(ctx, m, 0); x = at.x; y = at.y; z = at.z; }
    // The boot gives way with the ball it has taken.
    if (taken >= 1) { const at = ballIn(ctx, m, 0), along = smoothstep(taken, 0, 5) * 0.7; x = lerp(x, at.x, along); y = lerp(y, at.y, along); z = lerp(z, at.z, along); }
  } else if (next.ticks >= 0 && next.y < 0.9) want = next.owned ? 0.85 * (1 - smoothstep(next.ticks, 0, 4.5)) : 1 - smoothstep(next.ticks, 0, TOUCH_AHEAD);
  // Waiting over a ball that lies a step away he already has the leg on that side out for it.
  const waiting = next.owned && taken > 14 && want < 0.3 && TOUCHING.has(ctx.action);
  if (waiting) { want = 0.6 * (1 - smoothstep(hypot(x, z), 1.15, 1.5)); x = clamp(x, -0.42, 0.42); z = clamp(z, 0.2, 0.62); }
  // Behind him or two steps away no leg gets there; the simulation takes it in passing.
  else want *= 1 - smoothstep(hypot(x, z < 0 ? z * 1.6 : z), 0.88, 1.25);
  const before = m.touch;
  m.touch += clamp(want - m.touch, -0.2 * elapsed, (sudden ? 0.5 : 0.3) * elapsed);
  if (m.touch <= 0.001) { m.touch = 0; return; }
  const side = m.touchSide, sign = side === 'right' ? 1 : -1;
  if (face === 'push') meet(BALL_BOOT, 'laces', side, 0, 12, x, y, z);
  else {
    // The open inside looks at where the ball comes from; a ball straight in front of a standing man goes under the sole.
    const from = hypot(m.vx - state.vx, m.vy - state.vy) > 1 && taken > 98 ? Math.atan2(-(m.vx - state.vx) * state.facingY + (m.vy - state.vy) * state.facingX, -(m.vx - state.vx) * state.facingX - (m.vy - state.vy) * state.facingY) : m.boot[5];
    m.boot[5] = from;
    if (ctx.speed < 1.2 && Math.abs(from) < 0.5 && y < 0.2 && pickVariant(SOLE_OR_INSIDE, model.recipe.seed, state.actionStartedTick >> 4)) setBoot(BALL_BOOT, x, y + BALL_RADIUS - 0.01, z - 0.04, -0.42, sign * -0.12);
    else meet(BALL_BOOT, 'inside', side, clamp(from, -1.3, 1.3), 0, x, y, z);
  }
  // The place wanders with every new estimate of the ball: the boot follows it at the speed of a foot.
  const most = before < 0.05 || sudden ? 9 : 0.13 * elapsed;
  for (let i = 0; i < 5; i++) m.boot[i] += clamp(BALL_BOOT[i] - m.boot[i], i < 3 ? -most : -most * 3, i < 3 ? most : most * 3);
  readBoot(model, side, KICK_BOOT);
  for (let i = 0; i < 5; i++) BALL_BOOT[i] = m.boot[i];
  BALL_BOOT[5] = 0;
  mixBoot(KICK_BOOT, BALL_BOOT, m.touch);
  // Only as far down as the boot really goes: a leg that is just put out does not make him squat.
  reach(model, side, KICK_BOOT, Math.min(1, m.touch * 4), waiting ? 0.02 : 0.14, waiting ? 0.04 : 0.18);
  const other: Side = side === 'left' ? 'right' : 'left', gait = restBoot(ctx, other);
  reach(model, other, gait, gait[1] < 0.06 ? 1 : 0, 0.2, 0); placeBoot(model, other, gait);
  placeBoot(model, side, KICK_BOOT);
}
const SOLE_OR_INSIDE: readonly boolean[] = [false, false, true];

// ---- Headers, dives, the held button ---------------------------------------------------------------------------------------

/** Looks for a ball that will come to his forehead, and begins to rise for it. */
function awaitHeader(ctx: PoseContext, m: BallMemory): void {
  const { state, tick, model } = ctx;
  if (model.goalkeeper || !m.seen || m.z < 0.8 || !FREE.has(ctx.action) || m.down) return;
  const away = hypot(m.x - state.x, m.y - state.y);
  if (away > 7 || hypot(m.vx, m.vy) < 3 || (m.leap >= 0 && m.leap - tick < 3)) return;
  for (let t = 1; t <= LEAP_AHEAD; t += 1) {
    const at = ballIn(ctx, m, t);
    if (at.y < 1.42 || at.y > 2.7 || hypot(at.x, at.z) > 0.72) continue;
    // Without the time for it he only stretches.
    if (m.leap < 0 && t < 3) return;
    m.leap = tick + t; m.leapLift = clamp(at.y - foreheadOf(model) - 0.02, 0, 0.66);
    return;
  }
}

function poseHeader(ctx: PoseContext, m: BallMemory): void {
  const { model, state, tick } = ctx, header = ctx.action === 'header', contact = state.contact;
  if (header) {
    const struck = contact?.kind === 'head' && contact.tick >= state.actionStartedTick - 1 ? contact : undefined;
    m.leap = struck?.tick ?? state.actionStartedTick;
    m.leapLift = clamp((struck?.z ?? 2.05) - foreheadOf(model) - 0.02, 0, 0.66);
    ctx.blendSeconds = 0.05;
  } else awaitHeader(ctx, m);
  if (m.leap < 0) return;
  const since = tick - m.leap, fall = 60 * Math.sqrt(2 * Math.max(0.01, m.leapLift) / 9.81);
  if (since > 23) { m.leap = -1; m.lift = 0; return; }
  // Up on the power of the legs, down with gravity.
  const rise = Math.max(0, 1 + since / 9), wanted = since <= 0 ? m.leapLift * Math.sin(rise * Math.PI / 2) : m.leapLift * Math.max(0, 1 - (Math.max(0, since - 2) / fall) ** 2);
  m.lift = ctx.fresh ? wanted : m.lift + clamp(wanted - m.lift, -0.12, 0.13) * Math.min(1, clamp(ctx.elapsed * 60, 0, 6));
  const clip = headerClip(model, m);
  applyClip(model, clip, clamp(9 + since, 0, clip.length), ctx.reducedMotion ? 0.75 : 1, model.recipe.seed % 2 > 0);
  // A dip before the jump and soft knees at the landing.
  const landing = since - fall - 2, dip = m.leapLift > 0.1 ? 0.09 * Math.exp(-(((since + 10.5) / 2.2) ** 2)) + 0.10 * Math.exp(-(((landing - 3) / 3) ** 2)) * (1 - smoothstep(since, 18, 23)) : 0;
  ctx.j.hips.position.y += m.lift - dip;
  ctx.gazeWeight = since < 0 ? 0.5 : 0.2 + 0.8 * smoothstep(since, 8, 20);
}
/** Who only has to stand and nod does not jump; everybody else has his own way of jumping. */
function headerClip(model: ProceduralFootballer, m: BallMemory): KeyedClip {
  return m.leapLift < 0.1 ? HEADER_STANDING : pickVariant(LEAPS, model.recipe.seed, 0);
}
const LEAPS: readonly KeyedClip[] = [HEADER_ONE_LEG, HEADER_TWO_LEGS];

function settleHeader(ctx: PoseContext, m: BallMemory): void {
  const { model, state, tick, j } = ctx, since = tick - m.leap, contact = state.contact;
  // The forehead goes to the ball: first the trunk leans over, then the whole body in the air.
  const near = m.leap < 0 ? 0 : since <= 0 ? smoothstep(since, -6, 0) : 1 - smoothstep(since, 0, 9);
  if (near > 0) {
    const struck = ctx.action === 'header' && contact?.kind === 'head';
    const place = struck ? contactPlace(ctx) : ballIn(ctx, m, Math.max(0, -since));
    if (hypot(place.x, place.z) < 1.3) {
      headPoint(model);
      const dx = place.x - POINT.x, dz = place.z - 0.13 - POINT.z;
      const leanX = clamp(dx * 0.9, -0.42, 0.42) * near, leanZ = clamp(dz * 0.7, -0.3, 0.35) * near;
      j.spine.quaternion.premultiply(TURN.setFromEuler(ANGLES.set(leanZ, 0, -leanX, 'XYZ')));
      headPoint(model);
      j.hips.position.x += clamp(place.x - POINT.x, -0.24, 0.24) * near;
      j.hips.position.z += clamp(place.z - 0.13 - POINT.z, -0.24, 0.24) * near;
      j.hips.position.y += clamp(place.y - 0.02 - POINT.y, -0.16, 0.12) * near;
    }
  }
  // On the ground the boots stay where the gait has them, in the air they belong to the jump.
  const air = smoothstep(m.lift, 0.02, 0.12);
  if (m.leapLift >= 0.1 && air > 0) {
    readBoot(model, 'left', KICK_BOOT); readBoot(model, 'right', OTHER_BOOT);
    if (FREE.has(ctx.action)) {
      // The gait has been solved over them already.
      applyClip(model, headerClip(model, m), clamp(9 + since, 0, 32), 1, model.recipe.seed % 2 > 0, false, LEGS_ONLY);
      readBoot(model, 'left', KICK_BOOT); readBoot(model, 'right', OTHER_BOOT);
    }
    for (const side of BOTH) {
      const boot = side === 'left' ? KICK_BOOT : OTHER_BOOT, gait = gaitBoot(model, side);
      if (air < 1) { mixBoot(boot, gait, 1 - air); placeBoot(model, side, boot); }
    }
  } else if (ctx.action === 'header') settleGait(ctx, 1);
}
/** The forehead in figure space, into POINT. */
function headPoint(model: ProceduralFootballer): void {
  const j = model.joints;
  (model.headForm?.on(0, 0.11, 0.09, POINT) ?? POINT.set(0, 0.11, 0.09)).applyQuaternion(j.head.quaternion).add(j.head.position).applyQuaternion(j.chest.quaternion).add(j.chest.position)
    .applyQuaternion(j.spine.quaternion).add(j.spine.position).applyQuaternion(j.hips.quaternion).add(j.hips.position);
}

/** Diving header: the dive is as high as the ball. */
function poseDive(ctx: PoseContext): void {
  const { state, ticks, j, contactTicks: contact } = ctx, struck = state.contact?.kind === 'head' && state.contact.tick >= state.actionStartedTick ? state.contact.z : undefined;
  const m = memoryOf(ctx.model), height = struck ?? (m.seen && ticks < contact ? ballIn(ctx, m, contact - ticks).y : state.actionTarget?.z ?? 1.1);
  applyActionClip(ctx, FLYING_HEADER, m.side);
  const near = smoothstep(ticks, 2, contact) * (1 - smoothstep(ticks, contact, contact + 7));
  j.hips.position.y += clamp(height - 1.1, -0.4, 0.45) * near;
  ctx.gazeWeight = 0; ctx.blendSeconds = 0.07;
}

/** The forehead gets the last hand's breadth to the ball by the way the body flies. */
function settleDive(ctx: PoseContext, m: BallMemory): void {
  const { ticks, state, j, contactTicks: contact } = ctx, struck = state.contact?.kind === 'head' && state.contact.tick >= state.actionStartedTick;
  const near = ticks <= contact ? smoothstep(ticks, contact - 7, contact) : 1 - smoothstep(ticks, contact, contact + 9);
  if (near <= 0 || (!struck && !m.seen)) return;
  const place = struck ? contactPlace(ctx) : ballIn(ctx, m, Math.max(0, contact - ticks));
  if (hypot(place.x, place.z) > 1.9 || place.z < 0) return;
  headPoint(ctx.model);
  j.hips.position.x += clamp(place.x - POINT.x, -0.3, 0.3) * near; j.hips.position.z += clamp(place.z - 0.13 - POINT.z, -0.3, 0.4) * near;
}

/** While the button is held he coils: shoulders and arms at any pace, the leg as well when he stands over the ball. */
function poseCharge(ctx: PoseContext, m: BallMemory): void {
  const wanted = Math.min(1, ctx.chargePower), elapsed = ctx.fresh ? 99 : clamp(ctx.elapsed * 60, 0, 6);
  m.charge += clamp(wanted - m.charge, -0.09 * elapsed, 0.09 * elapsed);
  if (m.charge <= 0.01) return;
  const share = smoothstep(m.charge, 0, 0.9), mirror = strongFoot(ctx.model) === 'left';
  applyClip(ctx.model, CHARGE, 0, share, mirror, false, CHARGE_BODY);
  const still = share * (1 - smoothstep(ctx.speed, 0.6, 2.2));
  if (still > 0.01) applyClip(ctx.model, CHARGE, 0, still, mirror, false, CHARGE_LEG);
}
