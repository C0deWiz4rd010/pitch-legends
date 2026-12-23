import * as THREE from 'three';
import type { Joint, ProceduralFootballer } from '../three-player.factory';
import type { PoseContext, Side } from './pose-context';
import { ARM_OF, FOOT_OF, FOREARM_OF, HAND_OF, SHIN_OF, THIGH_OF } from './pose-math';

/**
 * Football motion written down as key poses.
 *
 * THE RIG. Figure space: x to HIS LEFT, y up from the turf, z ahead. All angles in degrees, all joints at 0 is standing
 * upright with hanging arms. What a positive angle does (verified in keyed-clip.spec.ts):
 *
 *   joint            x                              y                          z
 *   hips             tips the whole body forward    turns it to his left       tips it over to his RIGHT
 *   spine, chest     leans forward                  turns to his left          leans to his RIGHT
 *   head             nods down                      looks to his left          tilts to his RIGHT
 *   thigh            leg BACK (minus lifts it       turns the knee to his      leg to his LEFT (left leg: out,
 *                    forward)                       left                       right leg: in)
 *   shin             bends the knee (never minus)   -                          -
 *   foot             toes DOWN (minus pulls up)     toes to his left           lifts the left edge of the boot
 *   arm              arm BACK (minus raises it      twists the upper arm       arm to his LEFT (left arm: out and up,
 *                    forward; -170 is overhead)     to his left                right arm: in; right arm OUT is minus)
 *   forearm          minus BENDS the elbow          twists the forearm         -
 *   hand             minus swings it forward        turns the palm             -
 *
 * So for the limbs x means the same left and right, and y and z change their sign: arms spread wide are
 * leftArm [0, 0, 80] and rightArm [0, 0, -80].
 * The angles are applied z first, then y, then x for trunk and arms (a raised arm is swung about the shoulder line);
 * hips turn about the vertical last (order YXZ: y is always a turn on the spot); thighs y, x, z; feet y, z, x.
 *
 * A CLIP is authored for the RIGHT foot at 60 ticks a second and mirrored for the left one.
 *
 *   const SIDE_FOOT = compileClip({
 *     contact: 3, length: 20,                                      // the ball is met at tick 3, over at tick 20
 *     keys: [
 *       { t: 0, spine: [6], rightThigh: [30, -20], rightShin: 70 },
 *       { windup: 1, rightThigh: [-25, -35], rightShin: 12, rightFoot: [0, -40], hipsAt: [0.03, -0.05, 0.05] },
 *       { follow: 0.4, rightThigh: [-55, -25], rightShin: 10 },
 *       { follow: 1, spine: null, rightThigh: null, rightShin: null, rightFoot: null, hipsAt: null },
 *     ],
 *   });
 *
 * - Time of a key: `t` in authored ticks, `windup` as a share of the way to the contact (1 is the contact itself), or
 *   `follow` as a share of the way from the contact to the end.
 * - A joint is an array [x, y, z] (missing numbers are 0) or one number for x.
 * - A joint a clip never names is not touched. A joint one key leaves out runs smoothly through to its next key; before its
 *   first and after its last key it holds still.
 * - `null` lets go: towards such a key the joint returns to whatever lies underneath (the gait), and away from it comes back.
 * - `hipsAt` moves the hips from their standing place, in metres [x, y, z].
 * - `leftFootAt`/`rightFootAt` [x, height, z, toesDown, toesLeft, roll] put the boot on a place, whatever the hips do: metres
 *   in figure space, height 0 is flat on the turf, angles are absolute, not relative to the leg. The boot is kept above the
 *   turf and the hips sink if the leg would be too short. Standing is x 0.108 left, -0.108 right, z 0. They win over
 *   thigh, shin and foot angles of the same leg.
 * - `leftHandAt`/`rightHandAt` [x, y, z] put the wrist on a place, y is the height above the turf. They win over arm angles.
 * - Metres are those of a man of 1.82 m and scale with the figure.
 * - Figure space travels with the player: a boot that is to stay on its spot while he runs at v m/s has to go back by v / 60 m
 *   a tick. A clip over a run is better kept to the trunk and the kicking leg, with the gait underneath.
 */
export type Angles = number | readonly [number, number?, number?];
export type FootPlace = readonly [x: number, height: number, z: number, toesDown?: number, toesLeft?: number, roll?: number];
export type Place = readonly [x: number, y: number, z: number];

export type ClipPose = { [K in Joint]?: Angles | null } & {
  hipsAt?: Place | null;
  leftFootAt?: FootPlace | null;
  rightFootAt?: FootPlace | null;
  leftHandAt?: Place | null;
  rightHandAt?: Place | null;
};
export type ClipKey = ClipPose & { t?: number; windup?: number; follow?: number };

export interface ClipSource {
  /** Tick of the ball contact in the clip's own time, 0 when it starts with the contact or has none. */
  contact?: number;
  /** Length in ticks. */
  length: number;
  /** Runs round and round (idle, cheering); time is then taken modulo the length and never warped. */
  loop?: boolean;
  keys: readonly ClipKey[];
}

/** Ready for sampling; made once by `compileClip`. */
export interface KeyedClip {
  contact: number;
  length: number;
  loop: boolean;
  /** Per track: channel, first number in `values`, first and last key in `times`. */
  channel: Uint8Array;
  base: Uint32Array;
  from: Uint16Array;
  to: Uint16Array;
  times: Float64Array;
  values: Float64Array;
  slopes: Float64Array;
}

export const JOINTS: readonly Joint[] = ['hips', 'spine', 'chest', 'head', 'leftThigh', 'leftShin', 'leftFoot', 'rightThigh', 'rightShin', 'rightFoot',
  'leftArm', 'leftForearm', 'leftHand', 'rightArm', 'rightForearm', 'rightHand'];
const MIRRORED = [0, 1, 2, 3, 7, 8, 9, 4, 5, 6, 13, 14, 15, 10, 11, 12, 16, 18, 17, 20, 19];
const HIPS_AT = 16, LEFT_FOOT = 17, LEFT_HAND = 19;
const PLACES = ['hipsAt', 'leftFootAt', 'rightFootAt', 'leftHandAt', 'rightHandAt'] as const;
const CHANNELS = JOINTS.length + PLACES.length;
/** Order in which the three angles of a joint are applied (see above). */
const ORDERS: readonly THREE.EulerOrder[] = JOINTS.map((joint) => joint === 'hips' ? 'YXZ' : joint.endsWith('Thigh') ? 'ZXY' : joint.endsWith('Foot') ? 'XZY' : 'XYZ');
/** Numbers per key: up to six values and the hold, 1 for a key and 0 for a release. */
const WIDTH = 7, HOLD = 6;
const DEGREES = Math.PI / 180;
/** Leg of the man of 1.82 m, hip to ankle, and height of an ankle over a flat boot. */
const REFERENCE_LEG = 0.83;
export const ANKLE_HEIGHT = 0.11;

/** Slope at a key between two stretches that never overshoots either of them (Fritsch and Butland). */
function slopeBetween(before: number, stepBefore: number, after: number, stepAfter: number): number {
  if (before * after <= 0) return 0;
  const a = 2 * stepAfter + stepBefore, b = stepAfter + 2 * stepBefore;
  return (a + b) / (a / before + b / after);
}

export function compileClip(source: ClipSource): KeyedClip {
  const contact = source.contact ?? 0, { length, loop = false } = source;
  if (!(length > 0) || contact < 0 || contact > length) throw new Error(`Clip: contact ${contact} does not lie within its length ${length}`);
  const times = source.keys.map((key) => {
    if (Number(key.t !== undefined) + Number(key.windup !== undefined) + Number(key.follow !== undefined) !== 1) throw new Error('Clip: every key needs exactly one of t, windup and follow');
    return key.t ?? (key.windup !== undefined ? key.windup * contact : contact + key.follow! * (length - contact));
  });
  times.forEach((time, i) => { if (!(time >= 0 && time <= length + 1e-9) || (i && time <= times[i - 1])) throw new Error(`Clip: key ${i} at ${time} is out of order or outside of the clip`); });
  const tracks: { channel: number; keys: { time: number; value: number[] }[] }[] = [];
  for (let channel = 0; channel < CHANNELS; channel++) {
    const name = channel < HIPS_AT ? JOINTS[channel] : PLACES[channel - HIPS_AT], foot = name.endsWith('FootAt');
    const keys: { time: number; value: number[] }[] = [];
    source.keys.forEach((key, i) => {
      const entry = key[name];
      if (entry === undefined) return;
      const value: number[] = new Array(WIDTH).fill(0);
      if (entry !== null) {
        (typeof entry === 'number' ? [entry] : entry as readonly number[]).forEach((number, k) => { value[k] = channel < HIPS_AT || k > 2 ? number * DEGREES : number; });
        if (value.some((number) => !Number.isFinite(number))) throw new Error(`Clip: ${name} of key ${i} is not a number`);
        if (foot && value[1] < 0) throw new Error(`Clip: ${name} of key ${i} lies in the turf`);
        value[HOLD] = 1;
      }
      keys.push({ time: times[i], value });
    });
    if (!keys.some((key) => key.value[HOLD])) continue;
    // A release keeps the last place, so that only the hold fades.
    keys.forEach((key, i) => {
      if (key.value[HOLD]) return;
      const near = keys.slice(0, i).reverse().find((other) => other.value[HOLD]) ?? keys.slice(i + 1).find((other) => other.value[HOLD])!;
      key.value = near.value.slice(); key.value[HOLD] = 0;
    });
    // A loop sees its own neighbours beyond both ends; a last key at the full length is the first one again.
    if (loop) {
      if (keys.length > 1 && keys[0].time < 1e-9 && keys[keys.length - 1].time > length - 1e-9) keys.pop();
      const shifted = (by: number) => keys.map((key) => ({ time: key.time + by, value: key.value }));
      keys.splice(0, keys.length, ...shifted(-length).slice(-2), ...keys, ...shifted(length).slice(0, 2));
    }
    tracks.push({ channel, keys });
  }
  const total = tracks.reduce((sum, track) => sum + track.keys.length, 0);
  const clip: KeyedClip = {
    contact, length, loop, channel: Uint8Array.from(tracks, (track) => track.channel), base: new Uint32Array(tracks.length), from: new Uint16Array(tracks.length), to: new Uint16Array(tracks.length),
    times: new Float64Array(total), values: new Float64Array(total * WIDTH), slopes: new Float64Array(total * WIDTH),
  };
  let at = 0;
  tracks.forEach(({ keys }, track) => {
    clip.from[track] = at; clip.to[track] = at + keys.length - 1; clip.base[track] = at * WIDTH;
    keys.forEach((key, i) => {
      clip.times[at + i] = key.time;
      for (let k = 0; k < WIDTH; k++) {
        clip.values[(at + i) * WIDTH + k] = key.value[k];
        // The first and the last key stand still: outside of them the joint does not move.
        if (i === 0 || i === keys.length - 1) continue;
        const stepBefore = key.time - keys[i - 1].time, stepAfter = keys[i + 1].time - key.time;
        clip.slopes[(at + i) * WIDTH + k] = slopeBetween((key.value[k] - keys[i - 1].value[k]) / stepBefore, stepBefore, (keys[i + 1].value[k] - key.value[k]) / stepAfter, stepAfter);
      }
    });
    at += keys.length;
  });
  return clip;
}

const SAMPLE = new Float64Array(WIDTH);
/** One track at a time of the clip into SAMPLE: monotone cubic, so a value never leaves the range of its two keys. */
function sampleTrack(clip: KeyedClip, track: number, time: number): void {
  const { times, values, slopes } = clip, first = clip.from[track], last = clip.to[track];
  if (time <= times[first] || first === last) { for (let k = 0; k < WIDTH; k++) SAMPLE[k] = values[first * WIDTH + k]; return; }
  if (time >= times[last]) { for (let k = 0; k < WIDTH; k++) SAMPLE[k] = values[last * WIDTH + k]; return; }
  let i = first;
  while (time >= times[i + 1]) i++;
  const step = times[i + 1] - times[i], u = (time - times[i]) / step, u2 = u * u, u3 = u2 * u;
  const h1 = 3 * u2 - 2 * u3, h0 = 1 - h1, m0 = (u3 - 2 * u2 + u) * step, m1 = (u3 - u2) * step;
  const a = i * WIDTH, b = a + WIDTH;
  for (let k = 0; k < WIDTH; k++) SAMPLE[k] = h0 * values[a + k] + h1 * values[b + k] + m0 * slopes[a + k] + m1 * slopes[b + k];
}

/**
 * Time in the clip for `ticks` since the start of an action. The clip's contact falls exactly on `contactTicks` and its end on
 * `duration`, without a jolt in between. An action that starts with the contact (0) starts the clip there.
 */
export function clipTimeAt(clip: KeyedClip, ticks: number, contactTicks: number, duration: number): number {
  const { contact, length } = clip;
  if (ticks >= duration) return length;
  const t = Math.max(0, ticks);
  if (contactTicks <= 0 || contact <= 0) return t <= contactTicks ? contact : contact + (length - contact) * (t - contactTicks) / Math.max(1e-6, duration - contactTicks);
  if (contactTicks >= duration) return t * contact / contactTicks;
  const before = contact / contactTicks, rest = duration - contactTicks, after = (length - contact) / rest;
  const middle = slopeBetween(before, contactTicks, after, rest);
  if (t < contactTicks) {
    const u = t / contactTicks, u2 = u * u, u3 = u2 * u;
    return contact * (3 * u2 - 2 * u3) + contactTicks * ((u3 - 2 * u2 + u) * before + (u3 - u2) * middle);
  }
  const u = (t - contactTicks) / rest, u2 = u * u, u3 = u2 * u;
  return contact + (length - contact) * (3 * u2 - 2 * u3) + rest * ((u3 - 2 * u2 + u) * middle + (u3 - u2) * after);
}

/** How much of a clip shows for each joint (as authored, for the right foot), in the order of JOINTS. Make masks once, at module load. */
export type JointMask = Float32Array;
export function jointMask(weights: Partial<Record<Joint, number>>, others = 0): JointMask {
  return Float32Array.from(JOINTS, (joint) => weights[joint] ?? others);
}
const LEGS = { hips: 0, leftThigh: 0, leftShin: 0, leftFoot: 0, rightThigh: 0, rightShin: 0, rightFoot: 0 };
/** Spine, chest, head and arms: over running legs. */
export const UPPER_BODY: JointMask = jointMask(LEGS, 1);
/** Hips and legs. */
export const LOWER_BODY: JointMask = Float32Array.from(UPPER_BODY, (weight) => 1 - weight);

/** The entry of a mask that counts for a channel: hips for their place, thighs for the feet, arms for the hands. */
const MASKED_BY = Uint8Array.from({ length: LEFT_HAND + 2 }, (_, channel) => channel < HIPS_AT ? channel : channel === HIPS_AT ? 0 : channel >= LEFT_HAND ? channel === LEFT_HAND ? 10 : 13 : channel === LEFT_FOOT ? 4 : 7);

const TURN = new THREE.Quaternion(), ANGLES = new THREE.Euler();
const FEET = [new Float64Array(WIDTH), new Float64Array(WIDTH)], HANDS = [new Float64Array(WIDTH), new Float64Array(WIDTH)];
const SIDES: readonly Side[] = ['left', 'right'];

/**
 * Lays a clip over the pose the figure has. `time` is in the clip's own ticks. `weight` 0 to 1 blends it in; `additive` adds
 * its angles to the pose instead of replacing it (places of feet and hands always replace). `mirror` plays it for the left foot.
 * Allocates nothing.
 */
export function applyClip(model: ProceduralFootballer, clip: KeyedClip, time: number, weight = 1, mirror = false, additive = false, mask?: JointMask): void {
  if (weight <= 0) return;
  const j = model.joints, scale = (model.thighLength + model.shinLength) / REFERENCE_LEG;
  const at = clip.loop ? ((time % clip.length) + clip.length) % clip.length : time;
  FEET[0][HOLD] = FEET[1][HOLD] = HANDS[0][HOLD] = HANDS[1][HOLD] = 0;
  for (let track = 0; track < clip.channel.length; track++) {
    const authored = clip.channel[track], channel = mirror ? MIRRORED[authored] : authored, flip = mirror ? -1 : 1;
    const masked = mask ? mask[MASKED_BY[authored]] : 1;
    if (masked <= 0) continue;
    sampleTrack(clip, track, at);
    if (authored < HIPS_AT) {
      const share = weight * SAMPLE[HOLD] * masked;
      if (share <= 0) continue;
      const joint = j[JOINTS[channel]];
      TURN.setFromEuler(ANGLES.set(SAMPLE[0], SAMPLE[1] * flip, SAMPLE[2] * flip, ORDERS[channel]));
      if (additive) joint.quaternion.multiply(share < 1 ? TURN.slerp(IDENTITY, 1 - share) : TURN);
      else if (share < 1) joint.quaternion.slerp(TURN, share);
      else joint.quaternion.copy(TURN);
    } else if (authored === HIPS_AT) {
      const share = weight * SAMPLE[HOLD] * masked, p = j.hips.position;
      const x = SAMPLE[0] * flip * scale, y = SAMPLE[1] * scale, z = SAMPLE[2] * scale;
      if (additive) p.set(p.x + x * share, p.y + y * share, p.z + z * share);
      else p.set(p.x + (x - p.x) * share, p.y + (model.hipHeight + y - p.y) * share, p.z + (z - p.z) * share);
    } else {
      const hand = authored >= LEFT_HAND;
      const target = (hand ? HANDS : FEET)[channel - (hand ? LEFT_HAND : LEFT_FOOT)];
      target[0] = SAMPLE[0] * flip * scale; target[1] = SAMPLE[1] * scale; target[2] = SAMPLE[2] * scale;
      target[3] = SAMPLE[3]; target[4] = SAMPLE[4] * flip; target[5] = SAMPLE[5] * flip;
      target[HOLD] = weight * SAMPLE[HOLD] * masked;
    }
  }
  // Solved last, when trunk and hips are where they belong: first the height both legs can bear, then each limb.
  // One step for both feet, so that a half blended clip does not depend on which foot comes first.
  const sink = Math.max(hipsOver(model, 0), hipsOver(model, 1));
  if (sink > 0) j.hips.position.y -= sink;
  for (let i = 0; i < 2; i++) if (FEET[i][HOLD] > 0) aimFoot(model, SIDES[i], FEET[i][0], FEET[i][1], FEET[i][2], FEET[i][3], FEET[i][4], FEET[i][5], FEET[i][HOLD]);
  for (let i = 0; i < 2; i++) if (HANDS[i][HOLD] > 0) aimHand(model, SIDES[i], HANDS[i][0], HANDS[i][1], HANDS[i][2], HANDS[i][HOLD]);
}

/** A clip over the action of this frame: contact on the simulated contact tick, end on the action's end, mirrored for the left `side`. */
export function applyActionClip(ctx: PoseContext, clip: KeyedClip, side: Side = ctx.kickSide, weight = 1, additive = false, mask?: JointMask): void {
  applyClip(ctx.model, clip, clip.loop ? ctx.ticks : clipTimeAt(clip, ctx.ticks, ctx.contactTicks, ctx.duration), weight, side === 'left', additive, mask);
}

/** Weight of a clip that comes in over the first and goes out over the last ticks of an action. */
export function clipFade(ticks: number, duration: number, fadeIn: number, fadeOut: number): number {
  return (fadeIn > 0 ? THREE.MathUtils.smoothstep(ticks, 0, fadeIn) : 1) * (fadeOut > 0 ? 1 - THREE.MathUtils.smoothstep(ticks, duration - fadeOut, duration) : 1);
}

/** The same variant for the same player and the same action, live and in every replay; spread evenly otherwise. */
export function pickVariant<T>(variants: readonly T[], seed: number, startedTick: number): T {
  let hash = Math.imul(seed ^ Math.imul(Math.floor(startedTick) + 1, 0x9e3779b1), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return variants[((hash ^ (hash >>> 16)) >>> 0) % variants.length];
}

const IDENTITY = new THREE.Quaternion();
const TARGET = new THREE.Vector3(), POINT = new THREE.Vector3(), HINGE = new THREE.Vector3(), UPPER = new THREE.Vector3(), CROSS = new THREE.Vector3(), POLE = new THREE.Vector3();
const FRAME = new THREE.Quaternion(), LIMB = new THREE.Quaternion(), LOWER = new THREE.Quaternion(), BOOT = new THREE.Quaternion();
const BASIS = new THREE.Matrix4(), X_AXIS = new THREE.Vector3(1, 0, 0);
/** Height of the lowest corner of a boot (toes and heel, seen from the ankle) that is turned like this, against its ankle. */
export function soleBelow({ x, y, z, w }: THREE.Quaternion): number {
  const across = 2 * Math.abs(x * y + w * z), along = 2 * (y * z - w * x);
  return Math.min(0.17 * along - 0.045 * across, -0.07 * along - 0.035 * across) - ANKLE_HEIGHT * (1 - 2 * (x * x + z * z));
}

/** How far the hips have to sink (at most 25 cm) until the leg reaches the place for its ankle in FEET. */
function hipsOver(model: ProceduralFootballer, foot: number): number {
  const place = FEET[foot];
  if (place[HOLD] <= 0) return 0;
  const hips = model.joints.hips, reach = model.thighLength + model.shinLength - 0.012;
  POINT.copy(model.joints[THIGH_OF[SIDES[foot]]].position).applyQuaternion(hips.quaternion).add(hips.position);
  const highest = ANKLE_HEIGHT + place[1] + Math.sqrt(Math.max(0, reach * reach - (place[0] - POINT.x) ** 2 - (place[2] - POINT.z) ** 2));
  return THREE.MathUtils.clamp(POINT.y - highest, 0, 0.25) * place[HOLD];
}

/**
 * Puts a boot on a place in figure space, for hips in any position: `height` is that of the ankle over its height on a flat boot,
 * pitch (toes down), yaw (toes to his left) and roll are absolute, in radians. The knee points between the hips' front and the
 * toes. The boot stays above the turf; only a place out of reach of hips that lie on the ground can press it in by up to 2.5 cm.
 */
export function aimFoot(model: ProceduralFootballer, side: Side, x: number, height: number, z: number, pitch = 0, yaw = 0, roll = 0, weight = 1): void {
  const j = model.joints, thigh = j[THIGH_OF[side]], shin = j[SHIN_OF[side]], foot = j[FOOT_OF[side]];
  const upper = model.thighLength, lower = model.shinLength;
  BOOT.setFromEuler(ANGLES.set(pitch, yaw, roll, 'YXZ'));
  TARGET.set(x, Math.max(ANKLE_HEIGHT + height, -soleBelow(BOOT)), z);
  // Into the frame of the hips, seen from the hip joint.
  FRAME.copy(j.hips.quaternion).invert();
  TARGET.sub(j.hips.position).applyQuaternion(FRAME).sub(thigh.position);
  const distance = THREE.MathUtils.clamp(TARGET.length(), Math.max(0.05, Math.abs(upper - lower) + 0.001), upper + lower - 0.001);
  TARGET.normalize();
  // The hinge of the knee: across the leg, half way between the line through the hips and that of the boot.
  HINGE.set(Math.cos(yaw), 0, -Math.sin(yaw)).applyQuaternion(FRAME).multiplyScalar(0.4).addScaledVector(X_AXIS, 0.6);
  HINGE.addScaledVector(TARGET, -HINGE.dot(TARGET));
  if (HINGE.lengthSq() < 1e-6) HINGE.set(0, 0, 1);
  HINGE.normalize();
  // Law of cosines for hip and knee. The angles themselves are never needed, which saves the angle functions.
  const bend = THREE.MathUtils.clamp((upper * upper + distance * distance - lower * lower) / (2 * upper * distance), -1, 1);
  const knee = THREE.MathUtils.clamp((upper * upper + lower * lower - distance * distance) / (2 * upper * lower), -1, 1);
  UPPER.crossVectors(HINGE, TARGET).multiplyScalar(Math.sqrt(1 - bend * bend)).addScaledVector(TARGET, -bend);
  BASIS.makeBasis(HINGE, UPPER, CROSS.crossVectors(HINGE, UPPER));
  LIMB.setFromRotationMatrix(BASIS);
  LOWER.set(Math.sqrt((1 + knee) / 2), 0, 0, Math.sqrt((1 - knee) / 2));
  BOOT.premultiply(FRAME).premultiply(TURN.copy(LIMB).multiply(LOWER).invert());
  if (weight < 1) { thigh.quaternion.slerp(LIMB, weight); shin.quaternion.slerp(LOWER, weight); foot.quaternion.slerp(BOOT, weight); }
  else { thigh.quaternion.copy(LIMB); shin.quaternion.copy(LOWER); foot.quaternion.copy(BOOT); }
}

/**
 * Puts a wrist on a place in figure space with the elbow out, down and back. Works from the joints alone: no world matrices are
 * updated, which makes it much cheaper than `pointHand`. `elbow` above 0 lifts the elbow: an arm that goes over something.
 */
export function aimHand(model: ProceduralFootballer, side: Side, x: number, y: number, z: number, weight = 1, elbow = -1): void {
  const j = model.joints, arm = j[ARM_OF[side]], forearm = j[FOREARM_OF[side]], hand = j[HAND_OF[side]];
  const upper = forearm.position.length(), lower = hand.position.length();
  TARGET.set(x, y, z).sub(j.hips.position).applyQuaternion(FRAME.copy(j.hips.quaternion).invert()).sub(j.spine.position);
  TARGET.applyQuaternion(FRAME.copy(j.spine.quaternion).invert()).sub(j.chest.position);
  TARGET.applyQuaternion(FRAME.copy(j.chest.quaternion).invert()).sub(arm.position);
  // The elbow's direction, from the figure into the chest.
  FRAME.copy(j.hips.quaternion).multiply(j.spine.quaternion).multiply(j.chest.quaternion).invert();
  POLE.set(side === 'left' ? 1 : -1, elbow, -0.4).applyQuaternion(FRAME);
  const distance = THREE.MathUtils.clamp(TARGET.length(), Math.abs(upper - lower) + 0.001, upper + lower - 0.001);
  UPPER.copy(TARGET).normalize();
  POLE.addScaledVector(UPPER, -POLE.dot(UPPER));
  if (POLE.lengthSq() < 1e-6) POLE.set(0, 0, -1);
  POLE.normalize();
  const cosine = THREE.MathUtils.clamp((upper * upper + distance * distance - lower * lower) / (2 * upper * distance), -1, 1);
  CROSS.copy(UPPER).multiplyScalar(distance);
  // From here on UPPER is the way from the shoulder to the elbow, CROSS the place of the wrist.
  UPPER.multiplyScalar(upper * cosine).addScaledVector(POLE, upper * Math.sqrt(1 - cosine * cosine));
  CROSS.sub(UPPER).normalize();
  LIMB.setFromUnitVectors(POINT.copy(forearm.position).normalize(), UPPER.normalize());
  CROSS.applyQuaternion(FRAME.copy(LIMB).invert());
  LOWER.setFromUnitVectors(POINT.copy(hand.position).normalize(), CROSS);
  if (weight < 1) { arm.quaternion.slerp(LIMB, weight); forearm.quaternion.slerp(LOWER, weight); }
  else { arm.quaternion.copy(LIMB); forearm.quaternion.copy(LOWER); }
}
