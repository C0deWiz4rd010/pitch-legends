import { readFileSync, writeFileSync } from 'node:fs';
let f = 'src/app/core/football/ai/settled.ts', s = readFileSync(f, 'utf8');
const a = s.indexOf('/**\n * With a line at his side'), b = s.indexOf('/**\n * The two who go: near him');
s = s.slice(0, a) + `/**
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

` + s.slice(b);
writeFileSync(f, s);
