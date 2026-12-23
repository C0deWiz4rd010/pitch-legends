import { compileClip, jointMask } from './keyed-clip';

/**
 * Trunk and arms over the running legs, which foot-planner puts on the turf. Loops of a gait run over one cycle: at 0 the left
 * foot lands, at half the length the right one. The pump of a run forwards comes from the baked clips.
 */

/** Everything but the head, which watches the ball. */
export const TRUNK = jointMask({ spine: 1, chest: 1, leftArm: 1, leftForearm: 1, leftHand: 1, rightArm: 1, rightForearm: 1, rightHand: 1 });
export const ARMS = jointMask({ leftArm: 1, leftForearm: 1, leftHand: 1, rightArm: 1, rightForearm: 1, rightHand: 1 });

/** Moving to the side: low, arms away from the body for balance, opening as the feet part and closing as they meet. */
export const SIDESTEP = compileClip({ length: 24, loop: true, keys: [
  { t: 0, spine: 15, chest: [2, 4], leftArm: [-22, 0, 40], leftForearm: -62, rightArm: [-26, 0, -34], rightForearm: -70 },
  { t: 8, spine: 18, chest: [2, -3], leftArm: [-30, 0, 26], leftForearm: -78, rightArm: [-20, 0, -28], rightForearm: -80 },
  { t: 16, spine: 14, chest: [2, -2], leftArm: [-26, 0, 34], leftForearm: -70, rightArm: [-24, 0, -42], rightForearm: -60 },
] });

/** Backwards: chest over the knees so that he does not sit down, short quick arms. */
export const BACKPEDAL = compileClip({ length: 24, loop: true, keys: [
  { t: 0, spine: 17, chest: [3, -8], leftArm: [-34, 0, 22], leftForearm: -84, rightArm: [16, 0, -24], rightForearm: -72 },
  { t: 12, spine: 17, chest: [3, 8], leftArm: [16, 0, 24], leftForearm: -72, rightArm: [-34, 0, -22], rightForearm: -84 },
] });

/** Facing an opponent: sunk in, side-on, hands low and ready. */
export const JOCKEY = compileClip({ length: 24, loop: true, keys: [
  { t: 0, spine: 23, chest: [0, 5], leftArm: [-24, 0, 44], leftForearm: -48, rightArm: [-14, 0, -38], rightForearm: -56 },
  { t: 12, spine: 25, chest: [0, -4], leftArm: [-16, 0, 38], leftForearm: -56, rightArm: [-24, 0, -46], rightForearm: -46 },
] });

/** The brake is on: arms out and back against the fall forwards. */
export const BRAKE = compileClip({ length: 1, keys: [{ t: 0, leftArm: [14, 0, 52], leftForearm: -46, rightArm: [14, 0, -52], rightForearm: -46 }] });

/** A cut to his left (mirrored to the right): the outer arm swings across, the inner one goes out as a rudder. */
export const CUT = compileClip({ length: 1, keys: [{ t: 0, chest: [4, 14], leftArm: [18, 0, 46], leftForearm: -58, rightArm: [-48, 0, -34], rightForearm: -72 }] });

/** Standing still for a while. Each plays once over the baked breathing: in, held, out. */
export const HANDS_ON_HIPS = compileClip({ length: 300, keys: [
  { t: 0, spine: 0, leftArm: [10, 0, 14], leftForearm: -20, rightArm: [10, 0, -14], rightForearm: -20 },
  { t: 36, spine: [-2, 0, 2], chest: [-3, 0], leftHandAt: [0.205, 1.0, -0.01], rightHandAt: [-0.205, 1.0, -0.01] },
  { t: 150, spine: [-1, 0, -2], chest: [-3, 6], leftHandAt: [0.205, 1.0, -0.01], rightHandAt: [-0.205, 1.0, -0.01] },
  { t: 262, spine: [-2, 0, 1], chest: [-3, -4], leftHandAt: [0.205, 1.0, -0.01], rightHandAt: [-0.205, 1.0, -0.01] },
  { t: 300, spine: 0, leftArm: [10, 0, 14], leftForearm: -20, rightArm: [10, 0, -14], rightForearm: -20, leftHandAt: null, rightHandAt: null },
] });

/** Out of breath, hands on the knees. */
export const HANDS_ON_KNEES = compileClip({ length: 300, keys: [
  { t: 0, spine: 4, chest: 0, hipsAt: [0, 0, 0], leftHandAt: null, rightHandAt: null },
  { t: 44, spine: 44, chest: 16, hipsAt: [0, -0.13, -0.12], leftHandAt: [0.17, 0.62, 0.2], rightHandAt: [-0.17, 0.62, 0.2] },
  { t: 110, spine: 40, chest: 13, hipsAt: [0, -0.12, -0.12], leftHandAt: [0.17, 0.62, 0.2], rightHandAt: [-0.17, 0.62, 0.2] },
  { t: 180, spine: 45, chest: 17, hipsAt: [0, -0.13, -0.12], leftHandAt: [0.17, 0.62, 0.2], rightHandAt: [-0.17, 0.62, 0.2] },
  { t: 250, spine: 41, chest: 14, hipsAt: [0, -0.12, -0.12], leftHandAt: [0.17, 0.62, 0.2], rightHandAt: [-0.17, 0.62, 0.2] },
  { t: 300, spine: 4, chest: 0, hipsAt: [0, 0, 0], leftHandAt: null, rightHandAt: null },
] });

/** Shakes the arms out and rolls the shoulders. */
export const LOOSEN = compileClip({ length: 200, keys: [
  { t: 0, chest: 0, leftArm: [2, 0, 8], leftForearm: -12, rightArm: [2, 0, -8], rightForearm: -12 },
  { t: 24, chest: [-4, 8], leftArm: [16, 0, 24], leftForearm: -16, rightArm: [-12, 0, -16], rightForearm: -30 },
  { t: 44, chest: [2, -8], leftArm: [-14, 0, 14], leftForearm: -34, rightArm: [16, 0, -26], rightForearm: -14 },
  { t: 64, chest: [-4, 8], leftArm: [16, 0, 26], leftForearm: -14, rightArm: [-12, 0, -14], rightForearm: -32 },
  { t: 88, chest: [2, -5], leftArm: [-6, 0, 12], leftForearm: -26, rightArm: [10, 0, -20], rightForearm: -16 },
  { t: 128, chest: [-6, 0], leftArm: [14, 0, 16], leftForearm: -10, rightArm: [14, 0, -16], rightForearm: -10 },
  { t: 200, chest: 0, leftArm: [2, 0, 8], leftForearm: -12, rightArm: [2, 0, -8], rightForearm: -12 },
] });

/** Hands behind the back of the hips, chest out, a look along the line. */
export const STRETCH_BACK = compileClip({ length: 220, keys: [
  { t: 0, spine: 0, chest: 0, leftHandAt: null, rightHandAt: null },
  { t: 40, spine: -5, chest: -7, leftHandAt: [0.13, 1.02, -0.15], rightHandAt: [-0.13, 1.02, -0.15] },
  { t: 100, spine: -9, chest: -9, leftHandAt: [0.13, 1.02, -0.15], rightHandAt: [-0.13, 1.02, -0.15] },
  { t: 170, spine: -3, chest: [-5, 8], leftHandAt: [0.13, 1.02, -0.15], rightHandAt: [-0.13, 1.02, -0.15] },
  { t: 220, spine: 0, chest: 0, leftHandAt: null, rightHandAt: null },
] });
