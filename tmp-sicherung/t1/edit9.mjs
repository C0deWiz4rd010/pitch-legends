import { readFileSync, writeFileSync } from 'node:fs';
const edit = (file, pairs) => {
  let s = readFileSync(file, 'utf8');
  for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(file + ' not once: ' + a); s = s.replace(a, () => b); }
  writeFileSync(file, s);
};
let s = readFileSync('src/app/core/football/ai/settled.ts', 'utf8');
s = s.slice(0, s.indexOf('/**\n * Where the two go.')) + `/**
 * Where the two go. The first one stands right before the ball, where the foot meets it cleanly, and goes round the man to get there. The
 * second one closes up to his body from the side he comes from: whoever shields the ball turns it away from him, and so to the first one.
 */
export function closeDown(m: ArcadeMatch, actor: ArcadeActor, carrier: ArcadeActor): { x: number; y: number } {
  const ball = m.ball, [firstId] = m.football.settled!.sent!;
  if (distance(actor, carrier) > T.settled.roundFrom) return onPitch(ball.x + ball.vx * 0.22, ball.y + ball.vy * 0.22);
  const toBall = distance(ball, carrier) > 0.1 ? direction(carrier, ball) : { x: carrier.facingX, y: carrier.facingY }, own = direction(carrier, actor);
  const atBall = own.x * toBall.x + own.y * toBall.y > T.settled.rightSide;
  if (actor.player.id === firstId) {
    if (atBall) return onPitch(carrier.x + toBall.x * T.settled.stand, carrier.y + toBall.y * T.settled.stand);
    // A step of 70 degrees on the circle round him, the shorter way, unless the edge of the pitch is on it.
    const edge = T.settled.roundFrom, line = carrier.x < edge ? { x: -1, y: 0 } : carrier.x > FIELD_LENGTH - edge ? { x: 1, y: 0 } : carrier.y < edge ? { x: 0, y: -1 } : carrier.y > FIELD_WIDTH - edge ? { x: 0, y: 1 } : undefined;
    const left = cross(own, toBall) >= 0 === !(line && onTheWay(own, line, toBall)), across = left ? 0.94 : -0.94, along = 0.342;
    return onPitch(carrier.x + (own.x * along - own.y * across) * T.settled.circle, carrier.y + (own.x * across + own.y * along) * T.settled.circle);
  }
  // He steps back from the ball, and out of the way the first one takes to it.
  const first = m.actors.find((mate) => mate.player.id === firstId);
  const inTheWay = atBall || (!!first && distance(first, carrier) < T.settled.roundFrom && onTheWay(direction(carrier, first), own, toBall));
  const room = inTheWay ? T.settled.aside : T.settled.backRoom;
  return onPitch(carrier.x + own.x * room, carrier.y + own.y * room);
}

interface Direction { x: number; y: number }
function direction(from: Direction, to: Direction): Direction {
  const gap = len2(to.x - from.x, to.y - from.y) || 1;
  return { x: (to.x - from.x) / gap, y: (to.y - from.y) / gap };
}
const cross = (a: Direction, b: Direction): number => a.x * b.y - a.y * b.x;
/** Whether a direction lies between two others, on the shorter way from the one to the other. */
const onTheWay = (from: Direction, via: Direction, to: Direction): boolean => {
  const left = cross(from, to) >= 0;
  return cross(from, via) >= 0 === left && cross(via, to) >= 0 === left;
};

const onPitch = (x: number, y: number) => ({ x: clamp(x, 0.3, FIELD_LENGTH - 0.3), y: clamp(y, 0.3, FIELD_WIDTH - 0.3) });
`;
s = s.replace(/\/\*\* The two who go: near him[\s\S]*?\n}\n/, () => `/** The two who go: near him, and the first one rather a good tackler from further away than a forward who only kicks at the ball, more so each time. */
function pickPair(m: ArcadeMatch, carrier: ArcadeActor, round: number): string[] {
  const free = m.actors.filter((actor) => actor.active && actor.side !== carrier.side && actor.player.positionGroup !== 'GK' && !isDown(actor, m.tick) && !m.isHumanControlled(actor))
    .map((actor) => ({ actor, away: distance(actor, carrier) * 105 / FIELD_LENGTH })).sort((a, b) => a.away - b.away || m.tieOrder(a.actor) - m.tieOrder(b.actor));
  const perPoint = T.settled.perPoint + round * T.settled.perPointMore, cost = ({ actor, away }: typeof free[number]) => away - m.stat(actor, 'defending') * perPoint;
  if (!free.length) return [];
  const first = free.reduce((best, entry) => cost(entry) < cost(best) ? entry : best), second = free.find((entry) => entry !== first);
  return second ? [first.actor.player.id, second.actor.player.id] : [first.actor.player.id];
}
`);
writeFileSync('src/app/core/football/ai/settled.ts', s);
let t = readFileSync('src/app/core/football/tuning.ts', 'utf8');
t = t.replace(/    \/\*\*\n     \* So often they think again[\s\S]*?perPointMore: 0.4,\n/, () => `    /** So often they think again about who goes: every point of defending counts like so many metres, and more each time. */
    rethinkTicks: 90,
    perPoint: 0.5,
    perPointMore: 0.25,
`);
writeFileSync('src/app/core/football/tuning.ts', t);
