import { readFileSync, writeFileSync } from 'node:fs';
let f = 'src/app/core/football/ai/settled.ts', s = readFileSync(f, 'utf8');
const rep = (a, b) => { if (!s.includes(a)) throw new Error(a); s = s.replace(a, b); };
rep(`  if (turn >= T.settled.slideAfter) slideAtEdge(m, owner, settled.sent);`, `  if (turn >= T.settled.slideAfter) slideAtEdge(m, owner, settled.sent, turn >= T.settled.slideAfter + 2);`);
rep(`sent: readonly string[]): void {`, `sent: readonly string[], anyhow: boolean): void {`);
rep(`  const edges = (edgeAt(carrier.x, FIELD_LENGTH) && 1) + (edgeAt(carrier.y, FIELD_WIDTH) && 1), id = edges ? sent[edges - 1] : undefined;
  const actor = id && m.actors.find((other) => other.player.id === id);`, `  const edgeX = edgeAt(carrier.x, FIELD_LENGTH), edgeY = edgeAt(carrier.y, FIELD_WIDTH);
  if (!edgeX && !edgeY) return;
  const id = sent[anyhow || (edgeX && edgeY) ? 1 : 0], actor = m.actors.find((other) => other.player.id === id);`);
rep(` * ground: at a line the first one, who is beside the ball, in the corner the second one, who has kept his distance. That one mostly ends in a foul,
 * so nobody does it in his own penalty area.`, ` * ground: at a line the first one, who is beside the ball, in the corner, or when that did not help either, the second one, who has to go through
 * him. That is mostly a foul, so nobody does it in his own penalty area.`);
writeFileSync(f, s);
