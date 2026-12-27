import { createPracticeTeams } from '../../src/app/core/football/practice';
import { ArcadeMatch, MATCH_TICK } from '../../src/app/core/services/arcade-match';
import { EMPTY_MATCH_COMMAND } from '../../src/app/models/match.model';
import { noteFlank } from '../../src/app/core/football/ai/flank';
const mk = () => { const { home, away } = createPracticeTeams(); const m: any = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', controlledTeamId: home.id, seed: 5, fixtureId: 'styles', assist: 'balanced', halfMinutes: 3, difficulty: 'normal', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', smallSided: false, camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } } as any); m.rule = { ...m.rule, phase: 'playing', restartSide: null }; m.phase = 'firstHalf'; m.tick = 1000; m.possessionGainedTick.away = m.possessionGainedTick.home = -5000; return m; };
const diff = (a: any, b: any, path = ''): string[] => { if (a === b || (a !== a && b !== b)) return []; if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return [`${path}: ${JSON.stringify(a)} | ${JSON.stringify(b)}`]; return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => diff(a[k], b[k], path + '.' + k)); };
for (const heat of [false, true]) {
  const m = mk(), o = m.actors.find((a: any) => a.side === 'home' && a.player.positionGroup === 'MID');
  for (let i = 0; i < 4; i++) for (const d of [0.45, 0.7, 0.9]) { Object.assign(o, { x: 105 * d, y: 61.2 }); Object.assign(m.ball, { x: o.x, y: o.y, z: .11, vx: 0, vy: 0, vz: 0, ownerId: o.player.id, lastTouch: 'home', lastTouchPlayerId: o.player.id }); m.lastOwnerSide = 'home'; Object.assign(o, {}); if (heat) noteFlank(m); }
  if (process.argv[2] === 'warm') for (let t = 0; t < 40; t++) m.step(MATCH_TICK, EMPTY_MATCH_COMMAND);
  const saved = JSON.parse(JSON.stringify(m.checkpoint())), n = mk(); console.log(n.restore(saved));
  for (let t = 0; t < 300; t++) { const d = ((x: string[]) => x.filter((l) => !/savedAt|keyframes/.test(l)))(diff(JSON.parse(JSON.stringify(m.checkpoint())), JSON.parse(JSON.stringify(n.checkpoint())))); if (d.length || m.stateHash() !== n.stateHash()) { console.log(heat, t, d.slice(0, 8)); break; } m.step(MATCH_TICK, EMPTY_MATCH_COMMAND); n.step(MATCH_TICK, EMPTY_MATCH_COMMAND); if (t === 299) console.log(heat, 'same'); }
}
