import { readFileSync, writeFileSync } from 'node:fs';
const edit = (file, pairs) => { let s = readFileSync(file, 'utf8'); const crlf = s.includes('\r\n'); s = s.replace(/\r\n/g, '\n');
  for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(file + ' :: ' + s.split(a).length + ' :: ' + a.slice(0, 80)); s = s.replace(a, () => b); }
  writeFileSync(file, crlf ? s.replace(/\n/g, '\r\n') : s); };
edit('src/app/core/football/actions/tackle.ts', [
[`    const covered = !behind ? 1 : pace`, `    const covered = !behind ? hunted?.includes(defender.player.id) ? T.settled.eager : 1 : pace`],
[`  if (!owner) return;
  for (const defender of m.actors) {
    if (!defender.active || defender.side === owner.side || defender.player.positionGroup === 'GK' ||`, `  if (!owner) return;
  // Whoever has been sent after a man who runs round in circles goes in at the first chance.
  const hunted = standsStill(owner) ? undefined : sentTo(m, m.opposite(owner.side));
  for (const defender of m.actors) {
    if (!defender.active || defender.side === owner.side || defender.player.positionGroup === 'GK' ||`],
[`import { ACTION_CONTACT_TICKS, isDown } from '../action-timing';`, `import { sentTo, standsStill } from '../ai/settled';
import { ACTION_CONTACT_TICKS, isDown } from '../action-timing';`]]);
edit('src/app/core/football/tuning.ts', [[`    ahead: 1.3,
    close: 4,`, `    ahead: 1,
    close: 4,
    /** How much more readily the two go in on the run, with the ball open before them. */
    eager: 2.5,`], [`roaming: { easy: 540, normal: 300, hard: 240 }`, `roaming: { easy: 420, normal: 240, hard: 200 }`]]);
