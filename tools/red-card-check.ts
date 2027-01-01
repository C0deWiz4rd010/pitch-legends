import { DEFAULT_TRAINING, TrainingController, TrainingSettings, trainingRequest } from '../src/app/core/football/training';
import { ArcadeMatch, MATCH_TICK } from '../src/app/core/services/arcade-match';
import { EMPTY_MATCH_COMMAND, MatchCommand } from '../src/app/models/match.model';

/**
 * Free training, open play one against one, and a player who does nothing but slide: sooner or later his only man is sent off. Reports how many
 * runs break and when, and how many cards there were; the check fails when one breaks.
 * esbuild tools/red-card-check.ts --bundle --platform=node --format=esm --outfile=tmp/red-card-check.mjs && node tmp/red-card-check.mjs [seeds] [minutes]
 */
const seeds = Math.max(1, Number(process.argv[2]) || 40), minutes = Math.max(0.1, Number(process.argv[3]) || 5);

/** Straight to the ball at full pace and down as soon as he is near; with the ball he shoots, so that the opponent gets it back. */
function slider(match: ArcadeMatch, tick: number): MatchCommand {
  const me = match.actors.find((actor) => actor.player.id === match.selectedPlayerId)!, dx = match.ball.x - me.x, dy = match.ball.y - me.y, gap = Math.hypot(dx, dy) || 1;
  if (match.ball.ownerId === me.player.id) return { ...EMPTY_MATCH_COMMAND, device: 'keyboard', moveX: 1, aimX: 1, shoot: tick % 60 < 26 };
  return { ...EMPTY_MATCH_COMMAND, device: 'keyboard', moveX: dx / gap, moveY: dy / gap, sprint: true, shoot: gap < 3 && tick % 30 < 8 };
}

function play(keeper: boolean, autoRepeat: boolean, seed: number): { seconds: number; error?: string; reds: number } {
  const settings: TrainingSettings = { ...DEFAULT_TRAINING, situation: 'open', keeper, autoRepeat, players: { ...DEFAULT_TRAINING.players, open: { own: 1, opponents: 1 } } };
  const { home, away } = trainingRequest(settings, seed);
  const match = new ArcadeMatch(home, away, {
    mode: 'play', controllerMode: 'human', controlledTeamId: home.id, halfMinutes: 8, seed, difficulty: 'normal', assist: 'balanced', autoSwitch: 'receivers', playerLockId: null,
    weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true },
  });
  const controller = new TrainingController(settings, match);
  controller.start();
  const sentOff = () => match.events.filter((event) => event.type === 'red').length;
  try {
    for (let tick = 0; tick < minutes * 3600; tick++) { match.step(MATCH_TICK, slider(match, tick)); controller.afterStep(); }
  } catch (error) { return { seconds: match.tick / 60, error: (error as Error).stack!.split('\n').slice(0, 2).map((line) => line.trim().replace(/\(.*[\\/]/, '(')).join(' '), reds: sentOff() }; }
  return { seconds: match.tick / 60, reds: sentOff() };
}

let broken = 0;
for (const keeper of [false, true]) for (const autoRepeat of [true, false]) {
  const runs = Array.from({ length: seeds }, (_, index) => play(keeper, autoRepeat, index + 1)), failed = runs.filter((run) => run.error), at = failed.map((run) => run.seconds).sort((a, b) => a - b);
  broken += failed.length;
  console.log(`1 v 1 ${keeper ? 'with keepers' : 'no keepers  '}  repeat ${autoRepeat ? 'on ' : 'off'}  broken ${failed.length} of ${seeds} in ${minutes} min${at.length ? `, first after ${at[0].toFixed(0)} s, median ${at[at.length >> 1].toFixed(0)} s` : ''}`
    + `  own or opposing men sent off ${runs.reduce((sum, run) => sum + run.reds, 0)}`);
  for (const error of new Set(failed.map((run) => run.error))) console.log(`   ${failed.filter((run) => run.error === error).length} x ${error}`);
}
process.exit(broken ? 1 : 0);
