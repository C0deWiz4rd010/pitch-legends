import { readFileSync, writeFileSync } from 'node:fs';
const f = 'src/app/core/football/ai/settled.ts'; let s = readFileSync(f, 'utf8');
const rep = (a, b) => { if (!s.includes(a)) throw new Error(a); s = s.replace(a, b); };
rep(`  if (round >= T.settled.cornerRounds && inCorner(owner)) slideIn(m, owner, settled.sent[1]);`, `  const edges = (edgeAt(owner.x, FIELD_LENGTH) ? 1 : 0) + (edgeAt(owner.y, FIELD_WIDTH) ? 1 : 0);
  if (round >= T.settled.cornerRounds && edges) slideIn(m, owner, settled.sent[edges - 1]);`);
rep(/const inCorner[^\n]*\n\n/.exec(s)[0], '');
writeFileSync(f, s);
