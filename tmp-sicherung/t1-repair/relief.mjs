import { readFileSync, writeFileSync } from 'node:fs';
let f = 'src/app/core/football/ai/settled.ts', s = readFileSync(f, 'utf8');
const rep = (a, b) => { if (!s.includes(a)) throw new Error(a); s = s.replace(a, b); };
rep(`settled.sent = pickPair(m, owner, turn);`, `settled.sent = pickPair(m, owner, turn, settled.sent?.[0]);`);
rep(`/** The two who go: near him, and the first one rather a good tackler from further away than a forward who only kicks at the ball, more so each time. */
function pickPair(m: ArcadeMatch, carrier: ArcadeActor, round: number): string[] {`, `/**
 * The two who go: near him, and the first one rather a good tackler from further away than a forward who only kicks at the ball, more so each time.
 * As long as such a man is still on his way, whoever is there already goes on, and he comes as a third.
 */
function pickPair(m: ArcadeMatch, carrier: ArcadeActor, round: number, before: string | undefined): string[] {`);
rep(`  const first = free.reduce((best, entry) => cost(entry) < cost(best) ? entry : best), second = free.find((entry) => entry !== first);
  return second ? [first.actor.player.id, second.actor.player.id] : [first.actor.player.id];`, `  const best = free.reduce((found, entry) => cost(entry) < cost(found) ? entry : found);
  const there = best.away > T.settled.roundFrom * 2 ? free.find(({ actor, away }) => actor.player.id === before && away < T.settled.roundFrom) : undefined;
  const first = there ?? best, second = free.find((entry) => entry !== first && entry !== best);
  return [first, second, there && best].flatMap((entry) => entry ? [entry.actor.player.id] : []);`);
writeFileSync(f, s);
