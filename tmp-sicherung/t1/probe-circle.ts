import { ArcadeMatch, MATCH_TICK } from '../../src/app/core/services/arcade-match';
import { createPracticeTeams } from '../../src/app/core/football/practice';
import { EMPTY_MATCH_COMMAND, MatchCommand } from '../../src/app/models/match.model';

// A long circling spell on one level, second by second: pace, distance from the anchor, who is near.
const [level = 'easy', matches = '6', min = '20'] = process.argv.slice(2);
let printed = 0;
for (let index = 0; index < +matches; index++) {
  const { home, away } = createPracticeTeams();
  const m = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', seed: 7000 + index, fixtureId: 'solo', controlledTeamId: index % 2 ? away.id : home.id, halfMinutes: 3,
    difficulty: level as never, assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
  let had = false, spell = 0, lines: string[] = [], resets = 0, since = 0;
  const close = () => { if (spell / 60 >= +min && printed++ < 4) console.log(`#${index} ${(spell / 60).toFixed(1)}s, anchor moved ${resets}\n${lines.slice(0, 22).join('\n')}`); spell = 0; lines = []; resets = 0; };
  for (let guard = 0; !m.finished && guard < 60_000; guard++) {
    if (m.phase === 'halftime') { m.resumeSecondHalf(); continue; }
    if (m.phase === 'goalReplay') { m.endReplay(); continue; }
    const c: Partial<MatchCommand> = {}, me = m.actors.find((actor) => actor.player.id === m.selectedPlayerId)!, direction = m.attackDirection(m.controlledSide), owner = m.owner(), mine = owner === me;
    if (m.rule.phase !== 'playing' && m.rule.phase !== 'advantage') Object.assign(c, { pass: m.tick % 40 < 12, shoot: m.rule.phase === 'penalty' && m.tick % 60 < 30, aimX: 1, aimY: 0 });
    else if (mine) {
      if (!had) close();
      spell++;
      const angle = m.tick / 45;
      c.moveX = Math.cos(angle); c.moveY = Math.sin(angle); c.sprint = true;
      const s = m.football.settled;
      if (s && s.sinceTick !== since) { since = s.sinceTick; resets++; }
      if (spell % 60 === 0) lines.push(`  ${spell / 60}s pace ${Math.hypot(me.vx, me.vy).toFixed(1)} off ${s ? Math.hypot(me.x - s.x, me.y - s.y).toFixed(1) : '-'} sent ${s?.sent?.length ?? 0} | ` + m.actors.filter((a) => a.active && a.side !== me.side).map((a) => ({ a, d: Math.hypot(a.x - me.x, a.y - me.y) })).sort((p, q) => p.d - q.d).slice(0, 3)
        .map(({ a, d }) => `${a.player.positionGroup}${s?.sent?.includes(a.player.id) ? '*' : ''} ${a.action} ${d.toFixed(1)} v${Math.hypot(a.vx, a.vy).toFixed(1)} st${a.stamina.toFixed(0)}`).join('; '));
    } else {
      const dx = (m.ball.x + m.ball.vx * 0.3 - me.x) * direction, dy = m.ball.y + m.ball.vy * 0.3 - me.y, gap = Math.hypot(dx, dy) || 1;
      Object.assign(c, { moveX: dx / gap, moveY: dy / gap, sprint: gap > 3, pass: !!owner && owner.side !== me.side && gap < 1.5 && m.tick % 24 < 3 });
    }
    had = mine;
    m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...c });
  }
  close();
}
