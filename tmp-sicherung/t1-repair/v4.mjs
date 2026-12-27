import { readFileSync, writeFileSync } from 'node:fs';
const f = 'src/app/core/football/ai/settled.ts'; let s = readFileSync(f, 'utf8');
const rep = (a, b) => { if (!s.includes(a)) throw new Error(a); s = s.replace(a, b); };
rep(`  const ballAtOne = (one.x - two.x) * toBall.x + (one.y - two.y) * toBall.y >= 0;
  // The second one is the nearer of the two: from him he turns the ball away.
`, `  // A man who only stands has the ball on one side, and that is where the first one goes. Whoever shields it turns away from the nearer of the two,
  // and that is the second one: so the first one stays on the side where he is.
  const first = leads ? own : direction(carrier, m.actors.find((other) => other.player.id === m.football.settled!.sent![0])!);
  const ballCounts = shieldFrom(m, carrier) ? 0 : 1, leanX = toBall.x * ballCounts + first.x * 0.5, leanY = toBall.y * ballCounts + first.y * 0.5;
  const ballAtOne = (one.x - two.x) * leanX + (one.y - two.y) * leanY >= 0;
`);
rep(`import { ArcadeActor,`, `import { shieldFrom } from '../actions/dribble';\nimport { ArcadeActor,`);
writeFileSync(f, s);
