import { readFileSync, writeFileSync } from 'node:fs';
const edit = (file, pairs) => {
  let s = readFileSync(file, 'utf8');
  for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(file + ' not once: ' + a); s = s.replace(a, () => b); }
  writeFileSync(file, s);
};
edit('src/app/core/football/tuning.ts', [[`  /** The second defender the player sends. */
  second: {`, `  /** A carrier who gets nowhere: he stands, only shields the ball or runs round in the same place (see \`ai/settled.ts\`). */
  settled: {
    /** Within this distance (m, on the full pitch) of where he got the ball he has got nowhere; after so many ticks the opponents have seen enough. */
    room: 12,
    patience: { easy: 420, normal: 150, hard: 110 } as Record<Difficulty, number>,
    /** From this near (m) they go round him, on a circle this wide (m), until they stand on the side of the ball (cosine). */
    roundFrom: 3,
    circle: 1.25,
    ballSide: 0.5,
    /** Further away than this (m) they sprint to him. */
    hurry: 6,
    /** A man slower than this (m/s) with his body before the ball: how readily the AI still puts a leg in from behind (see \`behindCaution\`). */
    pace: 1.5,
    backCaution: 0.15,
  },
  /** The second defender the player sends. */
  second: {`]]);
edit('src/app/models/match.model.ts', [[`      /** A save, the woodwork or a block left the ball loose:`, `      /** The man on the ball, where he got it and when: how long he has been getting nowhere. */
      settled?: { id: string; x: number; y: number; sinceTick: number } | null;
      /** A save, the woodwork or a block left the ball loose:`]]);
edit('src/app/core/football/actions/tackle.ts', [[`const covered = !behind ? 1 : len2(owner.vx, owner.vy) > T.tackle.runnerPace && chasing(defender, owner) ? T.tackle.heelsCaution : T.tackle.behindCaution;`,
`const pace = len2(owner.vx, owner.vy);
    const covered = !behind ? 1 : pace > T.tackle.runnerPace && chasing(defender, owner) ? T.tackle.heelsCaution : pace < T.settled.pace ? T.settled.backCaution : T.tackle.behindCaution;`],
[`    // At the heels of a man at full pace a leg or a shoulder is nearly always a foul: most run on beside him and wait.`,
`    // At the heels of a man at full pace a leg or a shoulder is nearly always a foul: most run on beside him and wait. The same goes for the back of a man who stands: they go round him.`]]);
edit('src/app/core/football/tactical-intent.ts', [[`  shortHanded: boolean;
}`, `  shortHanded: boolean;
  /** The man on the ball has been getting nowhere for so long that this side goes and gets it. */
  settled?: boolean;
}`], [`    const rank = frame.pressers.indexOf(actor);
    if (rank < count && rank >= 0 && (t.pressing !== 'low' || ballDepth < 60 * sx || !owner)) {`, `    const settled = !!owner && !!context.settled;
    if (settled) count = Math.max(2, count);
    const rank = frame.pressers.indexOf(actor);
    if (rank < count && rank >= 0 && (t.pressing !== 'low' || ballDepth < 60 * sx || !owner || settled)) {
      // Two at once and wherever he is: nobody covers a pass that does not come.
      if (settled && rank < 2) return { x: clamp(ball.x, 1, FIELD_LENGTH - 1), y: clamp(ball.y, 1, FIELD_WIDTH - 1), action: 'press' };`]]);
edit('src/app/core/football/ai/carrier.ts', [[`    shortHanded: own < theirs,
`, `    shortHanded: own < theirs,
    settled: m.owner()?.side === other && lostPatience(m, side),
`], [`import { attackStyle, planShot, wantsOneTwo } from './attack';
`, `import { attackStyle, planShot, wantsOneTwo } from './attack';
import { lostPatience } from './settled';
`]]);
edit('src/app/core/football/rules/restarts.ts', [[`  m.football.passTarget = null;
`, `  m.football.passTarget = null;
  m.football.settled = null;
`]]);
edit('src/app/core/services/arcade-match.ts', [[`    this.football.passTarget = null;
    this.football.switchMarks`, `    this.football.passTarget = this.football.settled = null;
    this.football.switchMarks`], [`    this.updatePossessionStats(safeDt);
`, `    this.updatePossessionStats(safeDt);
    noteSettled(this);
`], [`    // A player who is closing the ball down keeps re-aiming at it every tick instead of running to a spot chosen up to half a second ago.
    if (actor.action === 'press' && this.ball.ownerId !== actor.player.id && this.aiLevel(actor.side) !== 'easy') {
`, `    const waited = actor.action === 'press' && !!this.ball.ownerId && this.ball.lastTouch !== actor.side && lostPatience(this, actor.side);
    // A player who is closing the ball down keeps re-aiming at it every tick instead of running to a spot chosen up to half a second ago.
    if (waited && len2(this.ball.vx, this.ball.vy) < T.tackle.runnerPace) {
      const spot = closeDown(this, actor, this.owner()!);
      actor.intentX = clamp(spot.x, 1, FIELD_LENGTH - 1);
      actor.intentY = clamp(spot.y, 1, FIELD_WIDTH - 1);
    } else if (actor.action === 'press' && this.ball.ownerId !== actor.player.id && (waited || this.aiLevel(actor.side) !== 'easy')) {
`], [`((hunting || runner || dx * dx`, `((hunting || runner || (waited && dx * dx + dy * dy > T.settled.hurry * T.settled.hurry) || dx * dx`],
]);
let s = readFileSync('src/app/core/services/arcade-match.ts', 'utf8');
const line = s.split('\n').find((l) => l.includes("from '../football/ai/carrier'"));
if (!line) throw new Error('no import');
s = s.replace(line, () => `${line}\nimport { closeDown, lostPatience, noteSettled } from '../football/ai/settled';`);
writeFileSync('src/app/core/services/arcade-match.ts', s);
