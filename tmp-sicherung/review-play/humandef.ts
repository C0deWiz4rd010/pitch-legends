import { ArcadeMatch, MATCH_TICK } from '@engine/app/core/services/arcade-match';
import { createPracticeTeams } from '@engine/app/core/football/practice';
import { EMPTY_MATCH_COMMAND } from '@engine/app/models/match.model';
import { sentTo } from '@engine/app/core/football/ai/settled';
// Random keys against the invariants of the rule: never the player's man, never a keeper, never at a keeper holding the ball, at most two; twice the same hash.
let bad = 0, sentTicks = 0, ownSent = 0, ticks = 0, human = 0;
for (let seed = 1; seed <= 24; seed++) {
  const hashes: string[] = [];
  for (let run = 0; run < 2; run++) {
    const { home, away } = createPracticeTeams();
    const m = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', seed, fixtureId: 'h', controlledTeamId: seed % 2 ? home.id : away.id, halfMinutes: 3, difficulty: (['easy', 'normal', 'hard'] as const)[seed % 3], assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
    let x = seed * 7919; const r = () => (x = (x * 48271) % 2147483647) / 2147483647;
    let c = {}, m2 = m;
    for (let g = 0; !m2.finished && g < 40000; g++) {
      if (m2.phase === 'halftime') { m2.resumeSecondHalf(); continue; } if (m2.phase === 'goalReplay') { m2.endReplay(); continue; }
      if (g % 13 === 0) c = { moveX: r() * 2 - 1, moveY: r() * 2 - 1, aimX: r() * 2 - 1, aimY: r() * 2 - 1, sprint: r() < 0.3, jockey: r() < 0.3, pass: r() < 0.15, lob: r() < 0.05, through: r() < 0.05, shoot: r() < 0.05, skill: r() < 0.2, switch: r() < 0.1, modifier: r() < 0.2, keeperRush: r() < 0.05 };
      m2.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...c });
      if (run) continue; ticks++;
      for (const side of ['home', 'away'] as const) { const s = sentTo(m2, side); if (!s) continue; sentTicks++; if (side === m2.controlledSide) ownSent++;
        if (s.length > 2 || new Set(s).size !== s.length) bad++;
        if (s.includes(m2.selectedPlayerId!)) human++;
        for (const id of s) { const a = m2.actors.find((q) => q.player.id === id)!; if (a.side !== side || a.player.positionGroup === 'GK') bad++; } if (m2.football.keeperHold?.id === m2.ball.ownerId) bad++; }
    }
    hashes.push(m2.stateHash());
  }
  if (hashes[0] !== hashes[1]) { bad++; console.log('hash differs', seed); }
}
console.log({ bad, ticks, sentTicks, ownSent, playerIsOneOfThem: human });
