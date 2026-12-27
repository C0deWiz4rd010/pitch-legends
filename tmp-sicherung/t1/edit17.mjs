import { readFileSync, writeFileSync } from 'node:fs';
const edit = (file, pairs) => {
  let s = readFileSync(file, 'utf8');
  for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(file + ' not once: ' + a); s = s.replace(a, () => b); }
  writeFileSync(file, s);
};
edit('src/app/core/services/arcade-match.ts', [[`      if (promised && !button && !this.football.pendingKick && this.football.passTarget.id === promised) this.football.passTarget.tick = this.tick;
`, `      const waiting = !!promised && !button && !this.football.pendingKick && this.football.passTarget.id === promised;
      // A foot poked in this very tick often leaves the ball at his feet: he has it back before the next look.
      const poked = !this.ball.ownerId && this.football.lastTackle?.tick === this.tick;
      if (waiting || poked) this.football.passTarget.tick = this.tick;
`]]);
