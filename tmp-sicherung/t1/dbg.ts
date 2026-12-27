import { ArcadeMatch, MATCH_TICK } from '../../src/app/core/services/arcade-match';
import { createPracticeTeams } from '../../src/app/core/football/practice';
import { passPlan } from '../../src/app/core/football/actions/pass';
import { EMPTY_MATCH_COMMAND } from '../../src/app/models/match.model';
  const { home, away } = createPracticeTeams();
  const make = () => { const m = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', seed: 515, fixtureId: 'passing', controlledTeamId: home.id, halfMinutes: 3, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
  m.rule = { ...m.rule, phase: 'playing', restartSide: null }; m.phase = 'firstHalf'; m.tick = 100; return m; };
  let m = make();
  const [a, b] = m.actors.filter((x) => x.side === 'home' && x.player.positionGroup !== 'GK');
  for (const x of m.actors) x.active = x === a || x === b;
  Object.assign(a, { x: 20, y: 34, vx: 0, vy: 0, facingX: 1, facingY: 0 }); Object.assign(b, { x: 65, y: 34, vx: 0, vy: 0, decisionCooldown: 1000 });
  m.selectedPlayerId = a.player.id;
  Object.assign(m.ball, { ownerId: a.player.id, x: 20.5, y: 34.2, z: 0.11, vx: 0, vy: 0, vz: 0, lastTouch: 'home', lastTouchPlayerId: a.player.id });
  for (let i = 0; i < 9; i++) {
    if (i >= 5) Object.assign(b, { x: m.ball.x + 54, y: m.ball.y, vx: 0, vy: 0 });
    m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', pass: true, aimX: 1 });
    const p = passPlan(m, a, false, false, 0.5, 1, 0, b);
    const q = passPlan(m, a, false, false, m.charge(m.actionHeld.pass, 0.8), 1, 0); console.log(m.charge(m.actionHeld.pass, 0.8), q.target?.player.id, q.length); console.log(i, m.ball.x.toFixed(2), b.x.toFixed(2), b.vx.toFixed(2), p.length.toFixed(2), m.rule.phase, JSON.stringify(m.football.passTarget));
  }
  // running away
  m = make();
  const me = m.actors.find((x) => x.side === 'home' && x.player.positionGroup === 'DEF')!;
  Object.assign(me, { x: 25, y: 34, vx: 0, vy: 0, facingX: 1, facingY: 0 }); m.selectedPlayerId = me.player.id;
  Object.assign(m.ball, { x: 25.4, y: 34, z: 0.11, vx: 0, vy: 0, vz: 0, ownerId: me.player.id, lastTouch: 'home', lastTouchPlayerId: me.player.id, controlledTouch: 0 });
  for (let i = 0; i < 150; i++) { m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', moveX: 1, sprint: true }); if (i % 20 === 0) console.log(i, me.x.toFixed(1), me.y.toFixed(1), m.ball.ownerId === me.player.id, m.ball.x.toFixed(1), JSON.stringify(m.football.settled), m.rule.phase); }
