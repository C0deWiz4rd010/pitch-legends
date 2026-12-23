import * as THREE from 'three';
import type { Joint } from '../three-player.factory';
import { clearBoots, moveOverBoots } from './body-ground';
import type { PoseContext } from './pose-context';

/**
 * The last word on every pose: nobody's limbs and hips move faster than a body can. The simulation reports many touches on the very
 * tick they happen, and the solvers then ask for a leg or a whole step within one frame; what is too much for one tick is made up
 * over the next ones. Runs after all solvers and before the pose is remembered, which is why it needs no memory of its own.
 */

/** Most degrees a joint turns in one tick. A leg that has to be at the ball now may do more: missing the ball looks worse. */
const LEG = 42, LEG_AT_BALL = 62, ARM = 34, HEAD = 15;
/** Most metres the hips travel in one tick against the running figure, standing on his feet and in a jump or a fall. */
const HIPS_STEP = 0.06, HIPS_AT_BALL = 0.11, HIPS_AT_HEADER = 0.17, HIPS_THROWN = 0.14;

/** Here the body is in the air or on the turf, not over its boots; a goalkeeper steadies his limbs himself. */
const THROWN: ReadonlySet<string> = new Set(['slide', 'fall', 'injured', 'bicycle-kick', 'flying-header', 'keeper-dive', 'keeper-smother', 'wall-jump', 'celebrate']);
/** In the order of the joints of a figure, by name: which limit counts. */
const LIMITS: readonly (readonly [Joint, 'leg' | 'arm' | 'head', 'left' | 'right' | ''])[] = [
  ['leftThigh', 'leg', 'left'], ['leftShin', 'leg', 'left'], ['leftFoot', 'leg', 'left'], ['rightThigh', 'leg', 'right'], ['rightShin', 'leg', 'right'], ['rightFoot', 'leg', 'right'],
  ['leftArm', 'arm', 'left'], ['leftForearm', 'arm', 'left'], ['rightArm', 'arm', 'right'], ['rightForearm', 'arm', 'right'], ['head', 'head', ''],
];
const SLOTS = new WeakMap<object, readonly number[]>();
const BEFORE = new THREE.Quaternion(), HIPS = new THREE.Vector3();

export function steadyBody(ctx: PoseContext): void {
  const { model, j, memory, state, action } = ctx;
  // In the studio only the tick may run, in a slow replay hardly either: what counts is how much time has been shown.
  const ticks = Math.max(ctx.elapsed * 60, ctx.tick - memory.tick);
  if (ctx.fresh || ticks <= 1e-3) return;
  // Seen low over the turf a moment ago he is getting up again, over hands and knees and not over his boots. The solvers also let the
  // hips down for a ball at arm's length: that is no fall, so what they have just asked for says nothing. Only a goalkeeper drops onto a low ball in one go.
  const keeping = action.startsWith('keeper-');
  const thrown = THROWN.has(action) || memory.previousHips.y < model.hipHeight * 0.55 || (keeping && j.hips.position.y < model.hipHeight * 0.7), contact = state.contact, atBall = !!contact && ctx.tick >= contact.tick && ctx.tick - contact.tick < 1;

  HIPS.subVectors(j.hips.position, memory.previousHips);
  const way = HIPS.length(), most = (thrown ? HIPS_THROWN : atBall ? contact.kind === 'head' ? HIPS_AT_HEADER : HIPS_AT_BALL : HIPS_STEP) * ticks;
  if (way > most) {
    HIPS.multiplyScalar(most / way - 1);
    // Held back on its way up a body would lie in the turf.
    if (thrown) { HIPS.y = Math.max(0, HIPS.y); j.hips.position.add(HIPS); } else moveOverBoots(model, HIPS.x, HIPS.y, HIPS.z);
  }

  // The goalkeeper's hands and boots have their own limit, closer to what a save asks for.
  if (thrown || keeping) return;
  let slots = SLOTS.get(model);
  if (!slots) { const names = Object.keys(model.joints); SLOTS.set(model, slots = LIMITS.map(([name]) => names.indexOf(name))); }
  const legCos = halfCos(LEG * ticks), ballCos = halfCos(LEG_AT_BALL * ticks), armCos = halfCos(ARM * ticks), headCos = halfCos(HEAD * ticks);
  let legs = false;
  for (let i = 0; i < LIMITS.length; i++) {
    const [name, part, side] = LIMITS[i], joint = j[name].quaternion, before = memory.previous[slots[i]];
    const kicks = part === 'leg' && atBall && contact.kind === 'foot' && (contact.foot === side || !!contact.dribble);
    const limit = part === 'head' ? headCos : part === 'arm' ? armCos : kicks ? ballCos : legCos, dot = Math.abs(before.dot(joint));
    if (dot >= limit) continue;
    joint.copy(BEFORE.copy(before).slerp(joint, Math.acos(limit) / Math.acos(Math.min(1, dot))));
    if (part === 'leg') legs = true;
  }
  if (legs) clearBoots(model);
}

function halfCos(degrees: number): number { return Math.cos(Math.min(180, degrees) * Math.PI / 360); }
