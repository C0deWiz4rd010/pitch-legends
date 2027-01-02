import type { ArcadeActor } from '../src/app/core/football/match-types';
import type { ArcadeMatch } from '../src/app/core/services/arcade-match';
import type { MatchCommand } from '../src/app/models/match.model';

export const ANSWERS = ['chip', 'cut', 'feint', 'earlyShot', 'goRound'] as const;
export type Answer = (typeof ANSWERS)[number];
/** Ticks until somebody who watches the keeper has seen what he shows and pressed something: 0.2 to 0.3 s, he is waiting for it. */
const SEES = 12, SEES_SPREAD = 6;

/**
 * Somebody who knows one answer to a keeper who comes out, and plays it well: he runs at him, watches, and answers what the keeper shows.
 *   chip       lifts it over him as he goes down
 *   cut        pulls the ball to the side with a trick, then finishes
 *   feint      swings for a shot and takes the ball along to the side, then finishes
 *   earlyShot  does not wait for him: low into the corner he leaves open as soon as he sinks
 *   goRound    comes at a jog, and when he goes down it is a sprint round the outside and in
 */
export class DuelPlayer {
  private held = 0;
  private aimY = 0;
  private seenSince = 0;
  private answered = 0;
  private side = 0;
  private readonly slow: number;

  constructor(private readonly m: ArcadeMatch, private readonly answer: Answer, seed: number) { this.slow = SEES + (seed * 7) % (SEES_SPREAD + 1); }

  move(me: ArcadeActor): Partial<MatchCommand> {
    const { m, answer } = this, middle = m.pitch.width / 2, clampOne = (value: number) => Math.max(-1, Math.min(1, value));
    const keeper = m.actors.find((actor) => actor.active && actor.side !== me.side && actor.player.positionGroup === 'GK');
    const c: Partial<MatchCommand> = { moveX: 1, moveY: clampOne((middle - me.y) / 12), sprint: true, aimX: 1 };
    if (!keeper) return c;
    const gap = Math.hypot(keeper.x - me.x, keeper.y - me.y), state = keeper.keeper, left = m.pitch.length - me.x;
    const shows = !!state?.duel && state.duel.kind !== 'stay' || !!state?.dive;
    if (shows) this.seenSince ||= m.tick; else if (!this.answered) this.seenSince = 0;
    const sees = !!this.seenSince && m.tick - this.seenSince >= this.slow;
    this.side ||= Math.sign(middle - me.y) || 1;
    if (this.held) return this.shoot(c);
    // The keeper as he sees him, in front of the goal line: the corner with more room beside him.
    const seen = me.y + (keeper.y - me.y) * left / Math.max(0.5, keeper.x - me.x), open = seen > middle ? -0.8 : 0.8;
    if (this.answered) {
      const since = m.tick - this.answered;
      if (answer === 'goRound') {
        const ahead = keeper.x - me.x, clear = ahead < 0.4 || Math.abs(me.y - keeper.y) > 1.6 && since > 20;
        if (clear && left < 12) { this.aimY = clampOne((middle - me.y) / 6) * 0.5; return this.shoot(c); }
        return { ...c, moveX: since < 12 ? 0.3 : 1, moveY: since < 12 ? this.side : clampOne((keeper.y + this.side * 2.2 - me.y) / 3) };
      }
      // Past him: straight on to goal, and in as soon as the way is free.
      if (since < 12) return { ...c, moveX: 0.35, moveY: this.side, sprint: false };
      if (left < 11 || since > 30) { this.aimY = clampOne((me.y - keeper.y) * 0.8 || open); return this.shoot(c); }
      return { ...c, moveX: 1, moveY: clampOne((middle - me.y) / 6) };
    }
    if (left < 20) Object.assign(c, { sprint: false });
    if (!sees) {
      // He stays on his feet and it gets too close: a low one past him.
      if (gap < 2.6 && !shows) { this.aimY = open; return this.shoot(c); }
      return c;
    }
    if (answer === 'chip' && state?.duel?.kind !== 'spread') { this.aimY = clampOne((middle - me.y) / 20); this.held = 1; return { ...c, sprint: false, lob: true, shoot: true, aimY: this.aimY }; }
    if (answer === 'chip' || answer === 'earlyShot') { this.aimY = open; return this.shoot(c); }
    this.answered = m.tick;
    if (answer === 'cut') return { ...c, sprint: false, moveX: 0, moveY: this.side, skill: true };
    if (answer === 'feint') { this.held = -1; return { ...c, sprint: false, shoot: true }; }
    this.side = Math.sign(me.y - keeper.y) || this.side;
    return { ...c, sprint: true, moveX: 0.3, moveY: this.side };
  }

  private shoot(c: Partial<MatchCommand>): Partial<MatchCommand> {
    const { answer } = this;
    if (this.held < 0) {
      // Press, let go, and in the swing the modifier with the stick to the side.
      this.held--;
      if (this.held < -6) this.held = 0;
      return { ...c, sprint: false, moveX: 0, moveY: this.side, modifier: this.held <= -3 };
    }
    this.held++;
    const lob = answer === 'chip' && this.held > 1 && this.chipping;
    return { ...c, aimY: this.aimY, lob, shoot: this.held <= 5, moveX: 0.6 };
  }
  private get chipping(): boolean { return this.held > 1 && Math.abs(this.aimY) < 0.8; }
}
