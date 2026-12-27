import { ArcadeMatch, MATCH_TICK } from '../../src/app/core/services/arcade-match';
import { createPracticeTeams } from '../../src/app/core/football/practice';
import { EMPTY_MATCH_COMMAND, MatchCommand } from '../../src/app/models/match.model';

// Every spell of a standing/shielding man over `min` seconds: where, who, and what the opponents did.
const [level = 'normal', pressing = 'medium', style = 'stand', matches = '6', min = '12'] = process.argv.slice(2);
const why: Record<string, number> = {};
let printed = 0;
for (let index = 0; index < +matches; index++) {
  const { home, away } = createPracticeTeams();
  (index % 2 ? home : away).tactics.pressing = pressing as never;
  const m = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', seed: 7000 + index, fixtureId: 'solo', controlledTeamId: index % 2 ? away.id : home.id, halfMinutes: 3,
    difficulty: level as never, assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
  let had = false, spell = 0, outcomes: Record<string, number> = {}, lastTackle = 0, sample = '', first = 0;
  const close = () => {
    if (spell / 60 >= +min) {
      const key = sample.split('|')[0];
      why[key] = (why[key] ?? 0) + 1;
      if (printed++ < 14) console.log(`#${index} ${(spell / 60).toFixed(1)}s first ${(first / 60).toFixed(1)} ${JSON.stringify(outcomes)} ${sample}`);
    }
    spell = 0; outcomes = {}; first = 0;
  };
  for (let guard = 0; !m.finished && guard < 60_000; guard++) {
    if (m.phase === 'halftime') { m.resumeSecondHalf(); continue; }
    if (m.phase === 'goalReplay') { m.endReplay(); continue; }
    const c: Partial<MatchCommand> = {};
    const me = m.actors.find((actor) => actor.player.id === m.selectedPlayerId)!, direction = m.attackDirection(m.controlledSide);
    const owner = m.owner(), mine = owner === me;
    if (m.rule.phase !== 'playing' && m.rule.phase !== 'advantage') Object.assign(c, { pass: m.tick % 40 < 12, shoot: m.rule.phase === 'penalty' && m.tick % 60 < 30, aimX: 1, aimY: m.rule.phase === 'penalty' ? 0.8 : 0 });
    else if (mine) {
      if (!had) close();
      spell++;
      if (style === 'shield') c.jockey = true;
      const t = m.football.lastTackle;
      if (t && t.tick !== lastTackle) { lastTackle = t.tick; if (t.tick > m.tick - 3) { outcomes[t.outcome] = (outcomes[t.outcome] ?? 0) + 1; if (!first) first = spell; } }
      if (spell === 60 * 8) {
        const opp = m.actors.filter((a) => a.active && a.side !== me.side).map((a) => ({ a, d: Math.hypot(a.x - me.x, a.y - me.y) })).sort((p, q) => p.d - q.d).slice(0, 3);
        const depth = direction > 0 ? me.x : 105 - me.x;
        sample = `${me.player.positionGroup}${m.football.keeperHold ? 'hold' : ''} depth ${depth < 45 ? '<45' : depth < 60 ? '<60' : '>60'} near ${opp[0].d < 1.25 ? 'close' : opp[0].d < 3 ? '1-3' : 'far'} ${opp[0].a.action} ${m.football.pendingKick ? 'KICK' : ''}| me ${me.x.toFixed(1)},${me.y.toFixed(1)} face ${me.facingX.toFixed(2)},${me.facingY.toFixed(2)} v ${Math.hypot(me.vx, me.vy).toFixed(2)} ball ${(m.ball.x - me.x).toFixed(2)},${(m.ball.y - me.y).toFixed(2)} | `
          + opp.map(({ a, d }) => `${a.player.positionGroup} ${a.action} ${d.toFixed(2)} (${(a.x - me.x).toFixed(1)},${(a.y - me.y).toFixed(1)}) v${Math.hypot(a.vx, a.vy).toFixed(1)} intent ${(a.intentX - me.x).toFixed(1)},${(a.intentY - me.y).toFixed(1)}`).join(' ; ');
      }
    } else {
      const dx = (m.ball.x + m.ball.vx * 0.3 - me.x) * direction, dy = m.ball.y + m.ball.vy * 0.3 - me.y, gap = Math.hypot(dx, dy) || 1;
      Object.assign(c, { moveX: dx / gap, moveY: dy / gap, sprint: gap > 3, pass: !!owner && owner.side !== me.side && gap < 1.5 && m.tick % 24 < 3 });
    }
    had = mine;
    m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...c });
  }
  close();
}
console.log(JSON.stringify(why, null, 1));
