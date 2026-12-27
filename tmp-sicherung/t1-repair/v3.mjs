import { readFileSync, writeFileSync } from 'node:fs';
const f = 'src/app/core/football/ai/settled.ts'; let s = readFileSync(f, 'utf8');
const rep = (a, b) => { if (!s.includes(a)) throw new Error(a); s = s.replace(a, b); };
rep(`  if (over >= 0 && over % T.settled.rethinkTicks === 0) settled.sent = pickPair(m, owner, over / T.settled.rethinkTicks);
}
`, `  if (over < 0 || over % T.settled.rethinkTicks !== 0) return;
  const round = over / T.settled.rethinkTicks;
  settled.sent = pickPair(m, owner, round);
  if (round >= T.settled.cornerRounds && inCorner(owner)) slideIn(m, owner, settled.sent[1]);
}

/** Right in the corner his body covers the ball from everybody: in the end the second one, who has kept his distance, goes to ground, and that is mostly a foul. */
function slideIn(m: ArcadeMatch, carrier: ArcadeActor, id: string | undefined): void {
  const actor = m.actors.find((other) => other.player.id === id);
  if (actor && distance(actor, carrier) < T.settled.runUp + 0.5) m.attemptTackle(actor, true);
}
`);
rep(`  const one = edgeY ?`, `  // In the corner one man is as good as two: the second one keeps his distance.
  if (!leads && edgeX && edgeY) return beside(carrier, { x: -edgeX * 0.707, y: -edgeY * 0.707 }, T.settled.runUp);
  const one = edgeY ?`);
rep(`const beside = `, `const inCorner = (carrier: ArcadeActor): boolean => edgeAt(carrier.x, FIELD_LENGTH) !== 0 && edgeAt(carrier.y, FIELD_WIDTH) !== 0;

const beside = `);
writeFileSync(f, s);
const g = 'src/app/core/football/tuning.ts'; let t = readFileSync(g, 'utf8');
if (!t.includes('    runUp: ')) t = t.replace(`    wait: 0.08,\n`, `    wait: 0.08,\n    runUp: 1.9,\n    cornerRounds: 3,\n`);
writeFileSync(g, t);
