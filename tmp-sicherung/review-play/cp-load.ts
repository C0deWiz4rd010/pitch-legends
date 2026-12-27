import { readFileSync } from 'node:fs';
import { ArcadeMatch, MATCH_TICK } from '@engine/app/core/services/arcade-match';
import { createPracticeTeams } from '@engine/app/core/football/practice';
import { EMPTY_MATCH_COMMAND } from '@engine/app/models/match.model';
let bad = 0; const list = JSON.parse(readFileSync(process.argv[2], 'utf8'));
for (const { config, saved } of list) {
  const h = [0, 1].map(() => { const { home, away } = createPracticeTeams(), m = new ArcadeMatch(home, away, config); m.restore(structuredClone(saved));
    for (let k = 0; !m.finished && k < 60000; k++) { if (m.phase === 'halftime') { m.resumeSecondHalf(); continue; } if (m.phase === 'goalReplay') { m.endReplay(); continue; } m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', moveX: Math.cos(m.tick / 70), moveY: Math.sin(m.tick / 70), sprint: true });
      if (!Number.isFinite(m.ball.x) || m.actors.some((a) => !Number.isFinite(a.x))) throw new Error('NaN'); }
    return m.finished ? m.stateHash() : 'unfinished'; });
  if (h[0] !== h[1] || h[0] === 'unfinished') { bad++; console.log(h); }
}
console.log(list.length, 'loaded and played twice,', bad, 'bad');
