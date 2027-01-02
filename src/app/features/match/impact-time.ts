/**
 * Presentation-only time scale after a big moment (woodwork, a flying save): the picture freezes for a few frames, then
 * runs in slow motion and eases back. It scales the wall-clock time fed to the fixed-step loop and never the simulation
 * itself, so every tick stays 1/60 s and the match stays deterministic.
 */
export const IMPACT_TIME = {
  /** Seconds the picture stands still. */
  freeze: 0.09,
  /** Seconds of slow motion after the freeze, and the speed it starts at. */
  slow: 0.55,
  slowScale: 0.4,
  /** Seconds before the next moment may slow the match again. */
  cooldown: 6,
  /** Freeze on the frame the ball crosses the line, before the celebration. */
  goalFreeze: 0.12,
} as const;

export function impactTimeScale(secondsSince: number): number {
  if (!(secondsSince >= 0)) return 1;
  if (secondsSince < IMPACT_TIME.freeze) return 0;
  const progress = (secondsSince - IMPACT_TIME.freeze) / IMPACT_TIME.slow;
  if (progress >= 1) return 1;
  return IMPACT_TIME.slowScale + (1 - IMPACT_TIME.slowScale) * progress * progress;
}

/** Seconds of play before the next hard hit may stop the picture again, so that a scramble in midfield does not stutter. */
export const HIT_STOP_COOLDOWN = 1.5;
/** Metres from the ball within which a hit stops the picture: whoever follows the play must see why it stood still. */
export const STOP_RANGE = 12;

/**
 * The short stop on a hard tackle, a shoulder or a fall. It is taken out of the wall-clock time before that reaches the fixed-step
 * loop, to the millisecond and whatever the frame rate is. No tick is lost, the match only waits.
 */
export class HitStop {
  private left = 0;
  private sinceLast = Infinity;

  /** Returns whether the picture stops: not while it still stands, and not again within the cooldown. */
  hit(seconds: number): boolean {
    if (seconds <= 0 || this.sinceLast < HIT_STOP_COOLDOWN) return false;
    this.left = seconds;
    this.sinceLast = 0;
    return true;
  }

  /** What is left of the time that passed. */
  take(seconds: number): number {
    const held = Math.min(this.left, seconds), rest = seconds - held;
    this.left -= held;
    this.sinceLast += rest;
    return rest;
  }

  reset(): void {
    this.left = 0;
    this.sinceLast = Infinity;
  }
}
