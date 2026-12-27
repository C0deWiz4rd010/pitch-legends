import { CHALLENGES, ChallengeController } from '../../src/app/core/football/challenges';
import { createPracticeTeams } from '../../src/app/core/football/practice';
import { ArcadeMatch, MATCH_TICK } from '../../src/app/core/services/arcade-match';
import { challengePlayer } from '../../tools/challenge-players';
const [id, skill, seed] = [process.argv[2] as any, process.argv[3] as any, Number(process.argv[4])];
const definition = CHALLENGES.find((c) => c.id === id)!, { home, away } = createPracticeTeams(definition.seed);
const match = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', seed: definition.seed, controlledTeamId: home.id, halfMinutes: 8, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
const c = new ChallengeController(definition, match), act = challengePlayer(id, skill, seed);
c.start();
const name = (i: string | null) => { const a = match.actors.find((x) => x.player.id === i); return a ? a.side[0] + match.actors.filter((x) => x.side === a.side).indexOf(a) + a.player.positionGroup : '-'; };
for (const a of match.actors.filter(a=>a.active)) console.log(name(a.player.id), a.player.positionGroup, 'sho', match.stat(a,'shooting'), 'gk', match.stat(a,'goalkeeping' as any), 'tech', match.stat(a, 'dribbling' as any), a.player.foot);
let ev = match.events.length;
for (let t = 0; t < 60 * Number(process.argv[5] ?? 12) && !c.done; t++) {
  const cmd = act(match); match.step(MATCH_TICK, cmd); c.afterStep();
  const me = match.actors.find((a) => a.player.id === match.selectedPlayerId)!, k = match.actors.filter((a) => a.side === 'away')[0];
  if (t % 10 === 0) console.log(t, match.rule.phase, 'me', name(me.player.id), me.x.toFixed(1), me.y.toFixed(1), me.action, 'ball', match.ball.x.toFixed(1), match.ball.y.toFixed(1), match.ball.z.toFixed(1), name(match.ball.ownerId), 'gk', k.x.toFixed(1), k.y.toFixed(1), 'cmd', cmd.moveX.toFixed(1), cmd.moveY.toFixed(1), cmd.shoot ? 'S' : '', cmd.pass ? 'P' : '', JSON.stringify(c.hud()));
  for (; ev < match.events.length; ev++) console.log('   EVENT', t, match.events[ev].type, match.events[ev].messageKey, JSON.stringify(match.events[ev].params));
}
