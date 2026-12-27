import { CHALLENGES, ChallengeController } from '../../src/app/core/football/challenges';
import { createPracticeTeams } from '../../src/app/core/football/practice';
import { ArcadeMatch, MATCH_TICK } from '../../src/app/core/services/arcade-match';
import { challengePlayer } from '../../tools/challenge-players';
const seedOverride = Number(process.argv[2]) || 0, keeper = Number(process.argv[3]) || 0;
const d = CHALLENGES.find((c) => c.id === 'freekick')!;
for (const [name, t] of Object.entries({ plain28: [28, .75, false], fin28: [28, .85, true], fin42: [42, .85, true], low: [5, .85, false], plain42: [42, .85, false] }) as any) {
  const tally: Record<string, number> = {}; let taker = '';
  for (let p = 1; p <= 60; p++) {
    const { home, away } = createPracticeTeams(seedOverride || d.seed);
    let m = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', seed: d.seed, controlledTeamId: home.id, halfMinutes: 8, difficulty: 'normal', assist: 'balanced', weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: .18, shake: false, reducedMotion: true } } as any);
    const c = new ChallengeController(d, m), act = challengePlayer('freekick', 'good', p, { distance: 0, hold: t[0], aim: t[1], finesse: t[2], sprint: false, off: [0, 5, .12] });
    c.start(); let att = -1, seen = 0, res = '', maxz = 0;
    const flush = () => { if (att >= 0) tally[res || 'none'] = (tally[res || 'none'] ?? 0) + 1; };
    for (let i = 0; i < 60 * 200 && !c.done; i++) {
      const hud = c.hud().attempt; if (hud !== att) { flush(); att = hud; res = ''; }
      const g = m.homeScore; m.step(MATCH_TICK, act(m));
      for (; seen < m.events.length; seen++) { const e = m.events[seen]; if (e.type === 'shot') { const h = m.actors.filter(a => a.side === 'home')[9]; taker = `${m.stat(h, 'shooting').toFixed(0)}`; } if (!res) res = e.messageKey === 'match.blocked' ? 'wall' : e.type === 'save' ? 'save' : e.messageKey === 'match.post' ? 'post' : e.messageKey === 'match.goalKick' ? (m.ball.z > 2.4 ? 'over' : 'wide') : e.messageKey === 'match.corner' ? 'corner' : e.type === 'goal' ? 'GOAL' : ''; }
      if (m.homeScore > g) res = res + 'GOAL';
      // ball beyond goal line?
      c.afterStep();
    }
    flush();
  }
  console.log(name, taker, JSON.stringify(tally));
}
