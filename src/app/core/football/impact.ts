import type { MatchEvent } from '../../models/match.model';

/** What was hit. Sound, camera, net and vibration all take their strength from here; the match itself never reads it. */
export type ImpactKind = 'pass' | 'shot' | 'block' | 'save' | 'post' | 'goal';
export interface Impact { kind: ImpactKind; /** Soft, firm or full. */ step: 1 | 2 | 3; /** The same as a share: 1/3, 2/3 or 1. */ strength: number }

/** Ball speeds in m/s from which a hit counts as firm and as full. */
const STEPS: Record<ImpactKind, readonly [firm: number, full: number]> = {
  pass: [15, 23], shot: [24, 31], block: [18, 26], save: [16, 25], post: [16, 25], goal: [14, 24],
};
/** Camera impulse per step. A pass never moves the camera. */
const SHAKE: Record<ImpactKind, readonly [number, number, number]> = {
  pass: [0, 0, 0], shot: [0, 0.05, 0.12], block: [0.08, 0.15, 0.22], save: [0.06, 0.14, 0.24], post: [0.2, 0.35, 0.48], goal: [0.36, 0.5, 0.68],
};

export function impactOf(kind: ImpactKind, ballSpeed: number): Impact {
  const [firm, full] = STEPS[kind];
  const step = ballSpeed >= full ? 3 : ballSpeed >= firm ? 2 : 1;
  return { kind, step, strength: step / 3 };
}

export function impactShake({ kind, step }: Impact): number {
  return SHAKE[kind][step - 1];
}

/** The hit behind a match event, if there is one. */
export function eventImpact(event: Pick<MatchEvent, 'type' | 'messageKey'>): ImpactKind | null {
  if (event.type === 'goal') return 'goal';
  if (event.type === 'save') return 'save';
  if (event.messageKey === 'match.post') return 'post';
  return event.messageKey === 'match.blocked' || event.messageKey === 'match.blockedOwn' || event.messageKey === 'match.deflected' || event.messageKey === 'match.slipThrough' ? 'block' : null;
}
