// How often bodies meet in a match and how it ends: staggers, falls, shoulder duels, headers, heavy touches and tricks per match.
//   npx esbuild tools/contact-check.ts --bundle --platform=node --format=esm --outfile=tmp/contact-check.mjs && node tmp/contact-check.mjs [matches] [body.fullKnock=12 ...]
import { ArcadeMatch } from '../src/app/core/services/arcade-match';
import { createNewGame } from '../src/app/data/generators';
import { EMPTY_MATCH_COMMAND } from '../src/app/models/match.model';
import { MATCH_TUNING } from '../src/app/core/football/tuning';
import { MATCH_TICK } from '../src/app/core/football/match-types';

const count = Math.max(1, Number(process.argv[2]) || 30);
for (const change of process.argv.slice(3)) {
  const [group, key, value] = change.split(/[.=](?=[a-zA-Z]|\d)/, 3);
  (MATCH_TUNING as unknown as Record<string, Record<string, number>>)[group][key] = Number(change.slice(change.indexOf('=') + 1) || value);
}
const teams = createNewGame({ managerName: 'Contact', clubName: 'Contact FC', seed: 20_260_809 }).teams;
const total: Record<string, number> = { goals: 0, fouls: 0, stumble: 0, fall: 0, header: 0, 'heavy-touch': 0, 'body-feint': 0, 'ball-roll': 0, 'knock-on': 0, 'step-over': 0, roulette: 0, nutmeg: 0, 'flick-up': 0, 'skill-failed': 0, wonBack: 0, duels: 0, duelWon: 0, duelLost: 0, duelOpen: 0, lostBall: 0, apart: 0, duelTicks: 0 };
for (let index = 0; index < count; index++) {
  const match = new ArcadeMatch(teams[index % 4], teams[4 + index % 4], {
    mode: 'instant', controllerMode: 'auto', seed: 4_000 + index, fixtureId: `contact-${index}`, controlledTeamId: teams[index % 4].id, halfMinutes: 3,
    difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'ai',
    camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true },
  });
  let through: { id: string; tick: number } | null = null;
  const seen = new Map<string, number>();
  let duel: { actorId: string; carrierId: string; startTick: number } | null = null;
  for (let tick = 0; !match.finished && tick < 40_000; tick++) {
    if (match.phase === 'halftime') match.resumeSecondHalf();
    if (match.phase === 'goalReplay') match.endReplay();
    match.step(MATCH_TICK, EMPTY_MATCH_COMMAND);
    const running = match.football.shoulderDuel ?? null;
    if (duel && running?.startTick !== duel.startTick) {
      const actor = match.actors.find((candidate) => candidate.player.id === duel!.actorId)!;
      total[match.ball.ownerId === duel.actorId ? 'duelWon' : actor.action === 'stumble' || (match.football.recoveryUntil?.[duel.actorId] ?? 0) > match.tick ? 'duelLost' : 'duelOpen']++;
      if (match.ball.ownerId !== duel.carrierId && match.ball.ownerId !== duel.actorId) total['lostBall']++;
      const carrier = match.actors.find((candidate) => candidate.player.id === duel!.carrierId)!;
      if (match.ball.ownerId === duel.carrierId && Math.hypot(actor.x - carrier.x, actor.y - carrier.y) > 1.6) total['apart']++;
      total['duelTicks'] += match.tick - duel.startTick;
    }
    if (running && running.startTick !== duel?.startTick) total['duels']++;
    duel = running && { ...running };
    // Played through or over a man: did he get the ball back within two seconds?
    if (through && match.ball.ownerId === through.id && tick > through.tick + 5) { total['wonBack']++; through = null; }
    if (through && tick > through.tick + 120) through = null;
    for (const actor of match.actors) {
      if (!(actor.action in total) || seen.get(actor.player.id + actor.action) === actor.actionStartedTick) continue;
      seen.set(actor.player.id + actor.action, actor.actionStartedTick);
      total[actor.action]++;
      if (actor.action === 'nutmeg' || actor.action === 'flick-up') through = { id: actor.player.id, tick };
    }
  }
  total['goals'] += match.homeScore + match.awayScore;
  total['fouls'] += match.homeStats.fouls + match.awayStats.fouls;
}
total['duelTicks'] /= Math.max(1, total['duels']);
console.log(Object.entries(total).map(([key, value]) => `${key} ${(key === 'duelTicks' ? value : value / count).toFixed(2)}`).join('  '));
