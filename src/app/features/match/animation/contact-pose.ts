import * as THREE from 'three';
import type { ProceduralFootballer } from '../three-player.factory';
import { along, clearBoots, LEFT_FOOT, LEFT_SHIN, LEFT_THIGH, measureBody, other, POINTS, restOnTurf, RIGHT_FOOT, RIGHT_SHIN, RIGHT_THIGH, tipHips } from './body-ground';
import { FALLS, INJURED, INJURED_TOWARDS, SLIDE, STANDING_TACKLE, Tumble } from './clips-contact';
import { aimFoot, aimHand, ANKLE_HEIGHT, applyActionClip, applyClip, pickVariant } from './keyed-clip';
import { smooth } from './kick-phase';
import { hurtLeg, PoseContext, Side } from './pose-context';
import { ARM_OF, FOREARM_OF, hypot } from './pose-math';

/** Area S1: tackles, staggers, falls, shoulder duels and injuries. Runs after the ball actions. */

const DEGREES = Math.PI / 180;

interface ContactMemory {
  started: number;
  action: string;
  /** Way he goes over or staggers, seen from his body (0 ahead, positive to his left), fixed when it begins. */
  towards: number;
  pace: number;
  /** The leg he goes in with; the ball may cross over to the other side while he does. */
  side: Side;
  /** Place the tackling boot goes to, in the space of the state. */
  ballX: number;
  ballY: number;
  lean: number;
  /** Ticks for which a body that was down still has to be kept out of the turf while the next action fades in. */
  downUntil: number;
}
const MEMORY = new WeakMap<ProceduralFootballer, ContactMemory>();

function remember(ctx: PoseContext): ContactMemory {
  const { model, state } = ctx;
  let memory = MEMORY.get(model);
  if (!memory) MEMORY.set(model, memory = { started: NaN, action: '', towards: 0, pace: 0, side: 'right', ballX: NaN, ballY: NaN, lean: 0, downUntil: -1 });
  if (ctx.fresh || memory.started !== state.actionStartedTick || memory.action !== ctx.action) {
    memory.started = state.actionStartedTick; memory.action = ctx.action;
    memory.towards = directionOfFall(ctx); memory.pace = ctx.speed; memory.side = ctx.ballSide;
    memory.ballX = memory.ballY = NaN;
  }
  if (ctx.fresh) { memory.lean = state.lean ?? 0; memory.downUntil = -1; }
  return memory;
}

/** The knock gives a fall its target; a stagger goes the way he is pushed. */
function directionOfFall({ state, speed }: PoseContext): number {
  const goal = state.actionTarget;
  let x = goal && state.action === 'fall' ? goal.x - state.x : state.vx, y = goal && state.action === 'fall' ? goal.y - state.y : state.vy;
  if (hypot(x, y) < 0.05 || (!goal && speed < 0.2)) { x = state.facingX; y = state.facingY; }
  return Math.atan2(x * state.facingY - y * state.facingX, x * state.facingX + y * state.facingY);
}

export function poseContact(ctx: PoseContext): void {
  const memory = remember(ctx);
  switch (ctx.action) {
    case 'stumble': poseStumble(ctx, memory); break;
    case 'heavy-touch': poseHeavyTouch(ctx); break;
    case 'standing-tackle': applyActionClip(ctx, STANDING_TACKLE, memory.side); break;
    case 'slide': applyActionClip(ctx, SLIDE, memory.side); break;
    case 'fall': poseFall(ctx, memory); break;
    case 'injured': poseInjured(ctx); break;
  }
  if (ctx.action === 'slide' || ctx.action === 'standing-tackle') ctx.contactWeight = 0;
  if (ctx.action === 'fall' || ctx.action === 'injured') { ctx.contactWeight = 0; ctx.gazeWeight = 0; }
  poseShoulderLean(ctx, memory);
}

/** After the cross-fade: the tackling boot exactly on the ball, and bodies out of the turf. */
export function settleContact(ctx: PoseContext): void {
  const memory = MEMORY.get(ctx.model);
  if (!memory) return;
  if (ctx.ticks < ctx.duration && (ctx.action === 'fall' || ctx.action === 'injured' || ctx.action === 'slide')) {
    memory.downUntil = ctx.time + 0.2;
    // The boot that comes forward under him goes over the turf instead of lifting him.
    if (ctx.action !== 'slide' && ctx.ticks > ctx.duration - (ctx.action === 'injured' ? 78 : 28)) clearBoots(ctx.model);
    if (ctx.action !== 'slide') restOnTurf(ctx.model, along(tumbleOf(ctx, memory).rest, ctx.ticks));
    else restOnTurf(ctx.model, smooth(9, 13, ctx.ticks) * (1 - smooth(21, 27, ctx.ticks)));
  } else if (ctx.time < memory.downUntil) restOnTurf(ctx.model);
  if (ctx.action === 'slide' || ctx.action === 'standing-tackle') meetTackledBall(ctx, memory);
  if (ctx.action === 'standing-tackle' || ctx.action === 'stumble' || ctx.action === 'heavy-touch' || (Math.abs(memory.lean) >= 0.005 && ctx.action !== 'slide' && ctx.action !== 'fall' && ctx.action !== 'injured')) clearBoots(ctx.model);
}

/* Tackles */

/** Where the boot goes: the ball itself up to the contact, then the place of the contact; the sliding leg takes it along. */
function meetTackledBall(ctx: PoseContext, memory: ContactMemory): void {
  const { model, j, state, ticks, contactTicks, lookAt } = ctx, ballSide = memory.side, sliding = ctx.action === 'slide';
  const contact = state.contact?.kind === 'foot' && state.contact.tick >= state.actionStartedTick ? state.contact : undefined;
  if (contact) { memory.ballX = contact.x; memory.ballY = contact.y; }
  else if (lookAt && ticks <= contactTicks && (lookAt.z ?? 0) < 0.6) { memory.ballX = lookAt.x; memory.ballY = lookAt.y; }
  const dx = memory.ballX - state.x, dy = memory.ballY - state.y;
  let lateral = dx * state.facingY - dy * state.facingX, forward = dx * state.facingX + dy * state.facingY;
  // On the ground the leg stays out while he slides past the place of the contact.
  if (sliding && ticks > contactTicks) {
    const run = Math.min(ctx.ticks - contactTicks, 8) / 60;
    lateral += (state.vx * state.facingY - state.vy * state.facingX) * run; forward += (state.vx * state.facingX + state.vy * state.facingY) * run;
  }
  // Out of reach there is nothing to meet: the leg follows the clip.
  if (!(forward > -0.2 && hypot(lateral, forward) < 1.75)) return;
  const hold = sliding ? 3 : 2;
  const weight = smooth(contactTicks * 0.3, contactTicks, ticks) * (1 - smooth(contactTicks + hold, contactTicks + hold + 6, ticks));
  if (weight <= 0) return;
  const length = hypot(lateral, forward) || 1, out = ballSide === 'left' ? 1 : -1;
  // The inside of the boot against the ball; sliding it is the sole with the toes up.
  const gap = 0.26, height = sliding ? 0.03 : 0.02;
  const x = lateral - lateral / length * gap, z = Math.max(0.12, forward - forward / length * gap);
  const reach = model.thighLength + model.shinLength - 0.01, ankle = ANKLE_HEIGHT + height, hips = j.hips.position;
  measureBody(model);
  const hip = POINTS[ballSide === 'left' ? LEFT_THIGH : RIGHT_THIGH];
  // First the hips go after the ball, then down, until the leg is long enough.
  const wanted = hypot(x - hip.x, z - hip.z), flat = Math.sqrt(Math.max(0.01, reach * reach - (hip.y - ankle) ** 2));
  if (wanted > flat) {
    const go = Math.min(sliding ? 0.5 : 0.24, wanted - flat) / wanted;
    const left = wanted * (1 - go), highest = ankle + Math.sqrt(Math.max(0, reach * reach - left * left));
    hips.x += (x - hip.x) * go * weight; hips.z += (z - hip.z) * go * weight;
    hips.y -= THREE.MathUtils.clamp(hip.y - highest, 0, 0.24) * weight;
  }
  aimFoot(model, ballSide, x, height, z, sliding ? -0.8 : -0.12, Math.atan2(lateral, forward) + out * (sliding ? 0.15 : 0.55), 0, weight);
  if (!sliding) plantStandingLeg(ctx, other(ballSide), weight);
}

/** The leg he stands on keeps its spot while the body goes past it. */
function plantStandingLeg(ctx: PoseContext, side: Side, weight: number): void {
  const { model, state, ticks } = ctx, seconds = (ticks - 1) / 60;
  const forward = (state.vx * state.facingX + state.vy * state.facingY) * seconds, lateral = (state.vx * state.facingY - state.vy * state.facingX) * seconds;
  const z = THREE.MathUtils.clamp(0.02 - forward, -0.42, 0.3), x = (side === 'left' ? 0.13 : -0.13) - THREE.MathUtils.clamp(lateral, -0.3, 0.3);
  aimFoot(model, side, x, 0, z, Math.max(0, -z - 0.12) * 1.6, side === 'left' ? 0.35 : -0.35, 0, weight);
}

/* Staggering */

const STEPS = [[0, 7], [7, 15], [15, 23]] as const;
const REACH = [0.34, 0.42, 0.22];
/** Pushed off balance: the body is ahead of the feet, three quick steps catch it, the arms row. */
function poseStumble(ctx: PoseContext, memory: ContactMemory): void {
  const { model, j, state, ticks, duration, reducedMotion } = ctx;
  const show = smooth(0, 3, ticks) * (1 - smooth(duration - 6, duration, ticks));
  if (show <= 0) return;
  const { towards } = memory, sideways = Math.sin(towards), ahead = Math.cos(towards), force = Math.min(1, 0.65 + memory.pace * 0.12);
  // Thrown over first, then pulled back too far.
  const over = (smooth(0, 5, ticks) - 1.45 * smooth(9, 17, ticks) + 0.45 * smooth(18, duration, ticks)) * force;
  tipHips(model, towards, 0.20 * over, -towards, show);
  const drop = (0.15 * smooth(0, 6, ticks) - 0.06 * smooth(10, 18, ticks)) * show;
  j.hips.position.y -= drop;
  j.hips.position.x += sideways * 0.10 * over * show; j.hips.position.z += ahead * 0.10 * over * show;
  j.spine.rotation.set(lerp(j.spine.rotation.x, 0.14 + 0.42 * over * ahead, show), lerp(j.spine.rotation.y, sideways * 0.18 * over, show), lerp(j.spine.rotation.z, -0.40 * over * sideways, show));
  j.chest.rotation.set(lerp(j.chest.rotation.x, 0.08 + 0.16 * over * ahead, show), lerp(j.chest.rotation.y, -sideways * 0.3 * over, show), lerp(j.chest.rotation.z, 0.12 * over * sideways, show));
  j.head.rotation.x = lerp(j.head.rotation.x, 0.24 - 0.3 * over * ahead, show);
  j.head.rotation.z = lerp(j.head.rotation.z, 0.26 * over * sideways, show);
  // The arms row: both forward over the top when he goes back, back over the top when he goes on his face.
  const spin = (ahead >= 0 ? 1 : -1) * ticks / 21 * Math.PI * 2, row = reducedMotion ? 0.25 : 1;
  for (const side of SIDES) {
    const sign = side === 'left' ? 1 : -1, lag = side === 'left' ? 0 : Math.PI * 0.8;
    const arm = j[ARM_OF[side]], forearm = j[FOREARM_OF[side]];
    arm.rotation.set(lerp(arm.rotation.x, (-0.35 + 0.85 * Math.sin(spin + lag + 0.4)) * row, show), lerp(arm.rotation.y, 0, show),
      lerp(arm.rotation.z, sign * (1.12 + 0.34 * Math.cos(spin + lag) * row) - 0.25 * over * sideways, show));
    forearm.rotation.x = lerp(forearm.rotation.x, -0.45 - 0.25 * Math.sin(spin + lag), show);
  }
  // Steps: the foot on the side he is thrown to goes first.
  const first: Side = Math.abs(sideways) > 0.25 ? sideways > 0 ? 'left' : 'right' : model.recipe.seed % 2 ? 'left' : 'right';
  const forward = (state.vx * state.facingX + state.vy * state.facingY) / 60, lateral = (state.vx * state.facingY - state.vy * state.facingX) / 60;
  for (const side of SIDES) {
    const offset = side === first ? 0 : 1, wide = (side === 'left' ? 1 : -1) * 0.15;
    // Where this foot stands: after its last landing it stays behind while the body moves on.
    let x = wide * 0.8, z = 0, height = 0, landed = 0, pitch = 0;
    for (let k = offset; k < STEPS.length; k += 2) {
      const [up, down] = STEPS[k];
      if (ticks < up) break;
      const share = smooth(up, down, ticks), from = Math.min(ticks, up) - landed;
      const goalX = wide + sideways * REACH[k] * force, goalZ = ahead * REACH[k] * force;
      x = lerp(x - lateral * from, goalX, share); z = lerp(z - forward * from, goalZ, share);
      height = Math.sin(share * Math.PI) * 0.13; pitch = Math.sin(share * Math.PI) * 0.45;
      landed = ticks < down ? ticks : down;
    }
    const drift = ticks - landed;
    x = THREE.MathUtils.clamp(x - lateral * drift, -0.55, 0.55); z = THREE.MathUtils.clamp(z - forward * drift, -0.5, 0.5);
    aimFoot(model, side, x, height, z, pitch + Math.max(0, -z - 0.15) * 1.5, wide * 1.2, 0, show);
  }
}

/** The ball springs off the foot: a start, the trunk after it, arms out for a moment. The run goes on underneath. */
function poseHeavyTouch(ctx: PoseContext): void {
  const { j, ticks, duration, ballSide } = ctx;
  const start = Math.sin(Math.min(1, ticks / duration) * Math.PI), after = smooth(3, 8, ticks) * (1 - smooth(9, duration, ticks));
  // A ball under or behind him would throw his head from one side to the other.
  if (ctx.lookAt) ctx.gazeWeight *= smooth(-0.1, 0.5, (ctx.lookAt.x - ctx.state.x) * ctx.state.facingX + (ctx.lookAt.y - ctx.state.y) * ctx.state.facingY);
  if (ticks >= duration) return;
  const turn = ballSide === 'right' ? 1 : -1;
  j.hips.position.y -= 0.045 * start;
  j.spine.rotation.x += 0.05 * start + 0.24 * after;
  j.spine.rotation.z -= turn * 0.07 * start;
  j.chest.rotation.y += turn * 0.2 * start;
  j.head.rotation.x += 0.16 * start;
  j.leftArm.rotation.z += (ballSide === 'right' ? 0.42 : 0.3) * start; j.rightArm.rotation.z -= (ballSide === 'right' ? 0.3 : 0.42) * start;
  j[ARM_OF[ballSide]].rotation.x += 0.35 * start; j[ARM_OF[other(ballSide)]].rotation.x -= 0.3 * start;
  j.leftForearm.rotation.x -= 0.25 * start; j.rightForearm.rotation.x -= 0.25 * start;
}

/** Shoulder to shoulder: hips and trunk behind the shoulder, the near elbow out against the other man, the far arm wide. */
function poseShoulderLean(ctx: PoseContext, memory: ContactMemory): void {
  const { j, state } = ctx;
  // The duel switches the lean on and off between two ticks; the body takes about a tenth of a second.
  const goal = THREE.MathUtils.clamp(state.lean ?? 0, -1, 1), step = Math.max(0, ctx.elapsed) * 8;
  memory.lean += THREE.MathUtils.clamp(goal - memory.lean, -step, step);
  const lean = memory.lean, amount = Math.abs(lean);
  if (amount < 0.005 || ctx.action === 'fall' || ctx.action === 'slide' || ctx.action === 'injured' || ctx.action === 'stumble') return;
  const near: Side = lean > 0 ? 'right' : 'left', far = other(near), out = near === 'left' ? 1 : -1;
  // A little push with every stride keeps the two bodies alive.
  const shove = ctx.reducedMotion ? 1 : 1 + 0.16 * Math.sin(ctx.phase * 2);
  j.hips.rotation.z += lean * 0.13; j.hips.position.x += out * 0.05 * amount; j.hips.position.y -= 0.035 * amount;
  j.spine.rotation.z += lean * 0.25 * shove; j.spine.rotation.x += 0.10 * amount;
  j.chest.rotation.z += lean * 0.08; j.chest.rotation.y -= out * 0.20 * amount;
  j.head.rotation.z -= lean * 0.22;
  const nearArm = j[ARM_OF[near]], farArm = j[ARM_OF[far]];
  // Both arms go on working with the stride, the far one low and wide: with the trunk tipped over it would end at his ear.
  nearArm.rotation.set(lerp(nearArm.rotation.x, 0.22 + nearArm.rotation.x * 0.35, amount), lerp(nearArm.rotation.y, 0, amount), lerp(nearArm.rotation.z, out * 0.62 * shove, amount));
  j[FOREARM_OF[near]].rotation.x = lerp(j[FOREARM_OF[near]].rotation.x, -1.35, amount);
  farArm.rotation.z = lerp(farArm.rotation.z, -out * 0.42 / shove, amount); farArm.rotation.x = lerp(farArm.rotation.x, farArm.rotation.x * 0.7 + 0.1, amount);
  j[FOREARM_OF[far]].rotation.x = lerp(j[FOREARM_OF[far]].rotation.x, -0.85, amount * 0.6);
}

/* On the ground */

function tumbleOf(ctx: PoseContext, memory: ContactMemory): Tumble {
  if (ctx.action === 'injured') return INJURED;
  const angle = Math.abs(memory.towards) / DEGREES, list = FALLS[angle < 55 ? 'forward' : angle < 128 ? 'sideways' : 'backward'];
  return pickVariant(list, ctx.model.recipe.seed, ctx.state.actionStartedTick);
}

function tumble(ctx: PoseContext, fall: Tumble, towards: number, mirror: boolean, sway: number): void {
  const { model, ticks } = ctx;
  const heading = towards * along(fall.swing, ticks), spin = (mirror ? -1 : 1) * (fall.spin ? along(fall.spin, ticks) : 0) * DEGREES;
  // A whole turn is no turn at the end: `spin` ends at 360.
  tipHips(model, heading, along(fall.tip, ticks) * DEGREES, -towards * along(fall.turn, ticks) + spin + sway);
  const shift = along(fall.shift, ticks), scale = model.hipHeight / 0.935;
  model.joints.hips.position.set(Math.sin(heading) * shift, along(fall.height, ticks) * scale, Math.cos(heading) * shift);
  applyClip(model, fall.limbs, ticks, 1, mirror);
}

function poseFall(ctx: PoseContext, memory: ContactMemory): void {
  if (ctx.ticks >= ctx.duration) return;
  const mirror = Math.abs(memory.towards) < 0.05 || Math.abs(memory.towards) > 3.09 ? ctx.model.recipe.seed % 2 > 0 : memory.towards > 0;
  tumble(ctx, tumbleOf(ctx, memory), memory.towards, mirror, 0);
  breathe(ctx, smooth(16, 22, ctx.ticks) * (1 - smooth(30, 38, ctx.ticks)), 1);
}

/** Heavy breath of a man on the turf. */
function breathe({ j, age, reducedMotion }: PoseContext, weight: number, strength: number): void {
  if (reducedMotion || weight <= 0) return;
  const breath = Math.sin(age * 9) * weight * strength;
  j.chest.rotation.x += breath * 0.035; j.spine.rotation.x += breath * 0.02; j.head.rotation.x -= breath * 0.03;
}

/** Down on the good side, the hurt leg drawn up and held in both hands, a long sit, and up over the good leg. */
function poseInjured(ctx: PoseContext): void {
  const { model, ticks, duration, reducedMotion } = ctx;
  if (ticks >= duration) return;
  const hurt = hurtLeg(model), mirror = hurt === 'left', sign = mirror ? -1 : 1;
  const lying = smooth(22, 32, ticks) * (1 - smooth(62, 74, ticks));
  const rock = reducedMotion ? 0 : Math.sin((ticks - 22) / 34 * Math.PI * 2) * 0.20 * lying;
  tumble(ctx, INJURED, sign * along(INJURED_TOWARDS, ticks) * DEGREES, mirror, sign * rock);
  breathe(ctx, smooth(20, 30, ticks) * (1 - smooth(110, 120, ticks)), 1.5);
  const hold = smooth(9, 20, ticks) * (1 - smooth(102, 111, ticks));
  if (hold <= 0) return;
  // Both hands round the shin, just under the knee.
  measureBody(model);
  const knee = POINTS[hurt === 'left' ? LEFT_SHIN : RIGHT_SHIN], ankle = POINTS[hurt === 'left' ? LEFT_FOOT : RIGHT_FOOT];
  for (const side of SIDES) {
    const down = side === hurt ? 0.42 : 0.24, out = side === 'left' ? 1 : -1;
    // Beside the shin, seen from his trunk, not through it.
    ASIDE.set(out * 0.07, 0, 0).applyQuaternion(model.joints.hips.quaternion);
    aimHand(model, side, lerp(knee.x, ankle.x, down) + ASIDE.x, lerp(knee.y, ankle.y, down) + ASIDE.y, lerp(knee.z, ankle.z, down) + ASIDE.z, hold);
  }
}

const SIDES: readonly Side[] = ['left', 'right'];
const ASIDE = new THREE.Vector3();
const lerp = THREE.MathUtils.lerp;
