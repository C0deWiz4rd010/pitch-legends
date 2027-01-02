import type { MatchEvent } from '../../models/match.model';
import { len2 } from './match-types';

/** What was hit. Sound, camera, net and vibration all take their strength from here; the match itself never reads it. */
export type ImpactKind = 'pass' | 'shot' | 'block' | 'save' | 'post' | 'goal' | BodyKind;
/** Hits between bodies: a standing tackle, a slide, a shoulder that lands, a man who goes down. */
export type BodyKind = 'tackle' | 'slide' | 'shoulder' | 'fall';
export interface Impact { kind: ImpactKind; /** Soft, firm or full. */ step: 1 | 2 | 3; /** The same as a share: 1/3, 2/3 or 1. */ strength: number }

/** Speeds in m/s from which a hit counts as firm and as full: of the ball, or at which two bodies meet. */
const STEPS: Record<ImpactKind, readonly [firm: number, full: number]> = {
  pass: [15, 23], shot: [24, 31], block: [18, 26], save: [16, 25], post: [16, 25], goal: [14, 24],
  tackle: [3.5, 5.5], slide: [1.5, 4], shoulder: [7, 9], fall: [6, 8.5],
};
/** Camera impulse per step. A pass never moves the camera. */
const SHAKE: Record<ImpactKind, readonly [number, number, number]> = {
  pass: [0, 0, 0], shot: [0, 0.05, 0.12], block: [0.08, 0.15, 0.22], save: [0.06, 0.14, 0.24], post: [0.2, 0.35, 0.48], goal: [0.36, 0.5, 0.68],
  tackle: [0, 0.07, 0.13], slide: [0.04, 0.1, 0.17], shoulder: [0, 0.07, 0.14], fall: [0.08, 0.13, 0.2],
};
/** Seconds the picture stands still on the hit. Only what is hard stops it: a soft touch in midfield must not. */
const STOP: Partial<Record<ImpactKind, readonly [number, number, number]>> = {
  block: [0, 0.03, 0.045], tackle: [0, 0.03, 0.045], slide: [0, 0.04, 0.055], shoulder: [0, 0.03, 0.045], fall: [0.04, 0.05, 0.06],
};

export function impactOf(kind: ImpactKind, speed: number): Impact {
  const [firm, full] = STEPS[kind];
  const step = speed >= full ? 3 : speed >= firm ? 2 : 1;
  return { kind, step, strength: step / 3 };
}

export function impactShake({ kind, step }: Impact): number {
  return SHAKE[kind][step - 1];
}

export function impactStop({ kind, step }: Impact): number {
  return STOP[kind]?.[step - 1] ?? 0;
}

/** The hit behind a match event, if there is one. */
export function eventImpact(event: Pick<MatchEvent, 'type' | 'messageKey'>): ImpactKind | null {
  if (event.type === 'goal') return 'goal';
  if (event.type === 'save') return 'save';
  if (event.messageKey === 'match.post') return 'post';
  return event.messageKey === 'match.blocked' || event.messageKey === 'match.blockedOwn' || event.messageKey === 'match.deflected' || event.messageKey === 'match.slipThrough' ? 'block' : null;
}

/** So far from the outside of the frame (metres, measured to the ball's middle) the ground still groans. */
export const NEAR_MISS = 1.1;

/** How close a ball went past the frame, 0 (no near miss) to 1 (a hair's breadth); `aside` is the distance to the middle of the goal. */
export function missCloseness(aside: number, height: number, goalWidth: number, goalHeight: number): number {
  const beside = Math.max(0, Math.abs(aside) - goalWidth / 2), above = Math.max(0, height - goalHeight);
  // Inside the mouth it is no miss at all.
  if (!beside && !above) return 0;
  return Math.max(0, 1 - len2(beside, above) / NEAR_MISS);
}
