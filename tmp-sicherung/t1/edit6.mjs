import { readFileSync, writeFileSync } from 'node:fs';
const edit = (file, pairs) => {
  let s = readFileSync(file, 'utf8');
  for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(file + ' not once: ' + a); s = s.replace(a, () => b); }
  writeFileSync(file, s);
};
edit('src/app/core/services/arcade-match.ts', [[`(carried && dx * dx + dy * dy > T.settled.hurry * T.settled.hurry) || dx * dx`, `carried || dx * dx`],
 [`closeDown(this, actor, carried, sent === 0), near`, `closeDown(this, actor, carried), near`]]);
edit('src/app/core/football/ai/settled.ts', [
[` * Where the two go. The first one stands right before the ball, where the foot meets it cleanly, and goes round the man to get there. The
 * second one closes up to his body from the side he comes from: whoever shields the ball turns it away from him, and so to the first one.
 */
export function closeDown(m: ArcadeMatch, actor: ArcadeActor, carrier: ArcadeActor, first: boolean): { x: number; y: number } {
  const ball = m.ball, gap`, ` * Where the two go. The first one stands right before the ball, where the foot meets it cleanly, and goes round the man to get there. The
 * second one closes up to his body from the side he comes from: whoever shields the ball turns it away from him, and so to the first one.
 */
export function closeDown(m: ArcadeMatch, actor: ArcadeActor, carrier: ArcadeActor): { x: number; y: number } {
  const ball = m.ball, sent = m.football.settled!.sent!, first = sent[0] === actor.player.id, gap`],
[`  const across = nx * by - ny * bx >= 0 === first ? 0.94 : -0.94, along = 0.342;
`, `  let left = nx * by - ny * bx >= 0;
  if (first) {
    // With the other one standing on that way he takes the longer one, or the two would push against each other for good.
    const other = m.actors.find((mate) => mate.player.id === sent[1]);
    if (other && distance(other, carrier) < T.settled.circle) {
      const ox = other.x - carrier.x, oy = other.y - carrier.y;
      if (nx * oy - ny * ox >= 0 === left && ox * by - oy * bx >= 0 === left) left = !left;
    }
  } else left = !left;
  const across = left ? 0.94 : -0.94, along = 0.342;
`]]);
