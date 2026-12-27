import { readFileSync, writeFileSync } from 'node:fs';
const edit = (file, pairs) => { let s = readFileSync(file, 'utf8'); const crlf = s.includes('\r\n'); s = s.replace(/\r\n/g, '\n');
  for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(file + ' :: ' + s.split(a).length + ' :: ' + a.slice(0, 80)); s = s.replace(a, () => b); }
  writeFileSync(file, crlf ? s.replace(/\n/g, '\r\n') : s); };
edit('src/app/core/football/ai/settled.ts', [
[`/** Which edge of the pitch he stands at,`, `/**
 * He runs, but only in circles: beside him or at his heels nobody gets a foot to the ball. The first one overtakes him, on whichever side he is,
 * and is then before the ball; the other one stays at his back. Returns the pace that takes him there.
 */
export function overtake(m: ArcadeMatch, actor: ArcadeActor, carrier: ArcadeActor): { vx: number; vy: number } | null {
  if (actor.player.id !== m.football.settled!.sent![0] || distance(actor, carrier) > T.settled.roundFrom) return null;
  const pace = len2(carrier.vx, carrier.vy) || 1, spot = round(carrier, direction(carrier, actor), { x: carrier.vx / pace, y: carrier.vy / pace }, T.settled.ahead);
  return { vx: carrier.vx + (spot.x - actor.x) * T.settled.close, vy: carrier.vy + (spot.y - actor.y) * T.settled.close };
}

/** Which edge of the pitch he stands at,`],
[`  if (!edgeX && !edgeY) return;`, `  if (!edgeX && !edgeY && !late) return;`],
[`sent: readonly string[], anyhow: boolean): void`, `sent: readonly string[], anyhow: boolean, late: boolean): void`],
[`turn >= T.settled.slideAfter + 2);`, `turn >= T.settled.slideAfter + 2, turn >= T.settled.slideAfter * 2);`],
[` * him. That is mostly a foul, so in their own penalty area it is always the one nearer to the ball.
`, ` * him. That is mostly a foul, so in their own penalty area it is always the one nearer to the ball. Much later it comes to that in the open as
 * well: now and then somebody else is in the way, or he turns away from both of them again and again.
`]]);
edit('src/app/core/football/tuning.ts', [[`    /** How far from him (m) they stand: the first one over`, `    /** On the run: how far before him (m) the first one wants to get, and how hard he goes for that place (per second). */
    ahead: 1.3,
    close: 4,
    /** How far from him (m) they stand: the first one over`]]);
edit('src/app/core/services/arcade-match.ts', [[`    // A player who is closing the ball down keeps`, `    const past = settled ? overtake(this, actor, settled) : null;
    if (past) {
      const sprint = actor.stamina > 25, top = this.maxSpeed(actor, sprint);
      this.moveActor(actor, past.vx / top, past.vy / top, sprint, dt);
      return;
    }
    // A player who is closing the ball down keeps`],
[`import { closeDown, noteSettled, sentTo,`, `import { closeDown, noteSettled, overtake, sentTo,`]]);
