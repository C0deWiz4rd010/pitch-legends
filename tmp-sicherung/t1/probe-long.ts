import { ArcadeMatch, MATCH_TICK } from '../../src/app/core/services/arcade-match';
import { createPracticeTeams } from '../../src/app/core/football/practice';
import { EMPTY_MATCH_COMMAND, MatchCommand } from '../../src/app/models/match.model';
// Same matches as solo-check; every spell above `min` seconds, second by second.
const [level = 'normal', pressing = 'medium', style = 'stand', matches = '24', min = '18', show = '3', rows = '26'] = process.argv.slice(2);
let printed = 0;
for (let index = 0; index < +matches; index++) {
  const { home, away } = createPracticeTeams();
  if (pressing !== 'medium') (index % 2 ? home : away).tactics.pressing = pressing as never;
  const m = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', seed: 7000 + index, fixtureId: 'solo', controlledTeamId: index % 2 ? away.id : home.id, halfMinutes: 3,
    smallSided: false, difficulty: level as never, assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
  let had = false, spell = 0, lines: string[] = [], last = 0, acts = '';
  const close = () => { if (spell / 60 >= +min && printed++ < +show) console.log(`#${index} ${(spell / 60).toFixed(1)}s\n${lines.slice(0, +rows).join('\n')}`); spell = 0; lines = []; acts = ''; };
  for (let guard = 0; !m.finished && guard < 60_000; guard++) {
    if (m.phase === 'halftime') { m.resumeSecondHalf(); continue; }
    if (m.phase === 'goalReplay') { m.endReplay(); continue; }
    const c: Partial<MatchCommand> = {}, me = m.actors.find((a) => a.player.id === m.selectedPlayerId)!, direction = m.attackDirection(m.controlledSide), owner = m.owner(), mine = owner === me;
    if (m.rule.phase !== 'playing' && m.rule.phase !== 'advantage') Object.assign(c, { pass: m.tick % 40 < 12, shoot: m.rule.phase === 'penalty' && m.tick % 60 < 30, aimX: 1, aimY: m.rule.phase === 'penalty' ? 0.8 : 0 });
    else if (mine) {
      if (!had) close();
      spell++;
      if (style === 'circle') Object.assign(c, { moveX: Math.cos(m.tick / 45), moveY: Math.sin(m.tick / 45), sprint: true });
      else c.jockey = style === 'shield';
      const t = m.football.lastTackle;
      if (t && t.tick !== last) { last = t.tick; if (t.tick > m.tick - 3) acts += ` ${t.outcome}(${m.actors.find((a) => a.player.id === t.actorId)!.player.attributes.defending})`; }
      const s = m.football.settled;
      if (spell % 60 === 0) { lines.push(`  ${spell / 60}s ${me.x.toFixed(1)},${me.y.toFixed(1)} v${Math.hypot(me.vx, me.vy).toFixed(1)} face ${me.facingX.toFixed(2)},${me.facingY.toFixed(2)} ball ${(m.ball.x - me.x).toFixed(2)},${(m.ball.y - me.y).toFixed(2)} dr${me.player.attributes.dribbling}${m.football.keeperHold ? ' HOLD' : ''}${me.player.positionGroup}|` + m.actors.filter((a) => a.active && a.side !== me.side).map((a) => ({ a, d: Math.hypot(a.x - me.x, a.y - me.y) })).sort((p, q) => p.d - q.d).slice(0, 3)
        .map(({ a, d }) => `${a.player.positionGroup}${s?.sent ? ['*1', '*2', ''].at(s.sent.indexOf(a.player.id)) : ''} ${a.action} (${(a.x - me.x).toFixed(1)},${(a.y - me.y).toFixed(1)}) d${d.toFixed(1)} v${Math.hypot(a.vx, a.vy).toFixed(1)} def${a.player.attributes.defending} st${a.stamina.toFixed(0)}`).join('; ') + acts); acts = ''; }
    } else {
      const dx = (m.ball.x + m.ball.vx * 0.3 - me.x) * direction, dy = m.ball.y + m.ball.vy * 0.3 - me.y, gap = Math.hypot(dx, dy) || 1;
      Object.assign(c, { moveX: dx / gap, moveY: dy / gap, sprint: gap > 3, pass: !!owner && owner.side !== me.side && gap < 1.5 && m.tick % 24 < 3 });
    }
    had = mine;
    m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...c });
  }
  close();
}
