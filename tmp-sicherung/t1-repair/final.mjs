import { readFileSync, writeFileSync } from 'node:fs';
const f = 'src/app/core/football/ai/settled.ts'; let s = readFileSync(f, 'utf8');
const rep = (a, b) => { if (!s.includes(a)) throw new Error(a); s = s.replace(a, b); };
rep(` * A man who gets nowhere with the ball: he stands on it, only shields it or runs round in the same place. After a while the defending side
 * does not wait for him any longer and sends two men. Only decisions change: who goes and to which side of him; the tackle itself is the
 * same as ever.
 */`, ` * A man who gets nowhere with the ball: he stands on it, only shields it or runs round in a narrow circle. After a while the defending side
 * does not wait for him any longer and sends two men. Only decisions change: who goes, to which side of him and when he goes to ground; the
 * tackle itself is the same as ever. A circle wider than \`room\` is not noticed: whoever runs that far counts as getting somewhere.
 */`);
const a = s.indexOf('  if (over < 0 || over %'), b = s.indexOf('/** The two who go');
s = s.slice(0, a) + `  if (over < 0 || over % T.settled.rethinkTicks !== 0) return;
  const turn = over / T.settled.rethinkTicks;
  settled.sent = pickPair(m, owner, turn);
  if (turn >= T.settled.slideAfter) slideAtEdge(m, owner, settled.sent);
}

/**
 * With a line at his side he is hard to get at, and in the corner his body covers the ball from everybody. In the end one of the two goes to
 * ground: at a line the first one, who is beside the ball, in the corner the second one, who has kept his distance. That one mostly ends in a foul.
 */
function slideAtEdge(m: ArcadeMatch, carrier: ArcadeActor, sent: readonly string[]): void {
  const edges = (edgeAt(carrier.x, FIELD_LENGTH) && 1) + (edgeAt(carrier.y, FIELD_WIDTH) && 1), id = edges ? sent[edges - 1] : undefined;
  const actor = id && m.actors.find((other) => other.player.id === id);
  if (actor && distance(actor, carrier) < T.settled.runUp + 0.5) m.attemptTackle(actor, true);
}

` + s.slice(b);
writeFileSync(f, s);
const g = 'src/app/core/football/tuning.ts'; let t = readFileSync(g, 'utf8');
t = t.replace(/    \/\*\* This near to the edge of the ground[\s\S]*?cornerRounds: 3,\n/, `    /**
     * At a line, that is this near (m) to where players can still stand, nobody fits in between: they take him from both sides along it, the
     * first one so much further off than the second. In the corner the second one waits at the distance of a run-up (m). After so many
     * rethinks one of them slides in.
     */
    edge: 0.5,
    wait: 0.16,
    runUp: 1.9,
    slideAfter: 3,
`).replace('only shields the ball or runs round in the same place (see', 'only shields the ball or runs round in a narrow circle (see');
writeFileSync(g, t);
