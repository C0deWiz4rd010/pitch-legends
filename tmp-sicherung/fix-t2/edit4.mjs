import { readFileSync, writeFileSync } from 'node:fs';
const sub = (path, pairs) => { const raw = readFileSync(path, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replaceAll('\r\n', '\n');
  for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(path + ' ' + (s.split(a).length - 1) + ' ' + a.slice(0, 70)); s = s.split(a).join(b); }
  writeFileSync(path, crlf ? s.replaceAll('\n', '\r\n') : s); };
sub('src/app/core/football/ai/settled.ts', [
[', turn >= T.settled.slideAfter * 2 && standsStill(owner));', ', turn >= T.settled.slideAfter * 2);'],
[`itself is the same as ever. Two things tell: he has not left the place where he got the ball, or, however far he runs, he has not come
 * nearer to the goal for a good while longer. Whoever takes the ball forward or passes it on is not meant.`,
`itself is the same as ever. Two things tell: he has not left the place where he got the ball, or, however far he runs, he has not come
 * nearer to the goal than ever before for a good while longer. Whoever takes the ball straight forward, if only at a jog, or passes it on is
 * not meant. Whoever dropped back first is, until he has made up for it: from outside that looks like half a circle.`],
[`well: now and then somebody else is in the way, or he turns away from both of them again and again.`, `well: now and then somebody else is in the way, he turns away from both of them again and again, or runs just too fast to be overtaken.`]]);
