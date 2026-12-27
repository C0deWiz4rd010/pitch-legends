import { ArcadeMatch, MATCH_TICK } from '@core/services/arcade-match';
import { createPracticeTeams } from '@core/football/practice';
import { EMPTY_MATCH_COMMAND } from '../../src/app/models/match.model';
// How the two men sent look: speed against the way really covered, turns of the running direction, facing against the ball.
for (const [name, x, y] of [['touchline', 25, 0.8], ['corner', 0.8, 0.8]] as const) for (const shield of [true]) {
  const sums = [0, 1].map(() => ({ ticks: 0, stuck: 0, flips: 0, speed: 0, front: 0, foul: 0 })); let maxHold = 0, held = 0, lostSeeds = 0;
  for (let seed = 1; seed <= 1; seed++) {
    const { home, away } = createPracticeTeams();
    const m: any = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', seed, fixtureId: 'look', controlledTeamId: home.id, halfMinutes: 3, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } } as never);
    m.rule = { ...m.rule, phase: 'playing', restartSide: null }; m.phase = 'firstHalf'; m.tick = 100;
    const me = m.actors.find((a: any) => a.side === 'home' && a.player.positionGroup === 'DEF');
    Object.assign(me, { x, y, vx: 0, vy: 0, facingX: 1, facingY: 0 }); m.selectedPlayerId = me.player.id;
    Object.assign(m.ball, { x: x + (x > 100 ? -0.4 : 0.4), y, z: 0.11, vx: 0, vy: 0, vz: 0, ownerId: me.player.id, lastTouch: 'home', lastTouchPlayerId: me.player.id, controlledTouch: 0 });
    const old = new Map<string, any>(); let t = 0;
    for (; t < 3600 && m.ball.ownerId === me.player.id; t++) {
      const before = new Map(m.actors.map((a: any) => [a.player.id, { x: a.x, y: a.y }]));
      m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', jockey: shield });
      const sent = m.football.settled?.sent; if (sent && t % 30 === 0 && t < 900) { const f = m.actors.find((q: any) => q.player.id === sent[0]), g = m.actors.find((q: any) => q.player.id === sent[1]); console.log((t / 60).toFixed(1), 'man', me.x.toFixed(2), me.y.toFixed(2), 'ball', m.ball.x.toFixed(2), m.ball.y.toFixed(2), 'first', f.x.toFixed(2), f.y.toFixed(2), 'v', f.vx.toFixed(1), f.vy.toFixed(1), 'wants', f.intentX.toFixed(2), f.intentY.toFixed(2), f.action, '| second', g.x.toFixed(2), g.y.toFixed(2)); } if (!sent || m.ball.ownerId !== me.player.id) continue;
      sent.forEach((id: string, i: number) => {
        const a = m.actors.find((q: any) => q.player.id === id), b: any = before.get(id), s = sums[i], v = Math.hypot(a.vx, a.vy), way = Math.hypot(a.x - b.x, a.y - b.y) * 60;
        if (Math.hypot(a.x - me.x, a.y - me.y) > 3) return;
        s.ticks++; s.speed += v; if (v > 0.8 && way < v * 0.4) s.stuck++;
        const o = old.get(id); if (o && v > 0.6 && Math.hypot(o.vx, o.vy) > 0.6 && (a.vx * o.vx + a.vy * o.vy) < 0) s.flips++;
        old.set(id, { vx: a.vx, vy: a.vy });
        if (Math.hypot(a.x - m.ball.x, a.y - m.ball.y) < 0.9) s.front++;
      });
    }
    held += t / 60; maxHold = Math.max(maxHold, t / 60); if (t >= 3600) lostSeeds++;
  }
  console.log(`${name.padEnd(10)} ${shield ? 'shield' : 'stand '} mean ${(held / 40).toFixed(1)} s max ${maxHold.toFixed(0)} s, 60 s and more ${lostSeeds}/40 | ` + sums.map((s, i) => `${i ? 'second' : 'first'}: within 3 m ${(s.ticks / 60).toFixed(0)} s, speed ${(s.speed / Math.max(1, s.ticks)).toFixed(2)}, running on the spot ${(s.stuck / Math.max(1, s.ticks) * 100).toFixed(0)} %, sharp turns per s ${(s.flips / Math.max(1, s.ticks) * 60).toFixed(2)}, foot near ball ${(s.front / Math.max(1, s.ticks) * 100).toFixed(0)} %`).join(' | '));
}
