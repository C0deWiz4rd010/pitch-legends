import { writeFileSync } from 'node:fs';
import { ArcadeMatch, MATCH_TICK } from '@engine/app/core/services/arcade-match';
import { createPracticeTeams } from '@engine/app/core/football/practice';
import { EMPTY_MATCH_COMMAND } from '@engine/app/models/match.model';
const out: any[] = [];
for (let s = 0; s < 6; s++) for (const difficulty of ['easy', 'normal', 'hard'] as const) {
  const { home, away } = createPracticeTeams(), config: any = { mode: 'play', controllerMode: 'human', seed: 900 + s, fixtureId: 'c', controlledTeamId: s % 2 ? away.id : home.id, halfMinutes: 3, difficulty, assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } };
  const m = new ArcadeMatch(home, away, config); let taken = 0, last = -999;
  for (let k = 0; !m.finished && taken < 2 && k < 60000; k++) {
    if (m.phase === 'halftime') { m.resumeSecondHalf(); continue; } if (m.phase === 'goalReplay') { m.endReplay(); continue; }
    const mine = m.ball.ownerId === m.selectedPlayerId; m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', moveX: mine ? Math.cos(m.tick / 45) : 1, moveY: mine ? Math.sin(m.tick / 45) : 0, sprint: true, pass: m.tick % 40 < 12, aimX: 1 });
    if ((m.football as any).settled?.sent && m.tick > last + 2500) { last = m.tick; taken++; out.push({ config, saved: JSON.parse(JSON.stringify(m.checkpoint())) }); }
  }
}
writeFileSync(process.argv[2], JSON.stringify(out)); console.log(out.length, 'saved with somebody sent');
