import { readFileSync, writeFileSync } from 'node:fs';
const f = 'src/app/core/football/ai/settled.ts'; let s = readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const from = s.indexOf('/**\n * Where the two go.'), to = s.indexOf('interface Direction');
s = s.slice(0, from) + `/**
 * Where the two go. The first one stands right before the ball, where the foot meets it cleanly, and goes round the man to get there. The
 * second one closes up to his body from the side he comes from: whoever shields the ball turns it away from him, and so to the first one.
 * At the edge of the pitch nobody gets round him: they take him between them, and whichever of them he turns away from, the other has the ball.
 */
export function closeDown(m: ArcadeMatch, actor: ArcadeActor, carrier: ArcadeActor): { x: number; y: number } {
  const ball = m.ball, [first, second] = m.football.settled!.sent!, leads = actor.player.id === first;
  if (distance(actor, carrier) > T.settled.roundFrom) return onPitch(ball.x + ball.vx * 0.22, ball.y + ball.vy * 0.22);
  const own = direction(carrier, actor), edgeX = edgeAt(carrier.x, FIELD_LENGTH), edgeY = edgeAt(carrier.y, FIELD_WIDTH);
  if (edgeX || edgeY) {
    const one = edgeY ? { x: -edgeX || 1, y: 0 } : { x: 0, y: 1 }, two = edgeX ? { x: 0, y: -edgeY || -1 } : { x: -1, y: 0 };
    const mate = m.actors.find((other) => other.player.id === (leads ? second : first)), his = mate ? direction(carrier, mate) : own;
    const crossed = own.x * one.x + own.y * one.y + his.x * two.x + his.y * two.y - own.x * two.x - own.y * two.y - his.x * one.x - his.y * one.y;
    return round(carrier, own, crossed > 0 || (crossed === 0 && leads) ? one : two, { x: -edgeX, y: -edgeY });
  }
  if (!leads) return beside(carrier, own);
  return round(carrier, own, distance(ball, carrier) > 0.1 ? direction(carrier, ball) : { x: carrier.facingX, y: carrier.facingY });
}

/** Which edge of the pitch he stands at, so near that nobody fits in between: -1, 1, or 0 in the open. */
const edgeAt = (at: number, size: number): number => at < PLAYER_MARGIN + T.settled.edge ? -1 : at > size - PLAYER_MARGIN - T.settled.edge ? 1 : 0;

const beside = (carrier: ArcadeActor, side: Direction) => onPitch(carrier.x + side.x * T.settled.stand, carrier.y + side.y * T.settled.stand);

/** On to that side of him, or a step of 70 degrees on the circle round him: the shorter way, at the edge of the pitch the inner one. */
function round(carrier: ArcadeActor, own: Direction, side: Direction, inside?: Direction): { x: number; y: number } {
  const facing = own.x * side.x + own.y * side.y;
  if (facing > T.settled.ballSide) return beside(carrier, side);
  const turn = inside && facing < -0.5 ? own.x * inside.y - own.y * inside.x : own.x * side.y - own.y * side.x;
  const across = turn >= 0 ? 0.94 : -0.94, along = 0.342;
  return onPitch(carrier.x + (own.x * along - own.y * across) * T.settled.circle, carrier.y + (own.x * across + own.y * along) * T.settled.circle);
}

` + s.slice(to);
s = s.replace(/const onPitch = .*\n/, `/** Players get no nearer to the lines than this (m). */
const PLAYER_MARGIN = 0.8;
const onPitch = (x: number, y: number) => ({ x: clamp(x, PLAYER_MARGIN, FIELD_LENGTH - PLAYER_MARGIN), y: clamp(y, PLAYER_MARGIN, FIELD_WIDTH - PLAYER_MARGIN) });
`);
writeFileSync(f, s);
const g = 'src/app/core/football/tuning.ts'; let t = readFileSync(g, 'utf8').replace(/\r\n/g, '\n');
if (!t.includes('    edge: ')) t = t.replace(`    stand: 0.87,\n`, `    stand: 0.87,\n    /** This near to the edge of the ground they can walk on (m) there is no way round him. */\n    edge: 0.5,\n`);
writeFileSync(g, t);
