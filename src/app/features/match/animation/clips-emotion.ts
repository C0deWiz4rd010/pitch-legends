import type { Joint } from '../three-player.factory';
import { ClipKey, compileClip, KeyedClip } from './keyed-clip';

/**
 * Celebrations and moods as key poses. Each is one sequence: a beginning, the big moment, and from `enter` on a living hold
 * that runs round and round, so nobody ever freezes. Authored for a right-hander and mirrored for others.
 *
 * Until he has come to a stop the legs belong to the gait underneath (`null`); see `celebration-stage` for the way he covers.
 */

/** A wrist held on a place of the body, in metres from a joint and in its axes: it follows trunk and head, whatever they do. */
export interface Reach {
  side: 'left' | 'right';
  joint: Joint;
  at: readonly [x: number, y: number, z: number];
  /** How firmly, as pairs of tick and weight; eased in between, the last one stays. */
  hold: readonly number[];
}

export interface Emotion {
  clip: KeyedClip;
  /** Where the living hold begins; it lasts until the end of the clip and joins its own start. */
  enter: number;
  /** The tick that says it all, shown for reduced motion. */
  still: number;
  reaches: readonly Reach[];
  /** Has no left-handed version (the badge is always over the heart). */
  oneSided: boolean;
  /** Whether it says anything about hips and legs; otherwise they stay with the gait. */
  legs: boolean;
  /** How far the mouth opens, 0 to 1. */
  roar: number;
  /** How much of the general look at the ball is left. */
  gaze: number;
}

interface EmotionSource { enter: number; period: number; still?: number; reaches?: readonly Reach[]; oneSided?: boolean; roar?: number; gaze?: number; keys: ClipKey[] }

/** The key at `enter` is repeated at the end, which closes the hold into a ring. */
export function emotion({ enter, period, still = enter, reaches = [], oneSided = false, roar = 0, gaze = 0.15, keys }: EmotionSource): Emotion {
  const first = keys.find((key) => key.t === enter);
  if (!first) throw new Error(`Emotion: no key at ${enter}, where the hold begins`);
  return { clip: compileClip({ length: enter + period, keys: [...keys, { ...first, t: enter + period }] }), enter, still, reaches, oneSided, legs: keys.some((key) => key.hipsAt !== undefined), roar, gaze };
}

/** Clip time after so many ticks: once through the beginning, then round the hold. */
export function emotionTime({ clip, enter }: Emotion, ticks: number): number {
  return ticks <= enter ? Math.max(0, ticks) : enter + (ticks - enter) % (clip.length - enter);
}

/** Everything still belongs to the pose underneath. */
const LOOSE = {
  hips: null, spine: null, chest: null, head: null, hipsAt: null, leftFootAt: null, rightFootAt: null, leftArm: null, leftForearm: null, rightArm: null, rightForearm: null, leftHand: null, rightHand: null,
} satisfies Partial<ClipKey>;
/** The same for a pose that also names the leg angles. */
const LOOSE_LEGS = { leftThigh: null, leftShin: null, leftFoot: null, rightThigh: null, rightShin: null, rightFoot: null } satisfies Partial<ClipKey>;
const RUNNING = { hipsAt: null, leftFootAt: null, rightFootAt: null } satisfies Partial<ClipKey>;

/** 0: both arms up, bouncing on the spot. */
const BOUNCE = emotion({
  enter: 66, period: 38, still: 84, roar: 1, keys: [
    { t: 0, ...LOOSE },
    { t: 18, leftArm: [-35, 0, 70], rightArm: [-35, 0, -70], leftForearm: -45, rightForearm: -45, spine: 2, chest: -6, head: -10 },
    { t: 34, ...RUNNING, leftArm: [-10, 0, 152], rightArm: [-10, 0, -152], leftForearm: -14, rightForearm: -14, spine: -2, chest: -8, head: -14 },
    { t: 50, hipsAt: [0, -0.04, 0], leftFootAt: [0.14, 0, 0.05, 0, 9], rightFootAt: [-0.14, 0, -0.05, 0, -9], hips: 0 },
    { t: 66, hipsAt: [0, -0.13, -0.02], leftFootAt: [0.14, 0, 0.05, 0, 9], rightFootAt: [-0.14, 0, -0.05, 0, -9], hips: 4, spine: 12, chest: [2, 6], head: -16, leftArm: [-22, 0, 108], rightArm: [-22, 0, -108], leftForearm: -88, rightForearm: -88 },
    { t: 74, hipsAt: [0, 0.03, 0], leftFootAt: [0.14, 0.035, 0.05, 28, 9], rightFootAt: [-0.14, 0.035, -0.05, 28, -9], hips: 0, spine: 0, chest: [-6, 0], head: -14, leftArm: [-14, 0, 150], rightArm: [-14, 0, -150], leftForearm: -30, rightForearm: -30 },
    { t: 85, hipsAt: [0, 0.18, 0], leftFootAt: [0.13, 0.2, -0.05, 38, 6], rightFootAt: [-0.13, 0.15, -0.1, 44, -6], hips: -2, spine: -4, chest: [-10, -6], head: -12, leftArm: [-8, 0, 164], rightArm: [-8, 0, -164], leftForearm: -8, rightForearm: -8 },
    { t: 96, hipsAt: [0, 0, 0], leftFootAt: [0.14, 0.02, 0.05, 18, 9], rightFootAt: [-0.14, 0.02, -0.05, 18, -9], hips: 1, spine: 4, chest: [-2, 0], head: -14, leftArm: [-16, 0, 148], rightArm: [-16, 0, -148], leftForearm: -36, rightForearm: -36 },
  ],
});

/** 1: down on both knees at full pace, leaning back with open arms, then two fists to the stands. */
const KNEE_SLIDE = emotion({
  enter: 104, period: 72, still: 60, roar: 1, keys: [
    { t: 0, ...LOOSE, ...LOOSE_LEGS },
    { t: 13, leftArm: [-18, 0, 66], rightArm: [-18, 0, -66], leftForearm: -34, rightForearm: -34 },
    { t: 22, ...LOOSE, ...LOOSE_LEGS, leftArm: [4, 0, 74], rightArm: [4, 0, -74], leftForearm: -24, rightForearm: -24 },
    { t: 28, hipsAt: [0, -0.05, -0.02], leftThigh: [-34, 0, 2], rightThigh: [-22, 0, -2], leftShin: 66, rightShin: 62, leftFoot: 6, rightFoot: 16 },
    { t: 33, hipsAt: [0, -0.2, -0.04], hips: 4, spine: 8, chest: 0, head: -10, leftThigh: [-56, 0, 3], rightThigh: [-44, 0, -3], leftShin: 100, rightShin: 100, leftFoot: 42, rightFoot: 42, leftArm: [25, 0, 55], rightArm: [25, 0, -55], leftForearm: -30, rightForearm: -30 },
    { t: 42, hipsAt: [0, -0.5, -0.06], hips: -10, spine: -6, chest: -6, head: 4, leftThigh: [-20, 0, 9], rightThigh: [-20, 0, -9], leftShin: 122, rightShin: 122, leftFoot: 64, rightFoot: 64, leftArm: [15, 0, 78], rightArm: [15, 0, -78], leftForearm: -16, rightForearm: -16 },
    { t: 58, hipsAt: [0, -0.52, -0.1], hips: -17, spine: -12, chest: -12, head: -4, leftThigh: [-20, 0, 11], rightThigh: [-20, 0, -11], leftShin: 127, rightShin: 127, leftFoot: 62, rightFoot: 62, leftArm: [8, 0, 108], rightArm: [8, 0, -108], leftForearm: -8, rightForearm: -8 },
    { t: 78, hipsAt: [0, -0.49, -0.05], hips: -9, spine: -6, chest: [-8, 5], head: -6, leftThigh: [-18, 0, 11], rightThigh: [-18, 0, -11], leftShin: 117, rightShin: 117, leftFoot: 64, rightFoot: 64, leftArm: [4, 0, 100], rightArm: [4, 0, -100], leftForearm: -14, rightForearm: -14 },
    { t: 91, hipsAt: [0, -0.475, 0], hips: 6, spine: 14, chest: [6, 0], head: -14, leftThigh: [-14, 0, 10], rightThigh: [-14, 0, -10], leftShin: 98, rightShin: 98, leftFoot: 66, rightFoot: 66, leftArm: [-22, 0, 28], rightArm: [-22, 0, -28], leftForearm: -118, rightForearm: -118 },
    { t: 104, hipsAt: [0, -0.465, -0.02], hips: -5, spine: -8, chest: [-10, -4], head: -12, leftThigh: [-6, 0, 10], rightThigh: [-6, 0, -10], leftShin: 101, rightShin: 101, leftFoot: 66, rightFoot: 66, leftArm: [-10, 0, 150], rightArm: [-10, 0, -150], leftForearm: -18, rightForearm: -18 },
    { t: 122, hipsAt: [0.02, -0.47, 0], hips: 1, spine: 4, chest: [-4, 10], head: -14, leftThigh: [-9, 0, 10], rightThigh: [-9, 0, -10], leftShin: 98, rightShin: 98, leftArm: [-20, 0, 136], rightArm: [-20, 0, -126], leftForearm: -48, rightForearm: -72 },
    { t: 140, hipsAt: [0, -0.465, -0.02], hips: -4, spine: -7, chest: [-10, 6], head: -12, leftThigh: [-7, 0, 10], rightThigh: [-7, 0, -10], leftShin: 101, rightShin: 101, leftArm: [-10, 0, 148], rightArm: [-8, 0, -156], leftForearm: -24, rightForearm: -10 },
    { t: 158, hipsAt: [-0.02, -0.47, 0], hips: 1, spine: 4, chest: [-4, -10], head: -14, leftThigh: [-9, 0, 10], rightThigh: [-9, 0, -10], leftShin: 98, rightShin: 98, leftArm: [-20, 0, 126], rightArm: [-20, 0, -136], leftForearm: -72, rightForearm: -48 },
  ],
});

/** 2: the aeroplane, banking left and right over the running legs. */
const AEROPLANE = emotion({
  enter: 22, period: 84, still: 43, roar: 0.6, oneSided: true, keys: [
    { t: 0, hips: null, spine: null, chest: null, head: null, leftArm: null, rightArm: null, leftForearm: null, rightForearm: null },
    { t: 10, leftArm: [20, 0, 50], rightArm: [20, 0, -50], leftForearm: -20, rightForearm: -20 },
    { t: 22, hips: [3, 0, 0], spine: [12, 0, 0], chest: [2, 0, 0], head: [-14, 0, 0], leftArm: [0, 0, 88], rightArm: [0, 0, -88], leftForearm: -4, rightForearm: -4 },
    { t: 43, hips: [3, -3, 8], spine: [12, -6, 15], chest: [2, -6, 9], head: [-14, -8, -12], leftArm: [0, 0, 92], rightArm: [0, 0, -84] },
    { t: 64, hips: [3, 0, 0], spine: [12, 0, 0], chest: [2, 0, 0], head: [-14, 0, 0], leftArm: [0, 0, 88], rightArm: [0, 0, -88] },
    { t: 85, hips: [3, 3, -8], spine: [12, 6, -15], chest: [2, 6, -9], head: [-14, 8, 12], leftArm: [0, 0, 84], rightArm: [0, 0, -92] },
  ],
});
/** The legs of the aeroplane once it has landed: he leans from one onto the other. */
export const AEROPLANE_LANDED = emotion({
  enter: 22, period: 84, keys: [
    { t: 0, hipsAt: [0, -0.05, 0], leftFootAt: [0.2, 0, 0.03, 0, 14], rightFootAt: [-0.2, 0, -0.03, 0, -14] },
    { t: 22, hipsAt: [0, -0.05, 0], leftFootAt: [0.2, 0, 0.03, 0, 14], rightFootAt: [-0.2, 0, -0.03, 0, -14] },
    { t: 43, hipsAt: [-0.09, -0.08, 0], leftFootAt: [0.2, 0.02, 0.03, 16, 14], rightFootAt: [-0.2, 0, -0.03, 0, -14] },
    { t: 64, hipsAt: [0, -0.05, 0], leftFootAt: [0.2, 0, 0.03, 0, 14], rightFootAt: [-0.2, 0, -0.03, 0, -14] },
    { t: 85, hipsAt: [0.09, -0.08, 0], leftFootAt: [0.2, 0, 0.03, 0, 14], rightFootAt: [-0.2, 0.02, -0.03, 16, -14] },
  ],
});

/** 3: plants himself and drives the fist down, again and again. */
const FIST_PUMP = emotion({
  enter: 76, period: 50, still: 88, roar: 1, keys: [
    { t: 0, ...LOOSE },
    { t: 20, rightArm: [-60, 0, -30], rightForearm: -85, leftArm: null, leftForearm: null, chest: [0, -8], spine: 2, head: -4 },
    { t: 38, ...RUNNING, rightArm: [-84, 0, -62], rightForearm: -62, leftArm: [-20, 0, 26], leftForearm: -60, chest: [-6, 14], spine: -4, head: -8, hips: 0 },
    { t: 52, hipsAt: [0, -0.05, 0.02], leftFootAt: [0.15, 0, 0.24, 0, 6], rightFootAt: [-0.16, 0, -0.18, 6, -14], rightArm: [-88, 0, -70], rightForearm: -66, leftArm: [-34, 0, 30], leftForearm: -74, chest: [-8, 18], spine: -6, head: -8, hips: [0, 4] },
    { t: 61, hipsAt: [0.01, -0.17, 0.05], leftFootAt: [0.15, 0, 0.24, 0, 6], rightFootAt: [-0.16, 0.02, -0.18, 20, -14], rightArm: [12, 0, -16], rightForearm: -112, leftArm: [-8, 0, 34], leftForearm: -92, chest: [6, -20], spine: [22, -6], head: [-24, 14], hips: [6, -4] },
    { t: 76, hipsAt: [0, -0.07, 0.02], leftFootAt: [0.15, 0, 0.24, 0, 6], rightFootAt: [-0.16, 0, -0.18, 6, -14], rightArm: [-94, 0, -58], rightForearm: -84, leftArm: [-30, 0, 32], leftForearm: -78, chest: [-6, 14], spine: [-2, 2], head: [-10, -8], hips: [0, 3] },
    { t: 88, hipsAt: [0.01, -0.19, 0.06], leftFootAt: [0.15, 0, 0.24, 0, 6], rightFootAt: [-0.16, 0.025, -0.18, 24, -14], rightArm: [20, 0, -14], rightForearm: -116, leftArm: [0, 0, 36], leftForearm: -96, chest: [8, -22], spine: [24, -8], head: [-28, 16], hips: [7, -5] },
    { t: 96, hipsAt: [0.01, -0.16, 0.05], leftFootAt: [0.15, 0, 0.24, 0, 6], rightFootAt: [-0.16, 0.02, -0.18, 20, -14], rightArm: [8, 0, -18], rightForearm: -108, leftArm: [-4, 0, 36], leftForearm: -92, chest: [4, -16], spine: [18, -6], head: [-22, 12], hips: [5, -4] },
    { t: 104, hipsAt: [0.01, -0.18, 0.06], leftFootAt: [0.15, 0, 0.24, 0, 6], rightFootAt: [-0.16, 0.025, -0.18, 24, -14], rightArm: [18, 0, -14], rightForearm: -114, leftArm: [-2, 0, 36], leftForearm: -96, chest: [7, -20], spine: [22, -7], head: [-27, 15], hips: [6, -5] },
  ],
});

/** 4: arms wide to the stands, chest out, then both to the sky. */
const WIDE_ARMS = emotion({
  enter: 96, period: 104, still: 74, roar: 0.35, keys: [
    { t: 0, ...LOOSE },
    { t: 22, leftArm: [10, 0, 48], rightArm: [10, 0, -48], leftForearm: -20, rightForearm: -20, spine: 0, chest: -4, head: -8 },
    { t: 40, ...RUNNING, leftArm: [14, 0, 66], rightArm: [14, 0, -66], leftForearm: [-12, 40], rightForearm: [-12, -40], hips: 0 },
    { t: 58, hipsAt: [0, -0.03, 0.01], leftFootAt: [0.19, 0, 0.07, 0, 14], rightFootAt: [-0.17, 0, -0.08, 0, -16], hips: -3, spine: -4, chest: [-10, 0], head: [-6, 0], leftArm: [12, 0, 76], rightArm: [12, 0, -76] },
    { t: 74, hipsAt: [0.04, -0.03, 0.03], leftFootAt: [0.19, 0, 0.07, 0, 14], rightFootAt: [-0.17, 0.01, -0.08, 10, -16], hips: [-4, 6], spine: [-5, 6], chest: [-12, 10], head: [-8, 16], leftArm: [10, 0, 88], rightArm: [10, 0, -84], leftForearm: [-16, 50], rightForearm: [-16, -50] },
    { t: 96, hipsAt: [-0.03, -0.03, 0.02], leftFootAt: [0.19, 0, 0.07, 0, 14], rightFootAt: [-0.17, 0, -0.08, 0, -16], hips: [-3, -5], spine: [-4, -6], chest: [-10, -10], head: [-8, -18], leftArm: [12, 0, 78], rightArm: [12, 0, -86], leftForearm: [-18, 50], rightForearm: [-12, -50] },
    { t: 118, hipsAt: [0, -0.01, 0], leftFootAt: [0.19, 0, 0.07, 0, 14], rightFootAt: [-0.17, 0, -0.08, 0, -16], hips: -3, spine: -5, chest: [-10, 0], head: [-26, 0], leftArm: [-14, 0, 158], rightArm: [-14, 0, -158], leftForearm: [-10, 0], rightForearm: [-10, 0] },
    { t: 146, hipsAt: [0.02, 0, 0], leftFootAt: [0.19, 0, 0.07, 0, 14], rightFootAt: [-0.17, 0, -0.08, 0, -16], hips: [-3, 2], spine: -6, chest: [-12, 4], head: [-30, 4], leftArm: [-10, 0, 164], rightArm: [-10, 0, -164], leftForearm: [-6, 0], rightForearm: [-6, 0] },
    { t: 172, hipsAt: [0.04, -0.03, 0.03], leftFootAt: [0.19, 0, 0.07, 0, 14], rightFootAt: [-0.17, 0.01, -0.08, 10, -16], hips: [-4, 6], spine: [-5, 6], chest: [-12, 10], head: [-8, 16], leftArm: [10, 0, 90], rightArm: [10, 0, -84], leftForearm: [-16, 50], rightForearm: [-16, -50] },
  ],
});

/** 5: a dance: two side steps with rolling fists, then pointing to one corner and to the other. */
const LEFT_AT = [0.17, 0, 0.03, 0, 12] as const, RIGHT_AT = [-0.17, 0, 0.03, 0, -12] as const;
const TAP_RIGHT = [-0.02, 0, 0.1, 26, -14] as const, TAP_LEFT = [0.02, 0, 0.1, 26, 14] as const;
const DANCE = emotion({
  enter: 50, period: 144, still: 140, roar: 0.35, keys: [
    { t: 0, ...LOOSE },
    { t: 18, leftArm: [-20, 0, 34], rightArm: [-20, 0, -34], leftForearm: -90, rightForearm: -90, spine: 6 },
    { t: 34, ...RUNNING, hips: 0, leftArm: [-40, 0, 40], rightArm: [-10, 0, -44], leftForearm: -70, rightForearm: -100 },
    { t: 50, hipsAt: [0, -0.1, 0], leftFootAt: LEFT_AT, rightFootAt: RIGHT_AT, hips: [3, 0, 0], spine: [10, 0, 0], chest: [0, 0, 0], head: [-6, 0, 0], leftArm: [-24, 0, 30], rightArm: [-24, 0, -30], leftForearm: -92, rightForearm: -92 },
    // Weight over one leg, the other taps in; both arms swing the other way than the hips.
    { t: 68, hipsAt: [0.16, -0.05, 0], leftFootAt: LEFT_AT, rightFootAt: TAP_RIGHT, hips: [2, 14, -13], spine: [8, -10, 14], chest: [0, -16, 8], head: [-6, 16, -10], leftArm: [-64, 0, -12], rightArm: [-26, 0, -92], leftForearm: -84, rightForearm: -34 },
    { t: 86, hipsAt: [0, -0.12, 0], leftFootAt: LEFT_AT, rightFootAt: RIGHT_AT, hips: [4, 0, 0], spine: [12, 0, 0], chest: [0, 0, 0], head: [-4, 0, 0], leftArm: [-34, 0, 32], rightArm: [-34, 0, -32], leftForearm: -100, rightForearm: -100 },
    { t: 104, hipsAt: [-0.16, -0.05, 0], leftFootAt: TAP_LEFT, rightFootAt: RIGHT_AT, hips: [2, -14, 13], spine: [8, 10, -14], chest: [0, 16, -8], head: [-6, -16, 10], leftArm: [-26, 0, 92], rightArm: [-64, 0, 12], leftForearm: -34, rightForearm: -84 },
    // Down to the hip, up to the sky: once for each corner.
    { t: 122, hipsAt: [0, -0.14, 0], leftFootAt: LEFT_AT, rightFootAt: RIGHT_AT, hips: [4, 4, 0], spine: [18, 0, 0], chest: [4, 14, 0], head: [-6, 0, 0], leftArm: [6, 0, 36], rightArm: [-34, 0, 24], leftForearm: -96, rightForearm: -36 },
    { t: 140, hipsAt: [0.13, -0.02, 0], leftFootAt: LEFT_AT, rightFootAt: [-0.17, 0.015, 0.03, 26, -26], hips: [-2, -12, -13], spine: [-4, -10, 8], chest: [-6, -14, 8], head: [-12, -24, 2], leftArm: [24, 0, 42], rightArm: [-22, 0, -142], leftForearm: -104, rightForearm: -4 },
    { t: 158, hipsAt: [0, -0.14, 0], leftFootAt: LEFT_AT, rightFootAt: RIGHT_AT, hips: [4, -4, 0], spine: [18, 0, 0], chest: [4, -14, 0], head: [-6, 0, 0], leftArm: [-34, 0, -24], rightArm: [6, 0, -36], leftForearm: -36, rightForearm: -96 },
    { t: 176, hipsAt: [-0.13, -0.02, 0], leftFootAt: [0.17, 0.015, 0.03, 26, 26], rightFootAt: RIGHT_AT, hips: [-2, 12, 13], spine: [-4, 10, -8], chest: [-6, 14, -8], head: [-12, 24, -2], leftArm: [-22, 0, 142], rightArm: [24, 0, -42], leftForearm: -4, rightForearm: -104 },
  ],
});

/** 6: leaps with a full turn and a punch at the sky, lands wide and throws the arms down. */
const WIDE_LEFT = [0.36, 0, 0.02, 0, 24] as const, WIDE_RIGHT = [-0.36, 0, 0.02, 0, -24] as const;
const LEAP = emotion({
  enter: 104, period: 64, still: 104, roar: 1, keys: [
    { t: 0, ...LOOSE, ...LOOSE_LEGS },
    { t: 14, rightArm: [-96, 0, -34], rightForearm: -58, leftArm: null, leftForearm: null },
    { t: 30, ...LOOSE, ...LOOSE_LEGS, rightArm: [-128, 0, -30], rightForearm: -26 },
    { t: 44, hipsAt: [0, -0.2, 0], hips: [10, -22, 0], spine: [16, -10], chest: [6, -10], head: [-16, 12], leftFootAt: [0.15, 0, 0.12, 0, 0], rightFootAt: [-0.15, 0, -0.08, 8, -14], leftThigh: [-40, 0, 2], leftShin: 62, leftFoot: -12, rightThigh: [-30, 0, -2], rightShin: 62, rightFoot: -12, leftArm: [48, 0, 24], rightArm: [48, 0, -24], leftForearm: -30, rightForearm: -30 },
    { t: 53, hipsAt: [0, 0.05, 0], hips: [0, 24, 0], spine: [-2, 6], chest: [-6, 6], head: [-14, 0], leftFootAt: [0.13, 0.05, 0.06, 38, 10], rightFootAt: [-0.13, 0.05, -0.05, 42, 0], leftThigh: [-6, 0, 3], leftShin: 12, leftFoot: 34, rightThigh: [4, 0, -3], rightShin: 14, rightFoot: 36, leftArm: [-70, 0, 30], rightArm: [-86, 0, -60], leftForearm: -70, rightForearm: -50 },
    { t: 59, leftFootAt: null, rightFootAt: null },
    { t: 67, hipsAt: [0, 0.32, 0], hips: [-2, 175, 0], spine: [-4, 6], chest: [-10, 10], head: [-18, 0], leftThigh: [-34, 0, 4], leftShin: 66, leftFoot: 34, rightThigh: [6, 0, -4], rightShin: 34, rightFoot: 40, leftArm: [-30, 0, 34], rightArm: [-24, 0, -160], leftForearm: -95, rightForearm: -4 },
    { t: 76, leftFootAt: null, rightFootAt: null, leftThigh: [-14, 0, 18], rightThigh: [-10, 0, -18], leftShin: 26, rightShin: 26, leftFoot: 20, rightFoot: 20 },
    { t: 82, hipsAt: [0, -0.06, 0], hips: [4, 338, 0], spine: [6, 4], chest: [0, 6], head: [-10, 0], leftFootAt: WIDE_LEFT, rightFootAt: WIDE_RIGHT, leftThigh: [-16, 0, 20], rightThigh: [-16, 0, -20], leftShin: 24, rightShin: 24, leftFoot: -6, rightFoot: -6, leftArm: [-20, 0, 70], rightArm: [-46, 0, -96], leftForearm: -50, rightForearm: -30 },
    { t: 90, hipsAt: [0, -0.2, 0], hips: [7, 360, 0], spine: [14, 0], chest: [2, 0], head: [-18, 0], leftFootAt: WIDE_LEFT, rightFootAt: WIDE_RIGHT, leftArm: [20, 0, 44], rightArm: [20, 0, -44], leftForearm: -24, rightForearm: -24 },
    { t: 104, hipsAt: [0, -0.11, 0], hips: [-3, 360, 0], spine: [-6, 0], chest: [-14, 0], head: [-6, 0], leftFootAt: WIDE_LEFT, rightFootAt: WIDE_RIGHT, leftArm: [30, 0, 42], rightArm: [30, 0, -42], leftForearm: -14, rightForearm: -14 },
    { t: 120, hipsAt: [0.02, -0.12, 0], hips: [-1, 360, 0], spine: [-2, 0], chest: [-10, 5], head: [-10, 6], leftArm: [26, 0, 46], rightArm: [26, 0, -46], leftForearm: -26, rightForearm: -26 },
    { t: 136, hipsAt: [0, -0.11, 0], hips: [-3, 360, 0], spine: [-7, 0], chest: [-15, 0], head: [-6, 0], leftArm: [32, 0, 40], rightArm: [32, 0, -40], leftForearm: -12, rightForearm: -12 },
    { t: 152, hipsAt: [-0.02, -0.12, 0], hips: [-1, 360, 0], spine: [-2, 0], chest: [-10, -5], head: [-10, -6], leftArm: [26, 0, 46], rightArm: [26, 0, -46], leftForearm: -26, rightForearm: -26 },
  ],
});

/** 7: hand behind the ear: he cannot hear them. */
const EAR = emotion({
  enter: 78, period: 108, still: 78, keys: [
    { t: 0, ...LOOSE },
    { t: 24, leftArm: [6, 0, 34], leftForearm: -30, rightArm: [-24, 0, -40], rightForearm: -70, head: -4 },
    { t: 42, ...RUNNING, hips: 0, spine: 2, chest: [0, -8], rightArm: [-40, 0, -70], rightForearm: -110, leftArm: [8, 0, 44] },
    { t: 58, hipsAt: [-0.02, -0.04, 0.02], leftFootAt: [0.17, 0, -0.06, 0, 16], rightFootAt: [-0.17, 0, 0.16, 0, -12], hips: [2, 4, 0], spine: [6, -4, 4], chest: [2, -8, 4], head: [0, 8, 4], leftArm: [10, 0, 46], leftForearm: [-22, 40], rightArm: [-50, 0, -82], rightForearm: -120 },
    { t: 78, hipsAt: [-0.05, -0.07, 0.07], leftFootAt: [0.17, 0.02, -0.06, 18, 16], rightFootAt: [-0.17, 0, 0.16, 0, -12], hips: [5, 10, 3], spine: [12, 6, 7], chest: [4, 10, 6], head: [-2, 22, 8], leftArm: [14, 0, 58], leftForearm: [-24, 50], rightArm: [-50, 0, -82], rightForearm: -120, rightHand: 0 },
    { t: 98, hipsAt: [-0.045, -0.06, 0.06], leftFootAt: [0.17, 0.02, -0.06, 18, 16], rightFootAt: [-0.17, 0, 0.16, 0, -12], hips: [4, 8, 3], spine: [9, 4, 6], chest: [3, 8, 5], head: [2, 18, 10], leftArm: [12, 0, 52], leftForearm: [-40, 60], rightArm: [-50, 0, -82], rightForearm: -120 },
    { t: 116, hipsAt: [-0.05, -0.07, 0.07], hips: [5, 10, 3], spine: [13, 5, 7], chest: [4, 8, 6], head: [-4, 20, 8], leftArm: [16, 0, 60], leftForearm: [-20, 50], rightArm: [-50, 0, -82], rightForearm: -120 },
    { t: 142, hipsAt: [-0.01, -0.05, 0.04], leftFootAt: [0.17, 0, -0.06, 0, 16], rightFootAt: [-0.17, 0, 0.16, 0, -12], hips: [2, -4, 0], spine: [7, -8, 3], chest: [2, -14, 3], head: [-4, -22, 6], leftArm: [2, 0, 54], leftForearm: [-34, 60], rightArm: [-50, 0, -82], rightForearm: -120 },
    { t: 164, hipsAt: [-0.02, -0.06, 0.06], leftFootAt: [0.17, 0.01, -0.06, 10, 16], rightFootAt: [-0.17, 0, 0.16, 0, -12], hips: [4, -5, 1], spine: [11, -8, 5], chest: [4, -14, 5], head: [0, -20, 8], leftArm: [4, 0, 60], leftForearm: [-22, 60], rightArm: [-50, 0, -82], rightForearm: -120 },
  ],
  reaches: [{ side: 'right', joint: 'head', at: [-0.195, 0.05, -0.06], hold: [44, 0, 62, 1] }],
});

/** 8: the badge: he grabs it, kisses it and beats his chest for it. */
const BADGE = emotion({
  enter: 100, period: 84, still: 70, oneSided: true, keys: [
    { t: 0, ...LOOSE },
    { t: 24, rightArm: [-30, 0, 6], rightForearm: [-100, 20], leftArm: null, leftForearm: null, head: 4 },
    { t: 40, ...RUNNING, hips: 0, spine: 2, chest: [0, 6], leftArm: [10, 0, 30], leftForearm: -30 },
    { t: 56, hipsAt: [0.02, -0.03, 0], leftFootAt: [0.15, 0, 0.1, 0, 12], rightFootAt: [-0.15, 0, -0.06, 0, -14], hips: 1, spine: 6, chest: [0, 6], head: [10, 4], rightArm: [-34, 0, 8], rightForearm: [-108, 24], leftArm: [8, 0, 26], leftForearm: -34 },
    { t: 68, hipsAt: [0.03, -0.05, 0], leftFootAt: [0.15, 0, 0.1, 0, 12], rightFootAt: [-0.15, 0, -0.06, 0, -14], hips: 2, spine: 10, chest: [6, 6], head: [26, 8], rightArm: [-44, 0, 10], rightForearm: [-122, 24], leftArm: [6, 0, 24], leftForearm: -40 },
    { t: 80, hipsAt: [0.03, -0.05, 0], hips: 2, spine: 10, chest: [6, 6], head: [25, 8], rightArm: [-44, 0, 10], rightForearm: [-122, 24], leftArm: [2, 0, 30], leftForearm: -44 },
    { t: 100, hipsAt: [0.01, -0.02, 0], leftFootAt: [0.15, 0, 0.1, 0, 12], rightFootAt: [-0.15, 0, -0.06, 0, -14], hips: -2, spine: -2, chest: [-8, -6], head: [-10, 6], rightArm: [-46, 0, -12], rightForearm: [-84, 24], leftArm: [-78, 0, 40], leftForearm: -12 },
    { t: 108, spine: 2, chest: [-3, 4], head: [-8, 2], rightArm: [-34, 0, 8], rightForearm: [-108, 24], leftArm: [-74, 0, 36] },
    { t: 121, spine: -2, chest: [-8, -6], head: [-10, 6], rightArm: [-46, 0, -12], rightForearm: [-84, 24], leftArm: [-82, 0, 46] },
    { t: 129, hipsAt: [0.03, -0.03, 0.01], spine: 2, chest: [-3, 4], head: [-8, 10], rightArm: [-34, 0, 8], rightForearm: [-108, 24], leftArm: [-78, 0, 52] },
    { t: 150, hipsAt: [0.02, -0.02, 0.01], spine: 0, chest: [-6, 2], head: [-10, 16], rightArm: [-34, 0, 8], rightForearm: [-108, 24], leftArm: [-84, 0, 62], leftForearm: -8 },
  ],
  // To the badge, up to the lips, and back; twice he strikes out for a blow on the chest.
  reaches: [
    { side: 'right', joint: 'chest', at: [0.0, 0.0, 0.2], hold: [22, 0, 38, 1, 90, 1, 100, 0.25, 108, 1, 113, 1, 121, 0.25, 129, 1, 172, 1, 184, 0.25] },
    { side: 'right', joint: 'head', at: [-0.07, -0.06, 0.19], hold: [54, 0, 67, 1, 80, 1, 92, 0] },
  ],
});

/** 9: rocks the baby in his arms. */
const CRADLE = emotion({
  enter: 66, period: 80, still: 86, gaze: 0, keys: [
    { t: 0, ...LOOSE },
    { t: 26, leftArm: [-26, 0, 16], rightArm: [-26, 0, -16], leftForearm: -70, rightForearm: -70, spine: 2, head: 0 },
    { t: 40, ...RUNNING, hips: 0, chest: 0 },
    { t: 54, hipsAt: [0, -0.04, 0], leftFootAt: [0.2, 0, 0.03, 0, 12], rightFootAt: [-0.2, 0, 0.03, 0, -12], leftArm: [-26, 0, 18], rightArm: [-26, 0, -18], leftForearm: -90, rightForearm: -90, spine: 0, head: 14 },
    { t: 66, hipsAt: [0, -0.06, 0], leftFootAt: [0.2, 0, 0.03, 0, 12], rightFootAt: [-0.2, 0, 0.03, 0, -12], hips: [-2, 0, 0], spine: [2, 0, 0], chest: [0, 0, 0], head: [24, 4, 0] },
    { t: 86, hipsAt: [0.09, -0.04, 0], leftFootAt: [0.2, 0, 0.03, 0, 12], rightFootAt: [-0.2, 0.02, 0.03, 18, -12], hips: [-2, 8, -4], spine: [2, 8, -7], chest: [0, 14, -6], head: [24, 6, 8] },
    { t: 106, hipsAt: [0, -0.06, 0], leftFootAt: [0.2, 0, 0.03, 0, 12], rightFootAt: [-0.2, 0, 0.03, 0, -12], hips: [-2, 0, 0], spine: [2, 0, 0], chest: [0, 0, 0], head: [22, 4, 0] },
    { t: 126, hipsAt: [-0.09, -0.04, 0], leftFootAt: [0.2, 0.02, 0.03, 18, 12], rightFootAt: [-0.2, 0, 0.03, 0, -12], hips: [-2, -8, 4], spine: [2, -8, 7], chest: [0, -14, 6], head: [22, -2, -8] },
  ],
  reaches: [
    { side: 'left', joint: 'chest', at: [-0.03, -0.08, 0.31], hold: [30, 0, 54, 1] },
    { side: 'right', joint: 'chest', at: [0.04, -0.13, 0.24], hold: [30, 0, 54, 1] },
  ],
});

/** 10: headlong onto the belly, arms out in front, then beating the turf for joy. */
const BELLY_SLIDE = emotion({
  enter: 104, period: 52, still: 72, roar: 1, keys: [
    { t: 0, ...LOOSE, ...LOOSE_LEGS },
    { t: 13, leftArm: [-24, 0, 112], rightArm: [-24, 0, -112], leftForearm: -40, rightForearm: -40 },
    { t: 22, ...LOOSE, ...LOOSE_LEGS, leftArm: [-30, 0, 104], rightArm: [-30, 0, -104], leftForearm: -30, rightForearm: -30 },
    { t: 27, leftShin: 52, rightShin: 46, leftThigh: [-34, 0, 2], rightThigh: [-6, 0, -2], leftFoot: -14, rightFoot: 0, hipsAt: [0, -0.03, 0] },
    { t: 32, hipsAt: [0, -0.03, 0.02], hips: 26, spine: 14, chest: 2, head: -22, leftThigh: [-52, 0, 3], rightThigh: [4, 0, -3], leftShin: 56, rightShin: 46, leftFoot: -18, rightFoot: 14, leftArm: [-40, 0, 20], rightArm: [-40, 0, -20], leftForearm: -40, rightForearm: -40 },
    { t: 40, hipsAt: [0, -0.3, 0.05], hips: 62, spine: 2, chest: -6, head: -36, leftThigh: [-4, 0, 6], rightThigh: [12, 0, -6], leftShin: 26, rightShin: 22, leftFoot: 44, rightFoot: 52, leftArm: [-112, 0, 40], rightArm: [-112, 0, -40], leftForearm: -16, rightForearm: -16 },
    { t: 51, hipsAt: [0, -0.785, 0.05], hips: 88, spine: -10, chest: -16, head: -44, leftThigh: [-2, 0, 9], rightThigh: [-2, 0, -9], leftShin: 14, rightShin: 20, leftFoot: 68, rightFoot: 66, leftArm: [-104, 0, 62], rightArm: [-104, 0, -62], leftForearm: -8, rightForearm: -8 },
    { t: 72, hipsAt: [0, -0.8, 0.05], hips: 88, spine: -13, chest: -19, head: -46, leftThigh: [-2, 0, 11], rightThigh: [-2, 0, -11], leftShin: 26, rightShin: 10, leftFoot: 66, rightFoot: 70, leftArm: [-96, 0, 74], rightArm: [-96, 0, -74], leftForearm: -8, rightForearm: -8 },
    { t: 90, hipsAt: [0, -0.8, 0.05], hips: 88, spine: -11, chest: -17, head: -42, leftThigh: [-2, 0, 10], rightThigh: [-2, 0, -10], leftShin: 14, rightShin: 40, leftFoot: 66, rightFoot: 66, leftArm: [-108, 0, 54], rightArm: [-108, 0, -54], leftForearm: -50, rightForearm: -50 },
    { t: 104, hips: 88, spine: -12, chest: [-18, 4], head: -42, leftShin: 48, rightShin: 16, leftArm: [-114, 0, 50], rightArm: [-104, 0, -46], leftForearm: -62, rightForearm: -52 },
    { t: 117, chest: [-16, 0], leftShin: 32, rightShin: 32, leftArm: [-104, 0, 46], rightArm: [-104, 0, -46], leftForearm: -52, rightForearm: -52 },
    { t: 130, hips: 88, spine: -12, chest: [-18, -4], head: -42, leftShin: 16, rightShin: 48, leftArm: [-104, 0, 46], rightArm: [-114, 0, -50], leftForearm: -52, rightForearm: -62 },
    { t: 143, chest: [-16, 0], leftShin: 32, rightShin: 32, leftArm: [-104, 0, 46], rightArm: [-104, 0, -46], leftForearm: -52, rightForearm: -52 },
  ],
});

/** 11: a salute, and then he folds his arms as if nothing had happened. */
const COOL = emotion({
  enter: 122, period: 128, still: 122, keys: [
    { t: 0, ...LOOSE },
    { t: 34, ...RUNNING, spine: 0, chest: -2, head: -4, hips: 0, leftArm: null, leftForearm: null, rightArm: null, rightForearm: null },
    { t: 54, hipsAt: [0, -0.01, 0], leftFootAt: [0.1, 0, 0, 0, 12], rightFootAt: [-0.1, 0, 0, 0, -12], hips: 0, spine: -3, chest: -7, head: 4, leftArm: [2, 0, 7], leftForearm: -8, rightArm: [-30, 0, -46], rightForearm: -90 },
    { t: 66, hipsAt: [0, 0.005, 0], hips: 0, spine: -4, chest: -9, head: 4, leftArm: [3, 0, 6], leftForearm: -5, rightArm: [-50, 0, -80], rightForearm: -130, rightHand: [0, 0, 8] },
    { t: 86, hipsAt: [0, 0.005, 0], spine: -4, chest: -9, head: 3, leftArm: [3, 0, 6], leftForearm: -5, rightArm: [-50, 0, -80], rightForearm: -130, rightHand: [0, 0, 8] },
    { t: 95, hipsAt: [0, -0.01, 0], leftFootAt: [0.1, 0, 0, 0, 12], rightFootAt: [-0.1, 0, 0, 0, -12], spine: 0, chest: -4, head: [4, 0], leftArm: [-16, 0, 12], leftForearm: -30, rightArm: [-64, 0, -44], rightForearm: -36, rightHand: 0 },
    { t: 108, hipsAt: [-0.01, -0.01, 0], leftFootAt: [0.15, 0.03, 0.05, 6, 15] },
    { t: 122, hipsAt: [-0.03, -0.02, 0], leftFootAt: [0.18, 0, 0.08, 0, 18], rightFootAt: [-0.12, 0, 0, 0, -14], hips: [-3, 0, 2], spine: [-4, 0, 0], chest: [-6, 0, 0], head: [2, 0, 0], leftArm: [-30, 0, 14], rightArm: [-30, 0, -14], leftForearm: -95, rightForearm: -95 },
    { t: 150, hipsAt: [-0.035, -0.02, 0], hips: [-3, 2, 2], spine: [-4, 2, 0], chest: [-7, 4, 0], head: [-4, 20, 0] },
    { t: 180, hipsAt: [-0.03, -0.022, 0], hips: [-3, 1, 2], spine: [-3, 0, 0], chest: [-5, 2, 0], head: [8, 6, 0] },
    { t: 192, head: [-3, 2, 0] },
    { t: 220, hipsAt: [-0.035, -0.02, 0], hips: [-3, -2, 2], spine: [-4, -2, 0], chest: [-7, -4, 0], head: [-3, -20, 0] },
  ],
  reaches: [
    { side: 'right', joint: 'head', at: [-0.215, 0.145, 0.075], hold: [48, 0, 64, 1, 86, 1, 94, 0] },
    { side: 'left', joint: 'chest', at: [-0.07, -0.1, 0.16], hold: [98, 0, 120, 1] },
    { side: 'right', joint: 'chest', at: [0.05, -0.05, 0.22], hold: [98, 0, 120, 1] },
  ],
});

/** By number: 0 to 5 are the ones the Legends Path and older games know. */
export const CELEBRATION_CLIPS: readonly Emotion[] = [BOUNCE, KNEE_SLIDE, AEROPLANE, FIST_PUMP, WIDE_ARMS, DANCE, LEAP, EAR, BADGE, CRADLE, BELLY_SLIDE, COOL];

/** Ticks of a run-up that a man who celebrates where he stands leaves out, and what he does instead of a dive onto his belly. */
export const RUN_UP: readonly number[] = [6, 21, 0, 4, 6, 4, 27, 8, 8, 8, 21, 27];
export const ON_THE_SPOT: Partial<Record<number, number>> = { 10: 1 };

/** Moods: shorter, calmer, and laid over a player who stands or walks. They begin and end wherever he is. */
export type MoodKind = 'join' | 'embrace' | 'cheer' | 'applaud' | 'drink' | 'thumb' | 'hands-on-head' | 'hands-on-hips' | 'head-down' | 'kneel' | 'protest' | 'regret' | 'tired';

const STAND_LEFT = [0.13, 0, 0.03, 0, 10] as const, STAND_RIGHT = [-0.13, 0, -0.02, 0, -12] as const;
const TRUNK = { spine: null, chest: null, head: null, leftArm: null, leftForearm: null, rightArm: null, rightForearm: null } satisfies Partial<ClipKey>;

export const MOOD_CLIPS: Record<MoodKind, Emotion> = {
  /** Running to the scorer: one arm up, then both, over the running legs. */
  join: emotion({
    enter: 24, period: 44, roar: 0.8, gaze: 0.2, keys: [
      { t: 0, ...TRUNK },
      { t: 24, chest: [-4, 6], head: -8, leftArm: [-30, 0, 104], rightArm: [-20, 0, -148], leftForearm: -44, rightForearm: -18 },
      { t: 46, chest: [-4, -6], head: -8, leftArm: [-20, 0, 140], rightArm: [-26, 0, -118], leftForearm: -20, rightForearm: -50 },
    ],
  }),
  /** Beside the scorer: one arm over his shoulders, the other hand pats him. The hands are led to him in emotion-pose. */
  embrace: emotion({
    enter: 16, period: 60, roar: 0.4, gaze: 0, keys: [
      { t: 0, ...TRUNK, hipsAt: null, leftFootAt: null, rightFootAt: null },
      { t: 16, spine: 9, chest: [2, 0], head: 4, leftArm: [-84, 0, 26], rightArm: [-84, 0, -26], leftForearm: -30, rightForearm: -30, hipsAt: [0, -0.03, 0.03], leftFootAt: [0.15, 0, 0.12, 0, 8], rightFootAt: [-0.15, 0, -0.1, 10, -12] },
      { t: 46, spine: 13, chest: [3, 5], head: 8, leftArm: [-86, 0, 26], rightArm: [-80, 0, -26], leftForearm: -30, rightForearm: -44, hipsAt: [0.02, -0.04, 0.05], leftFootAt: [0.15, 0, 0.12, 0, 8], rightFootAt: [-0.15, 0.01, -0.1, 16, -12] },
    ],
  }),
  /** Jumping with the arms up, a few steps off or further away. */
  cheer: emotion({
    enter: 18, period: 40, roar: 1, gaze: 0, keys: [
      { t: 0, ...TRUNK, hipsAt: null, leftFootAt: null, rightFootAt: null },
      { t: 18, spine: 10, chest: 0, head: -14, leftArm: [-30, 0, 118], rightArm: [-30, 0, -118], leftForearm: -80, rightForearm: -80, hipsAt: [0, -0.1, 0], leftFootAt: STAND_LEFT, rightFootAt: STAND_RIGHT },
      { t: 26, spine: 0, chest: -6, head: -12, leftArm: [-16, 0, 148], rightArm: [-16, 0, -148], leftForearm: -28, rightForearm: -28, hipsAt: [0, 0.03, 0], leftFootAt: [0.13, 0.035, 0.03, 28, 10], rightFootAt: [-0.13, 0.035, -0.02, 28, -12] },
      { t: 36, spine: -3, chest: -9, head: -12, leftArm: [-10, 0, 162], rightArm: [-10, 0, -162], leftForearm: -8, rightForearm: -8, hipsAt: [0, 0.14, 0], leftFootAt: [0.13, 0.14, -0.04, 36, 8], rightFootAt: [-0.13, 0.15, -0.08, 40, -8] },
      { t: 47, spine: 3, chest: -4, head: -12, leftArm: [-18, 0, 146], rightArm: [-18, 0, -146], leftForearm: -34, rightForearm: -34, hipsAt: [0, 0, 0], leftFootAt: [0.13, 0.02, 0.03, 16, 10], rightFootAt: [-0.13, 0.02, -0.02, 16, -12] },
    ],
  }),
  /** Clapping in front of the face, so that it can be seen from the stands. */
  applaud: emotion({
    enter: 16, period: 20, gaze: 0.6, keys: [
      { t: 0, ...TRUNK },
      { t: 16, spine: 0, chest: -4, head: -6, leftHand: [0, 0, 35], rightHand: [0, 0, -35], leftArm: [-48, 0, 26], rightArm: [-48, 0, -26], leftForearm: -84, rightForearm: -84 },
      { t: 26, spine: 1, chest: -2, head: -4, leftArm: [-52, 0, 14], rightArm: [-52, 0, -14], leftForearm: -84, rightForearm: -84 },
    ],
    // The hands meet once a round.
    reaches: [
      { side: 'left', joint: 'chest', at: [0.075, 0.0, 0.36], hold: [6, 0, 16, 0.2, 25, 1, 27, 1, 36, 0.2] },
      { side: 'right', joint: 'chest', at: [-0.075, 0.0, 0.36], hold: [6, 0, 16, 0.2, 25, 1, 27, 1, 36, 0.2] },
    ],
  }),
  /** A bottle to the mouth, twice; between the two he swallows. What he holds is drawn by the touchline. */
  drink: emotion({
    enter: 30, period: 150, gaze: 0, keys: [
      { t: 0, ...TRUNK },
      { t: 30, spine: 0, chest: -3, head: [-14, 0], leftArm: [4, 0, 9], leftForearm: -14, rightArm: [-46, 0, -34], rightForearm: -112 },
      { t: 62, spine: -3, chest: -6, head: [-25, 0], rightArm: [-52, 0, -38], rightForearm: -112 },
      { t: 88, spine: 1, chest: 0, head: [2, 6], leftArm: [2, 0, 10], leftForearm: -18, rightArm: [-26, 0, -14], rightForearm: -82 },
      { t: 122, spine: 1, chest: 1, head: [4, -10], rightArm: [-22, 0, -14], rightForearm: -78 },
      { t: 150, spine: 0, chest: -2, head: [-10, 0], leftArm: [4, 0, 9], leftForearm: -14, rightArm: [-46, 0, -34], rightForearm: -112 },
    ],
    // The bottle is longer than the way from the fist to the lips.
    reaches: [{ side: 'right', joint: 'head', at: [-0.05, 0.0, 0.25], hold: [12, 0, 28, 1, 66, 1, 84, 0, 130, 0, 150, 1, 180, 1] }],
  }),
  /** An arm out towards the passer, held, with two small shakes. */
  thumb: emotion({
    enter: 18, period: 44, gaze: 0.8, keys: [
      { t: 0, ...TRUNK },
      { t: 18, chest: [-2, 8], rightArm: [-84, 0, -26], rightForearm: [-14, -50] },
      { t: 28, chest: [-2, 8], rightArm: [-76, 0, -26], rightForearm: [-28, -50] },
      { t: 38, chest: [-2, 8], rightArm: [-86, 0, -26], rightForearm: [-12, -50] },
    ],
  }),
  /** Cannot believe it. */
  'hands-on-head': emotion({
    enter: 30, period: 120, gaze: 0.1, roar: 0.25, keys: [
      { t: 0, ...TRUNK, hipsAt: null, leftFootAt: null, rightFootAt: null, hips: null },
      { t: 30, hips: 0, spine: -5, chest: -8, head: -6, leftArm: [-60, 0, 90], rightArm: [-60, 0, -90], leftForearm: -90, rightForearm: -90, hipsAt: [0.03, -0.02, 0], leftFootAt: [0.15, 0, 0.02, 0, 14], rightFootAt: [-0.14, 0, -0.05, 0, -14] },
      { t: 62, hips: [0, 4], spine: 4, chest: [2, 6], head: [18, 8], hipsAt: [0.05, -0.03, 0], leftFootAt: [0.15, 0, 0.02, 0, 14], rightFootAt: [-0.14, 0.01, -0.05, 10, -14] },
      { t: 100, hips: [0, -3], spine: 8, chest: [4, -5], head: [24, -8], hipsAt: [-0.03, -0.03, 0], leftFootAt: [0.15, 0.01, 0.02, 8, 14], rightFootAt: [-0.14, 0, -0.05, 0, -14] },
    ],
    reaches: [
      { side: 'left', joint: 'head', at: [0.15, 0.17, 0.0], hold: [8, 0, 28, 1] },
      { side: 'right', joint: 'head', at: [-0.15, 0.17, 0.0], hold: [8, 0, 28, 1] },
    ],
  }),
  /** Hands on the hips, one leg out, shakes his head. */
  'hands-on-hips': emotion({
    enter: 30, period: 150, gaze: 0.35, keys: [
      { t: 0, ...TRUNK, hipsAt: null, leftFootAt: null, rightFootAt: null, hips: null },
      { t: 30, hips: [0, 0, 5], spine: [3, 0, -4], chest: [2, 0, -3], head: [16, 0], leftArm: [22, 0, 56], rightArm: [22, 0, -56], leftForearm: [-95, -40], rightForearm: [-95, 40], hipsAt: [-0.06, -0.02, 0], leftFootAt: [0.18, 0, 0.12, 0, 22], rightFootAt: [-0.12, 0, -0.03, 0, -10] },
      { t: 70, hips: [0, 2, 5], spine: [5, 0, -4], chest: [4, 0, -3], head: [24, 14], hipsAt: [-0.065, -0.025, 0] },
      { t: 100, spine: [5, 0, -4], head: [22, -12] },
      { t: 130, hips: [0, -2, 5], spine: [1, 0, -4], chest: [-2, 0, -3], head: [-6, 4], hipsAt: [-0.055, -0.015, 0] },
    ],
    reaches: [
      { side: 'left', joint: 'hips', at: [0.265, 0.125, -0.06], hold: [8, 0, 28, 1] },
      { side: 'right', joint: 'hips', at: [-0.265, 0.125, -0.06], hold: [8, 0, 28, 1] },
    ],
  }),
  /** Shoulders hanging, looks at the turf and scrapes it with a boot. */
  'head-down': emotion({
    enter: 28, period: 130, gaze: 0, keys: [
      { t: 0, ...TRUNK, hipsAt: null, leftFootAt: null, rightFootAt: null, hips: null },
      { t: 28, hips: 3, spine: 9, chest: 12, head: [32, 0], leftArm: [-14, 0, 7], rightArm: [-14, 0, -7], leftForearm: -8, rightForearm: -8, hipsAt: [0.03, -0.03, -0.02], leftFootAt: [0.12, 0, 0, 0, 10], rightFootAt: [-0.13, 0, -0.02, 0, -10] },
      { t: 62, hips: 3, spine: 10, chest: [12, 4], head: [34, 8], leftArm: [-16, 0, 7], rightArm: [-10, 0, -9], hipsAt: [0.06, -0.03, -0.01], leftFootAt: [0.12, 0, 0, 0, 10], rightFootAt: [-0.13, 0.02, -0.16, 26, -10] },
      { t: 80, rightFootAt: [-0.13, 0.015, 0.16, 6, -10], leftArm: [-8, 0, 7], rightArm: [-18, 0, -8], hipsAt: [0.06, -0.035, 0] },
      { t: 98, rightFootAt: [-0.13, 0.02, -0.02, 8, -10], chest: [13, 0], head: [34, -4], leftArm: [-14, 0, 7], rightArm: [-14, 0, -7], hipsAt: [0.05, -0.03, -0.01] },
      { t: 128, rightFootAt: [-0.13, 0, -0.02, 0, -10], chest: [14, -3], head: [30, -10], hipsAt: [0.01, -0.03, -0.02] },
    ],
  }),
  /** The beaten keeper on his knees, hands on his thighs; now and then he looks up. */
  kneel: emotion({
    enter: 48, period: 150, gaze: 0, keys: [
      { t: 0, ...TRUNK, ...LOOSE_LEGS, hipsAt: null, hips: null },
      { t: 20, hipsAt: [0, -0.24, -0.06], hips: 10, spine: 14, chest: 8, head: 20, leftThigh: [-66, 0, 5], rightThigh: [-46, 0, -5], leftShin: 104, rightShin: 108, leftFoot: 0, rightFoot: 38, leftArm: [-24, 0, 14], rightArm: [-24, 0, -14], leftForearm: -30, rightForearm: -30 },
      { t: 36, hipsAt: [0, -0.46, -0.04], hips: 6, spine: 14, chest: 10, head: 28, leftThigh: [-20, 0, 9], rightThigh: [-16, 0, -9], leftShin: 104, rightShin: 100, leftFoot: 62, rightFoot: 66, leftArm: [-26, 0, 12], rightArm: [-26, 0, -12], leftForearm: -36, rightForearm: -36 },
      { t: 48, hipsAt: [0, -0.61, -0.13], hips: 4, spine: 18, chest: 14, head: 32, leftThigh: [-57, 0, 10], rightThigh: [-57, 0, -10], leftShin: 143, rightShin: 143, leftFoot: 68, rightFoot: 68, leftArm: [-22, 0, 14], rightArm: [-22, 0, -14], leftForearm: -48, rightForearm: -48 },
      { t: 92, hipsAt: [0, -0.605, -0.13], hips: 3, spine: 22, chest: [16, 4], head: [36, 8] },
      { t: 122, hipsAt: [0, -0.61, -0.13], hips: 4, spine: 10, chest: [4, 0], head: [-10, 0] },
      { t: 160, hipsAt: [0, -0.61, -0.13], spine: 14, chest: [8, -4], head: [14, -10] },
    ],
    reaches: [
      { side: 'left', joint: 'leftThigh', at: [0.02, -0.24, 0.1], hold: [30, 0, 48, 1] },
      { side: 'right', joint: 'rightThigh', at: [-0.02, -0.24, 0.1], hold: [30, 0, 48, 1] },
    ],
  }),
  /** Arms out, palms up, to the referee: "What have I done?" */
  protest: emotion({
    enter: 18, period: 58, roar: 0.5, gaze: 0, keys: [
      { t: 0, ...TRUNK, hipsAt: null, leftFootAt: null, rightFootAt: null },
      { t: 18, spine: 7, chest: 0, head: -8, leftArm: [-38, 0, 46], rightArm: [-38, 0, -46], leftForearm: [-46, 70], rightForearm: [-46, -70], hipsAt: [0, -0.04, 0.03], leftFootAt: [0.16, 0, 0.12, 0, 12], rightFootAt: [-0.16, 0, -0.08, 8, -14] },
      { t: 30, spine: 11, chest: 3, head: -12, leftArm: [-26, 0, 34], rightArm: [-26, 0, -34], leftForearm: [-66, 70], rightForearm: [-66, -70], hipsAt: [0.01, -0.06, 0.05] },
      { t: 42, spine: 5, chest: -3, head: -10, leftArm: [-40, 0, 58], rightArm: [-40, 0, -58], leftForearm: [-34, 70], rightForearm: [-34, -70], hipsAt: [0, -0.04, 0.03] },
      { t: 58, spine: 6, chest: -1, head: [-8, 0, 8], leftArm: [-34, 0, 60], rightArm: [-34, 0, -52], leftForearm: [-38, 70], rightForearm: [-44, -70], hipsAt: [-0.01, -0.04, 0.03] },
    ],
  }),
  /** Just missed: hands to the head, bends back, then folds over his knees with a clenched fist. */
  regret: emotion({
    enter: 92, period: 110, gaze: 0, roar: 0.4, keys: [
      { t: 0, ...TRUNK, hipsAt: null, leftFootAt: null, rightFootAt: null, hips: null },
      { t: 28, hips: -3, spine: -10, chest: -12, head: -20, leftArm: [-60, 0, 90], rightArm: [-60, 0, -90], leftForearm: -90, rightForearm: -90, hipsAt: [0, -0.05, 0.05], leftFootAt: [0.15, 0, 0.08, 0, 12], rightFootAt: [-0.15, 0, -0.08, 0, -14] },
      { t: 44, hips: -3, spine: -8, chest: -11, head: -16, hipsAt: [0.02, -0.05, 0.04], leftArm: [-60, 0, 90], rightArm: [-60, 0, -90], leftForearm: -90, rightForearm: -90 },
      { t: 66, hips: 12, spine: 24, chest: 10, head: 14, hipsAt: [0, -0.14, -0.05], leftArm: [-44, 0, 14], rightArm: [-44, 0, -14], leftForearm: -30, rightForearm: -30 },
      { t: 92, hips: 2, spine: 8, chest: 6, head: [22, 6], hipsAt: [0.04, -0.03, 0], leftFootAt: [0.15, 0, 0.08, 0, 12], rightFootAt: [-0.15, 0, -0.08, 0, -14], leftArm: [-8, 0, 12], rightArm: [-10, 0, -12], leftForearm: -18, rightForearm: -22 },
      { t: 124, hips: 1, spine: 5, chest: 4, head: [16, -14], hipsAt: [-0.02, -0.02, 0] },
      { t: 160, hips: 2, spine: 7, chest: 5, head: [20, 12], hipsAt: [0.03, -0.03, 0] },
    ],
    reaches: [
      { side: 'left', joint: 'head', at: [0.15, 0.16, 0.02], hold: [6, 0, 28, 1, 46, 1, 66, 0] },
      { side: 'right', joint: 'head', at: [-0.15, 0.16, 0.02], hold: [6, 0, 28, 1, 46, 1, 66, 0] },
    ],
  }),
  /** Bent over with the hands on the knees, breathing hard. */
  tired: emotion({
    enter: 36, period: 76, gaze: 0.1, roar: 0.35, keys: [
      { t: 0, ...TRUNK, hipsAt: null, leftFootAt: null, rightFootAt: null, hips: null },
      { t: 36, hips: 32, spine: 22, chest: 10, head: -14, leftArm: [-60, 0, 10], rightArm: [-60, 0, -10], leftForearm: -14, rightForearm: -14, hipsAt: [0, -0.17, -0.16], leftFootAt: [0.2, 0, 0.02, 0, 16], rightFootAt: [-0.2, 0, -0.02, 0, -16] },
      { t: 58, hips: 30, spine: 18, chest: 4, head: -2, hipsAt: [0, -0.16, -0.155] },
      { t: 74, hips: 32, spine: 23, chest: 12, head: 6, hipsAt: [0, -0.175, -0.16] },
      { t: 94, hips: 30, spine: 18, chest: 5, head: 2, hipsAt: [0, -0.16, -0.155] },
    ],
    reaches: [
      { side: 'left', joint: 'leftShin', at: [0.03, 0.12, 0.1], hold: [12, 0, 34, 1] },
      { side: 'right', joint: 'rightShin', at: [-0.03, 0.12, 0.1], hold: [12, 0, 34, 1] },
    ],
  }),
};
