import { readFileSync, writeFileSync } from 'node:fs';
const edit = (file, pairs) => {
  let s = readFileSync(file, 'utf8');
  for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(file + ' not once: ' + a); s = s.replace(a, () => b); }
  writeFileSync(file, s);
};
edit('src/app/core/football/actions/tackle.ts', [[`import { sentTo, standsStill } from '../ai/settled';
`, ``], [`    const eager = !behind && standsStill(owner) && sentTo(m, defender.side)?.[0] === defender.player.id ? T.settled.eager : 1;
`, ``], [`covered * eager *`, `covered *`],
[`    // At the heels of a man at full pace a leg or a shoulder is nearly always a foul: most run on beside him and wait. The same goes for the back of a man who stands: they go round him.
`, `    // At the heels of a man at full pace a leg or a shoulder is nearly always a foul: most run on beside him and wait. The same goes for the back
    // of a man who stands: they go round him.
`]]);
edit('src/app/core/football/tuning.ts', [[`    /** How far from him (m) the first one stands, over the ball, and the second one at his back. */
    stand: 0.87,
    backRoom: 0.85,
    /** This far (m) the second one steps back when he stands in the first one's way to the ball. */
    aside: 2.1,
`, `    /** How far from him (m) they stand: the first one over the ball, the second one on the side he comes from. */
    stand: 0.87,
`], [`until they are on their side of him (cosine)`, `until the first one is on the side of the ball (cosine)`], [`rightSide: 0.6`, `ballSide: 0.6`], [`    backCaution: 0.15,
    /** How much more readily the one who has been sent goes in once he stands before the ball. */
    eager: 2.5,
`, `    backCaution: 0.15,
`]]);
let s = readFileSync('src/app/core/football/ai/settled.ts', 'utf8');
s = s.slice(0, s.indexOf('/**\n * Where the two go.')) + `/**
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
`;
writeFileSync('src/app/core/football/ai/settled.ts', s);
