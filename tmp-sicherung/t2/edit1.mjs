import { readFileSync, writeFileSync } from 'node:fs';
const edit = (file, pairs) => { let s = readFileSync(file, 'utf8'); const crlf = s.includes('\r\n'); s = s.replace(/\r\n/g, '\n');
  for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(file + ' :: ' + s.split(a).length + ' :: ' + a.slice(0, 80)); s = s.replace(a, () => b); }
  writeFileSync(file, crlf ? s.replace(/\n/g, '\r\n') : s); };
const F = 'src/app/core/football/';
edit(F + 'actions/pass.ts', [[`    : m.aiLevel(actor.side) === 'easy' ? 0.54 : m.aiLevel(actor.side) === 'hard' ? 0.24 : 0.30;`, `    : T.ai.passError;`]]);
edit(F + 'ai/attack.ts', [
[`  const target = highScore >= lowScore ? nearHigh : nearLow;
  const level = m.aiLevel(actor.side);
  const noise = level === 'easy' ? 0.34 : level === 'hard' ? 0.12 : 0.2;
  const aimY = clamp((target - centre) / (GOAL_WIDTH * 0.43) + m.rng.float(-noise, noise), -1, 1);`,
`  // Whoever does not look up goes for the wrong corner now and then; everybody hits the one he goes for equally well.
  const seen = T.ai.seesCorner[m.aiLevel(actor.side)], looks = seen >= 1 || m.rng.bool(seen);
  const target = highScore >= lowScore === looks ? nearHigh : nearLow;
  const aimY = clamp((target - centre) / (GOAL_WIDTH * 0.43) + m.rng.float(-T.ai.aimNoise, T.ai.aimNoise), -1, 1);`],
[`import { MATCH_TUNING } from '../tuning';`, `import { MATCH_TUNING as T } from '../tuning';`],
[`best.score >= MATCH_TUNING.trick.beats`, `best.score >= T.trick.beats`]]);
edit(F + 'ai/carrier.ts', [
[`  let best: { target: ArcadeActor; value: number } | null = null;
  let backPass`, `  const sight = T.ai.sight[m.aiLevel(actor.side)];
  let best: { target: ArcadeActor; value: number } | null = null;
  let backPass`],
[`    const lane = m.passLanePressure(actor, mate);
    if (lane >= 1) continue;`, `    if (sight.lookSeconds > 0 && !hasSeen(m, actor, mate, sight.lookSeconds)) continue;
    const lane = m.passLanePressure(actor, mate);
    if (lane >= sight.laneLimit) continue;`],
[`passCompletion(lane, gap, receiverSpace);`, `passCompletion(lane * sight.laneWeight, gap, receiverSpace);`],
[`actionValue(completion, there - here, here) -`, `actionValue(completion, (there - here) * (there > here ? sight.hope : 1), here) -`],
[`/** A clearly better chance for a free`, `/** He sees who stands before him at once and has to look round for the others: how long that takes from the moment the ball is his depends on how far he has to turn. */
function hasSeen(m: ArcadeMatch, actor: ArcadeActor, mate: ArcadeActor, lookSeconds: number): boolean {
  const settled = m.football.settled;
  if (settled?.id !== actor.player.id) return true;
  const ahead = ((mate.x - actor.x) * actor.facingX + (mate.y - actor.y) * actor.facingY) / (distance(mate, actor) || 1);
  return (m.tick - (settled.gotTick ?? settled.sinceTick)) / 60 >= lookSeconds * clamp((0.7 - ahead) / 1.7, 0, 1);
}

/** A clearly better chance for a free`]]);
edit(F + 'tactical-intent.ts', [
[`  // Easy opponents do not read the game: no lane cover, no pressing triggers, no overlapping runs.
  const reads = level !== 'easy';`, `  // Easy opponents keep their shape but do not read the game: no lane cover, no pressing triggers, no overlapping runs, no stepping up.
  const reads = level !== 'easy';`],
[`    if (reads) {
      // One block:`, `    {
      // One block:`],
[`      const squeeze = context.shortHanded ? 0.8 : 0.88;`, `      const squeeze = context.shortHanded ? 0.8 : 0.88;`],
[`      const stepUp = owner?.action`, `      const stepUp = !reads ? 0 : owner?.action`],
[`        const first = frame.pressers[0];
        if (first && first`, `        const first = frame.pressers[0];
        if (reads && first && first`]]);
edit('src/app/core/services/arcade-match.ts', [
[`    if (actor.action === 'keeper-ready' && this.ball.ownerId !== actor.player.id && this.aiLevel(actor.side) !== 'easy') {
      // The place in goal moves with the ball: he goes along with it instead of standing where it was at his last look.`,
`    if (actor.action === 'keeper-ready' && this.ball.ownerId !== actor.player.id && this.tick % T.keeper.lookTicks[this.aiLevel(actor.side)] === 0) {
      // The place in goal moves with the ball: he goes along with it instead of standing where it was at his last look. A weaker opponent looks less often.`],
[`(settled || this.aiLevel(actor.side) !== 'easy')) {`, `(settled || this.tick % T.ai.pressLookTicks[this.aiLevel(actor.side)] === 0)) {`]]);
edit(F + 'tuning.ts', [
[`    /** Value an AI passer subtracts`, `    /** The spread of AI passes against that of a player without any help. The same on every level: the difficulty is in what they see and choose. */
    passError: 0.30,
    /**
     * What a carrier makes of the picture when he looks for a pass, per level: how long it takes him to see the men behind his back (s; 0: at once),
     * with how many opponents in the lane he still plays it and how much each of them worries him, and how much he makes of a ball forward.
     */
    sight: {
      easy: { lookSeconds: 1.2, laneLimit: 2, laneWeight: 0.5, hope: 1.5 },
      normal: { lookSeconds: 0, laneLimit: 1, laneWeight: 1, hope: 1 },
      hard: { lookSeconds: 0, laneLimit: 1, laneWeight: 1, hope: 1 },
    } as Record<Difficulty, { lookSeconds: number; laneLimit: number; laneWeight: number; hope: number }>,
    /** How often a shooter goes for the corner that is really the more open one, and how far his aim strays from it whoever he is (1 is a post). */
    seesCorner: { easy: 0.65, normal: 1, hard: 1 } as Record<Difficulty, number>,
    aimNoise: 0.2,
    /** Whoever closes the ball down aims at it anew every so many ticks. */
    pressLookTicks: { easy: 15, normal: 1, hard: 1 } as Record<Difficulty, number>,
    /** Value an AI passer subtracts`],
[`    setRange: 38,`, `    setRange: 38,
    /** He finds his place in goal anew every so many ticks while the ball moves. */
    lookTicks: { easy: 12, normal: 1, hard: 1 } as Record<Difficulty, number>,`],
[`  /** A carrier who gets nowhere: he stands, only shields the ball or runs round in a narrow circle (see \`ai/settled.ts\`). */`, `  /** A carrier who gets nowhere: he stands, only shields the ball or runs round in circles (see \`ai/settled.ts\`). */`],
[`    patience: { easy: 420, normal: 150, hard: 110 } as Record<Difficulty, number>,`, `    patience: { easy: 420, normal: 150, hard: 110 } as Record<Difficulty, number>,
    /** Whoever moves about has got somewhere when he is this much nearer to the goal than ever before (m, on the full pitch); without that they watch him for so many ticks. */
    nearer: 3,
    roaming: { easy: 540, normal: 300, hard: 240 } as Record<Difficulty, number>,`]]);
edit(F + 'ai/settled.ts', [
[` * A man who gets nowhere with the ball: he stands on it, only shields it or runs round in a narrow circle. After a while the defending side
 * does not wait for him any longer and sends two men. Only decisions change: who goes, to which side of him and when he goes to ground; the
 * tackle itself is the same as ever. A circle wider than \`room\` is not noticed: whoever runs that far counts as getting somewhere.
 */`, ` * A man who gets nowhere with the ball: he stands on it, only shields it or runs round in circles. After a while the defending side does not
 * wait for him any longer and sends two men. Only decisions change: who goes, to which side of him and when he goes to ground; the tackle
 * itself is the same as ever. Two things tell: he has not left the place where he got the ball, or, however far he runs, he has not come
 * nearer to the goal for a good while longer. Whoever dribbles forward or passes the ball on is never meant.
 */`],
[`/** Remembers where and when he got the ball; called once per tick. Whoever gets away from there starts again, a keeper holding the ball is left alone. */`, `/** Remembers where and when he got the ball and how near he has brought it to the goal; called once per tick. A keeper holding the ball is left alone. */`],
[`  if (settled?.id !== owner.player.id || len2(owner.x - settled.x, owner.y - settled.y) >= T.settled.room * FIELD_LENGTH / 105) {
    m.football.settled = { id: owner.player.id, x: owner.x, y: owner.y, sinceTick: m.tick };
    return;
  }
  const over = m.tick - settled.sinceTick - T.settled.patience[m.aiLevel(m.opposite(owner.side))];
  if (over < 0 || over % T.settled.rethinkTicks !== 0) return;
`, `  const goal = len2((m.attackDirection(owner.side) > 0 ? FIELD_LENGTH : 0) - owner.x, FIELD_WIDTH / 2 - owner.y), scale = FIELD_LENGTH / 105;
  if (settled?.id !== owner.player.id) {
    m.football.settled = { id: owner.player.id, x: owner.x, y: owner.y, sinceTick: m.tick, gotTick: m.tick, goal, goalTick: m.tick };
    return;
  }
  if (len2(owner.x - settled.x, owner.y - settled.y) >= T.settled.room * scale) Object.assign(settled, { x: owner.x, y: owner.y, sinceTick: m.tick });
  if (goal < (settled.goal ?? Infinity) - T.settled.nearer * scale) Object.assign(settled, { goal, goalTick: m.tick });
  const level = m.aiLevel(m.opposite(owner.side));
  const over = Math.max(m.tick - settled.sinceTick - T.settled.patience[level], m.tick - settled.goalTick! - T.settled.roaming[level]);
  if (over < 0) { delete settled.sent; return; }
  if (settled.sent && over % T.settled.rethinkTicks !== 0) return;
`],
[`  const turn = over / T.settled.rethinkTicks;`, `  const turn = Math.floor(over / T.settled.rethinkTicks);`]]);
edit('src/app/models/match.model.ts', [
[`      /** The man on the ball, where he got it and when: how long he has been getting nowhere, and who has been sent to him since. */
      settled?: { id: string; x: number; y: number; sinceTick: number; sent?: string[] } | null;`,
`      /**
       * The man on the ball: since when he has it, where and since when he has been staying in one place, how near to the goal he has come and when,
       * and who has been sent to him because he gets nowhere.
       */
      settled?: { id: string; x: number; y: number; sinceTick: number; gotTick?: number; goal?: number; goalTick?: number; sent?: string[] } | null;`]]);
