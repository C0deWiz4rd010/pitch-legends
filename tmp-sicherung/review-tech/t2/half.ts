import { ArcadeMatch, MATCH_TICK } from '../../../src/app/core/services/arcade-match';
import { createPracticeTeams } from '../../../src/app/core/football/practice';
import { EMPTY_MATCH_COMMAND } from '../../../src/app/models/match.model';
let kick = 0, stale = 0, sent = 0;
for (let s = 0; s < 60; s++) { const { home, away } = createPracticeTeams(); const m: any = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'auto', seed: 52000 + s, fixtureId: 'h', controlledTeamId: home.id, halfMinutes: 3, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } } as any);
  let wait = false, at = 0; while (!m.finished) { if (m.phase === 'halftime') m.resumeSecondHalf(); if (m.phase === 'goalReplay') m.endReplay(); m.step(MATCH_TICK, EMPTY_MATCH_COMMAND);
    if (m.rule.phase === 'kickoff') { if (!wait) { wait = true; at = m.tick; kick++; } } else if (wait && m.owner()) { wait = false; const f = m.football.settled; if (f && f.gotTick < at) { stale++; if (f.sent) sent++; } } } }
console.log({ kickoffs: kick, firstOwnerWithClockFromBefore: stale, twoMenSentAtOnce: sent });
