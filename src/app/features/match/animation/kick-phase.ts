/** Small timing curves shared by the pose modules. Pure functions, so the studio, the match, replays and the tests all show the same thing. */
export function smooth(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / Math.max(1e-9, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Length of the cross-fade into an action: short for kicks with a wind-up, so the swing is not smeared out by the blend. */
export function blendSecondsFor(contactTicks: number | undefined, base = 0.14): number {
  return contactTicks && contactTicks > 0 ? Math.max(0.025, Math.min(base, contactTicks / 60 * 0.35)) : base;
}

/**
 * Load on the injured leg during a limping step: 1 at mid-stance of that leg, 0 while it swings. `cycle` is the gait cycle,
 * `hurtSide` is 0 for the left and 0.5 for the right leg (the offset the gait gives each foot).
 */
export function limpLoad(cycle: number, hurtOffset: number): number {
  const t = (((cycle + hurtOffset) % 1) + 1) % 1;
  return t < 0.25 ? Math.sin(Math.min(1, t / 0.25) * Math.PI) : 0;
}
