import { keeperIsAlone } from '../src/app/core/football/ai/keeper';
import type { ArcadeActor } from '../src/app/core/football/match-types';
import type { ArcadeMatch } from '../src/app/core/services/arcade-match';

/** From here on (m) he leaves the straight way to goal, and how far beside the keeper he means to pass him. Against today's keeper every pair from 8 to 16 and 1.5 to 2.4 gets in. */
const NEAR = 12, BESIDE = 2.1;

/** Where a man with the ball has to steer, in the direction of attack; `past` once the keeper is behind him. */
export interface RoundMove { moveX: number; moveY: number; past: boolean }

/**
 * Somebody who goes round the keeper instead of shooting: at goal until the keeper is near, then past him on the side on which he does not
 * stand, then in front of the goal line. Nothing as long as he is too far away from both. Counts how often he gets at a keeper who is on his own.
 */
export class RoundKeeper {
  /** Times he was alone with the keeper, and the tick in which he last was. */
  duels = 0;
  metAt = -1000;
  /** Which way round: settled once, until the keeper is behind him or the ball is gone. */
  private way = 0;

  constructor(private readonly m: ArcadeMatch) {}

  lost(): void { this.way = 0; }

  move(me: ArcadeActor): RoundMove | null {
    const { m } = this, { length, width } = m.pitch, direction = m.attackDirection(me.side), middle = width / 2, scale = length / 105, left = direction > 0 ? length - me.x : me.x;
    const keeper = m.actors.find((actor) => actor.active && actor.side !== me.side && actor.player.positionGroup === 'GK');
    const ahead = keeper ? (keeper.x - me.x) * direction : -1;
    if (keeper && ahead > -0.5 && Math.hypot(ahead, keeper.y - me.y) < NEAR * Math.sqrt(scale)) {
      if (keeperIsAlone(m, keeper, me, direction > 0 ? -1 : 1)) {
        if (m.tick - this.metAt > 120) this.duels++;
        this.metAt = m.tick;
      }
      // Straight at him it is the side towards the middle.
      this.way ||= Math.abs(me.y - keeper.y) > 0.4 ? Math.sign(me.y - keeper.y) : Math.sign(middle - me.y) || 1;
      return { ...towards(Math.max(0.6, ahead), keeper.y + this.way * BESIDE - me.y), past: false };
    }
    this.way = 0;
    if (left > 20 * scale) return null;
    // Between the posts well before the line, or the ball runs out beside them.
    const inside = m.pitch.goalWidth * 0.25, y = Math.max(middle - inside, Math.min(middle + inside, me.y));
    return { ...towards(Math.max(0.3, left - 2), y - me.y), past: ahead < 0 };
  }
}

function towards(forward: number, across: number): { moveX: number; moveY: number } {
  const gap = Math.hypot(forward, across) || 1;
  return { moveX: forward / gap, moveY: across / gap };
}
