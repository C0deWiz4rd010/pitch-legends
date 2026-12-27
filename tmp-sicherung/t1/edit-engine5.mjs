import { readFileSync, writeFileSync } from 'node:fs';
const edit = (file, pairs) => {
  let s = readFileSync(file, 'utf8');
  for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(file + ' not once: ' + a); s = s.replace(a, () => b); }
  writeFileSync(file, s);
};
edit('src/app/core/football/tuning.ts', [[`    /** Within this distance (m, on the full pitch) of where he got the ball he has got nowhere; after so many ticks the opponents have seen enough. */
    room: 12,
`, `    /**
     * Within this distance (m, on the full pitch) of where he got the ball he has got nowhere; the place follows him this fast (m/s), so that one who
     * runs in a loop stays near it and one who runs away does not. After so many ticks the opponents have seen enough.
     */
    room: 9,
    follow: 1.5,
`], [`    able: 10,
`, `    able: 14,
`], [`    stand: 0.95,
`, `    stand: 0.87,
`], [`    pace: 1.5,
    backCaution: 0.15,
`, `    pace: 1.5,
    backCaution: 0.15,
    /** How much more readily the one who has been sent goes in once he stands before the ball. */
    eager: 2.5,
`]]);
edit('src/app/core/football/ai/settled.ts', [[`  if (settled?.id !== owner.player.id || len2(owner.x - settled.x, owner.y - settled.y) >= T.settled.room * FIELD_LENGTH / 105) {
    m.football.settled = { id: owner.player.id, x: owner.x, y: owner.y, sinceTick: m.tick };
    return;
  }
`, `  const scale = FIELD_LENGTH / 105, away = settled?.id === owner.player.id ? len2(owner.x - settled.x, owner.y - settled.y) : Infinity;
  if (!settled || away >= T.settled.room * scale) {
    m.football.settled = { id: owner.player.id, x: owner.x, y: owner.y, sinceTick: m.tick };
    return;
  }
  if (away > 0) {
    const step = Math.min(1, T.settled.follow * scale / 60 / away);
    settled.x += (owner.x - settled.x) * step;
    settled.y += (owner.y - settled.y) * step;
  }
`]]);
edit('src/app/core/football/actions/tackle.ts', [[`    if (m.rng.bool(dt * covered *`, `    const eager = !behind && standsStill(owner) && sentTo(m, defender.side)?.[0] === defender.player.id ? T.settled.eager : 1;
    if (m.rng.bool(dt * covered * eager *`], [`import { controlFoot } from './skill';
`, `import { controlFoot } from './skill';
import { sentTo, standsStill } from '../ai/settled';
`]]);
