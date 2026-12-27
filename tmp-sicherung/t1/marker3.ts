import { ArcadeMatch, MATCH_TICK } from '../../src/app/core/services/arcade-match';
import { createPracticeTeams } from '../../src/app/core/football/practice';
import { EMPTY_MATCH_COMMAND } from '../../src/app/models/match.model';
let n = 0;
for (let seed = 77; seed < 90 && n < 16; seed++) {
  const { home, away } = createPracticeTeams();
  const match = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', seed, fixtureId: 'steady', controlledTeamId: home.id, halfMinutes: 3, difficulty: 'normal',
    assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'gamepad', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
  const log: string[] = []; let prev = '', goneAt = -99, goneId = '';
  for (let i = 0; i < 9000 && !match.finished && n < 16; i++) {
    if (match.phase === 'halftime') match.resumeSecondHalf();
    if (match.phase === 'goalReplay') match.endReplay();
    const mine = match.ball.ownerId === match.selectedPlayerId, playing = match.rule.phase === 'playing';
    match.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...(playing && mine ? { moveX: 0.6, aimX: 1, aimY: Math.sin(i / 400) * 0.6, pass: i % 150 > 110 } : { pass: i % 60 < 10, aimX: 1 }) });
    const shown = match.passPreview()?.actor.player.id ?? '', me = match.actors.find((a) => a.player.id === match.selectedPlayerId)!, man = match.actors.find((a) => a.player.id === (shown || prev || goneId));
    log.push(`${i} mine${mine} own ${match.ball.ownerId?.slice(-4)} sel ${match.selectedPlayerId?.slice(-4)} shown ${shown.slice(-4)} grace ${match.football.passTarget?.lostTick ?? '-'} held ${match.actionHeld.pass > 0} kick ${!!match.football.pendingKick} ${match.rule.phase} ` + (man ? `d ${Math.hypot(man.x - me.x, man.y - me.y).toFixed(1)} rel ${((man.x - me.x) * match.currentAttackDirection).toFixed(1)},${(man.y - me.y).toFixed(1)} aim ${match.previousInput.aimX.toFixed(2)},${match.previousInput.aimY.toFixed(2)} me ${me.action} v${Math.hypot(me.vx,me.vy).toFixed(1)}` : ''));
    if (mine && prev && !shown) { goneAt = i; goneId = prev; }
    if (mine && !prev && shown === goneId && i - goneAt <= 30 && i > goneAt) { n++; console.log(`--- seed ${seed}\n` + log.slice(-(i - goneAt) - 2).join('\n')); }
    prev = shown;
  }
}
