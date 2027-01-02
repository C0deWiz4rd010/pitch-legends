/** What the ball on the title does: small hops on the instep, now and then one up to the shoulder, and a high one for whoever has just chosen a word. Metres and seconds. */
export interface Hop { start: number; height: number; side: number; turns: number }
export interface Flight { up: number; side: number; turn: number; /** Seconds to the nearest touch. */ touch: number }

/** A ball on a stage hangs in the air a little longer than one on the pitch. */
const PULL = 7.2;
const HOPS = [.34, .44, .38, .86, .3, .5, .92];
/** So high a cheer goes. */
export const CHEER = 1.35;

export const airtime = (height: number): number => 2 * Math.sqrt(2 * height / PULL);

/** The hop after `count` others. It leaves to the outside of the foot, past shoulder and ear: a ball never hides a face. */
export function hopAfter(count: number, start: number, cheer: boolean): Hop {
  const height = cheer ? CHEER : HOPS[count % HOPS.length];
  return { start, height, side: -(.12 + height * .42), turns: cheer ? 3 : height > .6 ? 2 : 1 };
}

export function flightAt(hop: Hop, now: number): Flight {
  const whole = airtime(hop.height), since = Math.min(whole, Math.max(0, now - hop.start)), k = since / whole;
  // It is out at the side early on the way up and comes back late.
  return { up: 4 * hop.height * k * (1 - k), side: hop.side * Math.min(1, Math.sin(Math.PI * k) * 1.25), turn: hop.turns * k % 1, touch: Math.min(since, whole - since) };
}
