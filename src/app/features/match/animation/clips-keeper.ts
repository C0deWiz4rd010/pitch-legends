import { curve } from './body-ground';
import { ALL_FOURS, FOOT_FORWARD, HALF_KNEEL, RELEASED, RISING } from './clips-contact';
import { compileClip } from './keyed-clip';

/** Key poses of the goalkeeper (area S2), authored for the right hand or a dive to the right. */

/**
 * How the body goes towards a ball at arm's length. The time of this clip is no time but the height of the ball in centimetres:
 * a deep lunge for one on the turf, a step for one at the chest, up on the toes for one overhead. The hands are aimed by the pose code.
 */
export const REACH = compileClip({ length: 260, keys: [
  { t: 10, hips: [56, 0, 0], hipsAt: [0, -0.45, 0.48], spine: 18, chest: 6, head: -44, rightFootAt: [-0.17, 0, 0.74], leftFootAt: [0.15, 0.05, -0.20, 52], leftArm: [-110, 0, 10], leftForearm: -12, rightArm: [-110, 0, -10], rightForearm: -12 },
  { t: 65, hips: [36, 0, 0], hipsAt: [0, -0.29, 0.38], spine: 16, chest: 6, head: -30, rightFootAt: [-0.17, 0, 0.56], leftFootAt: [0.15, 0.04, -0.20, 44], leftArm: [-100, 0, 10], leftForearm: -16, rightArm: [-100, 0, -10], rightForearm: -16 },
  { t: 130, hips: [14, 0, 0], hipsAt: [0, -0.12, 0.24], spine: 10, chest: 4, head: -8, rightFootAt: [-0.16, 0, 0.38], leftFootAt: [0.15, 0.03, -0.14, 32], leftArm: [-92, 0, 10], leftForearm: -24, rightArm: [-92, 0, -10], rightForearm: -24 },
  { t: 190, hips: [6, 0, 0], hipsAt: [0, -0.02, 0.12], spine: -2, chest: -4, head: -20, rightFootAt: [-0.14, 0, 0.22], leftFootAt: [0.14, 0.04, -0.10, 38], leftArm: [-140, 0, 10], leftForearm: -18, rightArm: [-140, 0, -10], rightForearm: -18 },
  { t: 245, hips: [2, 0, 0], hipsAt: [0, 0.04, 0.06], spine: -8, chest: -6, head: -30, rightFootAt: [-0.13, 0.05, 0.12, 42], leftFootAt: [0.13, 0.06, -0.06, 48], leftArm: [-168, 0, 8], leftForearm: -8, rightArm: [-168, 0, -8], rightForearm: -8 },
] });

/**
 * The same for a ball that comes right to him, up to a metre away: he stays over his boots, takes it before chest or belly with
 * bent elbows, and goes down in the knees for a low one. Time is the height of the ball in centimetres again.
 */
export const GATHER = compileClip({ length: 260, keys: [
  { t: 10, hips: [44, 0, 0], hipsAt: [0, -0.40, -0.20], spine: 40, chest: 14, head: -34, rightFootAt: [-0.17, 0, 0.10, 0, -10], leftFootAt: [0.17, 0.01, -0.06, 14, 10], leftArm: [-86, 0, 6], leftForearm: -14, rightArm: [-86, 0, -6], rightForearm: -14 },
  { t: 60, hips: [34, 0, 0], hipsAt: [0, -0.29, -0.20], spine: 32, chest: 12, head: -22, rightFootAt: [-0.17, 0, 0.10, 0, -10], leftFootAt: [0.17, 0, -0.06, 6, 10], leftArm: [-66, 0, 8], leftForearm: -32, rightArm: [-66, 0, -8], rightForearm: -32 },
  { t: 110, hips: [10, 0, 0], hipsAt: [0, -0.10, -0.10], spine: 18, chest: 8, head: -4, rightFootAt: [-0.16, 0, 0.10, 0, -10], leftFootAt: [0.16, 0, -0.06, 4, 10], leftArm: [-40, 0, 14], leftForearm: -74, rightArm: [-40, 0, -14], rightForearm: -74 },
  { t: 150, hips: [0, 0, 0], hipsAt: [0, -0.05, -0.06], spine: 4, chest: 2, head: 2, rightFootAt: [-0.15, 0, 0.10, 0, -10], leftFootAt: [0.15, 0, -0.06, 4, 10], leftArm: [-72, 0, 16], leftForearm: -78, rightArm: [-72, 0, -16], rightForearm: -78 },
  { t: 190, hips: [-2, 0, 0], hipsAt: [0, -0.02, 0], spine: -4, chest: -4, head: -16, rightFootAt: [-0.14, 0, 0.10, 0, -10], leftFootAt: [0.14, 0.03, -0.06, 30, 10], leftArm: [-128, 0, 12], leftForearm: -44, rightArm: [-128, 0, -12], rightForearm: -44 },
  { t: 245, hips: [0, 0, 0], hipsAt: [0, 0.04, 0.02], spine: -8, chest: -6, head: -30, rightFootAt: [-0.13, 0.05, 0.08, 42], leftFootAt: [0.13, 0.06, -0.06, 48], leftArm: [-168, 0, 8], leftForearm: -10, rightArm: [-168, 0, -8], rightForearm: -10 },
] });

/** In the air for a punch: heels up behind him, back arched, then the landing gives in the knees. Ticks from take-off, 24 long. */
export const LEAP = compileClip({ length: 24, keys: [
  { t: 0, leftThigh: null, leftShin: null, leftFoot: null, rightThigh: null, rightShin: null, rightFoot: null, spine: null },
  { t: 6, spine: -10, leftThigh: [4, 0, 4], leftShin: 42, leftFoot: 38, rightThigh: [-46, 0, -4], rightShin: 78, rightFoot: 24 },
  { t: 14, spine: 12, leftThigh: [-2, 0, 5], leftShin: 34, leftFoot: 30, rightThigh: [-34, 0, -5], rightShin: 52, rightFoot: 14 },
  { t: 24, leftThigh: null, leftShin: null, leftFoot: null, rightThigh: null, rightShin: null, rightFoot: null, spine: null },
] });

/** Down on both knees over the ball, back round, head tucked, then up over one foot. The hands stay at the ball. */
export const SMOTHER = compileClip({ length: 40, keys: [
  { t: 0, ...RELEASED, hips: null, hipsAt: null },
  { t: 5, hips: [38, 0, 0], hipsAt: [0, -0.46, 0.04], spine: 34, chest: 12, head: -20, leftThigh: [-62, 0, 10], leftShin: 104, leftFoot: 36, rightThigh: [-78, 0, -10], rightShin: 118, rightFoot: 30 },
  { t: 11, hips: [16, 0, 0], hipsAt: [0, -0.60, -0.36], spine: 50, chest: 18, head: 8, leftThigh: [-66, 0, 12], leftShin: 140, leftFoot: 36, rightThigh: [-70, 0, -12], rightShin: 142, rightFoot: 36 },
  { t: 18, hips: [18, 0, 0], hipsAt: [0, -0.61, -0.37], spine: 54, chest: 22, head: 4, leftThigh: [-68, 0, 12], leftShin: 142, leftFoot: 36, rightThigh: [-72, 0, -12], rightShin: 143, rightFoot: 36 },
  { t: 25, hips: [16, 0, 0], hipsAt: [0, -0.60, -0.35], spine: 50, chest: 18, head: -14, leftThigh: [-66, 0, 12], leftShin: 140, leftFoot: 36, rightThigh: [-70, 0, -12], rightShin: 142, rightFoot: 36 },
  { t: 31, hips: [22, 0, 0], hipsAt: [0, -0.42, -0.22], ...HALF_KNEEL, spine: 42, chest: 14, head: -20, leftArm: null, leftForearm: null, rightArm: null, rightForearm: null },
  { t: 36, hips: [16, 0, 0], hipsAt: [0, -0.20, -0.12], ...RISING, spine: 36, leftArm: null, leftForearm: null, rightArm: null, rightForearm: null },
  { t: 40, ...RELEASED, hips: null, hipsAt: null },
] });

/**
 * One on one. What he shows before he goes, as long as the simulation lets him show it: for a leap at the feet he coils over his boots with
 * both arms drawn out and back, to make himself wide he steps apart with the hands out low and then drops into the block, one knee in,
 * the other leg out, arms spread. The boots have clips of their own, they are put down after the gait has had its say.
 */
export const SHOW_TICKS = 24, WIDE_TICKS = 18;
export const COIL = {
  limbs: compileClip({ length: SHOW_TICKS, keys: [
    { t: 0, hips: [12, 0, 0], hipsAt: [0, -0.16, 0], spine: 16, chest: 6, leftArm: [-22, 0, 34], leftForearm: -46, rightArm: [-22, 0, -34], rightForearm: -46 },
    { t: 9, hips: [26, 0, 0], hipsAt: [0, -0.33, -0.02], spine: 24, chest: 8, leftArm: [14, 0, 66], leftForearm: -24, rightArm: [14, 0, -66], rightForearm: -24 },
    { t: 19, hips: [32, 0, 0], hipsAt: [0, -0.39, -0.02], spine: 28, chest: 8, leftArm: [30, 0, 62], leftForearm: -18, rightArm: [30, 0, -62], rightForearm: -18 },
    { t: SHOW_TICKS, hips: [38, 0, 0], hipsAt: [0, -0.34, 0.10], spine: 22, chest: 4, leftArm: [-30, 0, 48], leftForearm: -26, rightArm: [-30, 0, -48], rightForearm: -26 },
  ] }),
  boots: compileClip({ length: SHOW_TICKS, keys: [
    { t: 0, leftFootAt: [0.20, 0, 0.02, 0, 8], rightFootAt: [-0.20, 0, 0.02, 0, -8] },
    { t: 9, leftFootAt: [0.25, 0, 0.08, 0, 12], rightFootAt: [-0.25, 0, -0.06, 8, -12] },
    { t: SHOW_TICKS, leftFootAt: [0.25, 0, 0.10, 0, 12], rightFootAt: [-0.24, 0.05, -0.16, 40, -12] },
  ] }),
};
export const BLOCK = {
  limbs: compileClip({ length: 30, keys: [
    { t: 0, hips: [8, 0, 0], hipsAt: [0, -0.14, 0], spine: 12, chest: 4, leftArm: [-26, 0, 34], leftForearm: -34, rightArm: [-26, 0, -34], rightForearm: -34 },
    { t: 10, hips: [14, 0, 0], hipsAt: [0, -0.28, 0], spine: 14, chest: 4, leftArm: [-30, 0, 56], leftForearm: -14, rightArm: [-30, 0, -56], rightForearm: -14, leftHand: [-10, 0, 0], rightHand: [-10, 0, 0] },
    { t: WIDE_TICKS, hips: [12, 0, 0], hipsAt: [0, -0.36, 0], spine: 12, chest: 2, leftArm: [-28, 0, 66], leftForearm: -10, rightArm: [-28, 0, -66], rightForearm: -10, leftHand: [-10, 0, 0], rightHand: [-10, 0, 0] },
    { t: 25, hips: [6, 0, 4], hipsAt: [-0.05, -0.52, 0.02], spine: 10, chest: 0, leftArm: [-22, 0, 72], leftForearm: -6, rightArm: [-22, 0, -72], rightForearm: -6, leftHand: [-10, 0, 0], rightHand: [-10, 0, 0] },
  ] }),
  boots: compileClip({ length: 30, keys: [
    { t: 0, leftFootAt: [0.20, 0, 0.02, 0, 10], rightFootAt: [-0.20, 0, 0.02, 0, -10] },
    { t: 10, leftFootAt: [0.32, 0, 0.04, 0, 16], rightFootAt: [-0.30, 0, 0.02, 0, -16] },
    { t: WIDE_TICKS, leftFootAt: [0.38, 0, 0.05, 0, 20], rightFootAt: [-0.33, 0.01, -0.02, 10, -20] },
    { t: 25, leftFootAt: [0.60, 0, 0.08, 0, 30], rightFootAt: [-0.34, 0.07, -0.30, 62, -36] },
  ] }),
};

/** From the chest over the shoulder: a step with the other foot, the trunk turns through, the arm points after the ball and falls across. */
export const THROW_OVERARM = compileClip({ length: 27, keys: [
  { t: 0, hips: [0, -16], hipsAt: [0, -0.05, 0], spine: [2, -10], chest: [0, -24], head: [0, 26], leftFootAt: [0.15, 0.03, 0.16], rightFootAt: [-0.15, 0, -0.04, 0, -20], leftArm: [-66, 0, 16], leftForearm: -50, rightArm: [-96, 0, -34], rightForearm: -84 },
  { t: 4, hips: [4, 2], hipsAt: [0.01, -0.09, 0.12], spine: [8, 2], chest: [2, 6], head: [-6, -4], leftFootAt: [0.15, 0, 0.40], rightFootAt: [-0.15, 0.02, -0.08, 24, -10], leftArm: [-58, 0, 30], leftForearm: -40, rightArm: [-148, 0, -26], rightForearm: -34 },
  { t: 8, hips: [8, 16], hipsAt: [0.02, -0.11, 0.22], spine: [16, 10], chest: [8, 20], head: [-14, -18], leftFootAt: [0.15, 0, 0.40], rightFootAt: [-0.14, 0.04, -0.10, 46], leftArm: [18, 0, 34], leftForearm: -62, rightArm: [-98, 0, 6], rightForearm: -6 },
  { t: 14, hips: [10, 20], hipsAt: [0.02, -0.11, 0.24], spine: [20, 12], chest: [10, 20], head: [-20, -18], leftFootAt: [0.15, 0, 0.40], rightFootAt: [-0.12, 0.08, 0.02, 40], leftArm: [30, 0, 30], leftForearm: -58, rightArm: [-40, 0, 26], rightForearm: -22 },
  { t: 20, hips: [4, 6], hipsAt: [0.01, -0.07, 0.12], spine: [14, 4], chest: [6, 6], head: [-10, -4], leftFootAt: [0.15, 0, 0.24], rightFootAt: [-0.15, 0.03, 0.10, 12], leftArm: [2, 0, 26], leftForearm: -56, rightArm: [-24, 0, -4], rightForearm: -46 },
  { t: 27, ...RELEASED, hips: null, hipsAt: null, leftFootAt: null, rightFootAt: null },
] });

/** Underarm: down into a long step, the arm swings through beside the knee and points after the ball. */
export const THROW_UNDERARM = compileClip({ length: 27, keys: [
  { t: 0, hips: [10, -10], hipsAt: [0, -0.10, 0.02], spine: [12, -6], chest: [4, -12], head: [-6, 14], leftFootAt: [0.15, 0.03, 0.20], rightFootAt: [-0.15, 0, -0.06, 0, -20], leftArm: [-60, 0, 18], leftForearm: -46, rightArm: [-52, 0, -14], rightForearm: -44 },
  { t: 4, hips: [24, -6], hipsAt: [0.01, -0.24, 0.18], spine: [20, -4], chest: [8, -8], head: [-26, 10], leftFootAt: [0.15, 0, 0.54], rightFootAt: [-0.14, 0.04, -0.16, 46], leftArm: [-48, 0, 34], leftForearm: -36, rightArm: [-34, 0, -10], rightForearm: -8 },
  { t: 9, hips: [28, 10], hipsAt: [0.02, -0.30, 0.26], spine: [20, 8], chest: [8, 14], head: [-34, -12], leftFootAt: [0.15, 0, 0.54], rightFootAt: [-0.14, 0.05, -0.18, 54], leftArm: [22, 0, 36], leftForearm: -40, rightArm: [-108, 0, 4], rightForearm: -8 },
  { t: 14, hips: [24, 12], hipsAt: [0.02, -0.26, 0.26], spine: [18, 8], chest: [8, 14], head: [-34, -12], leftFootAt: [0.15, 0, 0.54], rightFootAt: [-0.14, 0.05, -0.10, 50], leftArm: [24, 0, 32], leftForearm: -44, rightArm: [-134, 0, 8], rightForearm: -18 },
  { t: 21, hips: [10, 4], hipsAt: [0.01, -0.12, 0.14], spine: [14, 2], chest: [6, 4], head: [-14, -2], leftFootAt: [0.15, 0, 0.30], rightFootAt: [-0.15, 0.03, 0.08, 14], leftArm: [0, 0, 26], leftForearm: -54, rightArm: [-52, 0, -10], rightForearm: -46 },
  { t: 27, ...RELEASED, hips: null, hipsAt: null, leftFootAt: null, rightFootAt: null },
] });

/** The ball leaves the hands and the boot at once: the leg whips through and carries him up onto the toes of the other foot. */
export const PUNT = compileClip({ length: 29, keys: [
  { t: 0, hips: [-6, -14], hipsAt: [0, -0.06, 0], spine: [10, 4], chest: [4, 14], head: 22, leftFootAt: [0.11, 0, 0.06], rightThigh: [-50, 0, -4], rightShin: 44, rightFoot: 34, leftArm: [-52, 0, 34], leftForearm: -34, rightArm: [-26, 0, -34], rightForearm: -34 },
  { t: 1.5, hips: [-10, 4], hipsAt: [0, -0.03, 0.04], spine: [6, 2], chest: [2, 4], head: 20, leftFootAt: [0.11, 0, 0.06], rightThigh: [-72, 4, -2], rightShin: 22, rightFoot: 40, leftArm: [-64, 0, 62], leftForearm: -20, rightArm: [8, 0, -52], rightForearm: -24 },
  { t: 6, hips: [-20, 14], hipsAt: [0, 0.05, 0.10], spine: [8, 6], chest: [2, 12], head: -4, leftFootAt: [0.11, 0.08, 0.06, 40], rightThigh: [-106, 6, 8], rightShin: 6, rightFoot: 34, leftArm: [-78, 0, 50], leftForearm: -16, rightArm: [40, 0, -58], rightForearm: -18 },
  { t: 13, hips: [-10, 12], hipsAt: [0, -0.01, 0.14], spine: [12, 6], chest: [4, 10], head: -10, leftFootAt: [0.11, 0.01, 0.06, 6], rightThigh: [-66, 4, 4], rightShin: 30, rightFoot: 12, leftArm: [-40, 0, 44], leftForearm: -26, rightArm: [24, 0, -46], rightForearm: -30 },
  { t: 20, hips: [2, 4], hipsAt: [0, -0.07, 0.16], spine: 14, chest: 6, head: -8, leftFootAt: [0.12, 0.02, 0.0, 22], rightThigh: [-28, 0, -3], rightShin: 30, rightFoot: -4, leftArm: [-20, 0, 30], leftForearm: -44, rightArm: [-10, 0, -32], rightForearm: -44 },
  { t: 29, ...RELEASED, hips: null, hipsAt: null, leftFootAt: null },
] });

/**
 * Dive to the right: the near knee loads, the leg pushes him off, he hangs in the air at full length with the upper knee drawn up,
 * lands on his side, rolls onto hands and knees and comes up. Height, distance and hands follow the ball (keeper-pose.ts).
 */
const OVERHEAD = { leftArm: [-168, 0, 10], leftForearm: -10, rightArm: [-172, 0, -8], rightForearm: -8 } as const;
export const DIVE_TICKS = 66;
export const DIVE = {
  limbs: compileClip({ length: DIVE_TICKS, keys: [
    { t: 0, ...RELEASED },
    { t: 4, spine: [18, 0, 12], chest: [6, -6, 6], head: [-10, -12], leftThigh: [-24, 0, 20], leftShin: 40, leftFoot: 14, rightThigh: [-56, 0, -10], rightShin: 76, rightFoot: -8, leftArm: [-34, 0, 26], leftForearm: -58, rightArm: [-26, 0, -34], rightForearm: -56 },
    { t: 9, spine: [4, 0, 8], chest: [0, 0, 6], head: [-14, 0, -12], leftThigh: [-66, 0, 4], leftShin: 78, leftFoot: 24, rightThigh: [-6, 0, -4], rightShin: 16, rightFoot: 48, leftArm: [-120, 0, 14], leftForearm: -30, rightArm: [-116, 0, -30], rightForearm: -28 },
    { t: 14, spine: [-6, 0, 4], chest: [-6, 0, 4], head: [-20, 0, -10], leftThigh: [-52, 0, 6], leftShin: 74, leftFoot: 34, rightThigh: [8, 0, 0], rightShin: 14, rightFoot: 46, ...OVERHEAD },
    { t: 22, spine: [-6, 0, 2], chest: [-6, 0, 2], head: [-20, 0, -10], leftThigh: [-40, 0, 4], leftShin: 60, leftFoot: 34, rightThigh: [4, 0, 0], rightShin: 22, rightFoot: 42, ...OVERHEAD },
    // The side gives when it meets the turf, the arms go on.
    { t: 31, spine: [12, 0, -4], chest: [6, 0, -4], head: [-4, 0, -16], leftThigh: [-46, 0, -10], leftShin: 66, leftFoot: 28, rightThigh: [-22, 0, -2], rightShin: 42, rightFoot: 32, leftArm: [-112, 0, 10], leftForearm: -64, rightArm: [-140, 0, -10], rightForearm: -80 },
    { t: 38, spine: [14, -6, 0], chest: [6, -6], head: -8, leftThigh: [-72, 0, 0], leftShin: 90, leftFoot: 30, rightThigh: [-48, 0, -4], rightShin: 74, rightFoot: 32, leftArm: [-66, 0, 30], leftForearm: -112, rightArm: [-60, 0, -52], rightForearm: -138 },
    { t: 44, ...ALL_FOURS }, { t: 48, ...FOOT_FORWARD }, { t: 53, ...HALF_KNEEL }, { t: 59, ...RISING }, { t: DIVE_TICKS, ...RELEASED },
  ] }),
  /** Degrees; a high ball is met half upright, the body comes over on the way down. */
  tip: curve([0, 0], [4, 20], [9, 56], [14, 78], [22, 84], [30, 90], [36, 90], [44, 72], [48, 58], [53, 22], [59, 16], [66, 6]),
  up: curve([44, 0.17], [45, 0.48], [53, 0.51], [59, 0.74], [66, 0.84]),
  swing: curve([0, 1], [33, 1], [40, 0.5], [47, 0]),
  turn: curve([0, 1], [32, 1], [41, 0]),
  /** Share of the way from his standing place to the place under the ball. */
  go: curve([0, 0], [4, 0.12], [13, 1], [32, 1], [44, 0.62], [53, 0.26], [66, 0]),
  rest: curve([22, 0], [31, 1], [35, 0.1], [44, 0.4], [53, 0.3], [58, 0]),
};
/** Forward, over the lunge, for a ball that comes straight at him along the turf. */
export const DIVE_FORWARD = {
  limbs: compileClip({ length: DIVE_TICKS, keys: [
    { t: 0, ...RELEASED },
    { t: 5, spine: 4, chest: -2, head: -40, leftThigh: [2, 0, 6], leftShin: 26, leftFoot: 40, rightThigh: [-34, 0, -6], rightShin: 56, rightFoot: 20, leftArm: [-142, 0, 12], leftForearm: -14, rightArm: [-142, 0, -12], rightForearm: -14 },
    { t: 11, spine: -8, chest: -8, head: -40, leftThigh: [2, 0, 8], leftShin: 34, leftFoot: 58, rightThigh: [-4, 0, -8], rightShin: 44, rightFoot: 52, leftArm: [-158, 0, 14], leftForearm: -14, rightArm: [-158, 0, -14], rightForearm: -14 },
    { t: 19, spine: -6, chest: -6, head: -30, leftThigh: [-2, 0, 8], leftShin: 12, leftFoot: 68, rightThigh: [-5, 0, -10], rightShin: 16, rightFoot: 64, leftArm: [-156, 0, 18], leftForearm: -24, rightArm: [-156, 0, -18], rightForearm: -24 },
    { t: 27, spine: -10, chest: -8, head: -30, leftThigh: [-10, 0, 8], leftShin: 30, leftFoot: 48, rightThigh: [-32, 0, -14], rightShin: 60, rightFoot: 40, leftArm: [-86, 0, 26], leftForearm: -92, rightArm: [-86, 0, -26], rightForearm: -92 },
    { t: 35, ...ALL_FOURS }, { t: 41, ...FOOT_FORWARD }, { t: 47, ...HALF_KNEEL }, { t: 55, ...RISING }, { t: DIVE_TICKS, ...RELEASED },
  ] }),
  tip: curve([0, 46], [5, 74], [11, 90], [26, 90], [35, 72], [41, 58], [47, 22], [55, 16], [66, 6]),
  height: curve([0, 0.52], [5, 0.38], [11, 0.17], [26, 0.15], [35, 0.47], [41, 0.50], [47, 0.51], [55, 0.74], [66, 0.84]),
  shift: curve([0, 0.42], [5, 0.56], [11, 0.66], [26, 0.66], [35, 0.42], [47, 0.18], [66, 0]),
  rest: curve([6, 0], [12, 1], [26, 1], [35, 0.6], [47, 0.3], [53, 0]),
};
