import { CHALLENGES, ChallengeController, ChallengeId, Medal, challengeTeams } from '../src/app/core/football/challenges';
import { ArcadeMatch, MATCH_TICK } from '../src/app/core/services/arcade-match';
import { SKILLS, Skill, challengePlayer } from './challenge-players';

/**
 * Plays the challenges with three scripted people and reports the results and the medals they win.
 * npm run challenge:check -- [people per level] [challenge,...] [easy|normal|hard]
 */
const people = Math.max(1, Number(process.argv[2]) || 100), wanted = process.argv[3]?.split(','), difficulty = (process.argv[4] ?? 'normal') as 'normal';

function play(id: ChallengeId, skill: Skill, seed: number): { score: number; medal: Medal | null } {
  const definition = CHALLENGES.find((challenge) => challenge.id === id)!, { home, away } = challengeTeams(definition);
  const match = new ArcadeMatch(home, away, {
    mode: 'play', controllerMode: 'human', seed: definition.seed, controlledTeamId: home.id, halfMinutes: 8, difficulty, assist: 'balanced', playerLockId: null,
    weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true },
  });
  const challenge = new ChallengeController(definition, match), act = challengePlayer(id, skill, seed);
  challenge.start();
  for (let tick = 0; tick < 60 * 400 && !challenge.done; tick++) { match.step(MATCH_TICK, act(match)); challenge.afterStep(); }
  if (!challenge.done) throw new Error(`${id} never ends for ${skill} ${seed}`);
  return challenge.outcome();
}

for (const { id, medals } of CHALLENGES) {
  if (wanted && !wanted.includes(id)) continue;
  for (const skill of SKILLS) {
    const results = Array.from({ length: people }, (_, index) => play(id, skill, index + 1)), scores = results.map((result) => result.score).sort((a, b) => a - b);
    const share = (...list: (Medal | null)[]) => `${(results.filter((result) => list.includes(result.medal)).length / people * 100).toFixed(0)} %`.padStart(5);
    console.log(`${id.padEnd(10)}${medals.join('/').padEnd(10)}${skill.padEnd(9)} mean ${(scores.reduce((sum, score) => sum + score, 0) / people).toFixed(2).padStart(6)}  median ${String(scores[people >> 1]).padStart(5)}`
      + `  range ${scores[0]} to ${scores[people - 1]}  bronze or better ${share('bronze', 'silver', 'gold')}  silver or better ${share('silver', 'gold')}  gold ${share('gold')}`);
  }
}
