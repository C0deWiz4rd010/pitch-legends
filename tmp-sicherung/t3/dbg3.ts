import { createPracticeTeams } from '../../src/app/core/football/practice';
import { ArcadeMatch } from '../../src/app/core/services/arcade-match';
import { aiTakeOn, styleOfPlayer } from '../../src/app/core/football/ai/attack';
const { home, away } = createPracticeTeams(); for (const p of away.players) { p.overall = 70; p.personality = 'professional'; for (const k in p.attributes) if (p.positionGroup !== 'GK') (p.attributes as any)[k] = 70; }
const m: any = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', controlledTeamId: home.id, seed: 5, assist: 'balanced', halfMinutes: 3, difficulty: 'normal', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } } as any);
const a = m.actors.filter((x: any) => x.side === 'away' && x.player.positionGroup !== 'GK')[0], d = m.actors.filter((x: any) => x.side === 'home' && x.player.positionGroup !== 'GK')[0];
for (const x of m.actors) x.active = x === a || x === d;
Object.assign(a, { x: 50, y: 34, facingX: -1, facingY: 0 }); Object.assign(d, { x: 47.6, y: 34.2, facingX: 1, facingY: 0, vx: 0 });
console.log(a.attrs, d.player.attributes, styleOfPlayer(m, a), a.skillCooldown); let n = 0; for (let i = 0; i < 400; i++) if (aiTakeOn(m, a, 2.4)) n++; console.log(n);
