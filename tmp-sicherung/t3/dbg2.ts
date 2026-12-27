import { createPracticeTeams } from '../../src/app/core/football/practice';
import { ArcadeMatch } from '../../src/app/core/services/arcade-match';
import { tacticalIntent } from '../../src/app/core/football/tactical-intent';
import { PHILOSOPHY_TACTICS } from '../../src/app/data/philosophies';
for (const id of ['balanced', 'low-block', 'counter'] as const) for (const x of [35, 45, 55, 65, 75, 85]) {
  const { home, away } = createPracticeTeams(); Object.assign(away.tactics, PHILOSOPHY_TACTICS[id]);
  const m: any = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', controlledTeamId: home.id, seed: 5, assist: 'balanced', halfMinutes: 3, difficulty: 'normal', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } } as any);
  const o = m.actors.find((a: any) => a.side === 'home' && a.player.positionGroup === 'MID'); Object.assign(o, { x, y: 34 }); Object.assign(m.ball, { x, y: 34, ownerId: o.player.id, lastTouch: 'home' });
  const men = m.actors.filter((a: any) => a.side === 'away' && a.player.positionGroup !== 'GK');
  const out = men.map((a: any) => { const i = tacticalIntent(a, o, m.ball, m.actors, m.away, -1, 0, 'normal', { scoreDiff: 0, minute: 30, lostTicks: 100000, shortHanded: false }); return `${a.player.position}${Math.round(105 - i.x)}${i.action.includes('press') ? '!' : ''}`; });
  console.log(id.padEnd(10), 105 - x, out.join(' '));
}
