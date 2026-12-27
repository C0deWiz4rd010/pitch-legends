import { readFileSync, writeFileSync } from 'node:fs';
const edit = (file, pairs) => {
  let s = readFileSync(file, 'utf8');
  for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(file + ' not once: ' + a); s = s.replace(a, () => b); }
  writeFileSync(file, s);
};
edit('src/app/core/football/tuning.ts', [[`    /** So often they think again about who goes. A man below this defending counts as this much further away (m) per point he lacks. */
    rethinkTicks: 90,
    able: 66,
    perPoint: 0.4,
`, `    /**
     * So often they think again about who goes. Only a clean win takes the ball off a man who stands (a poked one still lies at his feet), and that
     * takes about this much defending plus this share of his dribbling. Every point short of it counts like so many metres, and more each time.
     */
    rethinkTicks: 90,
    able: 10,
    perDribbling: 0.65,
    perPoint: 0.8,
    perPointMore: 0.4,
`]]);
edit('src/app/core/football/ai/settled.ts', [[`  if (over >= 0 && over % T.settled.rethinkTicks === 0) settled.sent = pickPair(m, owner);`, `  if (over >= 0 && over % T.settled.rethinkTicks === 0) settled.sent = pickPair(m, owner, over / T.settled.rethinkTicks);`],
[`function pickPair(m: ArcadeMatch, carrier: ArcadeActor): string[] {
`, `function pickPair(m: ArcadeMatch, carrier: ArcadeActor, round: number): string[] {
  const able = T.settled.able + m.stat(carrier, 'dribbling') * T.settled.perDribbling, perPoint = T.settled.perPoint + round * T.settled.perPointMore;
`], [`Math.max(0, T.settled.able - m.stat(actor, 'defending')) * T.settled.perPoint }`, `Math.max(0, able - m.stat(actor, 'defending')) * perPoint }`],
[`/**
 * Where the two go. The first one stands right before the ball, where the foot meets it cleanly. The second one closes his back, so that he
 * cannot turn the ball away from both. Near him they go round his body instead of into it.
 */`, `/** A man who hardly moves is closed down by the two alone; one on the run is pressed by everybody as usual. */
export const standsStill = (carrier: ArcadeActor): boolean => len2(carrier.vx, carrier.vy) < T.settled.pace;

/**
 * Where the two go. The first one stands right before the ball, where the foot meets it cleanly, and goes round the man to get there. The
 * second one closes up to his body from the side he comes from: whoever shields the ball turns it away from him, and so to the first one.
 */`],
[`  // A man on the move is met where the ball will be.
  if (gap > T.settled.roundFrom || len2(carrier.vx, carrier.vy) > T.settled.pace) return`, `  if (gap > T.settled.roundFrom) return`],
[`  const reach = distance(ball, carrier), sign = first ? 1 : -1;
  const bx = (reach > 0.1 ? (ball.x - carrier.x) / reach : carrier.facingX) * sign, by = (reach > 0.1 ? (ball.y - carrier.y) / reach : carrier.facingY) * sign;
`, `  const reach = distance(ball, carrier);
  const bx = reach > 0.1 ? (ball.x - carrier.x) / reach : carrier.facingX, by = reach > 0.1 ? (ball.y - carrier.y) / reach : carrier.facingY;
`],
[`  if (nx * bx + ny * by > T.settled.rightSide) {
    const room = first ? T.settled.stand : T.settled.backRoom;
    return onPitch(carrier.x + bx * room, carrier.y + by * room);
  }
  // A step of 70 degrees on the circle round him, the shorter way.
  const across = nx * by - ny * bx >= 0 ? 0.94 : -0.94, along = 0.342;`, `  const ballSide = nx * bx + ny * by;
  if (first && ballSide > T.settled.rightSide) return onPitch(carrier.x + bx * T.settled.stand, carrier.y + by * T.settled.stand);
  if (!first && ballSide <= T.settled.rightSide) return onPitch(carrier.x + nx * T.settled.backRoom, carrier.y + ny * T.settled.backRoom);
  // A step of 70 degrees on the circle round him: the first one the shorter way to the ball, the second one out of his way.
  const across = nx * by - ny * bx >= 0 === first ? 0.94 : -0.94, along = 0.342;`]]);
edit('src/app/core/football/tactical-intent.ts', [[`    // Two at once and wherever he is; the others keep the shape instead of standing in their way.
    const sent = owner ? context.sent : undefined;
    if (sent?.includes(actor.player.id))`, `    // Two at once and wherever he is; as long as he stands the others keep the shape instead of getting in their way.
    const sent = owner && context.sent;
    if (sent?.includes(actor.player.id))`], [`if (!sent && rank < count`, `if (!(sent && standsStill(owner)) && rank < count`]]);
const intent = readFileSync('src/app/core/football/tactical-intent.ts', 'utf8').split('\n'), last = intent.findLastIndex((l) => /^import .* from /.test(l));
intent.splice(last + 1, 0, `import { standsStill } from './ai/settled';`);
writeFileSync('src/app/core/football/tactical-intent.ts', intent.join('\n'));
edit('src/app/core/services/arcade-match.ts', [[`    if (sent >= 0 && !isDown(actor, this.tick)) {
      const carrier = this.owner()!, spot`, `    const carried = sent >= 0 && !isDown(actor, this.tick) ? this.owner() : undefined;
    if (carried) this.setAction(actor, 'press');
    if (carried && standsStill(carried)) {
      const spot`], [`closeDown(this, actor, carrier, sent === 0), near = distance(actor, carrier) < T.settled.roundFrom;
      this.setAction(actor, 'press');
`, `closeDown(this, actor, carried, sent === 0), near = distance(actor, carried) < T.settled.roundFrom;
`], [`&& this.aiLevel(actor.side) !== 'easy') {
      // A carrier at a run`, `&& (carried || this.aiLevel(actor.side) !== 'easy')) {
      // A carrier at a run`],
  [`(hunting || runner || dx * dx`, `(hunting || runner || (carried && dx * dx + dy * dy > T.settled.hurry * T.settled.hurry) || dx * dx`],
  [`import { closeDown, noteSettled, sentTo }`, `import { closeDown, noteSettled, sentTo, standsStill }`]]);
