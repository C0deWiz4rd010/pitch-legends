import { readFileSync, writeFileSync } from 'node:fs';
const edit = (file, pairs) => {
  let s = readFileSync(file, 'utf8');
  for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(file + ' not once: ' + a); s = s.replace(a, () => b); }
  writeFileSync(file, s);
};
edit('src/app/core/services/arcade-match.ts', [[`    const sent = sentTo(this, actor.side)?.indexOf(actor.player.id) ?? -1;
    const carried = sent >= 0 && !isDown(actor, this.tick) ? this.owner() : undefined;
    if (carried) this.setAction(actor, 'press');
    if (carried && standsStill(carried)) {
      const spot = closeDown(this, actor, carried), near = distance(actor, carried) < T.settled.roundFrom;
      actor.intentX = spot.x;
`, `    // The man on the ball gets nowhere, and this one has been sent to take it off him.
    const settled = sentTo(this, actor.side)?.includes(actor.player.id) ? this.owner() : undefined;
    if (settled) this.setAction(actor, 'press');
    if (settled && standsStill(settled)) {
      const spot = closeDown(this, actor, settled), near = distance(actor, settled) < T.settled.roundFrom;
      actor.intentX = spot.x;
`], [`&& (carried || this.aiLevel`, `&& (settled || this.aiLevel`], [`runner || carried || dx`, `runner || settled || dx`],
[`    // A player who is closing the ball down keeps re-aiming at it every tick instead of running to a spot chosen up to half a second ago.
    else if (actor`, `    // A player who is closing the ball down keeps re-aiming at it every tick instead of running to a spot chosen up to half a second ago.
    if (actor`]]);
let s = readFileSync('src/app/core/football/ai/settled.ts', 'utf8');
const at = s.indexOf('\n/** He stands at a line'), end = s.indexOf('const onPitch');
s = s.slice(0, at) + '\n' + s.slice(end);
s = s.replace(`  // A step of 70 degrees on the circle round him, the shorter way, unless the edge of the pitch is on it.
  const left = cross(own, toBall) >= 0 === !edgeOnTheWay(carrier, own, toBall), across = left ? 0.94 : -0.94, along = 0.342;
`, `  // A step of 70 degrees on the circle round him, the shorter way.
  const across = own.x * toBall.y - own.y * toBall.x >= 0 ? 0.94 : -0.94, along = 0.342;
`).replace(`const cross = (a: Direction, b: Direction): number => a.x * b.y - a.y * b.x;
`, '');
writeFileSync('src/app/core/football/ai/settled.ts', s);
