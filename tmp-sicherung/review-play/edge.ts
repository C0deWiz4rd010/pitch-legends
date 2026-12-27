import { ArcadeMatch, MATCH_TICK } from '@engine/app/core/services/arcade-match';
import { createPracticeTeams } from '@engine/app/core/football/practice';
import { EMPTY_MATCH_COMMAND } from '@engine/app/models/match.model';
import { MATCH_TUNING as T } from '@engine/app/core/football/tuning';
// How long after the patience has run out somebody is really sent.
const delays: number[] = [];
for (let seed = 1; seed <= 16; seed++) {
  const { home, away } = createPracticeTeams();
  const m = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', seed, fixtureId: 'e', controlledTeamId: home.id, halfMinutes: 3, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
  let key = '', done = false;
  while (!m.finished) {
    if (m.phase === 'halftime') m.resumeSecondHalf(); if (m.phase === 'goalReplay') m.endReplay();
    const playing = m.rule.phase === 'playing' || m.rule.phase === 'advantage', me = m.actors.find((a) => a.player.id === m.selectedPlayerId)!, d = m.attackDirection('home');
    const dx = (m.ball.x - me.x) * d, dy = m.ball.y - me.y, g = Math.hypot(dx, dy) || 1;
    m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...(!playing ? { pass: m.tick % 40 < 12, aimX: 1 } : m.owner() === me ? {} : { moveX: dx / g, moveY: dy / g, sprint: g > 3 }) });
    const s = m.football.settled; if (!s) continue;
    if (`${s.id} ${s.sinceTick}` !== key) { key = `${s.id} ${s.sinceTick}`; done = false; }
    if (!done && s.sent) { done = true; delays.push(m.tick - s.sinceTick - T.settled.patience[m.aiLevel(s.id && m.actors.find((a) => a.player.id === s.id)!.side === 'home' ? 'away' : 'home')]); }
  }
}
console.log('first sending', delays.length, 'late', delays.filter((d) => d > 0).length, 'by up to', Math.max(...delays), 'ticks');
