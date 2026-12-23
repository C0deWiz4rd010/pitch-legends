import type { ClipKey } from './keyed-clip';
import { Emotion, emotion, Reach } from './clips-emotion';

/**
 * What the people beside the pitch do: sit, coach, warm up, shake hands. Written like the moods (see clips-emotion), but always
 * played over a figure at rest, so every clip names hips and feet itself. A clip runs round and round from `enter` on.
 */

/** Seated: the figure stands in front of the bench, its hips are 42 cm further back on the seat. */
export const SEAT_BACK = 0.42;
const SEAT = [0, -0.35, -SEAT_BACK] as const;
const LEFT_IN = [0.14, 0, 0.0, 0, 10] as const, RIGHT_IN = [-0.14, 0, -0.03, 0, -10] as const;

/** The hands of folded arms lie on the other arm instead of sticking out beside it. */
const TUCKED = { leftHand: [50, 0, -85], rightHand: [50, 0, 85] } satisfies Partial<ClipKey>;
const HANGING = { leftHand: 0, rightHand: 0 } satisfies Partial<ClipKey>;

/** Both hands on the thighs near the knees, on the lap, or folded in front of the chest, over the given stretches. */
function hands(place: 'knees' | 'lap' | 'folded', hold: readonly number[], sides: readonly ('left' | 'right')[] = ['left', 'right']): Reach[] {
  return sides.map((side) => {
    const out = side === 'left' ? 1 : -1;
    if (place === 'folded') return { side, joint: 'chest', at: side === 'left' ? [-0.1, -0.1, 0.125] : [0.1, -0.05, 0.17], hold };
    return { side, joint: `${side}Thigh`, at: place === 'knees' ? [out * -0.02, -0.33, 0.1] : [out * -0.01, -0.2, 0.11], hold };
  });
}

const LEAN = { hipsAt: SEAT, hips: 12, spine: 22, chest: 10, head: [-24, 0], leftFootAt: [0.17, 0, -0.04, 0, 14], rightFootAt: [-0.17, 0, -0.02, 0, -14], leftArm: [-46, 0, 10], rightArm: [-46, 0, -10], leftForearm: -52, rightForearm: -52 } satisfies Partial<ClipKey>;
const BACK = { hipsAt: SEAT, hips: -7, spine: -4, chest: 2, head: [2, 0], leftFootAt: LEFT_IN, rightFootAt: RIGHT_IN, leftArm: [-14, 0, 9], rightArm: [-14, 0, -9], leftForearm: -48, rightForearm: -48 } satisfies Partial<ClipKey>;

/**
 * A quarter of a minute on the bench: elbows on the knees, back against the wall, a word with the neighbour on his left, arms
 * folded. Played mirrored he talks to the one on his right, so two neighbours with the same clock have a conversation.
 */
export const SIT: Emotion = emotion({
  enter: 0, period: 960, still: 300, gaze: 0.75, keys: [
    { t: 0, ...LEAN, ...HANGING },
    { t: 70, ...LEAN, spine: [24, 4], head: [-20, 6] },
    { t: 150, ...LEAN, hips: [13, 0, 2], spine: [20, -4], head: [-26, -6] },
    { t: 200, ...LEAN },
    { t: 236, ...BACK },
    { t: 300, ...BACK, chest: [3, 4], head: [4, 6], rightFootAt: [-0.15, 0, 0.12, 0, -14] },
    { t: 380, ...BACK, rightFootAt: [-0.15, 0, 0.12, 0, -14] },
    { t: 410, ...BACK, hips: [-3, 6], spine: [2, 10], chest: [2, 14], head: [0, 34], rightFootAt: [-0.15, 0, 0.12, 0, -14], rightArm: [-40, 0, -14], rightForearm: [-78, 30] },
    { t: 432, chest: [4, 14], head: [8, 36], rightArm: [-52, 0, -26], rightForearm: [-52, 50] },
    { t: 452, chest: [2, 14], head: [-4, 34], rightArm: [-40, 0, -14], rightForearm: [-80, 30] },
    { t: 474, chest: [5, 16], head: [9, 38, 5], rightArm: [-56, 0, -30], rightForearm: [-48, 50] },
    { t: 510, ...BACK, hips: [-4, 5], spine: [1, 8], chest: [2, 12], head: [2, 30], rightFootAt: [-0.15, 0, 0.12, 0, -14] },
    { t: 556, ...BACK, rightFootAt: [-0.15, 0, 0.12, 0, -14] },
    { t: 640, ...BACK, ...HANGING, head: [0, -8] },
    { t: 676, ...BACK, ...TUCKED, hips: -9, leftArm: [-30, 0, 14], rightArm: [-30, 0, -14], leftForearm: -95, rightForearm: -95 },
    { t: 760, ...BACK, ...TUCKED, hips: [-9, 0, 1], head: [8, 4], leftArm: [-30, 0, 14], rightArm: [-30, 0, -14], leftForearm: -95, rightForearm: -95 },
    { t: 830, ...BACK, ...TUCKED, hips: -9, leftArm: [-30, 0, 14], rightArm: [-30, 0, -14], leftForearm: -95, rightForearm: -95 },
    { t: 880, ...BACK, ...HANGING, hips: 2, spine: 8, chest: 6, head: -8 },
    { t: 930, ...LEAN },
  ],
  reaches: [
    ...hands('knees', [0, 1, 200, 1, 226, 0, 896, 0, 930, 1]),
    ...hands('lap', [206, 0, 238, 1, 640, 1, 664, 0], ['left']),
    ...hands('lap', [206, 0, 238, 1, 386, 1, 406, 0, 484, 0, 512, 1, 640, 1, 664, 0], ['right']),
    ...hands('folded', [646, 0, 678, 1, 832, 1, 862, 0]),
  ],
});

/** Seated applause. */
export const SIT_CLAP: Emotion = emotion({
  enter: 0, period: 22, roar: 0.3, gaze: 0.7, keys: [
    { t: 0, ...BACK, hips: 2, spine: 6, head: [-8, 0], leftArm: [-48, 0, 26], rightArm: [-48, 0, -26], leftForearm: -84, rightForearm: -84 },
    { t: 11, ...BACK, hips: 2, spine: 7, head: [-6, 0], leftArm: [-52, 0, 14], rightArm: [-52, 0, -14], leftForearm: -84, rightForearm: -84 },
  ],
  reaches: [
    { side: 'left', joint: 'chest', at: [0.075, 0.0, 0.36], hold: [0, 0.2, 10, 1, 12, 1, 22, 0.2] },
    { side: 'right', joint: 'chest', at: [-0.075, 0.0, 0.36], hold: [0, 0.2, 10, 1, 12, 1, 22, 0.2] },
  ],
});

/** That was close, or worse: hands to the head, back against the wall, then he folds up over his knees. */
export const SIT_DESPAIR: Emotion = emotion({
  enter: 120, period: 160, still: 60, gaze: 0, roar: 0.2, keys: [
    { t: 0, ...BACK, hips: 2, spine: 0, chest: -4, head: -8, leftArm: [-60, 0, 90], rightArm: [-60, 0, -90], leftForearm: -90, rightForearm: -90 },
    { t: 40, ...BACK, hips: -8, spine: -8, chest: -8, head: -16, leftArm: [-60, 0, 90], rightArm: [-60, 0, -90], leftForearm: -90, rightForearm: -90 },
    { t: 70, ...BACK, hips: -4, spine: -2, chest: 0, head: 2, leftArm: [-60, 0, 90], rightArm: [-60, 0, -90], leftForearm: -90, rightForearm: -90 },
    { t: 120, ...LEAN, hips: 16, spine: 26, chest: 14, head: 20 },
    { t: 190, ...LEAN, hips: 16, spine: 28, chest: 15, head: [24, 8] },
    { t: 240, ...LEAN, hips: 15, spine: 24, chest: 12, head: [4, -6] },
  ],
  reaches: [
    { side: 'left', joint: 'head', at: [0.15, 0.17, 0], hold: [0, 0.4, 16, 1, 72, 1, 96, 0] },
    { side: 'right', joint: 'head', at: [-0.15, 0.17, 0], hold: [0, 0.4, 16, 1, 72, 1, 96, 0] },
    ...hands('knees', [88, 0, 120, 1]),
  ],
});

const WIDE_LEFT = [0.17, 0, 0.03, 0, 14] as const, WIDE_RIGHT = [-0.16, 0, -0.03, 0, -14] as const;

/** Arms folded, weight now on one leg, now on the other. */
export const FOLDED: Emotion = emotion({
  enter: 0, period: 300, gaze: 0.8, keys: [
    { t: 0, hipsAt: [-0.03, -0.02, 0], leftFootAt: WIDE_LEFT, rightFootAt: WIDE_RIGHT, hips: [-3, 0, 2], spine: -4, chest: -5, head: [3, 0], ...TUCKED, leftArm: [-30, 0, 14], rightArm: [-30, 0, -14], leftForearm: -95, rightForearm: -95 },
    { t: 90, hipsAt: [-0.035, -0.022, 0], hips: [-3, 2, 2], chest: [-6, 3], head: [5, 4] },
    { t: 150, hipsAt: [0.04, -0.022, 0], hips: [-2, 0, -2], spine: -3, chest: [-4, 0], head: [6, 0] },
    { t: 240, hipsAt: [0.04, -0.02, 0], hips: [-3, -2, -2], chest: [-6, -3], head: [0, -5] },
  ],
  reaches: hands('folded', [0, 1]),
});

/** Points where he wants them and shouts it: a step forward, the arm out, twice. */
export const POINT: Emotion = emotion({
  enter: 0, period: 110, still: 22, roar: 0.9, gaze: 0.2, keys: [
    { t: 0, hipsAt: [0, -0.03, 0.02], leftFootAt: [0.15, 0, 0.16, 0, 6], rightFootAt: [-0.15, 0, -0.12, 6, -14], hips: 2, spine: 3, chest: [0, 8], head: [-6, -4], leftArm: [6, 0, 22], leftForearm: -46, rightArm: [-62, 0, -26], rightForearm: -66 },
    { t: 20, hipsAt: [0, -0.05, 0.07], hips: 4, spine: 7, chest: [-2, 20], head: [-10, -16], rightArm: [-94, 0, -14], rightForearm: -6 },
    { t: 44, hipsAt: [0, -0.05, 0.06], hips: 4, spine: 6, chest: [-2, 18], head: [-9, -14], rightArm: [-90, 0, -18], rightForearm: -8 },
    { t: 60, hipsAt: [0, -0.03, 0.03], hips: 2, spine: 4, chest: [0, 10], head: [-6, -6], rightArm: [-70, 0, -24], rightForearm: -58 },
    { t: 78, hipsAt: [0, -0.05, 0.07], hips: 4, spine: 7, chest: [-2, 20], head: [-12, -18], rightArm: [-97, 0, -10], rightForearm: -5 },
    { t: 94, hipsAt: [0, -0.04, 0.05], hips: 3, spine: 5, chest: [-1, 14], head: [-8, -10], rightArm: [-84, 0, -20], rightForearm: -28 },
  ],
});

/** Both palms: push up, push up; then calm down. */
export const INSTRUCT: Emotion = emotion({
  enter: 0, period: 168, still: 14, roar: 0.6, gaze: 0.5, keys: [
    { t: 0, hipsAt: [0, -0.03, 0], leftFootAt: WIDE_LEFT, rightFootAt: WIDE_RIGHT, hips: 2, spine: 4, chest: 0, head: -6, leftArm: [-34, 0, 24], rightArm: [-34, 0, -24], leftForearm: -84, rightForearm: -84 },
    { t: 14, hipsAt: [0, -0.04, 0.04], spine: 8, chest: 2, leftArm: [-78, 0, 16], rightArm: [-78, 0, -16], leftForearm: -16, rightForearm: -16 },
    { t: 30, hipsAt: [0, -0.03, 0.01], spine: 4, leftArm: [-36, 0, 24], rightArm: [-36, 0, -24], leftForearm: -82, rightForearm: -82 },
    { t: 44, hipsAt: [0, -0.04, 0.04], spine: 8, leftArm: [-80, 0, 16], rightArm: [-80, 0, -16], leftForearm: -14, rightForearm: -14 },
    { t: 66, hipsAt: [0, -0.03, 0.01], spine: 3, chest: -2, head: [-4, 8], leftArm: [-58, 0, 24], rightArm: [-58, 0, -24], leftForearm: -36, rightForearm: -36 },
    { t: 82, spine: 5, leftArm: [-38, 0, 26], rightArm: [-38, 0, -26], leftForearm: -40, rightForearm: -40 },
    { t: 98, spine: 3, head: [-4, -8], leftArm: [-58, 0, 24], rightArm: [-58, 0, -24], leftForearm: -36, rightForearm: -36 },
    { t: 114, spine: 5, leftArm: [-38, 0, 26], rightArm: [-38, 0, -26], leftForearm: -40, rightForearm: -40 },
    { t: 138, hipsAt: [0, -0.02, 0], spine: 1, head: 0, leftArm: [-18, 0, 20], rightArm: [-18, 0, -20], leftForearm: -60, rightForearm: -60 },
  ],
});

/** Knees up on the spot, quick on the toes. */
export const KNEE_LIFTS: Emotion = emotion({
  enter: 0, period: 32, gaze: 0.2, keys: [
    { t: 0, hipsAt: [-0.02, 0.0, 0], leftFootAt: [0.11, 0.4, 0.14, 24], rightFootAt: [-0.09, 0.015, 0, 12], hips: [-2, -8], spine: 3, chest: [2, 12], head: -4, leftArm: [28, 0, 12], rightArm: [-52, 0, -10], leftForearm: -86, rightForearm: -94 },
    { t: 8, hipsAt: [0, 0.035, 0], leftFootAt: [0.11, 0.16, 0.07, 30], rightFootAt: [-0.11, 0.1, 0.0, 34], hips: -2, spine: 3, chest: 2, leftArm: [-12, 0, 12], rightArm: [-12, 0, -12], leftForearm: -88, rightForearm: -88 },
    { t: 16, hipsAt: [0.02, 0.0, 0], leftFootAt: [0.09, 0.015, 0, 12], rightFootAt: [-0.11, 0.4, 0.14, 24], hips: [-2, 8], spine: 3, chest: [2, -12], head: -4, leftArm: [-52, 0, 10], rightArm: [28, 0, -12], leftForearm: -94, rightForearm: -86 },
    { t: 24, hipsAt: [0, 0.035, 0], leftFootAt: [0.11, 0.1, 0.0, 34], rightFootAt: [-0.11, 0.16, 0.07, 30], hips: -2, spine: 3, chest: 2, leftArm: [-12, 0, 12], rightArm: [-12, 0, -12], leftForearm: -88, rightForearm: -88 },
  ],
});

/** Jumping jacks. */
export const JACKS: Emotion = emotion({
  enter: 0, period: 48, gaze: 0.2, keys: [
    { t: 0, hipsAt: [0, -0.07, 0], leftFootAt: [0.09, 0, 0, 0, 6], rightFootAt: [-0.09, 0, 0, 0, -6], spine: 4, head: -4, leftArm: [-4, 0, 12], rightArm: [-4, 0, -12], leftForearm: -16, rightForearm: -16 },
    { t: 12, hipsAt: [0, 0.09, 0], leftFootAt: [0.2, 0.11, 0, 30, 6], rightFootAt: [-0.2, 0.11, 0, 30, -6], spine: 0, leftArm: [0, 0, 94], rightArm: [0, 0, -94], leftForearm: -10, rightForearm: -10 },
    { t: 24, hipsAt: [0, -0.1, 0], leftFootAt: [0.34, 0, 0, 0, 12], rightFootAt: [-0.34, 0, 0, 0, -12], spine: 3, leftArm: [-8, 0, 158], rightArm: [-8, 0, -158], leftForearm: -16, rightForearm: -16 },
    { t: 36, hipsAt: [0, 0.07, 0], leftFootAt: [0.2, 0.1, 0, 30, 6], rightFootAt: [-0.2, 0.1, 0, 30, -6], spine: 0, leftArm: [0, 0, 84], rightArm: [0, 0, -84], leftForearm: -10, rightForearm: -10 },
  ],
});

/** Deep onto one leg with the other one long, hands on the bent knee; then the other side. */
export const SIDE_LUNGE: Emotion = emotion({
  enter: 0, period: 300, gaze: 0.3, keys: [
    { t: 0, hipsAt: [-0.22, -0.3, -0.12], leftFootAt: [0.52, 0, 0.02, 0, 16], rightFootAt: [-0.32, 0, 0, 0, -22], hips: [18, 0, 4], spine: [14, -6], chest: 4, head: [-22, 6], leftArm: [-46, 0, 0], rightArm: [-46, 0, -8], leftForearm: -34, rightForearm: -34 },
    { t: 60, hipsAt: [-0.23, -0.33, -0.12] },
    { t: 120, hipsAt: [-0.22, -0.3, -0.12], leftFootAt: [0.52, 0, 0.02, 0, 16], rightFootAt: [-0.32, 0, 0, 0, -22], hips: [18, 0, 4], spine: [14, -6] },
    { t: 150, hipsAt: [0, -0.24, -0.06], leftFootAt: [0.42, 0, 0.01, 0, 19], rightFootAt: [-0.42, 0, 0.01, 0, -19], hips: [14, 0, 0], spine: [14, 0], head: [-16, 0] },
    { t: 180, hipsAt: [0.22, -0.3, -0.12], leftFootAt: [0.32, 0, 0, 0, 22], rightFootAt: [-0.52, 0, 0.02, 0, -16], hips: [18, 0, -4], spine: [14, 6], head: [-22, -6], leftArm: [-46, 0, 8], rightArm: [-46, 0, 0] },
    { t: 230, hipsAt: [0.23, -0.33, -0.12] },
    { t: 272, hipsAt: [0.22, -0.3, -0.12], leftFootAt: [0.32, 0, 0, 0, 22], rightFootAt: [-0.52, 0, 0.02, 0, -16], hips: [18, 0, -4], spine: [14, 6] },
  ],
  reaches: [
    { side: 'right', joint: 'rightThigh', at: [0, -0.36, 0.09], hold: [0, 1, 124, 1, 146, 0, 280, 0, 298, 1] },
    { side: 'left', joint: 'leftThigh', at: [0, -0.36, 0.09], hold: [154, 0, 178, 1, 270, 1, 292, 0] },
  ],
});

/** On one leg, the heel of the other one pulled up behind him, an arm out for balance. */
export const QUAD_STRETCH: Emotion = emotion({
  enter: 0, period: 140, gaze: 0.4, keys: [
    { t: 0, hipsAt: [0.09, -0.02, 0], leftFootAt: [0.08, 0, 0.0, 0, 4], hips: [6, 0, -2], spine: 2, chest: 0, head: 0, rightThigh: [4, 0, -4], rightShin: 128, rightFoot: 34, rightArm: [34, 0, -10], rightForearm: -16, leftArm: [-8, 0, 58], leftForearm: -22 },
    { t: 46, hipsAt: [0.1, -0.025, 0.01], hips: [5, 0, -3], rightThigh: [7, 0, -4], leftArm: [-14, 0, 68], leftForearm: -16 },
    { t: 96, hipsAt: [0.08, -0.022, -0.01], hips: [7, 0, -1], rightThigh: [5, 0, -4], leftArm: [-4, 0, 52], leftForearm: -26 },
  ],
  reaches: [{ side: 'right', joint: 'rightFoot', at: [-0.03, 0.02, 0.05], hold: [0, 1] }],
});

/** Legs apart, down to one boot, to the other one, and up again. */
export const TOE_TOUCH: Emotion = emotion({
  enter: 0, period: 260, gaze: 0, keys: [
    { t: 0, hipsAt: [0, -0.05, 0], leftFootAt: [0.34, 0, 0, 0, 14], rightFootAt: [-0.34, 0, 0, 0, -14], hips: 0, spine: -6, chest: -6, head: -4, leftArm: [22, 0, 58], rightArm: [22, 0, -58], leftForearm: [-95, -40], rightForearm: [-95, 40] },
    { t: 50, hipsAt: [-0.06, -0.09, -0.2], hips: [62, 14], spine: [26, 10], chest: [12, 6], head: 10, leftArm: [-104, 0, 10], rightArm: [-104, 0, -10], leftForearm: -6, rightForearm: -6 },
    { t: 96, hipsAt: [-0.06, -0.09, -0.2], hips: [65, 14], spine: [28, 10], chest: [13, 6], head: 12 },
    { t: 140, hipsAt: [0.06, -0.09, -0.2], hips: [62, -14], spine: [26, -10], chest: [12, -6], head: 10, leftArm: [-104, 0, 10], rightArm: [-104, 0, -10] },
    { t: 186, hipsAt: [0.06, -0.09, -0.2], hips: [65, -14], spine: [28, -10], chest: [13, -6], head: 12, leftArm: [-104, 0, 10], rightArm: [-104, 0, -10], leftForearm: -6, rightForearm: -6 },
    { t: 228, hipsAt: [0, -0.05, -0.02], leftFootAt: [0.34, 0, 0, 0, 14], rightFootAt: [-0.34, 0, 0, 0, -14], hips: 4, spine: 2, chest: 0, head: 4, leftArm: [6, 0, 40], rightArm: [6, 0, -40], leftForearm: -70, rightForearm: -70 },
  ],
});
export const STRETCHES: readonly Emotion[] = [SIDE_LUNGE, QUAD_STRETCH, TOE_TOUCH];

/** The substitute at the line, about to come on: shakes out his arms and hops from foot to foot. */
export const READY: Emotion = emotion({
  enter: 0, period: 52, gaze: 0.3, keys: [
    { t: 0, hipsAt: [-0.04, -0.03, 0], leftFootAt: [0.13, 0.05, 0.02, 22, 8], rightFootAt: [-0.12, 0, 0, 0, -8], hips: [2, 0, 2], spine: 3, chest: [0, 4], head: -2, leftArm: [-10, 0, 14], rightArm: [-16, 0, -14], leftForearm: -36, rightForearm: -52 },
    { t: 13, hipsAt: [0, 0.03, 0], leftFootAt: [0.13, 0.05, 0.02, 26, 8], rightFootAt: [-0.12, 0.05, 0, 26, -8], chest: 0, leftArm: [-14, 0, 20], rightArm: [-14, 0, -20], leftForearm: -30, rightForearm: -30 },
    { t: 26, hipsAt: [0.04, -0.03, 0], leftFootAt: [0.13, 0, 0.02, 0, 8], rightFootAt: [-0.12, 0.05, 0, 22, -8], hips: [2, 0, -2], chest: [0, -4], leftArm: [-16, 0, 14], rightArm: [-10, 0, -14], leftForearm: -52, rightForearm: -36 },
    { t: 39, hipsAt: [0, 0.03, 0], leftFootAt: [0.13, 0.05, 0.02, 26, 8], rightFootAt: [-0.12, 0.05, 0, 26, -8], chest: 0, leftArm: [-14, 0, 20], rightArm: [-14, 0, -20], leftForearm: -30, rightForearm: -30 },
  ],
});

/** Hand to hand: the right one swings out and is taken; where to is told by the touchline. The other hand pats the shoulder. */
export const CLASP: Emotion = emotion({
  enter: 22, period: 60, still: 22, roar: 0.3, gaze: 0, keys: [
    { t: 0, hipsAt: [0, -0.02, 0], leftFootAt: [0.13, 0, -0.05, 0, 10], rightFootAt: [-0.13, 0, 0.12, 0, -8], hips: 0, spine: 0, chest: [0, -10], head: 0, leftArm: [-6, 0, 12], leftForearm: -30, rightArm: [-30, 0, -44], rightForearm: -70 },
    { t: 22, hipsAt: [0, -0.03, 0.05], leftFootAt: [0.13, 0, -0.05, 6, 10], rightFootAt: [-0.13, 0, 0.12, 0, -8], hips: 3, spine: 6, chest: [2, 10], head: [2, 0], leftArm: [-26, 0, 20], leftForearm: -60, rightArm: [-62, 0, -6], rightForearm: -44 },
    { t: 40, hipsAt: [0, -0.03, 0.06], hips: 4, spine: 7, chest: [2, 12], head: [8, 0] },
    { t: 58, hipsAt: [0, -0.03, 0.05], hips: 3, spine: 6, chest: [2, 9], head: [-2, 0] },
  ],
});

/** In each other's arms: the head beside the other one's, a small sway. Arms and hands are led to him (see greeting-pose). */
export const HUG: Emotion = emotion({
  enter: 22, period: 70, still: 22, roar: 0.2, gaze: 0, keys: [
    { t: 0, hipsAt: [0, -0.02, 0], leftFootAt: [0.12, 0, 0.05, 0, 8], rightFootAt: [-0.12, 0, -0.08, 0, -12], hips: 0, spine: 2, chest: 0, head: 0, leftArm: [-34, 0, 44], leftForearm: -50, rightArm: [-60, 0, -44], rightForearm: -50, leftHand: 0, rightHand: 0 },
    { t: 22, hipsAt: [0.02, -0.03, 0.02], leftFootAt: [0.12, 0, 0.05, 0, 8], rightFootAt: [-0.12, 0, -0.08, 6, -12], hips: [1, 0, -2], spine: [3, 0, -4], chest: [2, 0, -3], head: [9, -8, 2], leftArm: [-62, 0, 16], leftForearm: -40, rightArm: [-88, 0, -12], rightForearm: -36 },
    { t: 58, hipsAt: [0.03, -0.035, 0.025], hips: [2, 0, -2], spine: [4, 0, -5], chest: [2, 0, -4], head: [12, -10, 1] },
  ],
});

export const SEATED: ReadonlySet<Emotion> = new Set([SIT, SIT_CLAP, SIT_DESPAIR]);
/** These say everything about the whole body: no gait is needed underneath while he stands. */
export const STANDS_ALONE: ReadonlySet<Emotion> = new Set([...SEATED, FOLDED, POINT, INSTRUCT, KNEE_LIFTS, JACKS, ...STRETCHES, READY, CLASP, HUG]);
