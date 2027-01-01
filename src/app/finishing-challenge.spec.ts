import { CHALLENGES, ChallengeController, challengeTeams } from './core/football/challenges';
import { FIELD_LENGTH, FIELD_WIDTH, MATCH_TICK } from './core/football/match-types';
import { ArcadeMatch } from './core/services/arcade-match';
import { EMPTY_MATCH_COMMAND } from './models/match.model';
import { RoundKeeper } from '../../tools/round-keeper';

describe('Finishing challenge', () => {
  it('counts only what has been shot from before the cones in finishing', () => {
    const definition = CHALLENGES.find((challenge) => challenge.id === 'finishing')!;
    /** Sprints round the keeper and on; from `at` metres he taps shoot again and again. Goals seen, goals counted and what was said. */
    const run = (at: number) => {
      const { home, away } = challengeTeams(definition), said = new Set<string>();
      let goals = 0, score = 0;
      for (let person = 0; person < 4; person++) {
        const match = new ArcadeMatch(home, away, {
          mode: 'play', controllerMode: 'human', controlledTeamId: home.id, halfMinutes: 8, seed: definition.seed + person * 101, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear',
          inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true },
        });
        const controller = new ChallengeController(definition, match), round = new RoundKeeper(match);
        controller.start();
        for (let tick = 0, held = 0; tick < 60 * 200 && !controller.done; tick++) {
          const me = match.actors.find((actor) => actor.player.id === match.selectedPlayerId)!, mine = match.ball.ownerId === me.player.id, left = FIELD_LENGTH - me.x;
          if (!mine) { round.lost(); held = 0; }
          const moveY = Math.max(-1, Math.min(1, (FIELD_WIDTH / 2 - me.y) / Math.max(1, left))), way = round.move(me) ?? { moveX: 1, moveY }, before = match.homeScore;
          match.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, moveX: way.moveX, moveY: way.moveY, aimX: 1, sprint: true, shoot: mine && left < at && held++ % 9 < 4 });
          goals += match.homeScore - before;
          controller.afterStep();
          if (controller.hud().flash) said.add(controller.hud().flash!.de);
        }
        score += controller.outcome().score;
      }
      return { goals, score, said };
    };
    const walked = run(0), tapped = run(5), shot = run(14);
    expect(walked.goals).toBeGreaterThan(8);
    expect(walked.score).toBe(0);
    expect(walked.said).toContain('Bitte schießen, nicht hineinlaufen');
    expect(tapped.goals).toBeGreaterThan(8);
    expect(tapped.score).toBe(0);
    expect(tapped.said).toContain('Zu nah, schieß vor den Hütchen');
    expect(shot.score).toBeGreaterThan(0);
  }, 60_000);
});
