/** What the ball on the title does: small hops on the instep, now and then one up to the shoulder, and a high one for whoever has just chosen a word. Metres and seconds. */
export interface Hop { start: number; height: number; side: number; turns: number }
export interface Flight { up: number; side: number; turn: number; /** Seconds to the nearest touch. */ touch: number }

/** A ball on a stage hangs in the air a little longer than one on the pitch. */
const PULL = 7.2;
const HOPS = [.34, .44, .38, .86, .3, .5, .92];
/** So high a cheer goes. */
export const CHEER = 1.35;

/** Something beside him the ball must not touch: from this height on it may only go so far out. Metres from the boot. */
export interface Wall { from: number; out: number }
/** So far out it has to be to pass his ear. */
export const CLEAR = .2;
/** Half the ball, and a finger of air around it. */
const ROUND = .11, AIR = .02;

/** What the boxes of a page leave of the air to the left of a ball that lies at `x`, `y`. Whatever hangs to its right or lies below it is not in the way. */
export function wallsBeside(ball: { x: number; y: number; metre: number }, boxes: { x: number; y: number; w: number; h: number }[], edge = 0): Wall[] {
  const wall = (right: number, bottom: number): Wall => ({ from: (ball.y - bottom) / ball.metre - ROUND - AIR, out: (ball.x - right) / ball.metre - ROUND - AIR });
  return [{ ...wall(edge, 0), from: 0 }, ...boxes.filter((box) => box.w > 0 && box.h > 0 && box.x < ball.x && box.y < ball.y + ROUND * ball.metre).map((box) => wall(box.x + box.w, box.y + box.h))].sort((a, b) => a.from - b.from);
}

export const airtime = (height: number): number => 2 * Math.sqrt(2 * height / PULL);

/** The hop after `count` others. It leaves to the outside of the foot, past shoulder and ear: a ball never hides a face, and it never flies over a word either. Where both is too narrow it stays lower. */
export function hopAfter(count: number, start: number, cheer: boolean, walls: Wall[] = []): Hop {
  let height = cheer ? CHEER : HOPS[count % HOPS.length], out = .12 + height * .42;
  for (const wall of walls) {
    if (wall.from >= height) break;
    if (wall.out < CLEAR && wall.from > .25) { height = wall.from; break; }
    out = Math.max(0, Math.min(out, wall.out));
  }
  return { start, height, side: -out, turns: cheer ? 3 : height > .6 ? 2 : 1 };
}

export function flightAt(hop: Hop, now: number): Flight {
  const whole = airtime(hop.height), since = Math.min(whole, Math.max(0, now - hop.start)), k = since / whole;
  // It is out at the side early on the way up and comes back late.
  return { up: 4 * hop.height * k * (1 - k), side: hop.side * Math.min(1, Math.sin(Math.PI * k) * 1.25), turn: hop.turns * k % 1, touch: Math.min(since, whole - since) };
}
