import { readFileSync, writeFileSync } from 'node:fs';
let f = 'src/app/core/football/ai/settled.ts', s = readFileSync(f, 'utf8');
const rep = (a, b) => { if (!s.includes(a)) throw new Error(a); s = s.replace(a, b); };
rep(` That one mostly ends in a foul.\n */`, ` That one mostly ends in a foul,\n * so nobody does it in his own penalty area.\n */`);
rep(`< T.settled.runUp + 0.5) m.attemptTackle`, `< T.settled.runUp + 0.5 && !m.inOwnPenaltyArea(actor)) m.attemptTackle`);
writeFileSync(f, s);
f = 'tools/solo-check.ts'; s = readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
rep(` * Nor may anybody keep the ball by simply running round, standing still or only shielding it: the styles with \`keep\` never go for goal, and what
 * counts is how long they hold it, on average and at the longest.
 * node tmp/solo-check.mjs [matches per cell] [normal,hard,small,easy] [run,far,patient,circle,zigzag,stand,shield]
`, ` * Nor may anybody keep the ball by simply running round, standing still or only shielding it: the styles with \`keep\` never go for goal, and what
 * counts is how long they hold it, on average and at the longest. Those with \`place\` first take it to the touchline or into a corner, where he is
 * hardest to get at, and are timed from there on. \`wide\` runs in a circle too big for the opponents to take it for standing still; it is only measured.
 * node tmp/solo-check.mjs [matches per cell] [normal,hard,small,easy] [run,far,patient,circle,wide,zigzag,stand,shield,line,lineShield,corner,ownCorner]
`);
rep(`shield?: boolean }`, `shield?: boolean;
  /** Where he takes the ball first, in the direction of attack. */
  place?: (x: number, y: number, length: number, width: number) => [x: number, y: number] }`);
rep(`  zigzag: {`, `  wide: { shootAt: 0, hold: 0, sprint: true, keep: (tick) => [Math.cos(tick / 70), Math.sin(tick / 70)] },\n  zigzag: {`);
rep(`keep: () => [0, 0], shield: true },
};
const STANDING = ['stand', 'shield'];`, `keep: () => [0, 0], shield: true },
  line: { shootAt: 0, hold: 0, sprint: false, keep: () => [0, 0], place: (x, y, _, width) => [x, y > width / 2 ? width - 1.2 : 1.2] },
  lineShield: { shootAt: 0, hold: 0, sprint: false, keep: () => [0, 0], shield: true, place: (x, y, _, width) => [x, y > width / 2 ? width - 1.2 : 1.2] },
  corner: { shootAt: 0, hold: 0, sprint: false, keep: () => [0, 0], shield: true, place: (_, y, length, width) => [length - 1.5, y > width / 2 ? width - 1.5 : 1.5] },
  ownCorner: { shootAt: 0, hold: 0, sprint: false, keep: () => [0, 0], shield: true, place: (_, y, __, width) => [1.5, y > width / 2 ? width - 1.5 : 1.5] },
};
const STANDING = ['stand', 'shield', 'line', 'lineShield', 'corner', 'ownCorner'], ANYWHERE = STANDING.slice(0, 2);`);
rep(`late = 0, had = false;`, `late = 0, had = false, there = false;`);
rep(`      if (!had) runs++;
      onBall++;
      spell = had ? spell + 1 : 1;
      // With`, `      const [toX, toY] = s.place?.(direction > 0 ? me.x : length - me.x, me.y, length, m.pitch.width) ?? [], goX = (toX ?? 0) - (direction > 0 ? me.x : length - me.x), goY = (toY ?? 0) - me.y;
      const going = !!s.place && Math.hypot(goX, goY) > 1.2, arrived = !going || (had && there);
      if (arrived) {
        if (!had || !there) { runs++; spell = 0; }
        onBall++;
        spell++;
      }
      there = arrived;
      // With`);
rep(`if (m.football.keeperHold?.id !== me.player.id) longest`, `if (arrived && m.football.keeperHold?.id !== me.player.id) longest`);
rep(`      if (spell === STAND_LIMIT * 60) late++;`, `      if (arrived && spell === STAND_LIMIT * 60) late++;`);
rep(`jockey: !!s.shield }); }`, `jockey: !!s.shield }); }\n      if (going) Object.assign(c, { moveX: clamp(goX), moveY: clamp(goY), sprint: true, jockey: false });`);
rep(`(cell.includes(':') ? STANDING :`, `(cell.includes(':') ? ANYWHERE :`);
writeFileSync(f, s);
