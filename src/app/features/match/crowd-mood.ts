import type { ArcadeMatch } from '../../core/services/arcade-match';
import type { MatchEvent, Side } from '../../models/match.model';

/** Ticks until half of the pressure of an attack is forgotten. */
const HALF_LIFE = 15 * 60;
/** How much a side's own chances carry the ground compared with those of the visitors. */
const VISITORS = 0.6;

/**
 * What the ground feels from the last minutes: shots, corners, saves and the woodwork build up pressure that wears off again. Together with
 * how close the ball is to a goal it gives the murmur under everything else. Only listens to the match.
 */
export class CrowdMood {
  private home = 0;
  private away = 0;
  private tick = 0;

  reset(tick = 0): void {
    this.home = this.away = 0;
    this.tick = tick;
  }

  note(event: MatchEvent): void {
    const own = event.side, other: Side | null = own && (own === 'home' ? 'away' : 'home');
    if (event.type === 'shot') this.add(own, 0.16 + Math.min(0.5, Number(event.params?.['xG'] ?? 0)) * 0.6);
    else if (event.type === 'corner') this.add(own, 0.16);
    // A save is booked for the side of the keeper: the pressure is the other one's.
    else if (event.type === 'save') this.add(other, 0.14);
    else if (event.messageKey === 'match.post') this.add(own, 0.25);
  }

  /** 0.1 (a murmur) to about 0.85, so that a goal still stands out. */
  level(match: ArcadeMatch): number {
    const passed = Math.max(0, match.tick - this.tick), { length } = match.pitch;
    this.tick = match.tick;
    if (passed) { const left = Math.exp(-Math.LN2 * passed / HALF_LIFE); this.home *= left; this.away *= left; }
    const near = length * 0.28, { x } = match.ball, toHomeGoal = match.attackDirection('home') > 0 ? x : length - x;
    const attack = Math.max(0, 1 - (length - toHomeGoal) / near), threat = Math.max(0, 1 - toHomeGoal / near);
    return 0.1 + Math.max(attack, threat * 0.85) * 0.45 + Math.min(1, this.home + this.away * VISITORS) * 0.3;
  }

  private add(side: Side | null, amount: number): void {
    if (side === 'home') this.home = Math.min(1, this.home + amount);
    else if (side === 'away') this.away = Math.min(1, this.away + amount);
  }
}
