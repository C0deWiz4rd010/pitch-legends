import { CHALLENGES, ChallengeController, challengeTeams } from '../../src/app/core/football/challenges';
import { ArcadeMatch, MATCH_TICK } from '../../src/app/core/services/arcade-match';
import { SKILLS, challengePlayer } from '../../tools/challenge-players';
const d = CHALLENGES.find((c) => c.id === 'freekick')!;
const rows: Record<string, Record<string, number>> = {};
for (const skill of SKILLS) for (let p = 1; p <= 120; p++) {
  const { home, away } = challengeTeams(d); const m = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', seed: 6000 + p, controlledTeamId: home.id, halfMinutes: 8, difficulty: 'normal', assist: 'balanced', weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: .18, shake: false, reducedMotion: true } } as any);
  const c = new ChallengeController(d, m), act = challengePlayer(d.id, skill, p); c.start(); let at = 0, info = { y: 0, g: 0, touch: '', end: '' };
  const flush = () => { if (!at) return; const r = rows[`${skill} ${at}`] ??= { n: 0, goal: 0, wall: 0, keeper: 0, wide: 0 }; r.n++; r[info.end || 'wide'] = (r[info.end || 'wide'] ?? 0) + 1; };
  for (let i = 0; i < 24000 && !c.done; i++) { const h = c.hud().attempt; if (h !== at) { flush(); at = h; info = { y: 0, g: m.homeScore, touch: '', end: '' };
      if (p === 1 && skill === 'sensible') { const w = m.actors.filter((a) => a.side === 'away' && a.active); const b = m.ball; console.log('spot', at, 'ball', b.x.toFixed(1), b.y.toFixed(1), 'wall', w.slice(1).map((a) => `${a.x.toFixed(1)}/${a.y.toFixed(2)}`).join(' '), 'Linie zum oberen Pfosten auf Mauerhoehe y=', w[1] ? (b.y + (30.34 - b.y) * (w[1].x - b.x) / (105 - b.x)).toFixed(2) : '-', 'untere', w[1] ? (b.y + (37.66 - b.y) * (w[1].x - b.x) / (105 - b.x)).toFixed(2) : '-'); } }
    m.step(MATCH_TICK, act(m)); c.afterStep(); if (m.homeScore > info.g) info.end = 'goal'; else if (!info.end && m.ball.lastTouch === 'away') { const t = m.actors.find((a) => a.player.id === m.ball.lastTouchPlayerId); info.end = t?.player.positionGroup === 'GK' ? 'keeper' : 'wall'; } }
  flush(); }
console.table(rows);
