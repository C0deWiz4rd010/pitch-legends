import { Curve, curve } from './body-ground';
import { ClipKey, ClipPose, compileClip, KeyedClip } from './keyed-clip';

/**
 * Key poses for tackles, falls and injuries (area S1), authored for the right foot or a fall to the right.
 * Angles in degrees, metres of a man of 1.82 m; the axes are explained at the top of keyed-clip.ts.
 */

/** Every joint back to whatever the gait underneath does. */
export const RELEASED: ClipPose = { spine: null, chest: null, head: null, leftThigh: null, leftShin: null, leftFoot: null, rightThigh: null, rightShin: null, rightFoot: null,
  leftArm: null, leftForearm: null, rightArm: null, rightForearm: null, leftHand: null, rightHand: null };

/** The leg that wins the ball is aimed at it by the pose code; the clip brings the body behind it. */
export const STANDING_TACKLE = compileClip({ contact: 4, length: 20, keys: [
  { t: 0, hips: null, hipsAt: null, ...RELEASED },
  { windup: 0.45, hips: [4, -10], hipsAt: [0.01, -0.05, 0.03], spine: 8, chest: [4, -14], rightThigh: [14, -10, -4], rightShin: 62, rightFoot: 12, leftArm: [-20, 0, 30], leftForearm: -45, rightArm: [22, 0, -34], rightForearm: -40, head: 12 },
  { windup: 1, hips: [-6, 14, -3], hipsAt: [0.03, -0.12, 0.10], spine: [-4, 6], chest: [2, 14, -4], rightThigh: [-52, -12, -4], rightShin: 18, rightFoot: [-14, -24], leftArm: [-42, 0, 62], leftForearm: -28, rightArm: [38, 0, -66], rightForearm: -22, head: 20 },
  { follow: 0.3, hips: [0, 18, -3], hipsAt: [0.03, -0.13, 0.12], spine: [6, 6], chest: [6, 16, -4], rightThigh: [-50, -10, -4], rightShin: 22, rightFoot: [-6, -20], leftArm: [-30, 0, 66], leftForearm: -24, rightArm: [30, 0, -70], rightForearm: -26, head: 18 },
  { follow: 0.62, hips: [6, 6], hipsAt: [0.01, -0.07, 0.06], spine: 12, chest: [6, 4], rightThigh: [-26, -4], rightShin: 30, rightFoot: 0, leftArm: [-10, 0, 34], leftForearm: -40, rightArm: [6, 0, -38], rightForearm: -44, head: 8 },
  { follow: 1, hips: null, hipsAt: null, ...RELEASED },
] });

/**
 * Down on the left hip with the left leg folded under him, right boot through the ball, one hand on the turf behind; the way he
 * still has is used to come up over the folded leg.
 */
export const SLIDE = compileClip({ contact: 7, length: 38, keys: [
  { t: 0, hips: null, hipsAt: null, ...RELEASED },
  { t: 3, hips: [-12, 0, -10], hipsAt: [0.02, -0.24, 0.02], spine: 12, chest: [4, -8], head: 12, rightThigh: [-52, -4], rightShin: 46, rightFoot: -5, leftThigh: [-14, 8, 8], leftShin: 82, leftFoot: 30, leftArm: [14, 0, 48], leftForearm: -30, rightArm: [-24, 0, -62], rightForearm: -35 },
  { t: 7, hips: [-32, 6, -26], hipsAt: [0.05, -0.56, 0.06], spine: [16, 0, 8], chest: [6, 8, 8], head: [14, 0, 6], rightThigh: [-41, -10, 15], rightShin: 15, rightFoot: -8, leftThigh: [-6, 19, 51], leftShin: 112, leftFoot: [50, -29, 27], leftArm: [44, 0, 58], leftForearm: -20, rightArm: [-46, 0, -88], rightForearm: -22 },
  { t: 12, hips: [-50, 8, -34], hipsAt: [0.06, -0.77, 0.10], spine: [28, 0, 12], chest: [10, 8, 10], head: [18, 0, 8], rightThigh: [-43, -9, 19], rightShin: 8, rightFoot: 4, leftThigh: [-28, 80, 56], leftShin: 146, leftFoot: [45, -9, 10], leftArm: [58, 0, 52], leftForearm: -34, rightArm: [-34, 0, -76], rightForearm: -34 },
  { t: 19, rightFootAt: null, hips: [-46, 8, -32], hipsAt: [0.06, -0.77, 0.10], spine: [30, 0, 12], chest: [12, 6, 8], head: [10, 0, 6], rightThigh: [-52, -12, 15], rightShin: 22, rightFoot: 4, leftThigh: [-31, 80, 54], leftShin: 146, leftFoot: [45, -9, 10], leftArm: [54, 0, 48], leftForearm: -30, rightArm: [-26, 0, -56], rightForearm: -44 },
  { t: 24, hips: [-14, 6, -20], hipsAt: [0.05, -0.64, 0.14], spine: [30, 0, 8], chest: [14, 0, 4], head: [-6, 0, 4], rightFootAt: [-0.12, 0, 0.52, -4], leftThigh: [-32, 32, 49], leftShin: 137, leftFoot: [66, -2, 17], leftArm: [40, 0, 40], leftForearm: -12, rightArm: [-52, 0, -36], rightForearm: -50 },
  { t: 28, hips: [18, 0, -6], hipsAt: [0.03, -0.42, 0.20], spine: [24, 0, 2], chest: 12, head: -16, rightFootAt: [-0.12, 0, 0.40], leftThigh: [-14, 2, 4], leftShin: 98, leftFoot: 24, leftArm: [6, 0, 30], leftForearm: -30, rightArm: [-44, 0, -20], rightForearm: -62 },
  { t: 33, hips: [20, 0, 0], hipsAt: [0, -0.17, 0.14], spine: 18, chest: 6, head: -10, rightFootAt: [-0.11, 0.01, 0.20, 4], leftThigh: [6, 0, 2], leftShin: 58, leftFoot: 20, leftArm: [-22, 0, 20], leftForearm: -56, rightArm: [16, 0, -20], rightForearm: -50 },
  { t: 38, hips: null, hipsAt: null, rightFootAt: null, ...RELEASED },
] });

/** On hands and knees (trunk tipped about 72 degrees), then one foot in front, the hand on that knee, and up. */
export const ALL_FOURS: ClipPose = { spine: 6, chest: 4, head: -22, leftThigh: [-72, 0, 4], leftShin: 92, leftFoot: 34, rightThigh: [-80, 0, -4], rightShin: 92, rightFoot: 34,
  leftArm: [-76, 0, 8], leftForearm: -26, rightArm: [-72, 0, -8], rightForearm: -30 };
export const FOOT_FORWARD: ClipPose = { spine: 16, chest: 6, head: -26, leftThigh: [-46, 0, 4], leftShin: 94, leftFoot: 26, rightThigh: [-134, 0, -6], rightShin: 112, rightFoot: -30,
  leftArm: [-62, 0, 12], leftForearm: -20, rightArm: [-58, 0, -14], rightForearm: -52 };
export const HALF_KNEEL: ClipPose = { spine: 18, chest: 8, head: -18, leftThigh: [-16, 0, 4], leftShin: 92, leftFoot: 22, rightThigh: [-108, 0, -4], rightShin: 88, rightFoot: -2,
  leftArm: [-6, 0, 18], leftForearm: -30, rightArm: [-52, 0, -8], rightForearm: -46 };
export const RISING: ClipPose = { spine: 24, chest: 8, head: -14, leftThigh: [-6, 0, 3], leftShin: 58, leftFoot: 14, rightThigh: [-70, 0, -3], rightShin: 62, rightFoot: -8,
  leftArm: [-14, 0, 20], leftForearm: -40, rightArm: [-34, 0, -14], rightForearm: -48 };

/** How a body goes over (see tipHips): all over ticks. `swing` and `turn` are shares of the direction he falls in, `spin` extra degrees. */
export interface Tumble {
  limbs: KeyedClip;
  /** Degrees from upright. */
  tip: Curve;
  /** Height of the hips over the turf in metres and how far they are from the standing place, in the direction of the fall. */
  height: Curve;
  shift: Curve;
  /** Share of the fall's direction the head still points to, and share of the turn that keeps his front ahead. */
  swing: Curve;
  turn: Curve;
  /** Extra roll about his own length, degrees, to the side he falls to. */
  spin?: Curve;
  /** Share by which the turf pulls the body down, so that a lying man does not float. */
  rest: Curve;
}

const ON_THE_BELLY: ClipPose = { spine: -8, chest: -6, head: [-18, 28], leftThigh: [-3, 0, 8], leftShin: 10, leftFoot: 70, rightThigh: [-6, 0, -12], rightShin: 18, rightFoot: 64,
  leftArm: [-114, 0, 24], leftForearm: -84, rightArm: [-104, 0, -28], rightForearm: -96 };
const forwardLimbs = (rolls: boolean) => compileClip({ length: 66, keys: [
  { t: 0, ...RELEASED },
  // A last step that comes too late, the arms already on their way.
  { t: 4, spine: 14, chest: 6, head: -10, leftThigh: [10, 0, 4], leftShin: 26, leftFoot: 24, rightThigh: [-34, 0, -4], rightShin: 52, rightFoot: 6, leftArm: [-46, 0, 34], leftForearm: -36, rightArm: [-28, 0, -44], rightForearm: -40 },
  { t: 9, spine: 6, chest: 2, head: -30, leftThigh: [-2, 0, 6], leftShin: 34, leftFoot: 36, rightThigh: [-22, 0, -6], rightShin: 60, rightFoot: 26, leftArm: [-92, 0, 22], leftForearm: -18, rightArm: [-86, 0, -24], rightForearm: -22 },
  { t: 13, spine: -8, chest: -6, head: -38, leftThigh: [4, 0, 8], leftShin: 52, leftFoot: 44, rightThigh: [-2, 0, -10], rightShin: 66, rightFoot: 40, leftArm: [-98, 0, 26], leftForearm: -66, rightArm: [-94, 0, -26], rightForearm: -74 },
  { t: 18, ...ON_THE_BELLY },
  ...((rolls ? [
    { t: 23, spine: 8, chest: 6, head: 14, leftThigh: [-14, 0, 4], leftShin: 26, leftFoot: 34, rightThigh: [-10, 0, -4], rightShin: 24, rightFoot: 34, leftArm: [-56, 0, 6], leftForearm: -112, rightArm: [-56, 0, -6], rightForearm: -116 },
    { t: 32, spine: 12, chest: 8, head: 12, leftThigh: [-26, 0, 6], leftShin: 40, leftFoot: 26, rightThigh: [-34, 0, -6], rightShin: 52, rightFoot: 26, leftArm: [-52, 0, 10], leftForearm: -104, rightArm: [-52, 0, -10], rightForearm: -104 },
  ] : [
    { t: 28, ...ON_THE_BELLY, head: [-8, 34], rightShin: 14, leftShin: 7 },
    // Hands under the shoulders, he looks up.
    { t: 33, spine: -10, chest: -8, head: -26, leftThigh: [-12, 0, 8], leftShin: 34, leftFoot: 44, rightThigh: [-34, 0, -14], rightShin: 62, rightFoot: 40, leftArm: [-84, 0, 26], leftForearm: -92, rightArm: [-84, 0, -26], rightForearm: -92 },
  ]) as ClipKey[]),
  { t: 40, ...ALL_FOURS },
  { t: 45, ...FOOT_FORWARD },
  { t: 51, ...HALF_KNEEL },
  { t: 58, ...RISING },
  { t: 66, ...RELEASED },
] });

const forward = (rolls: boolean): Tumble => ({
  limbs: forwardLimbs(rolls),
  tip: curve([0, 0], [4, 18], [9, 58], [13, 84], [17, 92], [rolls ? 33 : 30, 90], [40, 72], [45, 58], [51, 22], [58, 16], [66, 0]),
  height: curve([0, 0.93], [4, 0.85], [9, 0.56], [13, 0.22], [17, 0.15], [rolls ? 33 : 30, 0.15], [40, 0.47], [45, 0.50], [51, 0.51], [58, 0.74], [66, 0.93]),
  shift: curve([0, 0], [4, 0.10], [9, 0.36], [13, 0.54], [18, 0.62], [rolls ? 33 : 30, 0.62], [40, 0.36], [51, 0.14], [66, 0]),
  swing: curve([0, 1], [30, 1], [44, 0]),
  turn: curve([0, 1], [5, 0.9], [13, 0]),
  spin: rolls ? curve([15, 0], [19, 70], [24, 180], [29, 280], [35, 360]) : undefined,
  rest: curve([10, 0], [16, 1], [32, 1], [40, 0.6], [51, 0.3], [56, 0]),
});

const ON_THE_SIDE: ClipPose = { spine: [16, 0, -6], chest: [8, 0, -4], head: [10, 0, -14], leftThigh: [-52, 0, -18], leftShin: 70, leftFoot: 22, rightThigh: [-28, 0, -2], rightShin: 46, rightFoot: 26,
  leftArm: [-58, 0, -38], leftForearm: -50, rightArm: [-104, 0, -34], rightForearm: -52 };
const sidewaysLimbs = (rolls: boolean) => compileClip({ length: 66, keys: [
  { t: 0, ...RELEASED },
  // The knee on that side gives way, the other leg flies out, the far arm goes up.
  { t: 4, spine: [8, 0, -10], chest: [4, 0, -8], head: [0, 0, -12], leftThigh: [-8, 0, 20], leftShin: 24, leftFoot: 14, rightThigh: [-28, 0, -6], rightShin: 54, rightFoot: 0, leftArm: [-18, 0, 74], leftForearm: -24, rightArm: [-10, 0, -40], rightForearm: -36 },
  { t: 9, spine: [10, 0, -4], chest: [6, 0, -4], head: [4, 0, -20], leftThigh: [-22, 0, 30], leftShin: 30, leftFoot: 20, rightThigh: [-34, 0, -6], rightShin: 58, rightFoot: 14, leftArm: [-34, 0, 86], leftForearm: -30, rightArm: [-34, 0, -78], rightForearm: -34 },
  { t: 14, spine: [12, 0, 4], chest: [6, 0, 4], head: [6, 0, -26], leftThigh: [-40, 0, 16], leftShin: 52, leftFoot: 24, rightThigh: [-30, 0, -4], rightShin: 50, rightFoot: 24, leftArm: [-54, 0, 34], leftForearm: -40, rightArm: [-92, 0, -58], rightForearm: -46 },
  { t: 19, ...ON_THE_SIDE },
  ...((rolls ? [
    { t: 23, spine: 12, chest: 8, head: 16, leftThigh: [-22, 0, 4], leftShin: 34, leftFoot: 30, rightThigh: [-18, 0, -4], rightShin: 32, rightFoot: 30, leftArm: [-58, 0, -6], leftForearm: -108, rightArm: [-60, 0, 6], rightForearm: -112 },
    { t: 31, spine: 12, chest: 8, head: 10, leftThigh: [-30, 0, 6], leftShin: 48, leftFoot: 26, rightThigh: [-36, 0, -6], rightShin: 56, rightFoot: 26, leftArm: [-58, 0, 8], leftForearm: -100, rightArm: [-58, 0, -8], rightForearm: -100 },
  ] : [
    { t: 27, ...ON_THE_SIDE, head: [4, 0, -6], leftThigh: [-60, 0, -18], leftShin: 82 },
    // The upper hand pushes, the knees come up under him.
    { t: 33, spine: [14, -8, 0], chest: [4, -10], head: -14, leftThigh: [-82, 0, 2], leftShin: 96, leftFoot: 28, rightThigh: [-56, 0, -2], rightShin: 84, rightFoot: 30, leftArm: [-84, 0, 6], leftForearm: -44, rightArm: [-78, 0, -22], rightForearm: -76 },
  ]) as ClipKey[]),
  { t: 40, ...ALL_FOURS },
  { t: 45, ...FOOT_FORWARD },
  { t: 51, ...HALF_KNEEL },
  { t: 58, ...RISING },
  { t: 66, ...RELEASED },
] });

const sideways = (rolls: boolean): Tumble => ({
  limbs: sidewaysLimbs(rolls),
  tip: curve([0, 0], [4, 14], [9, 48], [14, 82], [18, 90], [rolls ? 33 : 27, 90], [40, 72], [45, 58], [51, 22], [58, 16], [66, 0]),
  height: curve([0, 0.93], [4, 0.83], [9, 0.50], [14, 0.20], [18, 0.17], [27, 0.17], [33, rolls ? 0.17 : 0.28], [40, 0.47], [45, 0.50], [51, 0.51], [58, 0.74], [66, 0.93]),
  shift: curve([0, 0], [4, 0.10], [9, 0.32], [14, 0.46], [19, 0.50], [27, rolls ? 0.68 : 0.50], [40, rolls ? 0.50 : 0.34], [51, 0.16], [66, 0]),
  swing: rolls ? curve([0, 1], [17, 1], [30, 0.35], [42, 0]) : curve([0, 1], [26, 1], [36, 0.4], [44, 0]),
  turn: rolls ? curve([0, 1], [16, 1], [35, 0]) : curve([0, 1], [26, 1], [36, 0]),
  spin: rolls ? curve([16, 0], [20, 60], [35, 360]) : undefined,
  rest: curve([10, 0], [16, 1], [30, 1], [40, 0.6], [51, 0.3], [56, 0]),
});

/** Sitting, and up over the left knee with the right foot planted: also the way up of an injured man. */
const SITTING: ClipPose = { spine: 26, chest: 12, head: -4, leftThigh: [-74, 0, 12], leftShin: 62, leftFoot: 6, rightThigh: [-84, 0, -8], rightShin: 78, rightFoot: 4,
  leftArm: [48, 0, 26], leftForearm: -8, rightArm: [40, 0, -34], rightForearm: -12 };
const LEG_UNDER: ClipPose = { spine: [30, 0, 6], chest: 14, head: -16, leftThigh: [-72, 14, 30], leftShin: 122, leftFoot: 30, rightThigh: [-104, 0, -6], rightShin: 104, rightFoot: 2,
  leftArm: [12, 0, 32], leftForearm: -12, rightArm: [-54, 0, -14], rightForearm: -36 };
const backwardLimbs = compileClip({ length: 66, keys: [
  { t: 0, ...RELEASED },
  // Two short steps back that do not catch him, the arms row.
  { t: 4, spine: 10, chest: 6, head: 6, leftThigh: [-20, 0, 6], leftShin: 40, leftFoot: 0, rightThigh: [-44, 0, -6], rightShin: 34, rightFoot: -12, leftArm: [-64, 0, 36], leftForearm: -30, rightArm: [-50, 0, -48], rightForearm: -34 },
  { t: 8, spine: 20, chest: 8, head: 16, leftThigh: [-62, 0, 8], leftShin: 58, leftFoot: -8, rightThigh: [-72, 0, -10], rightShin: 46, rightFoot: -14, leftArm: [-12, 0, 48], leftForearm: -24, rightArm: [8, 0, -56], rightForearm: -22 },
  { t: 12, spine: 26, chest: 10, head: 24, leftThigh: [-86, 0, 12], leftShin: 52, leftFoot: -6, rightThigh: [-92, 0, -14], rightShin: 36, rightFoot: -8, leftArm: [46, 0, 40], leftForearm: -18, rightArm: [50, 0, -44], rightForearm: -16 },
  { t: 18, spine: 14, chest: 6, head: 22, leftThigh: [-72, 0, 12], leftShin: 56, leftFoot: 6, rightThigh: [-84, 0, -14], rightShin: 48, rightFoot: 2, leftArm: [22, 0, 62], leftForearm: -30, rightArm: [18, 0, -66], rightForearm: -34 },
  { t: 25, spine: 6, chest: 2, head: 8, leftThigh: [-40, 0, 10], leftShin: 78, leftFoot: 10, rightThigh: [-48, 0, -10], rightShin: 88, rightFoot: 10, leftArm: [8, 0, 52], leftForearm: -36, rightArm: [6, 0, -58], rightForearm: -52 },
  { t: 31, spine: 14, chest: 8, head: 18, leftThigh: [-46, 0, 10], leftShin: 82, leftFoot: 10, rightThigh: [-54, 0, -10], rightShin: 90, rightFoot: 10, leftArm: [26, 0, 40], leftForearm: -26, rightArm: [14, 0, -46], rightForearm: -40 },
  { t: 39, ...SITTING },
  { t: 46, ...LEG_UNDER },
  { t: 52, ...HALF_KNEEL, leftArm: [8, 0, 26] },
  { t: 59, ...RISING },
  { t: 66, ...RELEASED },
] });

export const FALLS: Record<'forward' | 'sideways' | 'backward', readonly Tumble[]> = {
  forward: [forward(false), forward(true)],
  sideways: [sideways(false), sideways(true)],
  // Backwards a negative tip leans him forward again: he comes up through a crouch without turning round.
  backward: [{
    limbs: backwardLimbs,
    tip: curve([0, 0], [4, 10], [8, 24], [12, 42], [17, 82], [22, 92], [28, 88], [33, 72], [39, 34], [46, 2], [52, -22], [59, -16], [66, 0]),
    height: curve([0, 0.93], [4, 0.78], [8, 0.46], [12, 0.17], [17, 0.14], [34, 0.14], [40, 0.14], [46, 0.26], [52, 0.51], [59, 0.74], [66, 0.93]),
    shift: curve([0, 0], [4, 0.12], [8, 0.27], [12, 0.38], [18, 0.44], [38, 0.42], [46, 0.26], [54, 0.08], [66, 0]),
    swing: curve([0, 1], [1, 1]), turn: curve([0, 1], [1, 1]),
    rest: curve([9, 0], [13, 1], [42, 1], [52, 0.3], [56, 0]),
  }],
};

/** Hurt right leg: down on the left side, knee drawn up and held, over onto the seat, up over the good left leg. 150 ticks. */
const HOLDING: ClipPose = { spine: 34, chest: 16, head: [26, 0, -6], leftThigh: [-46, 0, 4], leftShin: 58, leftFoot: 20, rightThigh: [-104, 0, 0], rightShin: 98, rightFoot: 16 };
export const INJURED: Tumble = {
  limbs: compileClip({ length: 150, keys: [
    { t: 0, ...RELEASED },
    // The leg gives way at once.
    { t: 6, spine: 20, chest: 8, head: 16, leftThigh: [-38, 0, 8], leftShin: 60, leftFoot: 0, rightThigh: [-42, 0, -2], rightShin: 74, rightFoot: 24, leftArm: [-8, 0, 52], leftForearm: -24, rightArm: [-34, 0, -20], rightForearm: -40 },
    { t: 14, spine: 24, chest: 10, head: 20, leftThigh: [-50, 0, 8], leftShin: 70, leftFoot: 16, rightThigh: [-70, 0, -2], rightShin: 84, rightFoot: 22, leftArm: [-20, 0, 88], leftForearm: -36, rightArm: [-52, 0, -4], rightForearm: -40 },
    { t: 24, ...HOLDING }, { t: 40, ...HOLDING, spine: 42, head: [34, 0, -8], rightThigh: [-112, 0, 0], leftThigh: [-58, 0, 4], leftShin: 74 },
    { t: 56, ...HOLDING, spine: 28, head: [6, 0, -4], rightThigh: [-98, 0, 0], leftThigh: [-36, 0, 4], leftShin: 40 }, { t: 70, ...HOLDING },
    // Sitting, the leg still in both hands, a look round for help.
    { t: 88, spine: 34, chest: 14, head: 20, leftThigh: [-78, 0, 16], leftShin: 60, leftFoot: 0, rightThigh: [-96, 0, 0], rightShin: 92, rightFoot: 4 },
    { t: 100, spine: 28, chest: 10, head: [-8, 24], leftThigh: [-80, 0, 16], leftShin: 72, leftFoot: 0, rightThigh: [-90, 0, 0], rightShin: 78, rightFoot: 4, leftArm: null, leftForearm: null, rightArm: null, rightForearm: null },
    { t: 114, spine: [32, 0, -6], chest: 14, head: -8, leftThigh: [-106, 0, 8], leftShin: 108, leftFoot: 2, rightThigh: [-74, -10, -22], rightShin: 108, rightFoot: 30, leftArm: [-56, 0, 12], leftForearm: -36, rightArm: [8, 0, -32], rightForearm: -12 },
    { t: 126, spine: 26, chest: 10, head: -4, leftThigh: [-88, 0, 4], leftShin: 74, leftFoot: 4, rightThigh: [-18, 0, -4], rightShin: 92, rightFoot: 22, leftArm: [-50, 0, 8], leftForearm: -48, rightArm: [-10, 0, -20], rightForearm: -30 },
    { t: 138, spine: 30, chest: 10, head: 6, leftThigh: [-46, 0, 3], leftShin: 40, leftFoot: -4, rightThigh: [-22, 0, -5], rightShin: 60, rightFoot: 16, leftArm: [-34, 0, 10], leftForearm: -36, rightArm: [-26, 0, -10], rightForearm: -34 },
    { t: 150, ...RELEASED },
  ] }),
  tip: curve([0, 0], [6, 14], [14, 72], [20, 88], [68, 88], [80, 48], [90, 22], [102, 26], [114, 0], [126, -20], [138, -14], [150, 0]),
  height: curve([0, 0.93], [6, 0.68], [14, 0.24], [20, 0.17], [104, 0.15], [114, 0.26], [126, 0.51], [138, 0.78], [150, 0.93]),
  shift: curve([0, 0], [6, 0.12], [14, 0.34], [22, 0.40], [104, 0.38], [126, 0.12], [150, 0]),
  swing: curve([0, 1], [1, 1]), turn: curve([0, 1], [1, 1]),
  rest: curve([10, 0], [18, 1], [106, 1], [126, 0.3], [134, 0]),
};
/** Direction of an injured man's fall in degrees while he lies, and once he sits: from the good side round to his back. */
export const INJURED_TOWARDS = curve([0, 100], [66, 100], [88, 180]);
