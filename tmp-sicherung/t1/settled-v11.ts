import type { ArcadeMatch } from '../../services/arcade-match';
import type { Side } from '../../../models/match.model';
import { clamp } from '../../util';
import { isDown } from '../action-timing';
import { ArcadeActor, FIELD_LENGTH, FIELD_WIDTH, distance, len2 } from '../match-types';
import { MATCH_TUNING as T } from '../tuning';

/**
 * A man who gets nowhere with the ball: he stands on it, only shields it or runs round in the same place. After a while the defending side
 * does not wait for him any longer and sends two men. Only decisions change: who goes and to which side of him; the tackle itself is the
 * same as ever.
 */

/** Remembers where and when he got the ball; called once per tick. Whoever gets away from there starts again, a keeper holding the ball is left alone. */
export function noteSettled(m: ArcadeMatch): void {
  const owner = m.owner();
  if (!owner) return;
  const { settled, keeperHold } = m.football;
  if (keeperHold?.id === owner.player.id) {
    if (settled) m.football.settled = null;
    return;
  }
  if (settled?.id !== owner.player.id || len2(owner.x - settled.x, owner.y - settled.y) >= T.settled.room * FIELD_LENGTH / 105) {
    m.football.settled = { id: owner.player.id, x: owner.x, y: owner.y, sinceTick: m.tick };
    return;
  }
  const over = m.tick - settled.sinceTick - T.settled.patience[m.aiLevel(m.opposite(owner.side))];
  if (over >= 0 && over % T.settled.rethinkTicks === 0) settled.sent = pickPair(m, owner, over / T.settled.rethinkTicks);
}

/** The two who go: near him, and the first one rather a good tackler from further away than a forward who only kicks at the ball, more so each time. */
function pickPair(m: ArcadeMatch, carrier: ArcadeActor, round: number): string[] {
  const free = m.actors.filter((actor) => actor.active && actor.side !== carrier.side && actor.player.positionGroup !== 'GK' && !isDown(actor, m.tick) && !m.isHumanControlled(actor))
    .map((actor) => ({ actor, away: distance(actor, carrier) * 105 / FIELD_LENGTH })).sort((a, b) => a.away - b.away || m.tieOrder(a.actor) - m.tieOrder(b.actor));
  const perPoint = T.settled.perPoint + round * T.settled.perPointMore, cost = ({ actor, away }: typeof free[number]) => away - m.stat(actor, 'defending') * perPoint;
  if (!free.length) return [];
  const first = free.reduce((best, entry) => cost(entry) < cost(best) ? entry : best), second = free.find((entry) => entry !== first);
  return second ? [first.actor.player.id, second.actor.player.id] : [first.actor.player.id];
}

/** Who of this side has been sent to a man they have watched for long enough: the one for the ball, then the one for his back. A weaker opponent watches longer. */
export function sentTo(m: ArcadeMatch, side: Side): readonly string[] | undefined {
  const { settled, keeperHold } = m.football;
  if (!settled?.sent || settled.id !== m.ball.ownerId || keeperHold?.id === settled.id || m.owner()?.side === side) return undefined;
  return settled.sent;
}

/** A man who hardly moves is closed down by the two alone; one on the run is pressed by everybody as usual. */
export const standsStill = (carrier: ArcadeActor): boolean => len2(carrier.vx, carrier.vy) < T.settled.pace;

/**
 * Where the two go. The first one stands right before the ball, where the foot meets it cleanly, and goes round the man to get there. The
 * second one closes up to his body from the side he comes from: whoever shields the ball turns it away from him, and so to the first one.
 */
export function closeDown(m: ArcadeMatch, actor: ArcadeActor, carrier: ArcadeActor): { x: number; y: number } {
  const ball = m.ball;
  if (distance(actor, carrier) > T.settled.roundFrom) return onPitch(ball.x + ball.vx * 0.22, ball.y + ball.vy * 0.22);
  const own = direction(carrier, actor);
  if (actor.player.id !== m.football.settled!.sent![0]) return onPitch(carrier.x + own.x * T.settled.stand, carrier.y + own.y * T.settled.stand);
  const toBall = distance(ball, carrier) > 0.1 ? direction(carrier, ball) : { x: carrier.facingX, y: carrier.facingY };
  if (own.x * toBall.x + own.y * toBall.y > T.settled.ballSide) return onPitch(carrier.x + toBall.x * T.settled.stand, carrier.y + toBall.y * T.settled.stand);
  // A step of 70 degrees on the circle round him, the shorter way, unless the edge of the pitch is on it.
  const left = cross(own, toBall) >= 0 === !edgeOnTheWay(carrier, own, toBall), across = left ? 0.94 : -0.94, along = 0.342;
  return onPitch(carrier.x + (own.x * along - own.y * across) * T.settled.circle, carrier.y + (own.x * across + own.y * along) * T.settled.circle);
}

interface Direction { x: number; y: number }
function direction(from: Direction, to: Direction): Direction {
  const gap = len2(to.x - from.x, to.y - from.y) || 1;
  return { x: (to.x - from.x) / gap, y: (to.y - from.y) / gap };
}
const cross = (a: Direction, b: Direction): number => a.x * b.y - a.y * b.x;

/** He stands at a line, and the shorter way from the one direction to the other leads past him on the outside. */
function edgeOnTheWay(carrier: ArcadeActor, from: Direction, to: Direction): boolean {
  const near = T.settled.roundFrom;
  const x = carrier.x < near ? -1 : carrier.x > FIELD_LENGTH - near ? 1 : 0, y = x ? 0 : carrier.y < near ? -1 : carrier.y > FIELD_WIDTH - near ? 1 : 0;
  if (!x && !y) return false;
  const line = { x, y }, left = cross(from, to) >= 0;
  return cross(from, line) >= 0 === left && cross(line, to) >= 0 === left;
}

const onPitch = (x: number, y: number) => ({ x: clamp(x, 0.3, FIELD_LENGTH - 0.3), y: clamp(y, 0.3, FIELD_WIDTH - 0.3) });
