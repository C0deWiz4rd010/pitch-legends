import type { Joint } from '../three-player.factory';

/**
 * Small things every pose needs hundreds of times a frame. A bone name put together from a side and a part would be a new string
 * each time, and Math.hypot guards against overflows no footballer comes near to: both were measurable for 22 figures.
 */
type Pair = Readonly<Record<'left' | 'right', Joint>>;
export const THIGH_OF = { left: 'leftThigh', right: 'rightThigh' } as const satisfies Pair;
export const SHIN_OF = { left: 'leftShin', right: 'rightShin' } as const satisfies Pair;
export const FOOT_OF = { left: 'leftFoot', right: 'rightFoot' } as const satisfies Pair;
export const ARM_OF = { left: 'leftArm', right: 'rightArm' } as const satisfies Pair;
export const FOREARM_OF = { left: 'leftForearm', right: 'rightForearm' } as const satisfies Pair;
export const HAND_OF = { left: 'leftHand', right: 'rightHand' } as const satisfies Pair;

/** Length of a vector. */
export function hypot(x: number, y: number, z = 0): number { return Math.sqrt(x * x + y * y + z * z); }
