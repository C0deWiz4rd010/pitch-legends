import { ArcadeActor, ArcadeBall, len2 } from './match-types';
import { MATCH_TUNING as T } from './tuning';

/** What a strike does to the width of its scatter, part by part; every share is 0 for the ideal strike and `total` multiplies the cone. */
export interface StrikeSetup {
  /** Pace of the run. */
  run: number;
  /** Hips turned away from the target. */
  body: number;
  /** Ball on the side of the weaker foot, across the standing leg. */
  foot: number;
  /** Ball under, behind or too far in front of the body; negative when it lies ready beside the standing foot. */
  place: number;
  /** Bouncing or dropping ball. */
  bounce: number;
  total: number;
}

const share = (value: number): number => Math.max(0, Math.min(1, value));

/**
 * How well a player is set to strike this ball at a target: the one place that decides it. The real shot, the AI's wish to shoot and the
 * cone on the grass all read it. No dice and no state, so asking never changes anything.
 */
export function strikeSetup(actor: Pick<ArcadeActor, 'x' | 'y' | 'vx' | 'vy' | 'facingX' | 'facingY' | 'player'>,
  ball: Pick<ArcadeBall, 'x' | 'y' | 'z' | 'vz'>, targetX: number, targetY: number): StrikeSetup {
  const t = T.strike;
  const toX = targetX - actor.x, toY = targetY - actor.y, gap = len2(toX, toY) || 1;
  const facing = (actor.facingX * toX + actor.facingY * toY) / gap;
  const pace = len2(actor.vx, actor.vy) / 9.4;
  const ballX = ball.x - actor.x, ballY = ball.y - actor.y;
  const ahead = ballX * actor.facingX + ballY * actor.facingY;
  const right = actor.facingX * ballY - actor.facingY * ballX;
  // Positive on the side of the foot he strikes with; a two-footed player always has it there.
  const side = actor.player.foot === 'Both' ? Math.abs(right) : actor.player.foot === 'Left' ? -right : right;
  const run = t.run * Math.min(1.2, pace * pace);
  const body = t.turn * (1 - facing);
  const foot = t.wrongSide * share((-side - 0.12) / 0.4);
  const under = t.under * Math.max(0, Math.min(2, (0.25 - ahead) / 0.35));
  const stretch = t.stretch * Math.max(0, Math.min(1.5, (ahead - 1) / 0.45));
  // Ready to be hit: beside the standing foot, a little ahead of it.
  const ready = t.set * share((side - 0.06) / 0.12) * share((0.75 - side) / 0.2) * share((ahead - 0.15) / 0.12) * share((1.05 - ahead) / 0.2);
  const place = under + stretch - ready;
  const bounce = t.bounce * share((ball.z - 0.16) / 0.5) + t.bounce * 0.5 * share((Math.abs(ball.vz) - 0.8) / 4);
  return { run, body, foot, place, bounce, total: (1 + run) * (1 + body) * (1 + foot + place) * (1 + bounce) };
}

/**
 * Factor on the error of a strike taken with one touch: the pace of the ball, less for good technique, and the timing. A press just before
 * the ball is there sharpens it, every tick earlier than that costs; without a press (the AI) timing plays no part.
 */
export function firstTimeError(ballSpeed: number, technique: number, pressAge?: number): number {
  const t = T.firstTime;
  const pace = share((ballSpeed - 6) / 16) * t.pace * (1.5 - technique / 100);
  const timing = pressAge === undefined || pressAge < 2 ? 0 : pressAge <= t.cleanTicks ? -t.timed : (pressAge - t.cleanTicks) * t.earlyPerTick;
  return 1 + t.base + pace + timing;
}
