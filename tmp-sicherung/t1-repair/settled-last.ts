import type { ArcadeMatch } from '../../services/arcade-match';
import type { Side } from '../../../models/match.model';
import { clamp } from '../../util';
import { isDown } from '../action-timing';
import { shieldFrom } from '../actions/dribble';
import { ArcadeActor, FIELD_LENGTH, FIELD_WIDTH, distance, len2 } from '../match-types';
import { MATCH_TUNING as T } from '../tuning';

/**
 * A man who gets nowhere with the ball: he stands on it, only shields it or runs round in a narrow circle. After a while the defending side
 * does not wait for him any longer and sends two men. Only decisions change: who goes, to which side of him and when he goes to ground; the
 * tackle itself is the same as ever. A circle wider than `room` is not noticed: whoever runs that far counts as getting somewhere.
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
  if (over < 0 || over % T.settled.rethinkTicks !== 0) return;
  const turn = over / T.settled.rethinkTicks;
  settled.sent = pickPair(m, owner, turn, settled.sent?.[0]);
  if (turn >= T.settled.slideAfter) slideAtEdge(m, owner, settled.sent, turn >= T.settled.slideAfter + 2);
}

/**
 * With a line at his side he is hard to get at, and in the corner his body covers the ball from everybody. In the end one of the two goes to
 * ground: at a line the first one, who is beside the ball, in the corner, or when that did not help either, the second one, who has to go through
 * him. That is mostly a foul, so in their own penalty area it is always the one nearer to the ball.
 */
function slideAtEdge(m: ArcadeMatch, carrier: ArcadeActor, sent: readonly string[], anyhow: boolean): void {
  const edgeX = edgeAt(carrier.x, FIELD_LENGTH), edgeY = edgeAt(carrier.y, FIELD_WIDTH);
  if (!edgeX && !edgeY) return;
  const [first, second] = sent.map((id) => m.actors.find((other) => other.player.id === id)!);
  const through = first && second && (m.inOwnPenaltyArea(first) ? distance(second, m.ball) < distance(first, m.ball) : anyhow || (edgeX && edgeY));
  const actor = through ? second : first;
  if (actor && distance(actor, carrier) < T.settled.runUp + 0.5) m.attemptTackle(actor, true);
}

/**
 * The two who go: near him, and the first one rather a good tackler from further away than a forward who only kicks at the ball, more so each time.
 * As long as such a man is still on his way, whoever is there already goes on, and he comes as a third.
 */
function pickPair(m: ArcadeMatch, carrier: ArcadeActor, round: number, before: string | undefined): string[] {
  const free = m.actors.filter((actor) => actor.active && actor.side !== carrier.side && actor.player.positionGroup !== 'GK' && !isDown(actor, m.tick) && !m.isHumanControlled(actor))
    .map((actor) => ({ actor, away: distance(actor, carrier) * 105 / FIELD_LENGTH })).sort((a, b) => a.away - b.away || m.tieOrder(a.actor) - m.tieOrder(b.actor));
  const perPoint = T.settled.perPoint + round * T.settled.perPointMore, cost = ({ actor, away }: typeof free[number]) => away - m.stat(actor, 'defending') * perPoint;
  if (!free.length) return [];
  const best = free.reduce((found, entry) => cost(entry) < cost(found) ? entry : found);
  const there = best.away > T.settled.roundFrom * 2 ? free.find(({ actor, away }) => actor.player.id === before && away < T.settled.roundFrom) : undefined;
  const first = there ?? best, second = free.find((entry) => entry !== first && entry !== best);
  return [first, second, there && best].flatMap((entry) => entry ? [entry.actor.player.id] : []);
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
 * At the edge of the pitch nobody gets in between him and the line: they take him from both sides along it, the first one on the side of the ball.
 */
export function closeDown(m: ArcadeMatch, actor: ArcadeActor, carrier: ArcadeActor): { x: number; y: number } {
  const ball = m.ball, leads = actor.player.id === m.football.settled!.sent![0];
  if (distance(actor, carrier) > T.settled.roundFrom) return onPitch(ball.x + ball.vx * 0.22, ball.y + ball.vy * 0.22);
  const own = direction(carrier, actor), toBall = distance(ball, carrier) > 0.1 ? direction(carrier, ball) : { x: carrier.facingX, y: carrier.facingY };
  const edgeX = edgeAt(carrier.x, FIELD_LENGTH), edgeY = edgeAt(carrier.y, FIELD_WIDTH), turns = !!shieldFrom(m, carrier);
  // With his back to the line and the ball before him he is as open as anywhere else, unless he turns.
  if ((!edgeX && !edgeY) || (!turns && -edgeX * toBall.x - edgeY * toBall.y > 0.5)) {
    if (leads) return round(carrier, own, toBall, T.settled.stand);
    // Before the ball the second one would only be in the first one's way. With a line behind the man there is no other place for him.
    const inTheWay = !turns && !edgeX && !edgeY && own.x * toBall.x + own.y * toBall.y > T.settled.ballSide;
    return inTheWay ? round(carrier, own, { x: -toBall.x, y: -toBall.y }, T.settled.stand) : beside(carrier, own, T.settled.stand);
  }
  // In the corner one man is as good as two: the second one keeps his distance.
  if (!leads && edgeX && edgeY) return beside(carrier, { x: -edgeX * 0.707, y: -edgeY * 0.707 }, T.settled.runUp);
  const one = edgeY ? { x: -edgeX || 1, y: 0 } : { x: 0, y: 1 }, two = edgeX ? { x: 0, y: -edgeY || -1 } : { x: -1, y: 0 };
  const wait = T.settled.stand + T.settled.wait, roomAt = (side: Direction) => isOnGround(carrier.x + side.x * wait, carrier.y + side.y * wait);
  const first = leads ? own : direction(carrier, m.actors.find((other) => other.player.id === m.football.settled!.sent![0])!);
  // A man who only stands has the ball on one side, and that is where the first one goes. Whoever shields it turns away from the nearer of the two,
  // and that is the second one: so the first one stays where he is, a little further off, if there is room for that.
  const leanX = first.x * 0.5 + (turns ? 0 : toBall.x), leanY = first.y * 0.5 + (turns ? 0 : toBall.y);
  const atOne = turns && roomAt(one) !== roomAt(two) ? roomAt(one) : (one.x - two.x) * leanX + (one.y - two.y) * leanY >= 0;
  return round(carrier, own, atOne === leads ? one : two, leads ? wait : T.settled.stand, { x: -edgeX, y: -edgeY });
}

/** Which edge of the pitch he stands at, so near that nobody fits in between: -1, 1, or 0 in the open. */
const edgeAt = (at: number, size: number): number => at < PLAYER_MARGIN + T.settled.edge ? -1 : at > size - PLAYER_MARGIN - T.settled.edge ? 1 : 0;

const beside = (carrier: ArcadeActor, side: Direction, gap: number) => onPitch(carrier.x + side.x * gap, carrier.y + side.y * gap);

/** On to that side of him, or a step of 70 degrees on the circle round him: the shorter way, at the edge of the pitch the inner one. */
function round(carrier: ArcadeActor, own: Direction, side: Direction, gap: number, inside?: Direction): { x: number; y: number } {
  const there = own.x * side.x + own.y * side.y;
  if (there > T.settled.ballSide) return beside(carrier, side, gap);
  const by = inside && there < -0.5 ? inside : side, across = own.x * by.y - own.y * by.x >= 0 ? 0.94 : -0.94, along = 0.342;
  return beside(carrier, { x: own.x * along - own.y * across, y: own.x * across + own.y * along }, T.settled.circle);
}

interface Direction { x: number; y: number }
function direction(from: Direction, to: Direction): Direction {
  const gap = len2(to.x - from.x, to.y - from.y) || 1;
  return { x: (to.x - from.x) / gap, y: (to.y - from.y) / gap };
}

/** Players get no nearer to the lines than this (m). */
const PLAYER_MARGIN = 0.8;
const isOnGround = (x: number, y: number) => x >= PLAYER_MARGIN && y >= PLAYER_MARGIN && x <= FIELD_LENGTH - PLAYER_MARGIN && y <= FIELD_WIDTH - PLAYER_MARGIN;
const onPitch = (x: number, y: number) => ({ x: clamp(x, PLAYER_MARGIN, FIELD_LENGTH - PLAYER_MARGIN), y: clamp(y, PLAYER_MARGIN, FIELD_WIDTH - PLAYER_MARGIN) });
