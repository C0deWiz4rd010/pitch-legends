import { clamp } from '../util';
import { FULL_PITCH, GOAL_WIDTH } from './match-types';

/** Angle quality from the lateral offset to the goal centre: 1 central, 0.25 at the touchline. */
export function shotAngleQuality(lateralOffset: number, pitchWidth = FULL_PITCH.width): number {
  return clamp(1 - Math.abs(lateralOffset) / (pitchWidth / FULL_PITCH.width * 31), 0.25, 1);
}

/** Expected-goals estimate for a foot shot; headers use a lower conversion. A small goal looks from near like a full one from further away. */
export function shotXg(distanceToGoal: number, lateralOffset: number, finishing: number, pressure: number, header = false,
  pitchWidth = FULL_PITCH.width, goalAperture?: number): number {
  const angle = shotAngleQuality(lateralOffset, pitchWidth);
  const quality = goalAperture === undefined ? angle : 0.65 * angle + 0.35 * goalAperture;
  const base = 0.65 * Math.exp(-distanceToGoal * (FULL_PITCH.goalWidth / GOAL_WIDTH) / 13) * quality + finishing / 1800 - pressure * 0.025;
  return clamp(header ? base * 0.55 : base, 0.015, 0.75);
}

/** Opening between the posts relative to the opening seen straight on at the same depth. */
export function goalAngleQuality(depth: number, lateral: number, goalWidth: number): number {
  const x = Math.max(0.25, depth);
  const half = goalWidth / 2;
  const opening = Math.atan2(lateral + half, x) - Math.atan2(lateral - half, x);
  return clamp(opening / (2 * Math.atan2(half, x)), 0, 1);
}
