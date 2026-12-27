import { readFileSync, writeFileSync } from 'node:fs';
const sub = (path, pairs) => { const raw = readFileSync(path, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replaceAll('\r\n', '\n');
  for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(path + ' ' + (s.split(a).length - 1) + ' ' + a.slice(0, 70)); s = s.split(a).join(b); }
  writeFileSync(path, crlf ? s.replaceAll('\n', '\r\n') : s); };
sub('src/app/core/football/ai/settled.ts', [[`  // Nearer to the goal than ever: both clocks start again, however slowly he got there.
  if (goal < (settled.goal ?? Infinity) - T.settled.nearer * scale) Object.assign(settled, { goal, goalTick: m.tick, x: owner.x, y: owner.y, sinceTick: m.tick });
`, `  const gained = (settled.goal ?? Infinity) - goal;
  if (gained > T.settled.nearer * scale) {
    // Going straight for the goal he does not stay in one place either, even if he only jogs. Whoever weaves about hardly gets on.
    if (gained * 60 / (m.tick - settled.goalTick!) >= T.settled.forward) Object.assign(settled, { x: owner.x, y: owner.y, sinceTick: m.tick });
    Object.assign(settled, { goal, goalTick: m.tick });
  }
`]]);
sub('src/app/core/football/tuning.ts', [[`    nearer: 3,
`, `    nearer: 3,
    /** Whoever comes nearer to it this fast (m/s) is on his way and not in one place: a straight jog is enough. */
    forward: 3.75,
`]]);
