import { readFileSync, writeFileSync } from 'node:fs';
const f = 'src/app/core/football/ai/settled.ts'; let s = readFileSync(f, 'utf8');
const a = s.indexOf('/**\n * Where the two go.'), b = s.indexOf('interface Direction');
s = s.slice(0, a) + `/**
 * Where the two go. The first one stands right before the ball, where the foot meets it cleanly, and goes round the man to get there. The
 * second one closes up to his body from the side he comes from: whoever shields the ball turns it away from him, and so to the first one.
 * At the edge of the pitch nobody gets in between him and the line: they take him from both sides along it, the first one on the side of the ball.
 */
export function closeDown(m: ArcadeMatch, actor: ArcadeActor, carrier: ArcadeActor): { x: number; y: number } {
  const ball = m.ball, leads = actor.player.id === m.football.settled!.sent![0];
  if (distance(actor, carrier) > T.settled.roundFrom) return onPitch(ball.x + ball.vx * 0.22, ball.y + ball.vy * 0.22);
  const own = direction(carrier, actor), toBall = distance(ball, carrier) > 0.1 ? direction(carrier, ball) : { x: carrier.facingX, y: carrier.facingY };
  const edgeX = edgeAt(carrier.x, FIELD_LENGTH), edgeY = edgeAt(carrier.y, FIELD_WIDTH);
  if (!edgeX && !edgeY) return leads ? round(carrier, own, toBall, T.settled.stand) : beside(carrier, own, T.settled.stand);
  const one = edgeY ? { x: -edgeX || 1, y: 0 } : { x: 0, y: 1 }, two = edgeX ? { x: 0, y: -edgeY || -1 } : { x: -1, y: 0 };
  const ballAtOne = (one.x - two.x) * toBall.x + (one.y - two.y) * toBall.y >= 0;
  // The second one is the nearer of the two: from him he turns the ball away.
  return round(carrier, own, ballAtOne === leads ? one : two, T.settled.stand + (leads ? T.settled.wait : 0), { x: -edgeX, y: -edgeY });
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

` + s.slice(b);
writeFileSync(f, s);
const g = 'src/app/core/football/tuning.ts'; let t = readFileSync(g, 'utf8');
if (!t.includes('    wait: ')) t = t.replace(`    edge: 0.5,\n`, `    edge: 0.5,\n    wait: 0.08,\n`);
writeFileSync(g, t);
