import { readFileSync, writeFileSync } from 'node:fs';
const edit = (file, pairs) => {
  let s = readFileSync(file, 'utf8');
  for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(file + ' not once: ' + a); s = s.replace(a, () => b); }
  writeFileSync(file, s);
};
edit('src/app/core/football/tuning.ts', [[`    /** Further away than this (m) they sprint to him. */
    hurry: 6,
`, ``], [`    backRoom: 0.85,
`, `    backRoom: 0.85,
    /** This far (m) the second one steps back when he stands in the first one's way to the ball. */
    aside: 2.1,
`]]);
edit('src/app/core/services/arcade-match.ts', [[`distance(actor, spot) > T.settled.hurry && actor.stamina > 25`, `!near && actor.stamina > 25`]]);
let s = readFileSync('src/app/core/football/ai/settled.ts', 'utf8');
const from = s.indexOf('/**\n * Where the two go.');
if (from < 0) throw new Error('no doc');
s = s.slice(0, from) + `/**
 * Where the two go. The first one stands right before the ball, where the foot meets it cleanly, and goes round the man to get there. The
 * second one closes up to his body from the side he comes from: whoever shields the ball turns it away from him, and so to the first one.
 */
export function closeDown(m: ArcadeMatch, actor: ArcadeActor, carrier: ArcadeActor): { x: number; y: number } {
  const ball = m.ball, sent = m.football.settled!.sent!, first = sent[0] === actor.player.id, gap = distance(actor, carrier);
  if (gap > T.settled.roundFrom) return onPitch(ball.x + ball.vx * 0.22, ball.y + ball.vy * 0.22);
  const reach = distance(ball, carrier);
  const bx = reach > 0.1 ? (ball.x - carrier.x) / reach : carrier.facingX, by = reach > 0.1 ? (ball.y - carrier.y) / reach : carrier.facingY;
  const nx = (actor.x - carrier.x) / (gap || 1), ny = (actor.y - carrier.y) / (gap || 1);
  const atBall = nx * bx + ny * by > T.settled.rightSide;
  if (first) {
    if (atBall) return onPitch(carrier.x + bx * T.settled.stand, carrier.y + by * T.settled.stand);
    // A step of 70 degrees on the circle round him, the shorter way.
    const across = roundLeft(carrier, nx, ny, bx, by) ? 0.94 : -0.94, along = 0.342;
    return onPitch(carrier.x + (nx * along - ny * across) * T.settled.circle, carrier.y + (nx * across + ny * along) * T.settled.circle);
  }
  const other = m.actors.find((mate) => mate.player.id === sent[0]);
  let room = atBall ? T.settled.aside : T.settled.backRoom;
  if (!atBall && other && distance(other, carrier) < T.settled.roundFrom) {
    const ox = (other.x - carrier.x) / (distance(other, carrier) || 1), oy = (other.y - carrier.y) / (distance(other, carrier) || 1), left = roundLeft(carrier, ox, oy, bx, by);
    // Between the first one and the ball, on the way that one goes?
    if (ox * bx + oy * by <= T.settled.rightSide && ox * ny - oy * nx > 0 === left && nx * by - ny * bx > 0 === left) room = T.settled.aside;
  }
  return onPitch(carrier.x + nx * room, carrier.y + ny * room);
}

/** Which way round the man is the shorter one from here to the ball; at the edge of the pitch the one through the field. */
function roundLeft(carrier: ArcadeActor, nx: number, ny: number, bx: number, by: number): boolean {
  const edge = 2, inX = carrier.x < edge ? 0.6 : carrier.x > FIELD_LENGTH - edge ? -0.6 : 0, inY = carrier.y < edge ? 0.6 : carrier.y > FIELD_WIDTH - edge ? -0.6 : 0;
  return nx * (by + inY) - ny * (bx + inX) >= 0;
}

const onPitch = (x: number, y: number) => ({ x: clamp(x, 0.3, FIELD_LENGTH - 0.3), y: clamp(y, 0.3, FIELD_WIDTH - 0.3) });
`;
writeFileSync('src/app/core/football/ai/settled.ts', s);
