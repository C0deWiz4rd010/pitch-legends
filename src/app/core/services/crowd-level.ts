/** How loud the ground is, 0 to 1: a base that follows the play, and swells that rise above it, hold and sink back slowly. */
export class CrowdLevel {
  /** Time constants in seconds: quick to rise, slow to settle, and how fast the base follows the play. */
  static readonly RISE = 0.12;
  static readonly FALL = 0.9;
  static readonly FOLLOW = 0.25;
  private base = 0.12;
  private peak = 0;
  private holdUntil = -Infinity;

  /** Returns whether it changed enough to be heard. The base never cuts a swell short. */
  follow(value: number): boolean {
    const level = Math.max(0.08, Math.min(1, value));
    if (Math.abs(level - this.base) <= 0.02) return false;
    this.base = level;
    return true;
  }

  /** `hold` is how many seconds it stays up there. A weaker one during a stronger one only keeps it going for a little. */
  swell(level: number, hold: number, now: number): void {
    const wanted = Math.min(1, level);
    if (now < this.holdUntil && wanted < this.peak) { this.holdUntil = Math.max(this.holdUntil, now + hold * 0.5); return; }
    this.peak = wanted;
    this.holdUntil = now + hold;
  }

  /** Where the volume goes from `now` on, and when and where to after that. */
  plan(now: number): { level: number; ease: number; then: { level: number; at: number; ease: number } | null } {
    const { base, peak, holdUntil } = this;
    if (now < holdUntil && peak > base) return { level: peak, ease: CrowdLevel.RISE, then: { level: base, at: holdUntil, ease: CrowdLevel.FALL } };
    // Still on its way down: a small move of the ball must not hurry it.
    return { level: base, ease: now - holdUntil < CrowdLevel.FALL * 3 ? CrowdLevel.FALL : CrowdLevel.FOLLOW, then: null };
  }
}
