import { readFileSync, writeFileSync } from 'node:fs';
let f = 'src/app/core/football/ai/settled.ts', s = readFileSync(f, 'utf8');
const rep = (a, b) => { if (!s.includes(a)) throw new Error(a); s = s.replace(a, b); };
rep(`  const edgeX = edgeAt(carrier.x, FIELD_LENGTH), edgeY = edgeAt(carrier.y, FIELD_WIDTH);
  if (!edgeX && !edgeY) return leads`, `  const edgeX = edgeAt(carrier.x, FIELD_LENGTH), edgeY = edgeAt(carrier.y, FIELD_WIDTH), turns = !!shieldFrom(m, carrier);
  // With his back to the line and the ball before him he is as open as anywhere else, unless he turns.
  if ((!edgeX && !edgeY) || (!turns && -edgeX * toBall.x - edgeY * toBall.y > 0.5)) return leads`);
rep(`  const turns = !!shieldFrom(m, carrier), leanX = `, `  const leanX = `);
writeFileSync(f, s);
