import { readFileSync, writeFileSync } from 'node:fs';
import { ArcadeMatch, MATCH_TICK } from '../../src/app/core/services/arcade-match';
import { createPracticeTeams } from '../../src/app/core/football/practice';
import { EMPTY_MATCH_COMMAND } from '../../src/app/models/match.model';

// `save` on the old engine writes checkpoints, `load` on the new one restores them and plays on to the end, twice, with equal hashes.
const make = (seed: number, human: boolean) => {
  const { home, away } = createPracticeTeams();
  if (seed % 2) away.tactics.pressing = 'low';
  return new ArcadeMatch(home, away, { mode: 'play', controllerMode: human ? 'human' : 'auto', seed, fixtureId: 'old', controlledTeamId: home.id, halfMinutes: 3, difficulty: seed % 3 ? 'normal' : 'easy', assist: 'balanced',
    playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
};
const command = (tick: number) => ({ ...EMPTY_MATCH_COMMAND, device: 'keyboard' as const, moveX: tick % 900 < 400 ? 0 : 0.7, aimX: 1, aimY: Math.sin(tick / 200) * 0.5, pass: tick % 260 > 230, jockey: tick % 900 > 800 });
const run = (m: ArcadeMatch, ticks: number) => {
  for (let i = 0; i < ticks && !m.finished; i++) {
    if (m.phase === 'halftime') m.resumeSecondHalf();
    if (m.phase === 'goalReplay') m.endReplay();
    m.step(MATCH_TICK, command(m.tick));
  }
  return m;
};
const file = 'tmp/t1/old-checkpoints.json';
if (process.argv[2] === 'save') {
  const saved = [];
  for (const human of [true, false]) for (let seed = 1; seed <= 6; seed++) for (const ticks of [900, 4000, 11_500]) saved.push({ seed, human, checkpoint: run(make(seed, human), ticks + seed * 37).checkpoint() });
  writeFileSync(file, JSON.stringify(saved));
  console.log(`${saved.length} saved, with passTarget ${saved.filter((entry) => entry.checkpoint.runtime.football?.passTarget).length}, owner ${saved.filter((entry) => entry.checkpoint.ball.ownerId).length}`);
} else {
  let bad = 0;
  const all = JSON.parse(readFileSync(file, 'utf8')) as { seed: number; human: boolean; checkpoint: never }[];
  for (const { seed, human, checkpoint } of all) {
    const ends = [0, 1].map(() => { const m = make(seed, human), ok = m.restore(structuredClone(checkpoint)); run(m, 100_000); return `${ok} ${m.finished} ${m.stateHash()} ${m.homeScore}:${m.awayScore}`; });
    if (ends[0] !== ends[1] || !ends[0].startsWith('true true')) { bad++; console.log(seed, human, ends); }
  }
  console.log(`${all.length} restored and played to the end, ${bad} bad`);
}
