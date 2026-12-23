import type { PlayerActionState } from '../../../models/match.model';
import { compileClip, jointMask, KeyedClip } from './keyed-clip';

/**
 * Key poses of area R (everything done with the ball), authored for the right foot. Joint angles only where a player usually
 * keeps running: the place of the kicking boot at the ball and of the standing boot on the turf is solved in ball-pose.ts.
 *
 * What makes a kick read as one: the hips open first and lead the knee, the trunk works against them, the opposite arm comes
 * from behind across the body, and the leg finishes high or low depending on what the ball was asked to do.
 */

/** How the boot meets the ball. */
export type BootFace = 'inside' | 'laces' | 'scoop';

export interface Kick {
  clips: readonly KeyedClip[];
  face: BootFace;
  /** Ticks after the contact until the boot has let go of the ball's place. */
  release: number;
  /** How far the follow-through turns into the direction the ball takes (share of the angle). */
  steer: number;
  /** Toes down at the ball, degrees. */
  pitch: number;
}

const RELEASE = { hips: null, spine: null, chest: null, head: null, rightThigh: null, rightShin: null, rightFoot: null, leftArm: null, leftForearm: null, rightArm: null, rightForearm: null } as const;

// ---- Passes -------------------------------------------------------------------------------------------------------------

/** The everyday pass: hip open, short back-lift, the boot pushes through the middle of the ball and stays low. */
const PASS_PUSH = compileClip({ contact: 3, length: 20, keys: [
  { t: 0, hips: [2, -12, -2], spine: 6, chest: [2, -8], head: 10, rightThigh: [20, -22, -4], rightShin: 52, rightFoot: [4, -14], leftArm: [22, 0, 42], leftForearm: -34, rightArm: [-22, 0, -24], rightForearm: -38 },
  { windup: 1, hips: [4, 2, -4], spine: 11, chest: [4, -6], head: 14, rightThigh: [-16, -44, -6], rightShin: 20, rightFoot: [-8, -18], leftArm: [2, 0, 50], leftForearm: -30, rightArm: [10, 0, -32], rightForearm: -30 },
  { follow: .28, hips: [3, 16, -4], spine: 9, chest: [3, -12], head: 8, rightThigh: [-54, -34, -2], rightShin: 14, rightFoot: [-10, -12], leftArm: [-30, -10, 34], leftForearm: -42, rightArm: [32, 0, -34], rightForearm: -30 },
  { follow: .52, hips: [2, 14, -2], spine: 7, chest: [2, -8], rightThigh: [-38, -20], rightShin: 30, rightFoot: [-6, -6], leftArm: [-24, -6, 26], rightArm: [24, 0, -26] },
  { follow: 1, ...RELEASE },
] });
/** Firm and longer: the trunk leans over the ball, the knee drives on, the arms open wide. */
const PASS_FIRM = compileClip({ contact: 3, length: 20, keys: [
  { t: 0, hips: [0, -18, -3], spine: 2, chest: [-2, -10], head: 12, rightThigh: [28, -18, -6], rightShin: 62, rightFoot: [8, -10], leftArm: [30, 0, 62], leftForearm: -22, rightArm: [-28, 0, -26], rightForearm: -48 },
  { windup: 1, hips: [6, 4, -6], spine: 13, chest: [6, -8], head: 14, rightThigh: [-18, -40, -8], rightShin: 22, rightFoot: [-4, -18], leftArm: [-2, 0, 66], leftForearm: -20, rightArm: [16, 0, -40], rightForearm: -34 },
  { follow: .3, hips: [4, 26, -6], spine: 10, chest: [2, -16], head: 8, rightThigh: [-66, -24, 2], rightShin: 10, rightFoot: [6, -10], leftArm: [-44, -14, 36], leftForearm: -48, rightArm: [40, 0, -44], rightForearm: -24 },
  { follow: .56, hips: [2, 20, -3], spine: 7, chest: [2, -10], rightThigh: [-42, -12, 2], rightShin: 34, rightFoot: 0, leftArm: [-32, -8, 26], rightArm: [28, 0, -30] },
  { follow: 1, ...RELEASE },
] });
/** Jabbed: hardly any follow-through, the boot stops at the ball and goes straight down again. */
const PASS_JAB = compileClip({ contact: 3, length: 20, keys: [
  { t: 0, hips: [4, -8, 0], spine: 8, chest: [4, -4], head: 14, rightThigh: [10, -26, -4], rightShin: 44, rightFoot: [0, -16], leftArm: [10, 0, 34], leftForearm: -50, rightArm: [-10, 0, -28], rightForearm: -52 },
  { windup: 1, hips: [5, 2, -3], spine: 13, chest: [5, -4], head: 16, rightThigh: [-18, -46, -6], rightShin: 24, rightFoot: [-12, -18], leftArm: [-4, 0, 44], leftForearm: -48, rightArm: [8, 0, -36], rightForearm: -46 },
  { follow: .18, hips: [4, 8, -3], spine: 10, chest: [4, -6], head: 10, rightThigh: [-42, -38, -4], rightShin: 18, rightFoot: [-14, -14], leftArm: [-14, 0, 40], leftForearm: -50, rightArm: [16, 0, -34], rightForearm: -44 },
  { follow: .46, spine: 8, chest: [2, -4], rightThigh: [-38, -16, 0], rightShin: 32, rightFoot: [-4, -4] },
  { follow: 1, ...RELEASE },
] });
/** Driven through the gap: struck with the instep, body over the ball, the leg swings long and across. */
const THROUGH = compileClip({ contact: 3, length: 22, keys: [
  { t: 0, hips: [0, -20, -4], spine: 0, chest: [-4, -10], head: 14, rightThigh: [30, -8, -6], rightShin: 62, rightFoot: 20, leftArm: [34, 0, 66], leftForearm: -20, rightArm: [-30, 0, -24], rightForearm: -44 },
  { windup: 1, hips: [7, 4, -7], spine: 15, chest: [6, -8], head: 14, rightThigh: [-18, -12, -8], rightShin: 24, rightFoot: 26, leftArm: [0, 0, 66], leftForearm: -22, rightArm: [18, 0, -36], rightForearm: -30 },
  { follow: .28, hips: [4, 28, -6], spine: 14, chest: [4, -18], head: 8, rightThigh: [-66, -4, 6], rightShin: 8, rightFoot: 26, leftArm: [-50, -16, 34], leftForearm: -46, rightArm: [44, 0, -40], rightForearm: -22 },
  { follow: .54, hips: [2, 22, -3], spine: 9, chest: [2, -12], rightThigh: [-50, 0, 4], rightShin: 36, rightFoot: 8, leftArm: [-34, -8, 26], rightArm: [30, 0, -28] },
  { follow: 1, ...RELEASE },
] });
/** Cross or long ball: he leans back and away, wraps the boot round the ball and the leg comes up across the body. */
const LOB = compileClip({ contact: 4, length: 27, keys: [
  { t: 0, hips: [-2, -24, -8], spine: -6, chest: [-6, -14, -4], head: 16, rightThigh: [36, -14, -14], rightShin: 78, rightFoot: 20, leftArm: [30, 0, 82], leftForearm: -14, rightArm: [-24, 0, -34], rightForearm: -40 },
  { windup: 1, hips: [-4, 6, -14], spine: -2, chest: [-2, -4, -6], head: 18, rightThigh: [-24, -24, -14], rightShin: 24, rightFoot: 14, leftArm: [0, 0, 84], leftForearm: -16, rightArm: [16, 0, -44], rightForearm: -26 },
  { follow: .26, hips: [-10, 34, -12], spine: -4, chest: [0, -14, -4], head: 4, rightThigh: [-76, -8, 12], rightShin: 12, rightFoot: 20, leftArm: [-46, -14, 50], leftForearm: -36, rightArm: [42, 0, -54], rightForearm: -18 },
  { follow: .5, hips: [-6, 34, -6], spine: 0, chest: [2, -12], head: 0, rightThigh: [-66, 0, 12], rightShin: 30, rightFoot: 10, leftArm: [-42, -10, 36], leftForearm: -36, rightArm: [36, 0, -40], rightForearm: -20 },
  { follow: 1, ...RELEASE },
] });

// ---- Shots --------------------------------------------------------------------------------------------------------------

/** Full instep: long last stride, arm thrown back, knee over the ball, the leg follows through to hip height. */
const SHOT_POWER = compileClip({ contact: 5, length: 30, keys: [
  { t: 0, hips: [-2, -22, -4], spine: -4, chest: [-6, -14], head: 14, rightThigh: [30, -8, -8], rightShin: 70, rightFoot: 24, leftArm: [30, 0, 74], leftForearm: -16, rightArm: [-34, 0, -24], rightForearm: -46 },
  { windup: .5, hips: [0, -28, -6], spine: -6, chest: [-8, -16], head: 18, rightThigh: [42, -8, -10], rightShin: 98, rightFoot: 30, leftArm: [40, 0, 88], leftForearm: -12, rightArm: [-38, 0, -26], rightForearm: -48 },
  { windup: 1, hips: [8, 6, -9], spine: 17, chest: [8, -6], head: 14, rightThigh: [-22, -10, -10], rightShin: 28, rightFoot: 30, leftArm: [2, 0, 80], leftForearm: -18, rightArm: [14, 0, -36], rightForearm: -30 },
  { follow: .24, hips: [-2, 36, -8], spine: 22, chest: [8, -20], head: 4, rightThigh: [-92, 0, 8], rightShin: 6, rightFoot: 34, leftArm: [-58, -20, 38], leftForearm: -44, rightArm: [54, 0, -42], rightForearm: -16 },
  { follow: .46, hips: [2, 38, -4], spine: 18, chest: [6, -20], head: 0, rightThigh: [-72, 2, 8], rightShin: 40, rightFoot: 16, leftArm: [-48, -14, 30], leftForearm: -46, rightArm: [44, 0, -32], rightForearm: -20 },
  { follow: 1, ...RELEASE },
] });
/** Hit in stride: both feet leave the turf behind the ball and he lands on the kicking foot. */
const SHOT_THROUGH = compileClip({ contact: 5, length: 30, keys: [
  { t: 0, hips: [2, -18, -4], spine: 0, chest: [-4, -14], head: 14, rightThigh: [32, -6, -6], rightShin: 72, rightFoot: 24, leftArm: [34, 0, 58], leftForearm: -30, rightArm: [-36, 0, -22], rightForearm: -56 },
  { windup: .5, hips: [4, -26, -6], spine: -2, chest: [-6, -16], head: 18, rightThigh: [40, -6, -8], rightShin: 104, rightFoot: 30, leftArm: [44, 0, 72], leftForearm: -24, rightArm: [-42, 0, -24], rightForearm: -56, hipsAt: [0, -.02, 0] },
  { windup: 1, hips: [12, 4, -7], spine: 20, chest: [8, -6], head: 12, rightThigh: [-24, -8, -8], rightShin: 28, rightFoot: 30, leftArm: [6, 0, 70], leftForearm: -28, rightArm: [12, 0, -34], rightForearm: -36, hipsAt: [0, -.03, .02] },
  { follow: .2, hips: [6, 32, -4], spine: 24, chest: [8, -18], head: 2, rightThigh: [-84, 0, 6], rightShin: 6, rightFoot: 32, leftArm: [-52, -16, 32], leftForearm: -52, rightArm: [50, 0, -38], rightForearm: -22, hipsAt: [0, .05, .04] },
  { follow: .42, hips: [6, 30, -2], spine: 20, chest: [6, -16], head: 0, rightThigh: [-52, 0, 4], rightShin: 44, rightFoot: 4, leftArm: [-40, -10, 26], leftForearm: -56, rightArm: [38, 0, -28], rightForearm: -30, hipsAt: [0, .02, .03] },
  { follow: 1, ...RELEASE, hipsAt: null },
] });
/** Across the body: the leg wraps round, the shoulders fall away to the standing side. */
const SHOT_ACROSS = compileClip({ contact: 5, length: 30, keys: [
  { t: 0, hips: [-2, -28, -8], spine: -4, chest: [-4, -16, -4], head: 14, rightThigh: [28, -12, -14], rightShin: 72, rightFoot: 24, leftArm: [26, 0, 80], leftForearm: -12, rightArm: [-30, 0, -28], rightForearm: -44 },
  { windup: .5, hips: [0, -34, -10], spine: -6, chest: [-6, -18, -4], head: 18, rightThigh: [38, -12, -16], rightShin: 96, rightFoot: 30, leftArm: [34, 0, 94], leftForearm: -10, rightArm: [-34, 0, -30], rightForearm: -44 },
  { windup: 1, hips: [4, 6, -15], spine: 12, chest: [6, -4, -5], head: 14, rightThigh: [-22, -14, -14], rightShin: 28, rightFoot: 28, leftArm: [0, 0, 88], leftForearm: -14, rightArm: [16, 0, -42], rightForearm: -26 },
  { follow: .24, hips: [-6, 48, -14], spine: 14, chest: [4, -18, -4], head: 2, rightThigh: [-84, 0, 20], rightShin: 10, rightFoot: 32, leftArm: [-52, -20, 54], leftForearm: -34, rightArm: [52, 0, -52], rightForearm: -14 },
  { follow: .48, hips: [0, 52, -6], spine: 12, chest: [4, -20], head: -2, rightThigh: [-60, 4, 18], rightShin: 40, rightFoot: 14, leftArm: [-42, -14, 38], leftForearm: -38, rightArm: [42, 0, -36], rightForearm: -20 },
  { follow: 1, ...RELEASE },
] });
/** Kept down: knee and chest over the ball, the boot stays low and long after it. */
const SHOT_LOW = compileClip({ contact: 5, length: 25, keys: [
  { t: 0, hips: [4, -20, -4], spine: 4, chest: [0, -14], head: 16, rightThigh: [28, -8, -6], rightShin: 68, rightFoot: 24, leftArm: [30, 0, 66], leftForearm: -22, rightArm: [-32, 0, -24], rightForearm: -48 },
  { windup: .5, hips: [6, -26, -6], spine: 4, chest: [-2, -16], head: 20, rightThigh: [38, -8, -8], rightShin: 96, rightFoot: 32, leftArm: [40, 0, 78], leftForearm: -16, rightArm: [-36, 0, -26], rightForearm: -48 },
  { windup: 1, hips: [12, 4, -7], spine: 26, chest: [12, -6], head: 6, rightThigh: [-22, -8, -8], rightShin: 30, rightFoot: 34, leftArm: [2, 0, 74], leftForearm: -20, rightArm: [14, 0, -36], rightForearm: -32 },
  { follow: .26, hips: [12, 28, -6], spine: 30, chest: [10, -18], head: -8, rightThigh: [-62, 0, 6], rightShin: 8, rightFoot: 40, leftArm: [-50, -16, 36], leftForearm: -44, rightArm: [50, 0, -40], rightForearm: -18 },
  { follow: .5, hips: [8, 26, -3], spine: 22, chest: [6, -14], head: -4, rightThigh: [-48, 2, 6], rightShin: 32, rightFoot: 20, leftArm: [-38, -10, 28], leftForearm: -44, rightArm: [38, 0, -30], rightForearm: -22 },
  { follow: 1, ...RELEASE },
] });
/** Curled with the inside: open hip, body leaning away, the boot wraps round the ball and finishes across the chest. */
const SHOT_CURL = compileClip({ contact: 5, length: 31, keys: [
  { t: 0, hips: [-2, -26, -8], spine: -2, chest: [-4, -10, -4], head: 14, rightThigh: [24, -26, -14], rightShin: 62, rightFoot: [6, -18], leftArm: [22, 0, 84], leftForearm: -12, rightArm: [-22, 0, -36], rightForearm: -34 },
  { windup: .5, hips: [-2, -32, -12], spine: -4, chest: [-4, -12, -6], head: 18, rightThigh: [34, -30, -18], rightShin: 82, rightFoot: [8, -20], leftArm: [28, 0, 98], leftForearm: -8, rightArm: [-26, 0, -40], rightForearm: -32 },
  { windup: 1, hips: [2, 0, -17], spine: 6, chest: [4, 0, -7], head: 16, rightThigh: [-20, -46, -14], rightShin: 22, rightFoot: [-4, -20], leftArm: [2, 0, 92], leftForearm: -10, rightArm: [14, 0, -48], rightForearm: -22 },
  { follow: .24, hips: [-6, 40, -16], spine: 8, chest: [2, -8, -6], head: 4, rightThigh: [-70, -20, 20], rightShin: 16, rightFoot: [0, -14], leftArm: [-36, -10, 72], leftForearm: -22, rightArm: [36, 0, -60], rightForearm: -14 },
  { follow: .48, hips: [-2, 50, -8], spine: 8, chest: [2, -14, -2], head: 0, rightThigh: [-56, -4, 22], rightShin: 38, rightFoot: [0, -6], leftArm: [-34, -8, 48], leftForearm: -28, rightArm: [32, 0, -42], rightForearm: -18 },
  { follow: 1, ...RELEASE },
] });
/** Chip: the boot stabs under the ball and stops, the trunk stays back, both arms go out for balance. */
const CHIP = compileClip({ contact: 4, length: 28, keys: [
  { t: 0, hips: [2, -10, -4], spine: 4, chest: [0, -6], head: 18, rightThigh: [20, -6, -4], rightShin: 66, rightFoot: 6, leftArm: [16, 0, 58], leftForearm: -26, rightArm: [-10, 0, -44], rightForearm: -32 },
  { windup: 1, hips: [-4, 4, -6], spine: -2, chest: [-2, -2], head: 24, rightThigh: [-26, -4, -4], rightShin: 36, rightFoot: -4, leftArm: [-12, 0, 74], leftForearm: -22, rightArm: [6, 0, -62], rightForearm: -26 },
  { follow: .16, hips: [-8, 10, -6], spine: -8, chest: [-4, -4], head: 16, rightThigh: [-48, -4, -2], rightShin: 48, rightFoot: -22, leftArm: [-30, 0, 76], leftForearm: -26, rightArm: [-8, 0, -70], rightForearm: -28 },
  { follow: .42, hips: [-4, 8, -3], spine: -4, chest: [-2, -4], head: 2, rightThigh: [-42, 0, 0], rightShin: 56, rightFoot: -10, leftArm: [-20, 0, 56], leftForearm: -30, rightArm: [-4, 0, -52], rightForearm: -30 },
  { follow: 1, ...RELEASE },
] });
/** A keeper's drop kick or goal kick: everything goes through the ball, the leg ends at shoulder height. */
const KEEPER_KICK = compileClip({ length: 29, keys: [
  { t: 0, hips: [-6, 4, -8], spine: 8, chest: [2, -4], head: 16, rightThigh: [-34, -6, -8], rightShin: 22, rightFoot: 30, leftArm: [4, 0, 86], leftForearm: -14, rightArm: [16, 0, -44], rightForearm: -24 },
  { follow: .2, hips: [-14, 30, -8], spine: 12, chest: [6, -20], head: 2, rightThigh: [-104, 0, 8], rightShin: 4, rightFoot: 32, leftArm: [-64, -18, 50], leftForearm: -32, rightArm: [54, 0, -50], rightForearm: -14 },
  { follow: .46, hips: [-4, 34, -4], spine: 12, chest: [4, -18], head: -4, rightThigh: [-72, 2, 8], rightShin: 38, rightFoot: 14, leftArm: [-50, -12, 36], leftForearm: -36, rightArm: [42, 0, -36], rightForearm: -20 },
  { follow: 1, ...RELEASE },
] });

const kick = (clips: readonly KeyedClip[], face: BootFace, pitch: number, release = 4, steer = .45): Kick => ({ clips, face, pitch, release, steer });
export const KICKS: Partial<Record<PlayerActionState, Kick>> = {
  pass: kick([PASS_PUSH, PASS_FIRM, PASS_JAB], 'inside', 0, 3.6, .5),
  'through-pass': kick([THROUGH, PASS_FIRM], 'laces', 22, 3.6, .5),
  lob: kick([LOB], 'laces', 14, 4, .4),
  shot: kick([SHOT_POWER, SHOT_THROUGH, SHOT_ACROSS], 'laces', 28, 4, .4),
  'low-shot': kick([SHOT_LOW], 'laces', 32, 4, .4),
  'finesse-shot': kick([SHOT_CURL], 'inside', 0, 4, .35),
  'chip-shot': kick([CHIP], 'scoop', 4, 5, .35),
  'keeper-kick': kick([KEEPER_KICK], 'laces', 28, 4, .3),
};

// ---- In the air ---------------------------------------------------------------------------------------------------------

/** Volley: he waits on the standing leg, leans away and swings through the ball; the hop comes out of the strike. */
export const VOLLEY = compileClip({ contact: 4, length: 30, keys: [
  { t: 0, hips: [-2, -24, -8], spine: -4, chest: [-2, -12, -4], head: 6, rightThigh: [26, -10, -14], rightShin: 80, rightFoot: 22, leftArm: [20, 0, 90], leftForearm: -14, rightArm: [-24, 0, -40], rightForearm: -40, hipsAt: [0, -.03, 0] },
  { windup: 1, hips: [-10, 4, -16], spine: 2, chest: [2, -4, -6], head: 16, rightThigh: [-52, -8, -10], rightShin: 24, rightFoot: 32, leftArm: [-8, 0, 98], leftForearm: -14, rightArm: [20, 0, -58], rightForearm: -22, hipsAt: [.03, .01, -.03] },
  { follow: .2, hips: [-14, 34, -18], spine: 8, chest: [4, -18, -4], head: 6, rightThigh: [-96, 0, 10], rightShin: 6, rightFoot: 34, leftArm: [-48, -14, 74], leftForearm: -26, rightArm: [48, 0, -66], rightForearm: -14, hipsAt: [.03, .08, 0] },
  { follow: .42, hips: [-4, 38, -8], spine: 10, chest: [4, -18], head: 2, rightThigh: [-66, 2, 10], rightShin: 38, rightFoot: 12, leftArm: [-42, -8, 50], leftForearm: -34, rightArm: [38, 0, -46], rightForearm: -20, hipsAt: [.01, -.02, .02] },
  { follow: 1, ...RELEASE, hipsAt: null },
] });
/** Side volley: the body falls away to the standing side until the leg can swing flat through a ball at hip height. */
export const SIDE_VOLLEY = compileClip({ contact: 6, length: 36, keys: [
  { t: 0, hips: [0, -26, -10], spine: [-2, -4, -4], chest: [-2, -14, -4], head: [4, 14, 8], rightThigh: [16, -12, -26], rightShin: 62, rightFoot: 16, leftArm: [14, 0, 84], leftForearm: -20, rightArm: [-24, 0, -58], rightForearm: -36, hipsAt: [0, -.05, 0] },
  { windup: .5, hips: [0, -40, -30], spine: [-2, -6, -10], chest: [-2, -18, -8], head: [4, 26, 22], rightThigh: [14, -14, -54], rightShin: 96, rightFoot: 26, leftArm: [14, 0, 92], leftForearm: -12, rightArm: [-28, 0, -86], rightForearm: -30, hipsAt: [.04, -.02, 0] },
  { windup: 1, hips: [-2, -6, -48], spine: [4, -4, -12], chest: [4, -8, -8], head: [6, 18, 34], rightThigh: [-52, -10, -50], rightShin: 20, rightFoot: 30, leftArm: [0, 0, 78], leftForearm: -14, rightArm: [22, 0, -96], rightForearm: -18, hipsAt: [.1, .05, 0] },
  { follow: .16, hips: [-2, 44, -46], spine: [8, 6, -10], chest: [6, -10, -6], head: [4, 4, 30], rightThigh: [-88, -4, -22], rightShin: 8, rightFoot: 32, leftArm: [-26, 0, 70], leftForearm: -20, rightArm: [48, 0, -92], rightForearm: -14, hipsAt: [.13, .06, .04] },
  { follow: .38, hips: [4, 62, -20], spine: [14, 4, -4], chest: [6, -14], head: [0, -6, 12], rightThigh: [-58, 0, 6], rightShin: 42, rightFoot: 6, leftArm: [-34, 0, 62], leftForearm: -36, rightArm: [36, 0, -62], rightForearm: -26, hipsAt: [.08, -.07, .06] },
  { follow: .62, hips: [6, 40, -6], spine: [16, 2, 0], chest: [4, -10], head: [-4, -4, 2], rightThigh: [-30, 0, 2], rightShin: 40, rightFoot: 0, leftArm: [-20, 0, 40], leftForearm: -40, rightArm: [18, 0, -40], rightForearm: -36, hipsAt: [.03, -.08, .03] },
  { follow: 1, ...RELEASE, hipsAt: null },
] });
/** Bicycle kick: the free leg goes up first, the body tips onto its back in the air, the legs scissor, hands break the fall. */
export const BICYCLE = compileClip({ contact: 10, length: 44, keys: [
  { t: 0, hips: [4, 0, 0], spine: 10, chest: 4, head: [-26, 0, 0], leftThigh: -30, leftShin: 46, leftFoot: -8, rightThigh: -34, rightShin: 56, rightFoot: -8, leftArm: [30, 0, 26], leftForearm: -40, rightArm: [30, 0, -26], rightForearm: -40, hipsAt: [0, -.12, 0] },
  { t: 3.5, hips: [-30, 0, 0], spine: -6, chest: -4, head: [-10, 0, 0], leftThigh: -78, leftShin: 62, leftFoot: 6, rightThigh: 6, rightShin: 26, rightFoot: 34, leftArm: [-70, 0, 44], leftForearm: -36, rightArm: [-60, 0, -44], rightForearm: -36, hipsAt: [0, .1, -.04] },
  { t: 7, hips: [-72, 0, 0], spine: 2, chest: 4, head: [24, 0, 0], leftThigh: -92, leftShin: 26, leftFoot: 22, rightThigh: -14, rightShin: 92, rightFoot: 30, leftArm: [-10, 0, 74], leftForearm: -24, rightArm: [-6, 0, -74], rightForearm: -24, hipsAt: [0, .42, -.08] },
  { windup: 1, hips: [-100, 0, 0], spine: 8, chest: 8, head: [34, 0, 0], leftThigh: -34, leftShin: 34, leftFoot: 26, rightThigh: -72, rightShin: 10, rightFoot: 26, leftArm: [30, 0, 78], leftForearm: -16, rightArm: [34, 0, -78], rightForearm: -16, hipsAt: [0, .56, -.1] },
  { t: 14, hips: [-108, 0, 0], spine: 14, chest: 12, head: [38, 0, 0], leftThigh: -18, leftShin: 48, leftFoot: 20, rightThigh: -104, rightShin: 14, rightFoot: 26, leftArm: [52, 0, 62], leftForearm: -14, rightArm: [52, 0, -62], rightForearm: -14, hipsAt: [0, .3, -.12] },
  { t: 20, hips: [-98, 0, 0], spine: 18, chest: 14, head: [38, 0, 0], leftThigh: -46, leftShin: 60, leftFoot: 14, rightThigh: -96, rightShin: 38, rightFoot: 14, leftArm: [44, 0, 58], leftForearm: -22, rightArm: [44, 0, -58], rightForearm: -22, hipsAt: [0, -.76, -.14] },
  { t: 24, hips: [-92, 0, 0], spine: 12, chest: 10, head: [30, 0, 0], leftThigh: -60, leftShin: 74, leftFoot: 6, rightThigh: -84, rightShin: 58, rightFoot: 8, leftArm: [30, 0, 62], leftForearm: -26, rightArm: [30, 0, -62], rightForearm: -26, hipsAt: [0, -.8, -.14] },
  { t: 34, hips: [-88, 0, 0], spine: 14, chest: 10, head: [26, 0, 0], leftThigh: -58, leftShin: 88, leftFoot: 0, rightThigh: -54, rightShin: 82, rightFoot: 0, leftArm: [22, 0, 56], leftForearm: -30, rightArm: [22, 0, -56], rightForearm: -30, hipsAt: [0, -.8, -.12] },
  { t: 44, hips: [-78, 0, 0], spine: 26, chest: 16, head: [22, 0, 0], leftThigh: -62, leftShin: 102, leftFoot: -4, rightThigh: -52, rightShin: 96, rightFoot: -4, leftArm: [34, 0, 40], leftForearm: -34, rightArm: [34, 0, -40], rightForearm: -34, hipsAt: [0, -.78, -.1] },
] });
/** Diving header: a push off one leg, the body stretched behind the forehead, hands down first, a slide on the chest. */
export const FLYING_HEADER = compileClip({ contact: 12, length: 36, keys: [
  { t: 0, hips: [18, 0, 0], spine: 16, chest: 8, head: [-22, 0, 0], leftThigh: -52, leftShin: 76, leftFoot: 4, rightThigh: -10, rightShin: 42, rightFoot: 16, leftArm: [36, 0, 26], leftForearm: -50, rightArm: [36, 0, -26], rightForearm: -50, hipsAt: [0, -.12, 0] },
  { t: 5, hips: [52, 0, 0], spine: 2, chest: -4, head: [-34, 0, 0], leftThigh: -20, leftShin: 62, leftFoot: 30, rightThigh: 24, rightShin: 14, rightFoot: 44, leftArm: [-50, 0, 40], leftForearm: -60, rightArm: [-50, 0, -40], rightForearm: -60, hipsAt: [0, -.02, 0] },
  { t: 9, hips: [78, 0, 0], spine: -14, chest: -12, head: [-46, 0, 0], leftThigh: 14, leftShin: 40, leftFoot: 44, rightThigh: 26, rightShin: 22, rightFoot: 46, leftArm: [-40, 0, 72], leftForearm: -64, rightArm: [-40, 0, -72], rightForearm: -64, hipsAt: [0, -.02, 0] },
  { windup: 1, hips: [82, 0, 0], spine: 2, chest: 0, head: [-34, 0, 0], leftThigh: 18, leftShin: 34, leftFoot: 46, rightThigh: 12, rightShin: 48, rightFoot: 44, leftArm: [16, 0, 66], leftForearm: -58, rightArm: [16, 0, -66], rightForearm: -58, hipsAt: [0, -.13, 0] },
  { t: 16, hips: [86, 0, 0], spine: -4, chest: -6, head: [-30, 0, 0], leftThigh: 10, leftShin: 34, leftFoot: 44, rightThigh: 8, rightShin: 42, rightFoot: 42, leftArm: [-76, 0, 34], leftForearm: -44, rightArm: [-76, 0, -34], rightForearm: -44, hipsAt: [0, -.4, 0] },
  { t: 20, hips: [84, 0, 0], spine: -16, chest: -12, head: [-34, 0, 0], leftThigh: 8, leftShin: 44, leftFoot: 40, rightThigh: 6, rightShin: 58, rightFoot: 38, leftArm: [-92, 0, 42], leftForearm: -82, rightArm: [-92, 0, -42], rightForearm: -82, hipsAt: [0, -.75, 0] },
  { t: 27, hips: [86, 0, 0], spine: -12, chest: -10, head: [-36, 0, 0], leftThigh: 4, leftShin: 24, leftFoot: 44, rightThigh: 3, rightShin: 32, rightFoot: 42, leftArm: [-96, 0, 44], leftForearm: -88, rightArm: [-96, 0, -44], rightForearm: -88, hipsAt: [0, -.78, 0] },
  { t: 36, hips: [84, 0, 0], spine: -18, chest: -14, head: [-32, 0, 0], leftThigh: 2, leftShin: 14, leftFoot: 46, rightThigh: -4, rightShin: 22, rightFoot: 44, leftArm: [-72, 0, 40], leftForearm: -92, rightArm: [-72, 0, -40], rightForearm: -92, hipsAt: [0, -.76, 0] },
] });
/** Up again after a dive or an overhead kick, over the hands and one knee. Time 0 is lying, the end standing. */
const up = (lying: 1 | -1) => compileClip({ length: 34, keys: [
  { t: 0, hips: [lying > 0 ? 84 : -78, 0, 0], spine: lying > 0 ? -18 : 26, chest: lying > 0 ? -14 : 16, head: lying > 0 ? -32 : 22, leftThigh: lying > 0 ? 2 : -62, leftShin: lying > 0 ? 14 : 102, leftFoot: lying > 0 ? 46 : -4, rightThigh: lying > 0 ? -4 : -52, rightShin: lying > 0 ? 22 : 96, rightFoot: lying > 0 ? 44 : -4,
    leftArm: [lying > 0 ? -72 : 34, 0, 40], leftForearm: lying > 0 ? -92 : -34, rightArm: [lying > 0 ? -72 : 34, 0, -40], rightForearm: lying > 0 ? -92 : -34, hipsAt: [0, lying > 0 ? -.76 : -.78, 0], leftFootAt: null, rightFootAt: null },
  { t: 11, hips: [lying > 0 ? 62 : -18, 0, lying > 0 ? 0 : 14], spine: 20, chest: 10, head: lying > 0 ? -34 : 0,
    // By angles until he kneels: a boot that is led to its place from under a lying body turns the hip inside out.
    leftThigh: lying > 0 ? -114 : -60, leftShin: lying > 0 ? 104 : 88, leftFoot: lying > 0 ? 8 : 0, rightThigh: lying > 0 ? -58 : 12, rightShin: lying > 0 ? 88 : 98, rightFoot: 44, leftFootAt: null, rightFootAt: null,
    leftArm: [lying > 0 ? -66 : -30, 0, 16], leftForearm: -24, rightArm: [lying > 0 ? -66 : 34, 0, -34], rightForearm: -20, hipsAt: [0, lying > 0 ? -.4 : -.52, -.08] },
  { t: 21, hips: [26, 0, 0], spine: 26, chest: 10, head: -16, leftFootAt: [.13, 0, .12], rightFootAt: [-.12, .04, -.22, 40], leftArm: [-34, 0, 18], leftForearm: -44, rightArm: [-10, 0, -24], rightForearm: -44, hipsAt: [0, -.2, 0] },
  { t: 34, hips: null, spine: null, chest: null, head: null, leftThigh: null, leftShin: null, leftFoot: null, rightThigh: null, rightShin: null, rightFoot: null, leftFootAt: null, rightFootAt: null, leftArm: null, leftForearm: null, rightArm: null, rightForearm: null, hipsAt: null },
] });
export const UP_FROM_CHEST = up(1), UP_FROM_BACK = up(-1);
/** The same from both knees, after a slide on them: the weight goes over one, the other foot comes forward, and up. */
export const UP_FROM_KNEES = compileClip({ length: 34, keys: [
  { t: 0, hips: [0, 0, 0], spine: 0, chest: -4, head: -8, leftThigh: [-9, 0, 10], leftShin: 98, leftFoot: 60, rightThigh: [-9, 0, -10], rightShin: 98, rightFoot: 60, leftArm: [-20, 0, 60], leftForearm: -40, rightArm: [-20, 0, -60], rightForearm: -40, hipsAt: [0, -.465, 0], leftFootAt: null, rightFootAt: null },
  { t: 7, hips: [10, 0, 9], spine: [16, 0, -6], chest: 8, head: -10, leftThigh: [-88, 0, 12], leftShin: 108, leftFoot: 6, rightThigh: [-8, 0, 0], rightShin: 100, rightFoot: 46, leftArm: [-30, 0, 30], leftForearm: -40, rightArm: [16, 0, -34], rightForearm: -36, hipsAt: [-.05, -.45, -.02], leftFootAt: null, rightFootAt: null },
  { t: 13, hips: [14, 0, 2], spine: 24, chest: 10, head: -16, leftThigh: [-94, 0, 5], leftShin: 82, leftFoot: 0, rightThigh: [0, 0, -3], rightShin: 92, rightFoot: 30, leftArm: [-40, 0, 14], leftForearm: -50, rightArm: [-14, 0, -26], rightForearm: -44, hipsAt: [0, -.42, .06], leftFootAt: null, rightFootAt: null },
  { t: 22, hips: [22, 0, 0], spine: 24, chest: 8, head: -16, leftFootAt: [.13, 0, .20], rightFootAt: [-.12, .04, -.20, 40], leftArm: [-30, 0, 16], leftForearm: -48, rightArm: [-6, 0, -22], rightForearm: -44, hipsAt: [0, -.18, .06] },
  { t: 34, hips: null, spine: null, chest: null, head: null, leftThigh: null, leftShin: null, leftFoot: null, rightThigh: null, rightShin: null, rightFoot: null, leftFootAt: null, rightFootAt: null, leftArm: null, leftForearm: null, rightArm: null, rightForearm: null, hipsAt: null },
] });

/**
 * Header. Before the contact the body is drawn like a bow, at the ball the trunk snaps forward from the hips and the arms pull
 * back; afterwards he comes down over soft knees. The height itself comes from the ball and is added in ball-pose.ts.
 */
const HEADER_FALL = { hips: null, spine: null, chest: null, head: null, leftThigh: null, leftShin: null, leftFoot: null, rightThigh: null, rightShin: null, rightFoot: null, leftArm: null, leftForearm: null, rightArm: null, rightForearm: null } as const;
/** On the ground, feet apart: all from the trunk and the neck. */
export const HEADER_STANDING = compileClip({ contact: 9, length: 32, keys: [
  { t: 0, hips: null, spine: null, chest: null, head: null, leftArm: null, leftForearm: null, rightArm: null, rightForearm: null },
  { t: 5, hips: [-8, 0, 0], spine: -14, chest: -12, head: 4, leftArm: [-46, 0, 52], leftForearm: -58, rightArm: [-46, 0, -52], rightForearm: -58 },
  { windup: 1, hips: [4, 0, 0], spine: 6, chest: 2, head: 8, leftArm: [-14, 0, 58], leftForearm: -70, rightArm: [-14, 0, -58], rightForearm: -70 },
  { follow: .16, hips: [12, 0, 0], spine: 26, chest: 14, head: 14, leftArm: [34, 0, 46], leftForearm: -76, rightArm: [34, 0, -46], rightForearm: -76 },
  { follow: .42, hips: [6, 0, 0], spine: 18, chest: 8, head: -6, leftArm: [18, 0, 38], leftForearm: -56, rightArm: [18, 0, -38], rightForearm: -56 },
  { follow: 1, ...HEADER_FALL },
] });
/** Off one leg out of the run: the free knee drives up and comes down through the header. */
export const HEADER_ONE_LEG = compileClip({ contact: 9, length: 32, keys: [
  { t: 0, hips: null, spine: null, chest: null, head: null, leftThigh: null, leftShin: null, leftFoot: null, rightThigh: null, rightShin: null, rightFoot: null, leftArm: null, leftForearm: null, rightArm: null, rightForearm: null },
  { t: 5, hips: [-8, -10, 0], spine: -14, chest: [-12, -6], head: 6, leftThigh: 14, leftShin: 34, leftFoot: 36, rightThigh: -66, rightShin: 84, rightFoot: 12, leftArm: [-84, 0, 40], leftForearm: -56, rightArm: [-52, 0, -48], rightForearm: -66 },
  { windup: 1, hips: [2, -2, 0], spine: 2, chest: [2, 0], head: 8, leftThigh: 18, leftShin: 58, leftFoot: 38, rightThigh: -44, rightShin: 72, rightFoot: 20, leftArm: [-38, 0, 58], leftForearm: -66, rightArm: [-10, 0, -60], rightForearm: -72 },
  { follow: .16, hips: [10, 8, 0], spine: 28, chest: [14, 4], head: 14, leftThigh: -34, leftShin: 26, leftFoot: 30, rightThigh: 2, rightShin: 44, rightFoot: 38, leftArm: [30, 0, 50], leftForearm: -72, rightArm: [40, 0, -50], rightForearm: -76 },
  { follow: .4, hips: [6, 4, 0], spine: 20, chest: 8, head: -6, leftThigh: -32, leftShin: 28, leftFoot: 8, rightThigh: 0, rightShin: 34, rightFoot: 26, leftArm: [6, 0, 50], leftForearm: -50, rightArm: [10, 0, -50], rightForearm: -50 },
  { follow: 1, ...HEADER_FALL },
] });
/** Off both feet, both heels drawn up behind him, then the legs swing forward against the trunk. */
export const HEADER_TWO_LEGS = compileClip({ contact: 9, length: 32, keys: [
  { t: 0, hips: null, spine: null, chest: null, head: null, leftThigh: null, leftShin: null, leftFoot: null, rightThigh: null, rightShin: null, rightFoot: null, leftArm: null, leftForearm: null, rightArm: null, rightForearm: null },
  { t: 5, hips: [-10, 0, 0], spine: -18, chest: -14, head: 8, leftThigh: 22, leftShin: 62, leftFoot: 38, rightThigh: 16, rightShin: 74, rightFoot: 38, leftArm: [-70, 0, 56], leftForearm: -48, rightArm: [-70, 0, -56], rightForearm: -48 },
  { windup: 1, hips: [2, 0, 0], spine: 2, chest: 2, head: 8, leftThigh: 6, leftShin: 66, leftFoot: 38, rightThigh: 0, rightShin: 76, rightFoot: 38, leftArm: [-24, 0, 66], leftForearm: -64, rightArm: [-24, 0, -66], rightForearm: -64 },
  { follow: .16, hips: [8, 0, 0], spine: 30, chest: 16, head: 14, leftThigh: -40, leftShin: 24, leftFoot: 26, rightThigh: -34, rightShin: 30, rightFoot: 26, leftArm: [38, 0, 54], leftForearm: -70, rightArm: [38, 0, -54], rightForearm: -70 },
  { follow: .4, hips: [6, 0, 0], spine: 20, chest: 8, head: -6, leftThigh: -30, leftShin: 30, leftFoot: 8, rightThigh: -12, rightShin: 34, rightFoot: 20, leftArm: [8, 0, 52], leftForearm: -48, rightArm: [8, 0, -52], rightForearm: -48 },
  { follow: 1, ...HEADER_FALL },
] });

// ---- Taking the ball down ------------------------------------------------------------------------------------------------

/** Contact at 9: before it he sinks and gets the arms out, after it he gives way with the ball. Legs are solved to the ball. */
const FIRST_TOUCH = { spine: null, chest: null, head: null, leftArm: null, leftForearm: null, rightArm: null, rightForearm: null, hips: null } as const;
export const RECEIVE_INSIDE = compileClip({ contact: 9, length: 22, keys: [
  { t: 0, ...FIRST_TOUCH },
  { t: 6, hips: [2, -10, -3], spine: 10, chest: [4, -4], head: 16, leftArm: [6, 0, 48], leftForearm: -42, rightArm: [-10, 0, -36], rightForearm: -46 },
  { windup: 1, hips: [2, -4, -4], spine: 13, chest: [5, -4], head: 18, leftArm: [-10, 0, 54], leftForearm: -40, rightArm: [6, 0, -42], rightForearm: -44 },
  { follow: .4, hips: [4, 8, -2], spine: 16, chest: [6, -4], head: 16, leftArm: [-20, 0, 44], leftForearm: -46, rightArm: [16, 0, -36], rightForearm: -44 },
  { follow: 1, ...FIRST_TOUCH },
] });
/** Upright and relaxed, one arm feeling for the opponent. */
export const RECEIVE_CALM = compileClip({ contact: 9, length: 22, keys: [
  { t: 0, ...FIRST_TOUCH },
  { t: 6, hips: [0, -18, -2], spine: 4, chest: [2, -10], head: 18, leftArm: [-14, 0, 32], leftForearm: -58, rightArm: [24, 0, -46], rightForearm: -30 },
  { windup: 1, hips: [0, -12, -4], spine: 8, chest: [4, -8], head: 20, leftArm: [-24, 0, 36], leftForearm: -56, rightArm: [30, 0, -52], rightForearm: -28 },
  { follow: .4, hips: [3, 6, -2], spine: 12, chest: [5, 0], head: 16, leftArm: [-16, 0, 36], leftForearm: -52, rightArm: [20, 0, -42], rightForearm: -36 },
  { follow: 1, ...FIRST_TOUCH },
] });
/** Thigh: leaning back a little, the knee comes up under the ball and drops away with it. */
export const RECEIVE_THIGH = compileClip({ contact: 9, length: 24, keys: [
  { t: 0, ...FIRST_TOUCH, rightThigh: null, rightShin: null, rightFoot: null },
  { t: 5, hips: [-4, -6, -4], spine: -4, chest: [2, -4], head: 18, rightThigh: [-46, -8, -8], rightShin: 72, rightFoot: 16, leftArm: [-20, 0, 66], leftForearm: -40, rightArm: [-10, 0, -60], rightForearm: -44 },
  { windup: 1, hips: [-6, -4, -5], spine: -4, chest: [4, -4], head: 24, rightThigh: [-76, -8, -8], rightShin: 86, rightFoot: 20, leftArm: [-26, 0, 78], leftForearm: -34, rightArm: [-14, 0, -70], rightForearm: -40 },
  { follow: .3, hips: [-2, -2, -4], spine: 4, chest: [6, -4], head: 24, rightThigh: [-48, -6, -6], rightShin: 66, rightFoot: 16, leftArm: [-14, 0, 62], leftForearm: -40, rightArm: [-6, 0, -56], rightForearm: -44 },
  { follow: 1, ...FIRST_TOUCH, rightThigh: null, rightShin: null, rightFoot: null },
] });
/** Chest: knees give, the trunk leans back into a shelf, the arms open; then the shoulders close over the ball. */
export const RECEIVE_CHEST = compileClip({ contact: 9, length: 26, keys: [
  { t: 0, ...FIRST_TOUCH },
  { t: 5, hips: [-6, 0, 0], spine: -10, chest: -10, head: 16, leftArm: [6, 0, 60], leftForearm: -60, rightArm: [6, 0, -60], rightForearm: -60 },
  { windup: 1, hips: [-10, 0, 0], spine: -20, chest: -16, head: 30, leftArm: [22, 0, 74], leftForearm: -62, rightArm: [22, 0, -74], rightForearm: -62 },
  { follow: .28, hips: [-2, 0, 0], spine: 6, chest: 6, head: 28, leftArm: [-10, 0, 58], leftForearm: -66, rightArm: [-10, 0, -58], rightForearm: -66 },
  { follow: .55, hips: [2, 0, 0], spine: 14, chest: 6, head: 18, leftArm: [-10, 0, 40], leftForearm: -54, rightArm: [-10, 0, -40], rightForearm: -54 },
  { follow: 1, ...FIRST_TOUCH },
] });

// ---- Tricks -------------------------------------------------------------------------------------------------------------

/** The full swing of a shot, stopped dead: the boot comes down beside the ball and the hips go the other way. */
export const FAKE_SHOT = compileClip({ length: 22, keys: [
  { t: 0, hips: [0, -14, -4], spine: 0, chest: [-2, -10], head: 14, rightThigh: [20, -8, -6], rightShin: 56, rightFoot: 18, leftArm: [24, 0, 66], leftForearm: -20, rightArm: [-28, 0, -26], rightForearm: -46 },
  { t: 4, hips: [-2, -28, -6], spine: -8, chest: [-8, -16], head: 18, rightThigh: [38, -8, -10], rightShin: 100, rightFoot: 26, leftArm: [40, 0, 88], leftForearm: -12, rightArm: [-38, 0, -30], rightForearm: -50 },
  { t: 6.5, hips: [2, -22, -6], spine: 2, chest: [-2, -12], head: 20, rightThigh: [26, -10, -8], rightShin: 82, rightFoot: 18, leftArm: [24, 0, 82], leftForearm: -16, rightArm: [-24, 0, -34], rightForearm: -48 },
  { t: 11, hips: [4, 12, 8], spine: [14, 0, 6], chest: [6, 6, 4], head: 12, rightThigh: [-16, -14, -10], rightShin: 40, rightFoot: -10, leftArm: [-10, 0, 56], leftForearm: -44, rightArm: [6, 0, -52], rightForearm: -44 },
  { t: 16, hips: [6, 20, 4], spine: [14, 0, 2], chest: [6, -4], head: 6, rightThigh: [-10, -4, -4], rightShin: 34, rightFoot: 0, leftArm: [-14, 0, 38], leftForearm: -52, rightArm: [14, 0, -36], rightForearm: -48 },
  { t: 22, ...RELEASE },
] });
/** The boot circles the ball from the inside out, the shoulder drops after it, then he pushes off the other way. */
export const STEP_OVER = compileClip({ length: 24, keys: [
  { t: 0, hips: [2, 0, 0], spine: 8, chest: 2, head: 14, rightThigh: [-14, 6, 2], rightShin: 42, rightFoot: 4, leftArm: [6, 0, 34], leftForearm: -50, rightArm: [-6, 0, -34], rightForearm: -50, hipsAt: [.02, -.02, 0] },
  { t: 4, hips: [2, 10, -4], spine: [10, 4, -2], chest: [4, 6], head: 16, rightThigh: [-52, 18, 16], rightShin: 46, rightFoot: 6, leftArm: [16, 0, 58], leftForearm: -36, rightArm: [-26, 0, -34], rightForearm: -56, hipsAt: [.05, -.04, 0] },
  { t: 8, hips: [4, -6, 0], spine: [12, -4, 4], chest: [4, -8, 2], head: 14, rightThigh: [-66, -10, -12], rightShin: 34, rightFoot: 8, leftArm: [4, 0, 70], leftForearm: -30, rightArm: [-10, 0, -54], rightForearm: -48, hipsAt: [.02, -.06, 0] },
  { t: 12, hips: [6, -18, 8], spine: [16, -6, 12], chest: [6, -12, 6], head: [6, 14, -8], rightThigh: [-34, -20, -34], rightShin: 32, rightFoot: -6, leftArm: [-14, 0, 78], leftForearm: -26, rightArm: [16, 0, -46], rightForearm: -52, hipsAt: [-.08, -.12, .02] },
  { t: 16, hips: [8, -10, 8], spine: [18, 0, 10], chest: [6, -2, 4], head: [4, 14, -6], rightThigh: [-22, -12, -28], rightShin: 46, rightFoot: -8, leftArm: [-22, 0, 60], leftForearm: -38, rightArm: [22, 0, -44], rightForearm: -48, hipsAt: [-.09, -.13, .02] },
  { t: 20, hips: [8, 10, -4], spine: [16, 2, -4], chest: [4, 4, -2], head: 4, rightThigh: [4, -4, -14], rightShin: 22, rightFoot: 16, leftArm: [16, 0, 40], leftForearm: -50, rightArm: [-24, 0, -36], rightForearm: -54, hipsAt: [.02, -.05, .02] },
  { t: 24, ...RELEASE, hipsAt: null },
] });
/** Feint with the body alone: a hard step and a dropped shoulder to the right, then the push off to the left. */
export const BODY_FEINT = compileClip({ length: 18, keys: [
  { t: 0, hips: null, spine: null, chest: null, head: null, leftArm: null, leftForearm: null, rightArm: null, rightForearm: null, rightThigh: null, rightShin: null, rightFoot: null, hipsAt: null },
  { t: 5, hips: [6, -22, 10], spine: [16, -8, 14], chest: [6, -14, 8], head: [6, -18, -6], rightThigh: [-26, -14, -28], rightShin: 30, rightFoot: -4, leftArm: [-10, 0, 64], leftForearm: -36, rightArm: [22, 0, -40], rightForearm: -56, hipsAt: [-.1, -.09, 0] },
  { t: 8, hips: [8, -18, 10], spine: [18, -6, 14], chest: [6, -10, 8], head: [4, 0, -8], rightThigh: [-22, -12, -30], rightShin: 44, rightFoot: -8, leftArm: [-14, 0, 60], leftForearm: -40, rightArm: [24, 0, -40], rightForearm: -56, hipsAt: [-.1, -.12, 0] },
  { t: 13, hips: [8, 18, -8], spine: [16, 6, -10], chest: [4, 10, -4], head: [2, 10, 4], rightThigh: [8, -6, -16], rightShin: 16, rightFoot: 20, leftArm: [22, 0, 36], leftForearm: -54, rightArm: [-28, 0, -34], rightForearm: -58, hipsAt: [.05, -.04, .02] },
  { t: 18, ...RELEASE, hipsAt: null },
] });
/** Rolled across with the sole: the standing leg hops along, the hips turn after the ball. The right boot goes to his left. */
export const BALL_ROLL = compileClip({ length: 23, keys: [
  { t: 0, hips: [2, -6, 0], spine: 8, chest: [2, -4], head: 18, leftArm: [-6, 0, 44], leftForearm: -44, rightArm: [6, 0, -44], rightForearm: -44, hipsAt: [0, -.02, 0] },
  { t: 6, hips: [2, -4, -4], spine: [10, 0, -4], chest: [4, -8], head: 20, leftArm: [-18, 0, 66], leftForearm: -36, rightArm: [16, 0, -60], rightForearm: -36, hipsAt: [.02, -.04, 0] },
  { t: 13, hips: [4, 14, -8], spine: [14, 4, -6], chest: [4, -10], head: 16, leftArm: [8, 0, 58], leftForearm: -40, rightArm: [-26, 0, -48], rightForearm: -44, hipsAt: [.06, -.05, 0] },
  { t: 23, hips: null, spine: null, chest: null, head: null, leftArm: null, leftForearm: null, rightArm: null, rightForearm: null, hipsAt: null },
] });
/** Dragged back: weight on the standing leg, seat goes back, the sole pulls the ball under him and the body follows it. */
export const DRAG_BACK = compileClip({ length: 25, keys: [
  { t: 0, hips: [4, 0, 0], spine: 10, chest: 4, head: 18, leftArm: [-14, 0, 44], leftForearm: -40, rightArm: [10, 0, -40], rightForearm: -44, hipsAt: [.02, -.03, 0] },
  { t: 6, hips: [8, -6, -4], spine: 20, chest: [6, -4], head: 14, leftArm: [-34, 0, 60], leftForearm: -30, rightArm: [14, 0, -58], rightForearm: -36, hipsAt: [.04, -.1, -.06] },
  { t: 14, hips: [4, -18, -4], spine: 16, chest: [4, -10], head: 18, leftArm: [-10, 0, 62], leftForearm: -36, rightArm: [-16, 0, -56], rightForearm: -40, hipsAt: [.03, -.08, -.05] },
  { t: 25, hips: null, spine: null, chest: null, head: null, leftArm: null, leftForearm: null, rightArm: null, rightForearm: null, hipsAt: null },
] });
/** Full turn over the ball to his right: first the right sole, back to the opponent, then the left one takes it along. */
export const ROULETTE = compileClip({ length: 30, keys: [
  { t: 0, hips: [2, 0, 0], spine: 8, chest: [2, -8], head: 14, leftArm: [-6, 0, 40], leftForearm: -46, rightArm: [6, 0, -40], rightForearm: -46, hipsAt: [0, -.02, 0] },
  { t: 7, hips: [6, -70, -2], spine: 14, chest: [4, -16], head: [14, 24], leftArm: [-26, 0, 74], leftForearm: -24, rightArm: [22, 0, -62], rightForearm: -36, hipsAt: [0, -.08, 0] },
  { t: 14, hips: [6, -180, 0], spine: 16, chest: [4, -14], head: [10, -34], leftArm: [-14, 0, 78], leftForearm: -20, rightArm: [18, 0, -74], rightForearm: -26, hipsAt: [0, -.09, 0] },
  { t: 21, hips: [6, -286, 2], spine: 14, chest: [4, -10], head: [12, -30], leftArm: [-20, 0, 66], leftForearm: -32, rightArm: [16, 0, -60], rightForearm: -36, hipsAt: [0, -.06, 0] },
  { t: 27, hips: [4, -356, 0], spine: 10, chest: [2, 2], head: 6, leftArm: [-8, 0, 44], leftForearm: -46, rightArm: [8, 0, -42], rightForearm: -46, hipsAt: [0, -.03, 0] },
  { t: 30, hips: [2, -360, 0], spine: null, chest: null, head: null, leftArm: null, leftForearm: null, rightArm: null, rightForearm: null, hipsAt: null },
] });
/** Pushed far ahead with the outside of the laces, and off after it: trunk low, arms already sprinting. */
export const KNOCK_ON = compileClip({ length: 16, keys: [
  { t: 0, hips: [6, -4, 0], spine: 14, chest: [4, -4], head: 8, rightThigh: [-22, 6, 0], rightShin: 24, rightFoot: 20, leftArm: [-14, 0, 32], leftForearm: -66, rightArm: [16, 0, -28], rightForearm: -66 },
  { t: 3.5, hips: [8, 10, -2], spine: 20, chest: [4, -10], head: -4, rightThigh: [-58, 4, 2], rightShin: 14, rightFoot: 18, leftArm: [-52, 0, 24], leftForearm: -78, rightArm: [48, 0, -24], rightForearm: -70 },
  { t: 8, hips: [8, 4, 0], spine: 20, chest: [2, -4], head: -8, rightThigh: [-38, 0, 0], rightShin: 28, rightFoot: 0, leftArm: [-28, 0, 20], leftForearm: -80, rightArm: [26, 0, -20], rightForearm: -78 },
  { t: 16, ...RELEASE },
] });
/** Through the legs: a short poke with the toe, low and quick, the shoulder already past the man. */
export const NUTMEG = compileClip({ length: 18, keys: [
  { t: 0, hips: [6, 0, -4], spine: 12, chest: [4, 0, -2], head: 16, rightThigh: [-24, -16, -4], rightShin: 26, rightFoot: [-4, -10], leftArm: [-8, 0, 52], leftForearm: -44, rightArm: [10, 0, -42], rightForearm: -52 },
  { t: 3.5, hips: [8, 12, -8], spine: [16, 0, -6], chest: [4, -4, -4], head: 6, rightThigh: [-42, -20, -4], rightShin: 14, rightFoot: [-6, -10], leftArm: [-26, 0, 54], leftForearm: -46, rightArm: [26, 0, -42], rightForearm: -50 },
  { t: 9, hips: [10, 20, -6], spine: [20, 0, -8], chest: [4, -6, -4], head: -4, rightThigh: [-30, -4, 0], rightShin: 36, rightFoot: 0, leftArm: [-30, 0, 36], leftForearm: -62, rightArm: [28, 0, -34], rightForearm: -62 },
  { t: 18, ...RELEASE },
] });
/** Flicked over the man: toes under the ball, the knee whips it up, the eyes follow it. */
export const FLICK_UP = compileClip({ length: 20, keys: [
  { t: 0, hips: [0, 0, -4], spine: 6, chest: 2, head: 18, rightThigh: [-22, 0, -2], rightShin: 34, rightFoot: -18, leftArm: [-10, 0, 58], leftForearm: -30, rightArm: [-10, 0, -54], rightForearm: -34 },
  { t: 3.5, hips: [-8, 4, -6], spine: -6, chest: -4, head: 2, rightThigh: [-72, 0, -2], rightShin: 46, rightFoot: -26, leftArm: [-40, 0, 78], leftForearm: -22, rightArm: [-36, 0, -74], rightForearm: -26 },
  { t: 8, hips: [-4, 4, -2], spine: 0, chest: -6, head: -22, rightThigh: [-50, 0, 0], rightShin: 62, rightFoot: -8, leftArm: [-26, 0, 54], leftForearm: -40, rightArm: [-22, 0, -52], rightForearm: -42 },
  { t: 20, ...RELEASE },
] });
/** The trick went wrong: he runs on, looks back for the ball and brakes. */
export const SKILL_FAILED = compileClip({ length: 19, keys: [
  { t: 0, hips: null, spine: null, chest: null, head: null, leftArm: null, leftForearm: null, rightArm: null, rightForearm: null },
  { t: 5, hips: [10, 12, 6], spine: [22, 4, 6], chest: [8, 8, 2], head: 12, leftArm: [24, 0, 64], leftForearm: -40, rightArm: [-34, 0, -58], rightForearm: -46 },
  { t: 11, hips: [6, -8, -2], spine: [16, -4, -2], chest: [6, -8], head: 6, leftArm: [-20, 0, 48], leftForearm: -50, rightArm: [10, 0, -46], rightForearm: -48 },
  { t: 19, hips: null, spine: null, chest: null, head: null, leftArm: null, leftForearm: null, rightArm: null, rightForearm: null },
] });
/** In the wall: hands in front, a little dip, up with drawn heels, down on soft knees. */
export const WALL_JUMP = compileClip({ length: 24, keys: [
  { t: 0, spine: 10, chest: 4, head: -4, leftThigh: -18, leftShin: 38, leftFoot: -20, rightThigh: -18, rightShin: 38, rightFoot: -20, leftArm: [2, 0, 8], leftForearm: [-62, -30], rightArm: [2, 0, -8], rightForearm: [-62, 30], hipsAt: [0, -.06, 0] },
  { t: 4, spine: 4, chest: 0, head: -8, leftThigh: -4, leftShin: 14, leftFoot: 34, rightThigh: -4, rightShin: 14, rightFoot: 34, leftArm: [12, 0, 12], leftForearm: [-74, -34], rightArm: [12, 0, -12], rightForearm: [-74, 34], hipsAt: [0, .08, 0] },
  { t: 12, spine: 12, chest: 4, head: [2, 0, 4], leftThigh: -34, leftShin: 72, leftFoot: 30, rightThigh: -28, rightShin: 78, rightFoot: 30, leftArm: [14, 0, 12], leftForearm: [-78, -36], rightArm: [14, 0, -12], rightForearm: [-78, 36], hipsAt: [0, .36, 0] },
  { t: 19, spine: 8, chest: 2, head: 2, leftThigh: -14, leftShin: 20, leftFoot: 22, rightThigh: -12, rightShin: 18, rightFoot: 24, leftArm: [6, 0, 14], leftForearm: [-70, -32], rightArm: [6, 0, -14], rightForearm: [-70, 32], hipsAt: [0, .06, 0] },
  { t: 24, spine: null, chest: null, head: null, leftThigh: null, leftShin: null, leftFoot: null, rightThigh: null, rightShin: null, rightFoot: null, leftArm: null, leftForearm: null, rightArm: null, rightForearm: null, hipsAt: null },
] });
/** Throw-in, from the moment the ball leaves both hands over the head: trunk and arms come through, the rear foot drags. */
export const THROW_IN = compileClip({ length: 27, keys: [
  { t: 0, hips: [0, 0, 0], spine: -10, chest: -12, head: -6, leftArm: [-146, 0, 6], leftForearm: -44, rightArm: [-146, 0, -6], rightForearm: -34, leftHand: 10, rightHand: 10, leftFootAt: [.12, 0, .2], rightFootAt: [-.12, .05, -.24, 34], hipsAt: [0, -.03, 0] },
  // The simulation has let the ball go already; the hands still go over the head first, or it would look like a push from the chest.
  { t: 5, hips: [2, 0, 0], spine: -4, chest: -4, head: -8, leftArm: [-150, 0, 6], leftForearm: -40, rightArm: [-150, 0, -6], rightForearm: -30, leftHand: 0, rightHand: 0, leftFootAt: [.12, 0, .2], rightFootAt: [-.12, .06, -.22, 40], hipsAt: [0, -.03, .03] },
  { t: 8.5, hips: [8, 0, 0], spine: 18, chest: 10, head: -16, leftArm: [-134, 0, 6], leftForearm: -8, rightArm: [-134, 0, -6], rightForearm: -8, leftHand: -24, rightHand: -24, leftFootAt: [.12, 0, .2], rightFootAt: [-.12, .07, -.2, 44], hipsAt: [0, -.04, .08] },
  { t: 13, hips: [10, 0, 0], spine: 28, chest: 12, head: -20, leftArm: [-106, 0, 14], leftForearm: -8, rightArm: [-106, 0, -14], rightForearm: -8, leftHand: -30, rightHand: -30, leftFootAt: [.12, 0, .2], rightFootAt: [-.12, .05, -.06, 34], hipsAt: [0, -.05, .11] },
  { t: 19, hips: [6, 0, 0], spine: 14, chest: 6, head: -10, leftArm: [-50, 0, 14], leftForearm: -30, rightArm: [-50, 0, -14], rightForearm: -30, leftHand: -8, rightHand: -8, leftFootAt: [.12, 0, .16], rightFootAt: [-.12, 0, .06, 0], hipsAt: [0, -.03, .08] },
  { t: 27, hips: null, spine: null, chest: null, head: null, leftArm: null, leftForearm: null, rightArm: null, rightForearm: null, leftHand: null, rightHand: null, leftFootAt: null, rightFootAt: null, hipsAt: null },
] });

/** The coiled body while the shoot button is held (full power); laid over whatever the legs do. */
export const CHARGE = compileClip({ length: 1, keys: [
  { t: 0, hips: [0, -14, -3], spine: [2, -4], chest: [-4, -14], head: 12, rightThigh: [30, -8, -6], rightShin: 62, rightFoot: 24, leftArm: [26, 0, 62], leftForearm: -22, rightArm: [-28, 0, -28], rightForearm: -48 },
] });
/** While running only the trunk and the arms coil; the kicking leg joins in when he stands. */
export const CHARGE_BODY = jointMask({ rightThigh: 0, rightShin: 0, rightFoot: 0, hips: 0, head: .4 }, .8);
export const CHARGE_LEG = jointMask({ hips: .8, rightThigh: 1, rightShin: 1, rightFoot: 1 }, 0);
export const KICKING_LEG = jointMask({ rightThigh: 1, rightShin: 1, rightFoot: 1 }, 0);
/** A jump keeps its legs after the gait was settled. */
export const LEGS_ONLY = jointMask({ leftThigh: 1, leftShin: 1, leftFoot: 1, rightThigh: 1, rightShin: 1, rightFoot: 1 }, 0);
