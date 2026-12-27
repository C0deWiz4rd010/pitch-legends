import { ArcadeMatch, MATCH_TICK } from '@engine/app/core/services/arcade-match';
import { createPracticeTeams } from '@engine/app/core/football/practice';
import { EMPTY_MATCH_COMMAND } from '@engine/app/models/match.model';
// The staging of settled-carrier.spec.ts, at other places: until the man has lost the ball.
for (const [name, x, y, bx, by] of [['midfield', 25, 34, 0.4, 0], ['touchline, ball outside', 25, 1.2, 0, -0.4], ['touchline, ball along', 25, 1.2, 0.4, 0], ['corner', 1.4, 1.4, -0.3, -0.3]] as const)
  for (const jockey of [false, true]) {
    const times: number[] = []; let where = '';
    for (let seed = 1; seed <= 24; seed++) {
      const { home, away } = createPracticeTeams();
      const m = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', controlledTeamId: home.id, seed, fixtureId: 'settled', assist: 'balanced', halfMinutes: 3, difficulty: 'normal', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
      m.rule = { ...m.rule, phase: 'playing', restartSide: null }; m.phase = 'firstHalf'; m.tick = 100;
      const me = m.actors.find((a) => a.side === 'home' && a.player.positionGroup === 'DEF')!;
      const l = Math.hypot(bx, by); Object.assign(me, { x, y, vx: 0, vy: 0, facingX: bx / l, facingY: by / l }); m.selectedPlayerId = me.player.id;
      Object.assign(m.ball, { x: x + bx, y: y + by, z: 0.11, vx: 0, vy: 0, vz: 0, ownerId: me.player.id, lastTouch: 'home', lastTouchPlayerId: me.player.id, controlledTouch: 0 });
      let t = 0;
      for (; t < 3600; t++) { m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', jockey }); const o = m.owner(); if ((o && o !== me) || (m.rule.phase !== 'playing' && m.rule.phase !== 'advantage')) break;
        if (t === 900 && !where) where = `after 15 s (seed ${seed}): man ${me.x.toFixed(2)},${me.y.toFixed(2)} ball ${m.ball.x.toFixed(2)},${m.ball.y.toFixed(2)} sent ${(m.football.settled?.sent ?? []).map((id) => { const a = m.actors.find((b) => b.player.id === id)!; return `${a.x.toFixed(2)},${a.y.toFixed(2)}`; }).join(' / ')}`; }
      times.push(t / 60);
    }
    times.sort((a, b) => a - b);
    console.log(`${name}${jockey ? ' shield' : ' stand'}: median ${times[12].toFixed(1)} s, longest ${times.at(-1)!.toFixed(1)} s, over 12 s ${times.filter((v) => v > 12).length} of 24. ${where}`);
  }
