import { readFileSync, writeFileSync } from 'node:fs';
const edit = (file, pairs) => {
  let s = readFileSync(file, 'utf8');
  for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(file + ' not once: ' + a); s = s.replace(a, () => b); }
  writeFileSync(file, s);
};
edit('src/app/core/football/tuning.ts', [[`    /** From this near (m) they go round him, on a circle this wide (m), until they stand on the side of the ball (cosine). */
    roundFrom: 3,
    circle: 1.25,
    ballSide: 0.5,
    /** Where the first one stands, on the line from the man over the ball (m), and how hard he closes the last gap (per second). */
    stand: 1,
    close: 5,
`, `    /** So often they think again about who goes. A man below this defending counts as this much further away (m) per point he lacks. */
    rethinkTicks: 90,
    able: 66,
    perPoint: 0.4,
    /** From this near (m) they go round him, on a circle this wide (m), until they are on their side of him (cosine). */
    roundFrom: 3,
    circle: 1.25,
    rightSide: 0.6,
    /** How far from him (m) the first one stands, over the ball, and the second one at his back. */
    stand: 0.95,
    backRoom: 0.85,
`]]);
edit('src/app/models/match.model.ts', [[`      /** The man on the ball, where he got it and when: how long he has been getting nowhere. */
      settled?: { id: string; x: number; y: number; sinceTick: number } | null;`, `      /** The man on the ball, where he got it and when: how long he has been getting nowhere, and who has been sent to him since. */
      settled?: { id: string; x: number; y: number; sinceTick: number; sent?: string[] } | null;`]]);
edit('src/app/core/football/tactical-intent.ts', [[`  /** The man on the ball has been getting nowhere for so long that this side goes and gets it. */
  settled?: boolean;`, `  /** The man on the ball has been getting nowhere for so long that this side sends these two to get it (see \`ai/settled.ts\`). */
  sent?: readonly string[];`], [`    const settled = !!owner && !!context.settled;
    if (settled) count = Math.max(2, count);
    const rank`, `    // Two at once and wherever he is; the others keep the shape instead of standing in their way.
    const sent = owner ? context.sent : undefined;
    if (sent?.includes(actor.player.id)) return { x: clamp(ball.x, 1, FIELD_LENGTH - 1), y: clamp(ball.y, 1, FIELD_WIDTH - 1), action: 'press' };
    const rank`], [`    if (rank < count && rank >= 0 && (t.pressing !== 'low' || ballDepth < 60 * sx || !owner || settled)) {
      // Two at once and wherever he is: nobody covers a pass that does not come.
      if (settled && rank < 2) return { x: clamp(ball.x, 1, FIELD_LENGTH - 1), y: clamp(ball.y, 1, FIELD_WIDTH - 1), action: 'press' };
`, `    if (!sent && rank < count && rank >= 0 && (t.pressing !== 'low' || ballDepth < 60 * sx || !owner)) {
`]]);
edit('src/app/core/football/ai/carrier.ts', [[`    settled: m.owner()?.side === other && lostPatience(m, side),`, `    sent: sentTo(m, side),`], [`import { lostPatience } from`, `import { sentTo } from`]]);
let file = 'src/app/core/services/arcade-match.ts', s = readFileSync(file, 'utf8');
const from = s.indexOf(`    const waited = (actor.action === 'press'`), to = s.indexOf(`    // A player who is closing the ball down keeps re-aiming`);
if (from < 0 || to < from) throw new Error('moveAi');
s = s.slice(0, from) + `    const sent = sentTo(this, actor.side)?.indexOf(actor.player.id) ?? -1;
    if (sent >= 0 && !isDown(actor, this.tick)) {
      const carrier = this.owner()!, spot = closeDown(this, actor, carrier, sent === 0), near = distance(actor, carrier) < T.settled.roundFrom;
      this.setAction(actor, 'press');
      actor.intentX = spot.x;
      actor.intentY = spot.y;
      this.moveActor(actor, spot.x - actor.x, spot.y - actor.y, distance(actor, spot) > T.settled.hurry && actor.stamina > 25, dt);
      if (near) {
        const facing = turnTowards(actor.facingX, actor.facingY, this.ball.x - actor.x, this.ball.y - actor.y, T.jockey.turn * dt);
        actor.facingX = facing.x;
        actor.facingY = facing.y;
      }
      return;
    }
` + s.slice(to);
writeFileSync(file, s);
edit(file, [[`&& (waited || this.aiLevel(actor.side) !== 'easy')) {`, `&& this.aiLevel(actor.side) !== 'easy') {`],
  [`(hunting || runner || (waited && dx * dx + dy * dy > T.settled.hurry * T.settled.hurry) || dx * dx`, `(hunting || runner || dx * dx`],
  [`import { closeDown, lostPatience, noteSettled }`, `import { closeDown, noteSettled, sentTo }`]]);
